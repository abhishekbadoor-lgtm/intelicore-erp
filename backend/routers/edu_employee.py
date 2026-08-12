from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, and_
from typing import List, Optional
import datetime
from pydantic import BaseModel

from database import get_db
import models
import auth
from auth import get_current_user
from timezone_utils import get_company_today, get_company_now
from utils.edu_code_generator import generate_student_code, generate_exam_code, generate_fee_code
from routers.communication_router import get_active_announcements
from routers.edu_college import verify_hod_access, verify_hod_access_by_sem, verify_hod_access_by_subject

router = APIRouter(tags=["education-employee"])

# Helper to get accessible modules filtered by active subscription
def get_filtered_modules(company, db: Session) -> list:
    from utils.subscription_utils import can_access_module
    
    active_legacy = []
    
    # 1. Free modules (always on)
    active_legacy.append("hr")
    active_legacy.append("documents")
    
    # 2. Check each paid/configured backend module key
    potential_keys = [
        ("finance", "finance_payroll"),
        ("inventory", "inventory_control"),
        ("sales", "sales_orders"),
        ("projects", "project_management"),
        ("communication", "communication"),
        ("ai", "ai_insights"),
        ("education", "education_module"),
        ("manufacturing", "manufacturing_module"),
        ("healthcare", "healthcare_module")
    ]
    
    for legacy, backend in potential_keys:
        if can_access_module(company.id, backend, db):
            if legacy not in active_legacy:
                active_legacy.append(legacy)
            if legacy == "education":
                for sub_m in ["student_management", "exam_management", "fee_management", "timetable"]:
                    if sub_m not in active_legacy:
                        active_legacy.append(sub_m)
                
    return active_legacy

# Helper to verify institution and dynamic sub-modules
def verify_edu_company(current_user: models.User, db: Session):
    if not current_user.company_id:
        raise HTTPException(status_code=403, detail="User not associated with a company")
    company = current_user.company
    if not company:
        raise HTTPException(status_code=404, detail="Organization not found")
    if not company.is_active:
        raise HTTPException(status_code=403, detail="Your organization's account is inactive.")
    
    enabled_modules = get_filtered_modules(company, db)
    if "education" not in enabled_modules:
        raise HTTPException(
            status_code=403,
            detail="The 'education' module is not enabled for your organization."
        )
    
    profile = db.query(models.EduInstitutionProfile).filter(
        models.EduInstitutionProfile.company_id == company.id
    ).first()
    if not profile:
        raise HTTPException(
            status_code=400,
            detail="Educational institution profile not configured yet."
        )
    return company, profile

def check_is_teacher(employee_id: int, company_id: int, db: Session) -> bool:
    if not employee_id:
        return False
    is_school = db.query(models.EduSubjectTeacher).filter(
        models.EduSubjectTeacher.company_id == company_id,
        models.EduSubjectTeacher.employee_id == employee_id
    ).first() is not None
    if is_school:
        return True
    is_college = db.query(models.EduCollegeSubjectTeacher).filter(
        models.EduCollegeSubjectTeacher.company_id == company_id,
        models.EduCollegeSubjectTeacher.employee_id == employee_id
    ).first() is not None
    return is_college

# ─────────────────────────────────────────────────────────────────────────────
# PYDANTIC SCHEMAS
# ─────────────────────────────────────────────────────────────────────────────

class StudentCreate(BaseModel):
    full_name: str
    date_of_birth: Optional[datetime.date] = None
    gender: Optional[str] = None
    class_id: Optional[int] = None
    semester_id: Optional[int] = None
    guardian_name: Optional[str] = None
    guardian_phone: Optional[str] = None
    guardian_email: Optional[str] = None
    roll_number: Optional[str] = None
    address: Optional[str] = None
    blood_group: Optional[str] = None
    admission_date: Optional[datetime.date] = None

class StudentUpdate(BaseModel):
    full_name: Optional[str] = None
    date_of_birth: Optional[datetime.date] = None
    gender: Optional[str] = None
    class_id: Optional[int] = None
    semester_id: Optional[int] = None
    guardian_name: Optional[str] = None
    guardian_phone: Optional[str] = None
    guardian_email: Optional[str] = None
    roll_number: Optional[str] = None
    address: Optional[str] = None
    blood_group: Optional[str] = None
    admission_date: Optional[datetime.date] = None
    is_active: Optional[bool] = None

class AttendanceRecord(BaseModel):
    student_id: int
    status: str  # present, absent, late, half_day
    remarks: Optional[str] = None

class MarkAttendanceRequest(BaseModel):
    subject_id: Optional[int] = None
    college_subject_id: Optional[int] = None
    attendance_date: Optional[datetime.date] = None
    records: List[AttendanceRecord]

class ExamCreate(BaseModel):
    exam_name: str
    exam_type: str
    subject_id: Optional[int] = None
    college_subject_id: Optional[int] = None
    class_id: Optional[int] = None
    semester_id: Optional[int] = None
    exam_date: datetime.date
    start_time: Optional[datetime.time] = None
    duration_minutes: Optional[int] = None
    total_marks: float
    passing_marks: float
    instructions: Optional[str] = None

class ExamUpdate(BaseModel):
    exam_name: Optional[str] = None
    exam_type: Optional[str] = None
    subject_id: Optional[int] = None
    college_subject_id: Optional[int] = None
    class_id: Optional[int] = None
    semester_id: Optional[int] = None
    exam_date: Optional[datetime.date] = None
    start_time: Optional[datetime.time] = None
    duration_minutes: Optional[int] = None
    total_marks: Optional[float] = None
    passing_marks: Optional[float] = None
    instructions: Optional[str] = None
    status: Optional[str] = None

class ExamResultEntry(BaseModel):
    student_id: int
    marks_obtained: Optional[float] = None
    remarks: Optional[str] = None
    is_absent: bool = False

class RecordExamResultsRequest(BaseModel):
    results: List[ExamResultEntry]

class FeeRecordCreate(BaseModel):
    student_id: int
    fee_type: str
    amount: float
    due_date: Optional[datetime.date] = None
    academic_period: Optional[str] = None
    notes: Optional[str] = None

class CollectFeeRequest(BaseModel):
    paid_date: datetime.date
    payment_method: str
    notes: Optional[str] = None

class TimetableCreate(BaseModel):
    class_id: Optional[int] = None
    semester_id: Optional[int] = None
    subject_id: Optional[int] = None
    college_subject_id: Optional[int] = None
    teacher_id: int
    day_of_week: str
    start_time: datetime.time
    end_time: datetime.time
    room_number: Optional[str] = None
    academic_year: str

# ─────────────────────────────────────────────────────────────────────────────
# PART 1B — EMPLOYEE DASHBOARD CONFIG API
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/employee/dashboard/config")
def get_employee_dashboard_config(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    emp = current_user.employee
    company = current_user.company
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
        
    enabled_modules = get_filtered_modules(company, db)
    
    inst_profile = db.query(models.EduInstitutionProfile).filter(
        models.EduInstitutionProfile.company_id == company.id
    ).first()
    institution_type = inst_profile.institution_type if inst_profile else None
    
    is_teacher = False
    assigned_subjects = []
    
    if emp and "education" in enabled_modules:
        is_teacher = check_is_teacher(emp.id, company.id, db)
        is_admin_or_super = current_user.role in ["Admin", "SuperAdmin"]
        
        # Get HOD departments
        hod_depts = [d.id for d in db.query(models.EduDepartment).filter(
            models.EduDepartment.hod_employee_id == emp.id,
            models.EduDepartment.company_id == company.id
        ).all()]
        is_hod = len(hod_depts) > 0
        
        if institution_type == "school":
            if is_admin_or_super:
                school_subjects = db.query(models.EduSubject).filter(
                    models.EduSubject.company_id == company.id,
                    models.EduSubject.is_active == True
                ).all()
            else:
                school_assignments = db.query(models.EduSubjectTeacher).filter(
                    models.EduSubjectTeacher.company_id == company.id,
                    models.EduSubjectTeacher.employee_id == emp.id
                ).all()
                assigned_subj_ids = [sa.subject_id for sa in school_assignments]
                school_subjects = db.query(models.EduSubject).filter(
                    models.EduSubject.id.in_(assigned_subj_ids) if assigned_subj_ids else False,
                    models.EduSubject.company_id == company.id,
                    models.EduSubject.is_active == True
                ).all() if assigned_subj_ids else []
                
            for subj in school_subjects:
                class_obj = db.query(models.EduClass).filter(models.EduClass.id == subj.class_id).first()
                assigned_subjects.append({
                    "subject_id": subj.id,
                    "subject_name": subj.subject_name,
                    "entity_code": subj.entity_code,
                    "class_name": class_obj.class_name if class_obj else None,
                    "institution_type": "school"
                })
                
        elif institution_type == "college":
            if is_admin_or_super:
                college_subjects = db.query(models.EduCollegeSubject).filter(
                    models.EduCollegeSubject.company_id == company.id,
                    models.EduCollegeSubject.is_active == True
                ).all()
            else:
                hod_subjects = []
                if is_hod:
                    hod_sems = db.query(models.EduSemester).filter(
                        models.EduSemester.company_id == company.id,
                        models.EduSemester.department_id.in_(hod_depts)
                    ).all()
                    hod_sem_ids = [sem.id for sem in hod_sems]
                    if hod_sem_ids:
                        hod_subjects = db.query(models.EduCollegeSubject).filter(
                            models.EduCollegeSubject.semester_id.in_(hod_sem_ids),
                            models.EduCollegeSubject.company_id == company.id,
                            models.EduCollegeSubject.is_active == True
                        ).all()
                
                college_assignments = db.query(models.EduCollegeSubjectTeacher).filter(
                    models.EduCollegeSubjectTeacher.company_id == company.id,
                    models.EduCollegeSubjectTeacher.employee_id == emp.id
                ).all()
                assigned_subj_ids = [ca.subject_id for ca in college_assignments]
                teacher_subjects = []
                if assigned_subj_ids:
                    teacher_subjects = db.query(models.EduCollegeSubject).filter(
                        models.EduCollegeSubject.id.in_(assigned_subj_ids),
                        models.EduCollegeSubject.company_id == company.id,
                        models.EduCollegeSubject.is_active == True
                    ).all()
                
                seen_subj_ids = set()
                college_subjects = []
                for s in hod_subjects + teacher_subjects:
                    if s.id not in seen_subj_ids:
                        seen_subj_ids.add(s.id)
                        college_subjects.append(s)
                
            for subj in college_subjects:
                sem_obj = db.query(models.EduSemester).filter(models.EduSemester.id == subj.semester_id).first()
                dept_obj = db.query(models.EduDepartment).filter(models.EduDepartment.id == sem_obj.department_id).first() if sem_obj else None
                assigned_subjects.append({
                    "subject_id": subj.id,
                    "subject_name": subj.subject_name,
                    "entity_code": subj.entity_code,
                    "semester_name": sem_obj.semester_name if sem_obj else None,
                    "department_name": dept_obj.department_name if dept_obj else None,
                    "institution_type": "college"
                })
                
    permissions = []
    if current_user.role_obj and current_user.role_obj.permissions:
        permissions = [p.name for p in current_user.role_obj.permissions]

    is_super_or_admin = current_user.role in ["Admin", "SuperAdmin"]
    can_manage_leaves = is_super_or_admin or "hr.manage_leaves" in permissions
    can_manage_expenses = is_super_or_admin or "finance.manage_expenses" in permissions

    pending_leaves = 0
    pending_expenses = 0
    assigned_tasks = 0
    unread_notifications = 0
    unread_messages = 0
    
    hod_depts = []
    if emp and "education" in enabled_modules:
        hod_depts = [d.id for d in db.query(models.EduDepartment).filter(
            models.EduDepartment.hod_employee_id == emp.id,
            models.EduDepartment.company_id == company.id
        ).all()]
        
    if emp:
        if can_manage_leaves:
            pending_leaves = db.query(models.Leave).filter(
                models.Leave.company_id == company.id,
                models.Leave.status == "Pending"
            ).count()
        else:
            pending_leaves = db.query(models.Leave).filter(
                models.Leave.employee_id == emp.id,
                models.Leave.status == "Pending"
            ).count()

        if can_manage_expenses:
            pending_expenses = db.query(models.Expense).filter(
                models.Expense.company_id == company.id,
                models.Expense.status == "Pending"
            ).count()
        else:
            pending_expenses = db.query(models.Expense).filter(
                models.Expense.submitted_by == current_user.id,
                models.Expense.status == "Pending"
            ).count()

        assigned_tasks = db.query(models.Task).filter(
            models.Task.assigned_to == emp.id,
            models.Task.status != "Done"
        ).count()
        unread_notifications = db.query(models.Notification).filter(
            models.Notification.user_id == current_user.id,
            models.Notification.is_read == False
        ).count()
        unread_messages = db.query(models.Message).filter(
            models.Message.recipient_id == current_user.id,
            models.Message.is_read == False
        ).count()
        
        
    return {
        "employee": {
            "id": emp.id if emp else None,
            "full_name": emp.name if emp else current_user.name,
            "designation": emp.designation if emp else None,
            "department": emp.department.name if (emp and emp.department) else None,
            "profile_photo": emp.profile_picture if emp else None,
            "employee_code": emp.employee_code if emp else None,
            "role": current_user.role
        },
        "company": {
            "name": company.name,
            "industry_type": company.industry,
            "institution_type": institution_type
        },
        "enabled_modules": enabled_modules,
        "education_role": {
            "is_teacher": is_teacher,
            "assigned_subjects": assigned_subjects,
            "is_hod": len(hod_depts) > 0,
            "hod_departments": hod_depts
        },
        "quick_stats": {
            "pending_leaves": pending_leaves,
            "pending_expenses": pending_expenses,
            "assigned_tasks": assigned_tasks,
            "unread_notifications": unread_notifications,
            "unread_messages": unread_messages
        }
    }

# ─────────────────────────────────────────────────────────────────────────────
# PART 2 — EDUCATION INSIGHTS ON DASHBOARD
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/employee/education/dashboard-stats")
def get_education_dashboard_stats(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    emp = current_user.employee
    if not emp:
        raise HTTPException(status_code=404, detail="Employee record not found")
        
    enabled_modules = get_filtered_modules(company, db)
    is_teacher = check_is_teacher(emp.id, company.id, db)
    tz_str = company.timezone or "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    if is_teacher:
        # Load teacher class contexts
        school_assignments = db.query(models.EduSubjectTeacher).filter(
            models.EduSubjectTeacher.company_id == company.id,
            models.EduSubjectTeacher.employee_id == emp.id
        ).all()
        school_class_ids = {sa.subject.class_id for sa in school_assignments if sa.subject}
        school_subject_ids = {sa.subject_id for sa in school_assignments}
        
        college_assignments = db.query(models.EduCollegeSubjectTeacher).filter(
            models.EduCollegeSubjectTeacher.company_id == company.id,
            models.EduCollegeSubjectTeacher.employee_id == emp.id
        ).all()
        college_sem_ids = {ca.subject.semester_id for ca in college_assignments if ca.subject}
        college_subject_ids = {ca.subject_id for ca in college_assignments}
        
        # 1. Assigned subjects count
        assigned_subjects_count = len(school_subject_ids) + len(college_subject_ids)
        
        # 2. Total unique students across subjects
        total_students_across_subjects = db.query(models.EduStudent).filter(
            models.EduStudent.company_id == company.id,
            models.EduStudent.is_active == True,
            or_(
                models.EduStudent.class_id.in_(list(school_class_ids)) if school_class_ids else False,
                models.EduStudent.semester_id.in_(list(college_sem_ids)) if college_sem_ids else False
            )
        ).count() if (school_class_ids or college_sem_ids) else 0
        
        # 3. Attendance percentage today
        att_records_today = db.query(models.EduAttendance).filter(
            models.EduAttendance.company_id == company.id,
            models.EduAttendance.attendance_date == today,
            or_(
                models.EduAttendance.subject_id.in_(list(school_subject_ids)) if school_subject_ids else False,
                models.EduAttendance.college_subject_id.in_(list(college_subject_ids)) if college_subject_ids else False
            )
        ).all()
        
        total_marked = len(att_records_today)
        present_marked = sum(1 for r in att_records_today if r.status.lower() in ["present", "late", "half_day"])
        attendance_percentage_today = (present_marked / total_marked * 100.0) if total_marked > 0 else 100.0
        
        # 4. Pending attendance classes
        pending_attendance_classes = 0
        for sa in school_assignments:
            marked = db.query(models.EduAttendance).filter(
                models.EduAttendance.company_id == company.id,
                models.EduAttendance.subject_id == sa.subject_id,
                models.EduAttendance.attendance_date == today
            ).first() is not None
            if not marked:
                pending_attendance_classes += 1
        for ca in college_assignments:
            marked = db.query(models.EduAttendance).filter(
                models.EduAttendance.company_id == company.id,
                models.EduAttendance.college_subject_id == ca.subject_id,
                models.EduAttendance.attendance_date == today
            ).first() is not None
            if not marked:
                pending_attendance_classes += 1
                
        # 5. Active exams count
        active_exams_count = db.query(models.EduExam).filter(
            models.EduExam.company_id == company.id,
            models.EduExam.conducted_by == current_user.id,
            models.EduExam.status.in_(["scheduled", "ongoing"])
        ).count()
        
        # 6. Upcoming exam
        upcoming = db.query(models.EduExam).filter(
            models.EduExam.company_id == company.id,
            models.EduExam.conducted_by == current_user.id,
            models.EduExam.exam_date >= today,
            models.EduExam.status == "scheduled"
        ).order_by(models.EduExam.exam_date.asc()).first()
        
        upcoming_exam = None
        if upcoming:
            subj_name = ""
            if upcoming.subject_id and upcoming.subject:
                subj_name = upcoming.subject.subject_name
            elif upcoming.college_subject_id and upcoming.college_subject:
                subj_name = upcoming.college_subject.subject_name
            upcoming_exam = {
                "name": upcoming.exam_name,
                "date": upcoming.exam_date.isoformat(),
                "subject_name": subj_name
            }
            
        # 7. Recent fee collections
        recent_fee_collections = 0.0
        if "fee_management" in enabled_modules:
            recent_fee_collections = db.query(func.sum(models.EduFeeRecord.amount)).filter(
                models.EduFeeRecord.company_id == company.id,
                models.EduFeeRecord.status == "paid"
            ).scalar() or 0.0
            
        return {
            "role": "teacher",
            "assigned_subjects_count": assigned_subjects_count,
            "total_students_across_subjects": total_students_across_subjects,
            "attendance_percentage_today": round(attendance_percentage_today, 1),
            "pending_attendance_classes": pending_attendance_classes,
            "active_exams_count": active_exams_count,
            "upcoming_exam": upcoming_exam,
            "recent_fee_collections": recent_fee_collections
        }
    else:
        # staff statistics
        total_teachers_school = db.query(models.EduSubjectTeacher.employee_id).filter(
            models.EduSubjectTeacher.company_id == company.id
        ).distinct().count()
        total_teachers_college = db.query(models.EduCollegeSubjectTeacher.employee_id).filter(
            models.EduCollegeSubjectTeacher.company_id == company.id
        ).distinct().count()
        total_teachers = max(total_teachers_school, total_teachers_college)
        if total_teachers == 0:
            # Fallback to employees count with HOD or Teacher designations if any
            total_teachers = db.query(models.Employee).filter(
                models.Employee.company_id == company.id,
                models.Employee.is_active == True
            ).count()
            
        total_students = db.query(models.EduStudent).filter(
            models.EduStudent.company_id == company.id,
            models.EduStudent.is_active == True
        ).count()
        
        active_exams_count = db.query(models.EduExam).filter(
            models.EduExam.company_id == company.id,
            models.EduExam.status.in_(["scheduled", "ongoing"])
        ).count()
        
        return {
            "role": "staff",
            "institution_name": profile.institution_name or company.name,
            "institution_type": profile.institution_type,
            "total_teachers": total_teachers,
            "total_students": total_students,
            "active_exams_count": active_exams_count
        }

# ─────────────────────────────────────────────────────────────────────────────
# PART 7 — NON-EDUCATION EMPLOYEE DASHBOARD
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/employee/dashboard/general-stats")
def get_general_dashboard_stats(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    emp = current_user.employee
    company = current_user.company
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
        
    enabled_modules = get_filtered_modules(company, db)
    tz_str = company.timezone or "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    # 1. Tasks
    task_stats = {"assigned": 0, "overdue": 0, "completed_this_week": 0, "due_soon": []}
    if "projects" in enabled_modules and emp:
        task_stats["assigned"] = db.query(models.Task).filter(
            models.Task.assigned_to == emp.id,
            models.Task.status != "Done"
        ).count()
        task_stats["overdue"] = db.query(models.Task).filter(
            models.Task.assigned_to == emp.id,
            models.Task.status != "Done",
            models.Task.due_date < today
        ).count()
        start_of_week = today - datetime.timedelta(days=today.weekday())
        task_stats["completed_this_week"] = db.query(models.Task).filter(
            models.Task.assigned_to == emp.id,
            models.Task.status == "Done",
            models.Task.updated_at >= datetime.datetime.combine(start_of_week, datetime.time.min)
        ).count()
        
        # Top 5 tasks due soon
        due_soon_tasks = db.query(models.Task).filter(
            models.Task.assigned_to == emp.id,
            models.Task.status != "Done"
        ).order_by(models.Task.due_date.asc().nullslast()).limit(5).all()
        
        task_stats["due_soon"] = [{
            "id": t.id,
            "title": t.title,
            "due_date": t.due_date.isoformat() if t.due_date else None,
            "priority": t.priority,
            "status": t.status,
            "project_name": t.project.name if t.project else ""
        } for t in due_soon_tasks]
        
    # 2. Leaves
    leave_stats = {"balance": 0, "pending_requests": 0}
    if "hr" in enabled_modules and emp:
        leave_stats["pending_requests"] = db.query(models.Leave).filter(
            models.Leave.employee_id == emp.id,
            models.Leave.status == "Pending"
        ).count()
        
        # Calculate leave balances
        leave_days_casual = company.leave_days_casual if company.leave_days_casual is not None else 10
        leave_days_sick = company.leave_days_sick if company.leave_days_sick is not None else 10
        leave_days_annual = company.leave_days_annual if company.leave_days_annual is not None else 15
        working_hours_required = company.working_hours_required if company.working_hours_required is not None else 8

        approved_leaves = db.query(models.Leave).filter(
            models.Leave.employee_id == emp.id,
            models.Leave.status == "Approved"
        ).all()

        approved_casual = 0
        approved_sick = 0
        approved_annual = 0
        for l in approved_leaves:
            days = max(1, (l.end_date - l.start_date).days + 1)
            l_type = l.leave_type.lower()
            if "casual" in l_type:
                approved_casual += days
            elif "sick" in l_type or "medical" in l_type:
                approved_sick += days
            elif "annual" in l_type or "vacation" in l_type:
                approved_annual += days

        att_records = db.query(models.Attendance).filter(
            models.Attendance.employee_id == emp.id,
            models.Attendance.check_in.isnot(None),
            models.Attendance.check_out.isnot(None)
        ).all()

        total_deficit_hours = 0.0
        for att in att_records:
            duration = (att.check_out - att.check_in).total_seconds() / 3600.0
            duration = max(0.0, duration)
            if duration < working_hours_required:
                total_deficit_hours += (working_hours_required - duration)

        automatic_cuts = int(total_deficit_hours // working_hours_required)
        casual_balance = max(0, leave_days_casual - (approved_casual + automatic_cuts))
        sick_balance = max(0, leave_days_sick - approved_sick)
        annual_balance = max(0, leave_days_annual - approved_annual)
        leave_stats["balance"] = casual_balance + sick_balance + annual_balance
        
    # 3. Attendance
    att_stats = {"check_in_time": None, "hours_today": 0.0}
    if "hr" in enabled_modules and emp:
        att = db.query(models.Attendance).filter(
            models.Attendance.employee_id == emp.id,
            models.Attendance.date == today
        ).first()
        if att:
            att_stats["check_in_time"] = att.check_in.isoformat() if att.check_in else None
            if att.check_in and att.check_out:
                att_stats["hours_today"] = round((att.check_out - att.check_in).total_seconds() / 3600.0, 2)
            elif att.check_in:
                now_tz = get_company_now(tz_str).replace(tzinfo=None)
                att_stats["hours_today"] = round((now_tz - att.check_in).total_seconds() / 3600.0, 2)
                
    # 4. Projects
    projects_stats = {"active_count": 0}
    if "projects" in enabled_modules:
        projects_stats["active_count"] = db.query(models.Project).filter(
            models.Project.company_id == company.id,
            models.Project.status == "Active"
        ).count()
        
    # 5. Announcements
    announcements = []
    if "communication" in enabled_modules:
        active_anns = get_active_announcements(db, company.id, limit=3)
        for a in active_anns:
            announcements.append({
                "id": a.id,
                "title": a.title,
                "content": a.content,
                "created_at": a.created_at.isoformat()
            })
            
    # 6. Documents
    documents = []
    if "documents" in enabled_modules:
        docs = db.query(models.Document).filter(
            models.Document.company_id == company.id
        ).order_by(models.Document.created_at.desc()).limit(3).all()
        for d in docs:
            documents.append({
                "id": d.id,
                "name": d.name,
                "file_type": d.file_type,
                "size": d.size,
                "created_at": d.created_at.isoformat()
            })
            
    return {
        "tasks": task_stats,
        "leaves": leave_stats,
        "attendance": att_stats,
        "projects": projects_stats,
        "announcements": announcements,
        "documents": documents
    }

# ─────────────────────────────────────────────────────────────────────────────
# STUDENT MANAGEMENT ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/edu/students")
def get_students(
    class_id: Optional[int] = None,
    semester_id: Optional[int] = None,
    batch_id: Optional[int] = None,
    search: Optional[str] = None,
    is_active: Optional[bool] = None,
    page: int = 1,
    limit: int = 20,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    query = db.query(models.EduStudent).filter(models.EduStudent.company_id == current_user.company_id)
    
    if current_user.role not in ["SuperAdmin", "Admin"]:
        emp = current_user.employee
        if not emp:
            return {"total": 0, "page": page, "limit": limit, "students": []}
            
        if profile.institution_type == "college":
            # HOD semesters
            hod_depts = db.query(models.EduDepartment.id).filter(
                models.EduDepartment.hod_employee_id == emp.id,
                models.EduDepartment.company_id == current_user.company_id
            ).all()
            hod_dept_ids = [d[0] for d in hod_depts]
            
            hod_sems = db.query(models.EduSemester.id).filter(
                models.EduSemester.department_id.in_(hod_dept_ids),
                models.EduSemester.company_id == current_user.company_id
            ).all() if hod_dept_ids else []
            hod_sem_ids = [s[0] for s in hod_sems]
            
            # Teaching semesters
            assigned_sems = db.query(models.EduSemester.id).join(
                models.EduCollegeSubject, models.EduCollegeSubject.semester_id == models.EduSemester.id
            ).join(
                models.EduCollegeSubjectTeacher, models.EduCollegeSubjectTeacher.subject_id == models.EduCollegeSubject.id
            ).filter(
                models.EduCollegeSubjectTeacher.employee_id == emp.id,
                models.EduCollegeSubjectTeacher.company_id == current_user.company_id
            ).all()
            teach_sem_ids = [s[0] for s in assigned_sems]
            
            allowed_sem_ids = list(set(hod_sem_ids + teach_sem_ids))
            query = query.filter(models.EduStudent.semester_id.in_(allowed_sem_ids))
        else:
            # Teaching classes for school
            assigned_classes = db.query(models.EduClass.id).join(
                models.EduSubject, models.EduSubject.class_id == models.EduClass.id
            ).join(
                models.EduSubjectTeacher, models.EduSubjectTeacher.subject_id == models.EduSubject.id
            ).filter(
                models.EduSubjectTeacher.employee_id == emp.id,
                models.EduSubjectTeacher.company_id == current_user.company_id
            ).all()
            allowed_class_ids = [c[0] for c in assigned_classes]
            query = query.filter(models.EduStudent.class_id.in_(allowed_class_ids))
    
    if class_id:
        query = query.filter(models.EduStudent.class_id == class_id)
    if semester_id:
        query = query.filter(models.EduStudent.semester_id == semester_id)
    elif batch_id:
        sem_ids = [s.id for s in db.query(models.EduSemester).filter(models.EduSemester.batch_id == batch_id).all()]
        query = query.filter(models.EduStudent.semester_id.in_(sem_ids))
    if is_active is not None:
        query = query.filter(models.EduStudent.is_active == is_active)
    if search:
        query = query.filter(
            or_(
                models.EduStudent.full_name.ilike(f"%{search}%"),
                models.EduStudent.roll_number.ilike(f"%{search}%"),
                models.EduStudent.entity_code.ilike(f"%{search}%")
            )
        )
        
    total = query.count()
    students = query.order_by(models.EduStudent.full_name.asc()).offset((page - 1) * limit).limit(limit).all()
    
    results = []
    for s in students:
        # Calculate attendance percentage for last 30 days
        thirty_days_ago = get_company_today(current_user.company.timezone if current_user.company else "Asia/Kolkata") - datetime.timedelta(days=30)
        total_att = db.query(models.EduAttendance).filter(
            models.EduAttendance.student_id == s.id,
            models.EduAttendance.attendance_date >= thirty_days_ago
        ).count()
        present_att = db.query(models.EduAttendance).filter(
            models.EduAttendance.student_id == s.id,
            models.EduAttendance.attendance_date >= thirty_days_ago,
            models.EduAttendance.status.in_(["present", "late", "half_day"])
        ).count()
        attendance_percentage = (present_att / total_att * 100.0) if total_att > 0 else 100.0
        
        # Fee status
        has_overdue = db.query(models.EduFeeRecord).filter(
            models.EduFeeRecord.student_id == s.id,
            models.EduFeeRecord.status == "overdue"
        ).first() is not None
        
        has_pending = db.query(models.EduFeeRecord).filter(
            models.EduFeeRecord.student_id == s.id,
            models.EduFeeRecord.status == "pending"
        ).first() is not None
        
        fee_status = "Paid"
        if has_overdue:
            fee_status = "Overdue"
        elif has_pending:
            fee_status = "Pending"
            
        results.append({
            "id": s.id,
            "entity_code": s.entity_code,
            "full_name": s.full_name,
            "roll_number": s.roll_number,
            "class_name": s.class_obj.class_name if s.class_obj else None,
            "semester_name": s.semester.semester_name if s.semester else None,
            "guardian_name": s.guardian_name,
            "guardian_phone": s.guardian_phone,
            "guardian_email": s.guardian_email,
            "photo_url": s.photo_url,
            "is_active": s.is_active,
            "attendance_percentage": round(attendance_percentage, 1),
            "fee_status": fee_status,
            "institution_type": s.institution_type
        })
        
    return {"total": total, "page": page, "limit": limit, "students": results}

@router.post("/api/edu/students")
def create_student(
    body: StudentCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    emp = current_user.employee
    
    is_admin = current_user.role in ["SuperAdmin", "Admin"]
    is_hod = False
    if emp:
        is_hod = db.query(models.EduDepartment).filter(
            models.EduDepartment.hod_employee_id == emp.id,
            models.EduDepartment.company_id == company.id,
            models.EduDepartment.is_active == True
        ).first() is not None
        
    if not is_admin and not is_hod:
        if not emp or not check_is_teacher(emp.id, company.id, db):
            raise HTTPException(status_code=403, detail="Only teachers or HODs can register new students")
        
    if profile.institution_type == "college":
        if not body.semester_id:
            raise HTTPException(status_code=400, detail="Semester ID is required for college students")
        verify_hod_access_by_sem(body.semester_id, current_user, db)
    elif profile.institution_type == "school" and not body.class_id:
        raise HTTPException(status_code=400, detail="Class ID is required for school students")
        
    # Validation checks for mandatory fields
    if not body.date_of_birth:
        raise HTTPException(status_code=400, detail="Date of Birth is required")
    if not body.gender:
        raise HTTPException(status_code=400, detail="Gender is required")
    if not body.guardian_name:
        raise HTTPException(status_code=400, detail="Guardian Name is required")
    if not body.guardian_phone:
        raise HTTPException(status_code=400, detail="Guardian Phone is required")
    if not body.admission_date:
        raise HTTPException(status_code=400, detail="Admission Date is required")

    entity_code = generate_student_code(company.id, db)
    
    roll_number = body.roll_number
    if profile.institution_type == "college" and body.semester_id:
        sem = db.query(models.EduSemester).filter(models.EduSemester.id == body.semester_id).first()
        if sem and sem.batch_id:
            batch = db.query(models.EduBatch).filter(models.EduBatch.id == sem.batch_id).first()
            if batch:
                # 1. Extract start year (first 4 digits of academic year)
                year_digits = "".join(filter(str.isdigit, batch.academic_year))
                year_prefix = year_digits[:4] if year_digits else "2026"
                
                # 2. Extract batch number from batch_name (e.g. "Batch 3" -> 3)
                batch_digits = "".join(filter(str.isdigit, batch.batch_name))
                batch_num = batch_digits if batch_digits else str(batch.id)
                
                # 3. Count students in this batch
                student_count = db.query(models.EduStudent).join(models.EduSemester).filter(
                    models.EduSemester.batch_id == batch.id,
                    models.EduStudent.company_id == company.id
                ).count()
                
                seq = student_count + 1
                roll_number = f"{year_prefix}{batch_num}{seq:03d}"

    new_student = models.EduStudent(
        entity_code=entity_code,
        company_id=company.id,
        institution_type=profile.institution_type,
        class_id=body.class_id,
        semester_id=body.semester_id,
        full_name=body.full_name,
        date_of_birth=body.date_of_birth,
        gender=body.gender,
        guardian_name=body.guardian_name,
        guardian_phone=body.guardian_phone,
        guardian_email=body.guardian_email,
        address=body.address,
        admission_date=body.admission_date,
        roll_number=roll_number,
        blood_group=body.blood_group,
        is_active=True,
        created_by=current_user.id
    )
    
    db.add(new_student)
    
    # Increment total_students count on school class / college semester
    if body.class_id:
        db.query(models.EduClass).filter(models.EduClass.id == body.class_id).update(
            {models.EduClass.total_students: models.EduClass.total_students + 1}
        )
    if body.semester_id:
        db.query(models.EduSemester).filter(models.EduSemester.id == body.semester_id).update(
            {models.EduSemester.total_credits: models.EduSemester.total_credits}  # placeholder or update student count if existed
        )
        
    db.commit()
    db.refresh(new_student)
    return new_student

@router.patch("/api/edu/students/{student_id}")
def update_student(
    student_id: int,
    body: StudentUpdate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    student = db.query(models.EduStudent).filter(
        models.EduStudent.id == student_id,
        models.EduStudent.company_id == company.id
    ).first()
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    if profile.institution_type == "college":
        if student.semester_id:
            verify_hod_access_by_sem(student.semester_id, current_user, db)
        if body.semester_id:
            verify_hod_access_by_sem(body.semester_id, current_user, db)
        
    student = db.query(models.EduStudent).filter(
        models.EduStudent.id == student_id,
        models.EduStudent.company_id == company.id
    ).first()
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    for key, val in body.model_dump(exclude_unset=True).items():
        setattr(student, key, val)
        
    student.updated_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(student)
    return student

@router.delete("/api/edu/students/{student_id}")
def delete_student(
    student_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    student = db.query(models.EduStudent).filter(
        models.EduStudent.id == student_id,
        models.EduStudent.company_id == company.id
    ).first()
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    if profile.institution_type == "college" and student.semester_id:
        verify_hod_access_by_sem(student.semester_id, current_user, db)
        
    student = db.query(models.EduStudent).filter(
        models.EduStudent.id == student_id,
        models.EduStudent.company_id == company.id
    ).first()
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    # Delete associated records first
    db.query(models.EduAttendance).filter(models.EduAttendance.student_id == student_id).delete()
    db.query(models.EduExamResult).filter(models.EduExamResult.student_id == student_id).delete()
    db.query(models.EduFeeRecord).filter(models.EduFeeRecord.student_id == student_id).delete()
    
    # Decrement class count
    if student.class_id:
        cls_obj = db.query(models.EduClass).filter(models.EduClass.id == student.class_id).first()
        if cls_obj and cls_obj.total_students and cls_obj.total_students > 0:
            cls_obj.total_students -= 1
        
    db.delete(student)
    db.commit()
    return {"message": "Student deleted successfully"}

@router.get("/api/edu/students/{student_id}")
def get_student_profile(
    student_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    student = db.query(models.EduStudent).filter(
        models.EduStudent.id == student_id,
        models.EduStudent.company_id == company.id
    ).first()
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    # 1. Attendance Summary (last 30 days per subject)
    thirty_days_ago = get_company_today(company.timezone or "Asia/Kolkata") - datetime.timedelta(days=30)
    attendance_records = db.query(models.EduAttendance).filter(
        models.EduAttendance.student_id == student_id,
        models.EduAttendance.attendance_date >= thirty_days_ago
    ).all()
    
    attendance_summary = []
    # group by subject
    subjects_tracked = {}
    for att in attendance_records:
        sub_id = att.subject_id if profile.institution_type == "school" else att.college_subject_id
        if not sub_id:
            continue
        if sub_id not in subjects_tracked:
            subjects_tracked[sub_id] = {"total": 0, "present": 0}
        subjects_tracked[sub_id]["total"] += 1
        if att.status.lower() in ["present", "late", "half_day"]:
            subjects_tracked[sub_id]["present"] += 1
            
    for sub_id, counts in subjects_tracked.items():
        name = ""
        if profile.institution_type == "school":
            s_obj = db.query(models.EduSubject).filter(models.EduSubject.id == sub_id).first()
            name = s_obj.subject_name if s_obj else ""
        else:
            s_obj = db.query(models.EduCollegeSubject).filter(models.EduCollegeSubject.id == sub_id).first()
            name = s_obj.subject_name if s_obj else ""
        attendance_summary.append({
            "subject_id": sub_id,
            "subject_name": name,
            "total_classes": counts["total"],
            "present_classes": counts["present"],
            "percentage": round(counts["present"] / counts["total"] * 100.0, 1)
        })
        
    # 2. Exam Results
    exam_results = db.query(models.EduExamResult).filter(models.EduExamResult.student_id == student_id).all()
    results_list = []
    for r in exam_results:
        results_list.append({
            "exam_id": r.exam_id,
            "exam_name": r.exam.exam_name if r.exam else "",
            "subject_name": (r.exam.subject.subject_name if r.exam.subject else r.exam.college_subject.subject_name) if (r.exam and (r.exam.subject or r.exam.college_subject)) else "",
            "marks_obtained": r.marks_obtained,
            "total_marks": r.exam.total_marks if r.exam else 0.0,
            "grade": r.grade,
            "is_absent": r.is_absent,
            "remarks": r.remarks
        })
        
    # 3. Fee Records
    fees = db.query(models.EduFeeRecord).filter(models.EduFeeRecord.student_id == student_id).all()
    fees_list = []
    for f in fees:
        fees_list.append({
            "id": f.id,
            "entity_code": f.entity_code,
            "fee_type": f.fee_type,
            "amount": f.amount,
            "due_date": f.due_date.isoformat() if f.due_date else None,
            "paid_date": f.paid_date.isoformat() if f.paid_date else None,
            "payment_method": f.payment_method,
            "status": f.status,
            "notes": f.notes,
            "academic_period": f.academic_period
        })
        
    # 4. Class Timetable
    timetable_list = []
    if profile.institution_type == "school" and student.class_id:
        slots = db.query(models.EduTimetable).filter(
            models.EduTimetable.class_id == student.class_id,
            models.EduTimetable.is_active == True
        ).all()
        for sl in slots:
            timetable_list.append({
                "day_of_week": sl.day_of_week,
                "start_time": sl.start_time.strftime("%H:%M"),
                "end_time": sl.end_time.strftime("%H:%M"),
                "subject_name": sl.subject.subject_name if sl.subject else "",
                "room_number": sl.room_number,
                "teacher_name": sl.teacher.name if sl.teacher else ""
            })
    elif profile.institution_type == "college" and student.semester_id:
        slots = db.query(models.EduTimetable).filter(
            models.EduTimetable.semester_id == student.semester_id,
            models.EduTimetable.is_active == True
        ).all()
        for sl in slots:
            timetable_list.append({
                "day_of_week": sl.day_of_week,
                "start_time": sl.start_time.strftime("%H:%M"),
                "end_time": sl.end_time.strftime("%H:%M"),
                "subject_name": sl.college_subject.subject_name if sl.college_subject else "",
                "room_number": sl.room_number,
                "teacher_name": sl.teacher.name if sl.teacher else ""
            })
            
    return {
        "student": {
            "id": student.id,
            "entity_code": student.entity_code,
            "full_name": student.full_name,
            "date_of_birth": student.date_of_birth.isoformat() if student.date_of_birth else None,
            "gender": student.gender,
            "roll_number": student.roll_number,
            "admission_date": student.admission_date.isoformat() if student.admission_date else None,
            "blood_group": student.blood_group,
            "photo_url": student.photo_url,
            "guardian_name": student.guardian_name,
            "guardian_phone": student.guardian_phone,
            "guardian_email": student.guardian_email,
            "address": student.address,
            "class_name": student.class_obj.class_name if student.class_obj else None,
            "semester_name": student.semester.semester_name if student.semester else None
        },
        "attendance_summary": attendance_summary,
        "exam_results": results_list,
        "fee_records": fees_list,
        "timetable": timetable_list
    }

# ─────────────────────────────────────────────────────────────────────────────
# ATTENDANCE ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/edu/attendance/today")
def get_attendance_today(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    emp = current_user.employee
    if not emp:
        raise HTTPException(status_code=404, detail="Employee record not found")
        
    is_teacher = check_is_teacher(emp.id, company.id, db)
    if not is_teacher:
        raise HTTPException(status_code=403, detail="Only teachers can view today's subject attendance status")
        
    tz_str = company.timezone or "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    results = []
    if profile.institution_type == "school":
        assignments = db.query(models.EduSubjectTeacher).filter(
            models.EduSubjectTeacher.company_id == company.id,
            models.EduSubjectTeacher.employee_id == emp.id
        ).all()
        for sa in assignments:
            subj = sa.subject
            if not subj or not subj.is_active:
                continue
            total_students = db.query(models.EduStudent).filter(
                models.EduStudent.class_id == subj.class_id,
                models.EduStudent.is_active == True
            ).count()
            marked_count = db.query(models.EduAttendance).filter(
                models.EduAttendance.subject_id == sa.subject_id,
                models.EduAttendance.attendance_date == today
            ).count()
            results.append({
                "subject_id": subj.id,
                "subject_name": subj.subject_name,
                "class_name": subj.class_obj.class_name if subj.class_obj else "",
                "total_students": total_students,
                "marked_count": marked_count,
                "not_marked_count": max(0, total_students - marked_count),
                "institution_type": "school"
            })
    else:
        assignments = db.query(models.EduCollegeSubjectTeacher).filter(
            models.EduCollegeSubjectTeacher.company_id == company.id,
            models.EduCollegeSubjectTeacher.employee_id == emp.id
        ).all()
        for ca in assignments:
            subj = ca.subject
            if not subj or not subj.is_active:
                continue
            total_students = db.query(models.EduStudent).filter(
                models.EduStudent.semester_id == subj.semester_id,
                models.EduStudent.is_active == True
            ).count()
            marked_count = db.query(models.EduAttendance).filter(
                models.EduAttendance.college_subject_id == ca.subject_id,
                models.EduAttendance.attendance_date == today
            ).count()
            results.append({
                "college_subject_id": subj.id,
                "subject_name": subj.subject_name,
                "semester_name": subj.semester.semester_name if subj.semester else "",
                "total_students": total_students,
                "marked_count": marked_count,
                "not_marked_count": max(0, total_students - marked_count),
                "institution_type": "college"
            })
            
    return results

@router.post("/api/edu/attendance/mark")
def mark_attendance(
    body: MarkAttendanceRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    emp = current_user.employee
    if not emp or not check_is_teacher(emp.id, company.id, db):
        raise HTTPException(status_code=403, detail="Only teachers can record attendance")
        
    tz_str = company.timezone or "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    att_date = body.attendance_date or today
    if att_date > today:
        raise HTTPException(status_code=400, detail="Cannot mark attendance for a future date")
        
    # Validate assignment
    is_assigned = False
    if profile.institution_type == "school" and body.subject_id:
        is_assigned = db.query(models.EduSubjectTeacher).filter(
            models.EduSubjectTeacher.company_id == company.id,
            models.EduSubjectTeacher.employee_id == emp.id,
            models.EduSubjectTeacher.subject_id == body.subject_id
        ).first() is not None
    elif profile.institution_type == "college" and body.college_subject_id:
        is_assigned = db.query(models.EduCollegeSubjectTeacher).filter(
            models.EduCollegeSubjectTeacher.company_id == company.id,
            models.EduCollegeSubjectTeacher.employee_id == emp.id,
            models.EduCollegeSubjectTeacher.subject_id == body.college_subject_id
        ).first() is not None
        
    if not is_assigned:
        raise HTTPException(status_code=403, detail="You are not assigned to this class subject")
        
    marked = 0
    updated = 0
    failed = 0
    
    for record in body.records:
        if record.status.lower() not in ["present", "absent", "late", "half_day"]:
            failed += 1
            continue
            
        student = db.query(models.EduStudent).filter(
            models.EduStudent.id == record.student_id,
            models.EduStudent.company_id == company.id
        ).first()
        if not student:
            failed += 1
            continue
            
        # Upsert
        existing = db.query(models.EduAttendance).filter(
            models.EduAttendance.company_id == company.id,
            models.EduAttendance.student_id == record.student_id,
            models.EduAttendance.subject_id == body.subject_id if profile.institution_type == "school" else True,
            models.EduAttendance.college_subject_id == body.college_subject_id if profile.institution_type == "college" else True,
            models.EduAttendance.attendance_date == att_date
        ).first()
        
        if existing:
            existing.status = record.status
            existing.remarks = record.remarks
            existing.marked_by = current_user.id
            updated += 1
        else:
            new_att = models.EduAttendance(
                company_id=company.id,
                student_id=record.student_id,
                subject_id=body.subject_id if profile.institution_type == "school" else None,
                college_subject_id=body.college_subject_id if profile.institution_type == "college" else None,
                marked_by=current_user.id,
                attendance_date=att_date,
                status=record.status,
                remarks=record.remarks
            )
            db.add(new_att)
            marked += 1
            
    db.commit()
    return {"marked": marked, "updated": updated, "failed": failed}

@router.get("/api/edu/attendance/report")
def get_attendance_report(
    subject_id: Optional[int] = None,
    college_subject_id: Optional[int] = None,
    class_id: Optional[int] = None,
    semester_id: Optional[int] = None,
    start_date: Optional[datetime.date] = None,
    end_date: Optional[datetime.date] = None,
    student_id: Optional[int] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    query = db.query(models.EduAttendance).filter(models.EduAttendance.company_id == company.id)
    
    if student_id:
        query = query.filter(models.EduAttendance.student_id == student_id)
    if subject_id:
        query = query.filter(models.EduAttendance.subject_id == subject_id)
    if college_subject_id:
        query = query.filter(models.EduAttendance.college_subject_id == college_subject_id)
    if start_date:
        query = query.filter(models.EduAttendance.attendance_date >= start_date)
    if end_date:
        query = query.filter(models.EduAttendance.attendance_date <= end_date)
        
    records = query.all()
    
    # Group by student
    student_stats = {}
    
    # Filter students in class/semester
    student_query = db.query(models.EduStudent).filter(models.EduStudent.company_id == company.id)
    if class_id:
        student_query = student_query.filter(models.EduStudent.class_id == class_id)
    if semester_id:
        student_query = student_query.filter(models.EduStudent.semester_id == semester_id)
    if student_id:
        student_query = student_query.filter(models.EduStudent.id == student_id)
        
    active_students = student_query.all()
    for s in active_students:
        student_stats[s.id] = {
            "student_id": s.id,
            "roll_number": s.roll_number,
            "full_name": s.full_name,
            "attendance_days": 0,
            "present": 0,
            "absent": 0,
            "late": 0,
            "half_day": 0,
            "percentage": 100.0
        }
        
    for r in records:
        if r.student_id not in student_stats:
            continue
        stats = student_stats[r.student_id]
        stats["attendance_days"] += 1
        status = r.status.lower()
        if status == "present":
            stats["present"] += 1
        elif status == "absent":
            stats["absent"] += 1
        elif status == "late":
            stats["late"] += 1
        elif status == "half_day":
            stats["half_day"] += 1
            
    # Calculate percentages
    overall_total = 0
    overall_present = 0
    
    results = []
    for s_id, stats in student_stats.items():
        total = stats["attendance_days"]
        present = stats["present"] + stats["late"] + stats["half_day"]
        stats["percentage"] = round(present / total * 100.0, 1) if total > 0 else 100.0
        results.append(stats)
        
        overall_total += total
        overall_present += present
        
    overall_percentage = (overall_present / overall_total * 100.0) if overall_total > 0 else 100.0
    
    return {
        "overall_percentage": round(overall_percentage, 1),
        "students": results
    }

@router.get("/api/edu/attendance/my-subjects-today")
def get_my_subjects_today(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    emp = current_user.employee
    if not emp:
        raise HTTPException(status_code=404, detail="Employee record not found")
        
    is_teacher = check_is_teacher(emp.id, company.id, db)
    if not is_teacher:
        raise HTTPException(status_code=403, detail="Only teachers can access assigned subject classes")
        
    tz_str = company.timezone or "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    results = []
    if profile.institution_type == "school":
        assignments = db.query(models.EduSubjectTeacher).filter(
            models.EduSubjectTeacher.company_id == company.id,
            models.EduSubjectTeacher.employee_id == emp.id
        ).all()
        for sa in assignments:
            subj = sa.subject
            if not subj or not subj.is_active:
                continue
            student_count = db.query(models.EduStudent).filter(
                models.EduStudent.class_id == subj.class_id,
                models.EduStudent.is_active == True
            ).count()
            marked = db.query(models.EduAttendance).filter(
                models.EduAttendance.subject_id == sa.subject_id,
                models.EduAttendance.attendance_date == today
            ).first() is not None
            results.append({
                "subject_id": subj.id,
                "subject_name": subj.subject_name,
                "class_name": subj.class_obj.class_name if subj.class_obj else "",
                "attendance_marked": marked,
                "student_count": student_count,
                "institution_type": "school"
            })
    else:
        assignments = db.query(models.EduCollegeSubjectTeacher).filter(
            models.EduCollegeSubjectTeacher.company_id == company.id,
            models.EduCollegeSubjectTeacher.employee_id == emp.id
        ).all()
        for ca in assignments:
            subj = ca.subject
            if not subj or not subj.is_active:
                continue
            student_count = db.query(models.EduStudent).filter(
                models.EduStudent.semester_id == subj.semester_id,
                models.EduStudent.is_active == True
            ).count()
            marked = db.query(models.EduAttendance).filter(
                models.EduAttendance.college_subject_id == ca.subject_id,
                models.EduAttendance.attendance_date == today
            ).first() is not None
            results.append({
                "college_subject_id": subj.id,
                "subject_name": subj.subject_name,
                "semester_name": subj.semester.semester_name if subj.semester else "",
                "attendance_marked": marked,
                "student_count": student_count,
                "institution_type": "college"
            })
            
    return results

# ─────────────────────────────────────────────────────────────────────────────
# EXAM ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/edu/exams")
def get_exams(
    subject_id: Optional[int] = None,
    class_id: Optional[int] = None,
    semester_id: Optional[int] = None,
    status: Optional[str] = None,
    upcoming_only: bool = False,
    limit: Optional[int] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    query = db.query(models.EduExam).filter(models.EduExam.company_id == company.id)
    
    if subject_id:
        query = query.filter(models.EduExam.subject_id == subject_id)
    if class_id:
        query = query.filter(models.EduExam.class_id == class_id)
    if semester_id:
        query = query.filter(models.EduExam.semester_id == semester_id)
    if status:
        query = query.filter(models.EduExam.status == status)
    if upcoming_only:
        tz_str = company.timezone or "Asia/Kolkata"
        today = get_company_today(tz_str)
        query = query.filter(models.EduExam.exam_date >= today, models.EduExam.status == "scheduled")
        
    query = query.order_by(models.EduExam.exam_date.asc())
    if limit:
        query = query.limit(limit)
        
    exams = query.all()
    
    results = []
    for ex in exams:
        results.append({
            "id": ex.id,
            "entity_code": ex.entity_code,
            "exam_name": ex.exam_name,
            "exam_type": ex.exam_type,
            "subject_name": (ex.subject.subject_name if ex.subject else ex.college_subject.subject_name) if (ex.subject or ex.college_subject) else "",
            "class_name": ex.class_obj.class_name if ex.class_obj else None,
            "semester_name": ex.semester.semester_name if ex.semester else None,
            "exam_date": ex.exam_date.isoformat(),
            "start_time": ex.start_time.strftime("%H:%M") if ex.start_time else None,
            "duration_minutes": ex.duration_minutes,
            "total_marks": ex.total_marks,
            "passing_marks": ex.passing_marks,
            "conducted_by_name": ex.examiner.name if ex.examiner else "",
            "status": ex.status
        })
    return results

@router.post("/api/edu/exams")
def create_exam(
    body: ExamCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    emp = current_user.employee
    if profile.institution_type == "college":
        if not body.semester_id:
            raise HTTPException(status_code=400, detail="Semester ID is required to schedule a college exam")
        verify_hod_access_by_sem(body.semester_id, current_user, db)
    else:
        if not emp or not check_is_teacher(emp.id, company.id, db):
            raise HTTPException(status_code=403, detail="Only teachers can schedule exams")
        
    entity_code = generate_exam_code(company.id, db)
    
    new_exam = models.EduExam(
        entity_code=entity_code,
        company_id=company.id,
        exam_name=body.exam_name,
        exam_type=body.exam_type,
        subject_id=body.subject_id,
        college_subject_id=body.college_subject_id,
        class_id=body.class_id,
        semester_id=body.semester_id,
        exam_date=body.exam_date,
        start_time=body.start_time,
        duration_minutes=body.duration_minutes,
        total_marks=body.total_marks,
        passing_marks=body.passing_marks,
        conducted_by=current_user.id,
        instructions=body.instructions,
        status="scheduled"
    )
    
    db.add(new_exam)
    db.commit()
    db.refresh(new_exam)
    return new_exam

@router.patch("/api/edu/exams/{exam_id}")
def update_exam(
    exam_id: int,
    body: ExamUpdate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    exam = db.query(models.EduExam).filter(
        models.EduExam.id == exam_id,
        models.EduExam.company_id == company.id
    ).first()
    
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
        
    if profile.institution_type == "college":
        if exam.semester_id:
            verify_hod_access_by_sem(exam.semester_id, current_user, db)
        if body.semester_id:
            verify_hod_access_by_sem(body.semester_id, current_user, db)
    else:
        if exam.conducted_by != current_user.id:
            raise HTTPException(status_code=403, detail="Only the teacher who created this exam can modify it")
        
    if exam.status == "completed":
        raise HTTPException(status_code=400, detail="Cannot modify a completed exam")
        
    for key, val in body.model_dump(exclude_unset=True).items():
        setattr(exam, key, val)
        
    exam.updated_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(exam)
    return exam

@router.delete("/api/edu/exams/{exam_id}")
def delete_exam(
    exam_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    exam = db.query(models.EduExam).filter(
        models.EduExam.id == exam_id,
        models.EduExam.company_id == company.id
    ).first()
    
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
        
    if profile.institution_type == "college" and exam.semester_id:
        verify_hod_access_by_sem(exam.semester_id, current_user, db)
    elif exam.conducted_by != current_user.id:
        raise HTTPException(status_code=403, detail="Only the teacher who created this exam can delete it")
        
    if exam.status != "scheduled":
        raise HTTPException(status_code=400, detail="Only scheduled exams can be deleted")
        
    has_results = db.query(models.EduExamResult).filter(models.EduExamResult.exam_id == exam_id).first() is not None
    if has_results:
        raise HTTPException(status_code=400, detail="Cannot delete exam that has recorded student results")
        
    db.delete(exam)
    db.commit()
    return {"message": "Exam deleted successfully"}

@router.post("/api/edu/exams/{exam_id}/results")
def record_exam_results(
    exam_id: int,
    body: RecordExamResultsRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    exam = db.query(models.EduExam).filter(
        models.EduExam.id == exam_id,
        models.EduExam.company_id == company.id
    ).first()
    
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
        
    is_allowed = False
    if current_user.role in ["Admin", "SuperAdmin"]:
        is_allowed = True
    elif exam.conducted_by == current_user.id:
        is_allowed = True
    elif profile.institution_type == "college" and exam.college_subject_id:
        emp = current_user.employee
        if emp:
            is_assigned = db.query(models.EduCollegeSubjectTeacher).filter(
                models.EduCollegeSubjectTeacher.subject_id == exam.college_subject_id,
                models.EduCollegeSubjectTeacher.employee_id == emp.id,
                models.EduCollegeSubjectTeacher.company_id == company.id
            ).first() is not None
            if is_assigned:
                is_allowed = True
    elif profile.institution_type == "school" and exam.subject_id:
        emp = current_user.employee
        if emp:
            is_assigned = db.query(models.EduSubjectTeacher).filter(
                models.EduSubjectTeacher.subject_id == exam.subject_id,
                models.EduSubjectTeacher.employee_id == emp.id,
                models.EduSubjectTeacher.company_id == company.id
            ).first() is not None
            if is_assigned:
                is_allowed = True

    if not is_allowed:
        raise HTTPException(status_code=403, detail="Only the examiner or assigned subject teacher can enter results")
        
    entered_at = datetime.datetime.utcnow()
    
    recorded_count = 0
    
    for entry in body.results:
        student = db.query(models.EduStudent).filter(
            models.EduStudent.id == entry.student_id,
            models.EduStudent.company_id == company.id
        ).first()
        if not student:
            continue
            
        marks = entry.marks_obtained
        
        # Calculate grade
        if entry.is_absent:
            grade = "AB"
            marks = 0.0
        else:
            if marks is None or marks < 0 or marks > exam.total_marks:
                continue
            ratio = (marks / exam.total_marks) if exam.total_marks > 0 else 0.0
            if ratio >= 0.9:
                grade = "A+"
            elif ratio >= 0.8:
                grade = "A"
            elif ratio >= 0.7:
                grade = "B"
            elif ratio >= 0.6:
                grade = "C"
            elif ratio >= 0.5:
                grade = "D"
            else:
                grade = "F"
                
        # Upsert
        existing = db.query(models.EduExamResult).filter(
            models.EduExamResult.exam_id == exam_id,
            models.EduExamResult.student_id == entry.student_id
        ).first()
        
        if existing:
            existing.marks_obtained = marks
            existing.grade = grade
            existing.remarks = entry.remarks
            existing.is_absent = entry.is_absent
            existing.entered_by = current_user.id
            existing.entered_at = entered_at
        else:
            new_res = models.EduExamResult(
                company_id=company.id,
                exam_id=exam_id,
                student_id=entry.student_id,
                marks_obtained=marks,
                grade=grade,
                remarks=entry.remarks,
                is_absent=entry.is_absent,
                entered_by=current_user.id,
                entered_at=entered_at
            )
            db.add(new_res)
            
        recorded_count += 1
        
    # Auto-complete status
    total_class_students = 0
    if profile.institution_type == "school" and exam.class_id:
        total_class_students = db.query(models.EduStudent).filter(
            models.EduStudent.class_id == exam.class_id,
            models.EduStudent.is_active == True
        ).count()
    elif profile.institution_type == "college" and exam.semester_id:
        total_class_students = db.query(models.EduStudent).filter(
            models.EduStudent.semester_id == exam.semester_id,
            models.EduStudent.is_active == True
        ).count()
        
    total_entered = db.query(models.EduExamResult).filter(models.EduExamResult.exam_id == exam_id).count()
    
    # Update exam status if all students have entered records
    if total_entered >= total_class_students and total_class_students > 0:
        exam.status = "completed"
    else:
        exam.status = "ongoing"
        
    db.commit()
    return {"message": "Exam results updated successfully", "count": recorded_count}

@router.get("/api/edu/exams/{exam_id}/results")
def get_exam_results(
    exam_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    exam = db.query(models.EduExam).filter(
        models.EduExam.id == exam_id,
        models.EduExam.company_id == company.id
    ).first()
    
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
        
    results = db.query(models.EduExamResult).filter(models.EduExamResult.exam_id == exam_id).all()
    
    output = []
    for r in results:
        percentage = (r.marks_obtained / exam.total_marks * 100.0) if (exam.total_marks > 0 and r.marks_obtained is not None) else 0.0
        output.append({
            "student_id": r.student_id,
            "student_name": r.student.full_name if r.student else "",
            "roll_number": r.student.roll_number if r.student else "",
            "marks_obtained": r.marks_obtained,
            "grade": r.grade,
            "percentage": round(percentage, 1),
            "is_absent": r.is_absent,
            "remarks": r.remarks
        })
    return output

@router.get("/api/edu/exams/{exam_id}/results/summary")
def get_exam_results_summary(
    exam_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    exam = db.query(models.EduExam).filter(
        models.EduExam.id == exam_id,
        models.EduExam.company_id == company.id
    ).first()
    
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
        
    results = db.query(models.EduExamResult).filter(models.EduExamResult.exam_id == exam_id).all()
    
    total_students = 0
    if profile.institution_type == "school" and exam.class_id:
        total_students = db.query(models.EduStudent).filter(
            models.EduStudent.class_id == exam.class_id,
            models.EduStudent.is_active == True
        ).count()
    elif profile.institution_type == "college" and exam.semester_id:
        total_students = db.query(models.EduStudent).filter(
            models.EduStudent.semester_id == exam.semester_id,
            models.EduStudent.is_active == True
        ).count()
        
    appeared = 0
    absent = 0
    highest = 0.0
    lowest = exam.total_marks
    total_marks_sum = 0.0
    pass_count = 0
    fail_count = 0
    
    grade_distribution = {"A+": 0, "A": 0, "B": 0, "C": 0, "D": 0, "F": 0, "AB": 0}
    
    for r in results:
        if r.is_absent:
            absent += 1
            grade_distribution["AB"] += 1
        else:
            appeared += 1
            marks = r.marks_obtained or 0.0
            total_marks_sum += marks
            if marks > highest:
                highest = marks
            if marks < lowest:
                lowest = marks
                
            if marks >= exam.passing_marks:
                pass_count += 1
            else:
                fail_count += 1
                
            if r.grade in grade_distribution:
                grade_distribution[r.grade] += 1
                
    average_marks = (total_marks_sum / appeared) if appeared > 0 else 0.0
    pass_percentage = (pass_count / appeared * 100.0) if appeared > 0 else 0.0
    
    return {
        "total_students": total_students,
        "appeared": appeared,
        "absent": absent,
        "highest_marks": highest,
        "lowest_marks": lowest if appeared > 0 else 0.0,
        "average_marks": round(average_marks, 1),
        "pass_count": pass_count,
        "fail_count": fail_count,
        "pass_percentage": round(pass_percentage, 1),
        "grade_distribution": grade_distribution
    }

# ─────────────────────────────────────────────────────────────────────────────
# FEE MANAGEMENT ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/edu/fees")
def get_fees(
    student_id: Optional[int] = None,
    status: Optional[str] = None,
    fee_type: Optional[str] = None,
    academic_period: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    query = db.query(models.EduFeeRecord).filter(models.EduFeeRecord.company_id == company.id)
    
    if student_id:
        query = query.filter(models.EduFeeRecord.student_id == student_id)
    if status:
        query = query.filter(models.EduFeeRecord.status == status)
    if fee_type:
        query = query.filter(models.EduFeeRecord.fee_type == fee_type)
    if academic_period:
        query = query.filter(models.EduFeeRecord.academic_period == academic_period)
        
    records = query.order_by(models.EduFeeRecord.due_date.asc()).all()
    
    results = []
    for f in records:
        results.append({
            "id": f.id,
            "entity_code": f.entity_code,
            "student_id": f.student_id,
            "student_name": f.student.full_name if f.student else "",
            "student_code": f.student.entity_code if f.student else "",
            "fee_type": f.fee_type,
            "amount": f.amount,
            "due_date": f.due_date.isoformat() if f.due_date else None,
            "paid_date": f.paid_date.isoformat() if f.paid_date else None,
            "payment_method": f.payment_method,
            "status": f.status,
            "academic_period": f.academic_period,
            "collected_by_name": f.collector.name if f.collector else None,
            "notes": f.notes
        })
    return results

@router.post("/api/edu/fees")
def record_fees(
    body: FeeRecordCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    student = db.query(models.EduStudent).filter(
        models.EduStudent.id == body.student_id,
        models.EduStudent.company_id == company.id
    ).first()
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    entity_code = generate_fee_code(company.id, db)
    
    new_fee = models.EduFeeRecord(
        entity_code=entity_code,
        company_id=company.id,
        student_id=body.student_id,
        fee_type=body.fee_type,
        amount=body.amount,
        due_date=body.due_date,
        status="pending",
        academic_period=body.academic_period,
        notes=body.notes
    )
    
    db.add(new_fee)
    db.commit()
    db.refresh(new_fee)
    return new_fee

@router.patch("/api/edu/fees/{fee_id}/collect")
def collect_payment(
    fee_id: int,
    body: CollectFeeRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    fee = db.query(models.EduFeeRecord).filter(
        models.EduFeeRecord.id == fee_id,
        models.EduFeeRecord.company_id == company.id
    ).first()
    
    if not fee:
        raise HTTPException(status_code=404, detail="Fee record not found")
        
    fee.paid_date = body.paid_date
    fee.payment_method = body.payment_method
    fee.notes = f"{fee.notes or ''}\nCollected payment details: {body.notes or ''}".strip()
    fee.status = "paid"
    fee.collected_by = current_user.id
    
    db.commit()
    db.refresh(fee)
    return fee

@router.get("/api/edu/fees/summary")
def get_fees_summary(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    tz_str = company.timezone or "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    expected = db.query(func.sum(models.EduFeeRecord.amount)).filter(
        models.EduFeeRecord.company_id == company.id
    ).scalar() or 0.0
    
    collected = db.query(func.sum(models.EduFeeRecord.amount)).filter(
        models.EduFeeRecord.company_id == company.id,
        models.EduFeeRecord.status == "paid"
    ).scalar() or 0.0
    
    pending = db.query(func.sum(models.EduFeeRecord.amount)).filter(
        models.EduFeeRecord.company_id == company.id,
        models.EduFeeRecord.status.in_(["pending", "overdue"])
    ).scalar() or 0.0
    
    overdue_count = db.query(models.EduFeeRecord).filter(
        models.EduFeeRecord.company_id == company.id,
        models.EduFeeRecord.status == "pending",
        models.EduFeeRecord.due_date < today
    ).count()
    
    # Mark overdue statuses
    if overdue_count > 0:
        db.query(models.EduFeeRecord).filter(
            models.EduFeeRecord.company_id == company.id,
            models.EduFeeRecord.status == "pending",
            models.EduFeeRecord.due_date < today
        ).update({"status": "overdue"})
        db.commit()
        
    # Group by fee type
    breakdown = db.query(models.EduFeeRecord.fee_type, func.sum(models.EduFeeRecord.amount)).filter(
        models.EduFeeRecord.company_id == company.id,
        models.EduFeeRecord.status == "paid"
    ).group_by(models.EduFeeRecord.fee_type).all()
    
    collection_by_type = {item[0]: float(item[1] or 0) for item in breakdown}
    
    return {
        "total_expected": float(expected),
        "total_collected": float(collected),
        "total_pending": float(pending),
        "overdue_count": overdue_count,
        "collection_by_type": collection_by_type
    }

@router.get("/api/edu/fees/student/{student_id}")
def get_student_fees(
    student_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    student = db.query(models.EduStudent).filter(
        models.EduStudent.id == student_id,
        models.EduStudent.company_id == company.id
    ).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    records = db.query(models.EduFeeRecord).filter(
        models.EduFeeRecord.student_id == student_id
    ).order_by(models.EduFeeRecord.academic_period.asc(), models.EduFeeRecord.due_date.asc()).all()
    
    grouped = {}
    for f in records:
        period = f.academic_period or "General"
        if period not in grouped:
            grouped[period] = []
        grouped[period].append({
            "id": f.id,
            "entity_code": f.entity_code,
            "fee_type": f.fee_type,
            "amount": f.amount,
            "due_date": f.due_date.isoformat() if f.due_date else None,
            "paid_date": f.paid_date.isoformat() if f.paid_date else None,
            "payment_method": f.payment_method,
            "status": f.status,
            "notes": f.notes
        })
        
    output = []
    for period, items in grouped.items():
        total_period = sum(item["amount"] for item in items)
        paid_period = sum(item["amount"] for item in items if item["status"] == "paid")
        output.append({
            "academic_period": period,
            "total_amount": total_period,
            "paid_amount": paid_period,
            "records": items
        })
    return output

# ─────────────────────────────────────────────────────────────────────────────
# TIMETABLE ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/edu/timetable/my-schedule")
def get_my_schedule(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    emp = current_user.employee
    if not emp:
        raise HTTPException(status_code=404, detail="Employee record not found")
        
    slots = db.query(models.EduTimetable).filter(
        models.EduTimetable.company_id == company.id,
        models.EduTimetable.teacher_id == emp.id,
        models.EduTimetable.is_active == True
    ).order_by(models.EduTimetable.start_time.asc()).all()
    
    # group by day_of_week
    days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
    schedule = {day: [] for day in days}
    
    for s in slots:
        day = s.day_of_week.lower()
        if day in schedule:
            schedule[day].append({
                "id": s.id,
                "start_time": s.start_time.strftime("%H:%M"),
                "end_time": s.end_time.strftime("%H:%M"),
                "subject_name": (s.subject.subject_name if s.subject else s.college_subject.subject_name) if (s.subject or s.college_subject) else "",
                "class_name": s.class_obj.class_name if s.class_obj else None,
                "semester_name": s.semester.semester_name if s.semester else None,
                "room_number": s.room_number,
                "academic_year": s.academic_year
            })
            
    return schedule

@router.get("/api/edu/timetable/class/{class_id}")
def get_class_timetable(
    class_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    slots = db.query(models.EduTimetable).filter(
        models.EduTimetable.company_id == company.id,
        models.EduTimetable.class_id == class_id,
        models.EduTimetable.is_active == True
    ).order_by(models.EduTimetable.start_time.asc()).all()
    
    days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
    schedule = {day: [] for day in days}
    for s in slots:
        day = s.day_of_week.lower()
        if day in schedule:
            schedule[day].append({
                "id": s.id,
                "start_time": s.start_time.strftime("%H:%M"),
                "end_time": s.end_time.strftime("%H:%M"),
                "subject_name": s.subject.subject_name if s.subject else "",
                "room_number": s.room_number,
                "teacher_name": s.teacher.name if s.teacher else ""
            })
    return schedule

@router.get("/api/edu/timetable/semester/{semester_id}")
def get_semester_timetable(
    semester_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    
    slots = db.query(models.EduTimetable).filter(
        models.EduTimetable.company_id == company.id,
        models.EduTimetable.semester_id == semester_id,
        models.EduTimetable.is_active == True
    ).order_by(models.EduTimetable.start_time.asc()).all()
    
    days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
    schedule = {day: [] for day in days}
    for s in slots:
        day = s.day_of_week.lower()
        if day in schedule:
            schedule[day].append({
                "id": s.id,
                "start_time": s.start_time.strftime("%H:%M"),
                "end_time": s.end_time.strftime("%H:%M"),
                "subject_name": s.college_subject.subject_name if s.college_subject else "",
                "room_number": s.room_number,
                "teacher_name": s.teacher.name if s.teacher else ""
            })
    return schedule

@router.post("/api/edu/timetable")
def configure_timetable(
    body: TimetableCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    company, profile = verify_edu_company(current_user, db)
    if current_user.role not in ["Admin", "SuperAdmin"]:
        if profile.institution_type == "college" and body.semester_id:
            verify_hod_access_by_sem(body.semester_id, current_user, db)
        else:
            raise HTTPException(status_code=403, detail="Only administrators can configure class timetables")
        
    day = body.day_of_week.lower()
    if day not in ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]:
        raise HTTPException(status_code=400, detail="Invalid day of week")
        
    if body.start_time >= body.end_time:
        raise HTTPException(status_code=400, detail="Start time must be before end time")
        
    # Check teacher overlap
    teacher_overlap = db.query(models.EduTimetable).filter(
        models.EduTimetable.company_id == company.id,
        models.EduTimetable.teacher_id == body.teacher_id,
        models.EduTimetable.day_of_week == day,
        models.EduTimetable.is_active == True,
        and_(
            models.EduTimetable.start_time < body.end_time,
            models.EduTimetable.end_time > body.start_time
        )
    ).first()
    
    if teacher_overlap:
        raise HTTPException(
            status_code=400,
            detail=f"Time conflict: Teacher is already scheduled from {teacher_overlap.start_time.strftime('%H:%M')} to {teacher_overlap.end_time.strftime('%H:%M')} on {day.capitalize()}"
        )
        
    # Check class/semester overlap
    if body.class_id:
        class_overlap = db.query(models.EduTimetable).filter(
            models.EduTimetable.company_id == company.id,
            models.EduTimetable.class_id == body.class_id,
            models.EduTimetable.day_of_week == day,
            models.EduTimetable.is_active == True,
            and_(
                models.EduTimetable.start_time < body.end_time,
                models.EduTimetable.end_time > body.start_time
            )
        ).first()
        if class_overlap:
            raise HTTPException(
                status_code=400,
                detail=f"Time conflict: Class already has a subject scheduled at this time on {day.capitalize()}"
            )
    elif body.semester_id:
        sem_overlap = db.query(models.EduTimetable).filter(
            models.EduTimetable.company_id == company.id,
            models.EduTimetable.semester_id == body.semester_id,
            models.EduTimetable.day_of_week == day,
            models.EduTimetable.is_active == True,
            and_(
                models.EduTimetable.start_time < body.end_time,
                models.EduTimetable.end_time > body.start_time
            )
        ).first()
        if sem_overlap:
            raise HTTPException(
                status_code=400,
                detail=f"Time conflict: Semester already has a subject scheduled at this time on {day.capitalize()}"
            )
            
    # Check room overlap
    if body.room_number:
        room_overlap = db.query(models.EduTimetable).filter(
            models.EduTimetable.company_id == company.id,
            models.EduTimetable.room_number == body.room_number,
            models.EduTimetable.day_of_week == day,
            models.EduTimetable.is_active == True,
            and_(
                models.EduTimetable.start_time < body.end_time,
                models.EduTimetable.end_time > body.start_time
            )
        ).first()
        if room_overlap:
            raise HTTPException(
                status_code=400,
                detail=f"Time conflict: Room {body.room_number} is already booked at this time on {day.capitalize()}"
            )
            
    new_slot = models.EduTimetable(
        company_id=company.id,
        class_id=body.class_id,
        semester_id=body.semester_id,
        subject_id=body.subject_id,
        college_subject_id=body.college_subject_id,
        teacher_id=body.teacher_id,
        day_of_week=day,
        start_time=body.start_time,
        end_time=body.end_time,
        room_number=body.room_number,
        academic_year=body.academic_year,
        is_active=True
    )
    
    db.add(new_slot)
    db.commit()
    db.refresh(new_slot)
    return new_slot
