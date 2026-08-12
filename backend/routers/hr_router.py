"""
HR Management Router — Module 2
Endpoints for: Departments, Employees, Attendance, Leaves
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
import datetime
import auth

from database import get_db
import models
import schemas
from auth import get_current_user, require_roles, require_permission, require_module, require_any_permission
from routers.notification_router import create_notification
from timezone_utils import get_company_now, get_company_today
from odoo_client import odoo_client
from sync_utils import sync_odoo_employees, sync_odoo_attendance

router = APIRouter(
    prefix="/api/hr", 
    tags=["hr"],
    dependencies=[Depends(require_module("hr"))]
)

# ─────────────────────────────────────────────────────────────────────────────
# DEPARTMENTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/departments", response_model=List[schemas.DepartmentResponse])
def list_departments(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """List all departments."""
    # Sync edu_departments to departments for Education companies
    company = db.query(models.Company).filter(models.Company.id == current_user.company_id).first()
    if company and company.industry == "Education":
        edu_depts = db.query(models.EduDepartment).filter(
            models.EduDepartment.company_id == current_user.company_id,
            models.EduDepartment.is_active == True
        ).all()
        for ed in edu_depts:
            hr_dept = db.query(models.Department).filter(
                models.Department.company_id == current_user.company_id,
                models.Department.name == ed.department_name
            ).first()
            if not hr_dept:
                hr_dept = models.Department(
                    company_id=current_user.company_id,
                    name=ed.department_name,
                    description=ed.description
                )
                db.add(hr_dept)
                db.commit()

    query = db.query(models.Department)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Department.company_id == current_user.company_id)
    return query.all()


@router.post("/departments", response_model=schemas.DepartmentResponse, status_code=201)
def create_department(
    dept: schemas.DepartmentCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("system.manage_settings")),
):
    """Create a new department. Only Admin or HR can do this."""
    existing = db.query(models.Department).filter(
        models.Department.name == dept.name,
        models.Department.company_id == current_user.company_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Department with this name already exists")
    new_dept = models.Department(**dept.model_dump(), company_id=current_user.company_id)
    db.add(new_dept)
    db.commit()
    db.refresh(new_dept)

    # If it is an Education company with College profile, also create an EduDepartment
    company = db.query(models.Company).filter(models.Company.id == current_user.company_id).first()
    if company and company.industry == "Education":
        profile = db.query(models.EduInstitutionProfile).filter(
            models.EduInstitutionProfile.company_id == current_user.company_id
        ).first()
        if profile and profile.institution_type == "college":
            existing_edu = db.query(models.EduDepartment).filter(
                models.EduDepartment.company_id == current_user.company_id,
                models.EduDepartment.department_name == dept.name
            ).first()
            if not existing_edu:
                from utils.edu_code_generator import generate_dept_code
                entity_code = generate_dept_code(current_user.company_id, db)
                new_edu = models.EduDepartment(
                    entity_code=entity_code,
                    company_id=current_user.company_id,
                    department_name=dept.name,
                    description=dept.description,
                    is_active=True
                )
                db.add(new_edu)
                db.commit()
            elif not existing_edu.is_active:
                existing_edu.is_active = True
                existing_edu.description = dept.description
                db.commit()

    return new_dept


@router.put("/departments/{dept_id}", response_model=schemas.DepartmentResponse)
def update_department(
    dept_id: int,
    dept: schemas.DepartmentUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_permission("system.manage_settings")),
):
    """Update an existing department."""
    db_dept = db.query(models.Department).filter(models.Department.id == dept_id).first()
    if not db_dept:
        raise HTTPException(status_code=404, detail="Department not found")
    
    old_name = db_dept.name
    for field, value in dept.model_dump(exclude_none=True).items():
        setattr(db_dept, field, value)
    db.commit()
    db.refresh(db_dept)

    # Sync to EduDepartment for Education companies
    company = db.query(models.Company).filter(models.Company.id == db_dept.company_id).first()
    if company and company.industry == "Education":
        edu_dept = db.query(models.EduDepartment).filter(
            models.EduDepartment.company_id == db_dept.company_id,
            models.EduDepartment.department_name == old_name
        ).first()
        if edu_dept:
            if dept.name is not None:
                edu_dept.department_name = dept.name
            if dept.description is not None:
                edu_dept.description = dept.description
            db.commit()

    return db_dept


@router.delete("/departments/{dept_id}", status_code=204)
def delete_department(
    dept_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_permission("system.manage_settings")),
):
    """Delete a department (Admin only)."""
    db_dept = db.query(models.Department).filter(models.Department.id == dept_id).first()
    if not db_dept:
        raise HTTPException(status_code=404, detail="Department not found")
    
    company_id = db_dept.company_id
    dept_name = db_dept.name
    
    db.delete(db_dept)
    db.commit()

    # Sync to EduDepartment for Education companies (deactivate it)
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if company and company.industry == "Education":
        edu_dept = db.query(models.EduDepartment).filter(
            models.EduDepartment.company_id == company_id,
            models.EduDepartment.department_name == dept_name
        ).first()
        if edu_dept:
            # Check active semesters before deactivating in EduDepartment
            active_sems = db.query(models.EduSemester).filter(
                models.EduSemester.department_id == edu_dept.id,
                models.EduSemester.is_active == True
            ).first()
            if not active_sems:
                edu_dept.is_active = False
                db.commit()


# ─────────────────────────────────────────────────────────────────────────────
# EMPLOYEES
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/employees", response_model=List[schemas.EmployeeResponse])
def list_employees(
    department_id: Optional[int] = Query(None),
    is_active: Optional[bool] = Query(None),
    search: Optional[str] = Query(None),
    sync: bool = Query(False),
    db: Session = Depends(get_db),
    current_user=Depends(require_any_permission("hr.view_employees", "finance.view_payroll", "finance.manage_payroll")),
):
    """List employees from local Postgres. Sync with Odoo if requested."""
    if sync:
        sync_odoo_employees(db, current_user.company_id)
    
    query = db.query(models.Employee)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Employee.company_id == current_user.company_id)
    
    if department_id is not None:
        query = query.filter(models.Employee.department_id == department_id)
    if is_active is not None:
        query = query.filter(models.Employee.is_active == is_active)
    if search:
        query = query.join(models.User).filter(
            models.User.name.ilike(f"%{search}%")
        )
    return query.all()


@router.get("/employees/{emp_id}", response_model=schemas.EmployeeResponse)
def get_employee(
    emp_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_any_permission("hr.view_employees", "finance.view_payroll", "finance.manage_payroll")),
):
    """Fetch a single employee by ID from local Postgres."""
    emp = db.query(models.Employee).filter(models.Employee.id == emp_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    return emp


@router.post("/employees", response_model=schemas.EmployeeResponse, status_code=201)
def create_employee(
    emp: schemas.EmployeeCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("hr.manage_employees")),
):
    """Add a new employee record to both Odoo and Postgres with auto-generated code."""
    # 0. Handle Employee Code generation if not provided
    if not emp.employee_code:
        # Get the global last employee to ensure code uniqueness across all companies
        last_emp = db.query(models.Employee).order_by(models.Employee.id.desc()).first()
        
        next_id = (last_emp.id + 1) if last_emp else 1
        emp.employee_code = f"EMP{str(next_id).zfill(3)}"

    # Check if code already exists globally (matching the DB constraint)
    existing = db.query(models.Employee).filter(
        models.Employee.employee_code == emp.employee_code
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Employee code '{emp.employee_code}' already exists.")

    try:
        # 1. Create in Odoo
        odoo_id = None
        try:
            vals = {
                'name': emp.name,
                'job_title': emp.designation,
                'work_phone': emp.phone,
            }
            odoo_id = odoo_client.create('hr.employee', vals)
        except Exception as oe:
            print(f"Warning: Failed to create employee in Odoo: {oe}")
        
        # Check and resolve role
        req_role = emp.role or "employee"
        req_role_lower = req_role.lower()

        # Authorization check: Admins cannot assign admin/superadmin roles
        if current_user.role.lower() != "superadmin":
            if req_role_lower in ["superadmin", "admin"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Admins cannot assign Admin or SuperAdmin roles."
                )

        role_mapping = {
            "employee": "Employee",
            "finance": "Finance",
            "viewer": "Viewer",
            "admin": "Admin",
            "superadmin": "SuperAdmin"
        }
        db_role_name = role_mapping.get(req_role_lower, "Employee")
        db_role = db.query(models.Role).filter(models.Role.name == db_role_name).first()

        # 2. Create User account if requested
        created_user_id = None
        if emp.email and emp.password:
            # Check if user already exists
            existing_user = db.query(models.User).filter(models.User.email == emp.email).first()
            if existing_user:
                raise HTTPException(status_code=400, detail="User with this email already exists")
            
            new_user = models.User(
                company_id=current_user.company_id,
                name=emp.name,
                email=emp.email,
                password_hash=auth.get_password_hash(emp.password),
                role=db_role_name,
                role_id=db_role.id if db_role else None
            )
            db.add(new_user)
            db.flush() # Get user_id before creating employee
            created_user_id = new_user.id

        # Determine employee salary default
        company = db.query(models.Company).filter(models.Company.id == current_user.company_id).first()
        company_basic_pay = company.basic_pay if (company and company.basic_pay is not None) else 3000000
        emp_salary = emp.salary if emp.salary is not None else company_basic_pay

        # 3. Create in local Postgres
        new_emp = models.Employee(
            **emp.model_dump(exclude={"email", "password", "user_id", "role", "salary"}), 
            company_id=current_user.company_id,
            user_id=created_user_id or emp.user_id,
            odoo_id=odoo_id,
            salary=emp_salary
        )
        db.add(new_emp)
        db.commit()
        db.refresh(new_emp)
        return new_emp
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/employees/{emp_id}", response_model=schemas.EmployeeResponse)
def update_employee(
    emp_id: int,
    emp: schemas.EmployeeUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("hr.manage_employees")),
):
    """Update employee record in both Odoo and Postgres."""
    db_emp = db.query(models.Employee).filter(models.Employee.id == emp_id).first()
    if not db_emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    try:
        # 1. Update in Odoo if odoo_id exists
        if db_emp.odoo_id:
            try:
                vals = {}
                if emp.designation is not None: vals['job_title'] = emp.designation
                if emp.phone is not None: vals['work_phone'] = emp.phone
                if emp.is_active is not None: vals['active'] = emp.is_active
                odoo_client.write('hr.employee', [db_emp.odoo_id], vals)
            except Exception as oe:
                print(f"Warning: Failed to update employee in Odoo: {oe}")
        
        # Update user role if provided
        if emp.role is not None:
            req_role_lower = emp.role.lower()
            if current_user.role.lower() != "superadmin":
                if req_role_lower in ["superadmin", "admin"]:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Admins cannot assign Admin or SuperAdmin roles."
                    )
            role_mapping = {
                "employee": "Employee",
                "finance": "Finance",
                "viewer": "Viewer",
                "admin": "Admin",
                "superadmin": "SuperAdmin"
            }
            db_role_name = role_mapping.get(req_role_lower, "Employee")
            db_role = db.query(models.Role).filter(models.Role.name == db_role_name).first()
            if db_emp.user:
                db_emp.user.role = db_role_name
                db_emp.user.role_id = db_role.id if db_role else None
                db.add(db_emp.user)

        # 2. Update locally
        for field, value in emp.model_dump(exclude_none=True, exclude={"role"}).items():
            setattr(db_emp, field, value)
        db.commit()
        db.refresh(db_emp)
        return db_emp
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/employees/{emp_id}", status_code=204)
def delete_employee(
    emp_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_permission("hr.manage_employees")),
):
    # Find local employee
    db_emp = db.query(models.Employee).filter(models.Employee.id == emp_id).first()
    if db_emp:
        db_emp.is_active = False
        db.commit()
    
    if db_emp and db_emp.odoo_id:
        try:
            odoo_client.write('hr.employee', [db_emp.odoo_id], {'active': False})
        except Exception as oe:
            print(f"Warning: Failed to deactivate employee in Odoo: {oe}")


# ─────────────────────────────────────────────────────────────────────────────
# ATTENDANCE
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/attendance", response_model=List[schemas.AttendanceResponse])
def list_attendance(
    employee_id: Optional[int] = Query(None),
    sync: bool = Query(False),
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("hr.manage_attendance")),
):
    """List attendance records from local Postgres. Sync with Odoo if requested."""
    if sync:
        sync_odoo_attendance(db, current_user.company_id)

    query = db.query(models.Attendance)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Attendance.company_id == current_user.company_id)
    if employee_id:
        query = query.filter(models.Attendance.employee_id == employee_id)
    return query.order_by(models.Attendance.date.desc()).all()


@router.post("/attendance", response_model=schemas.AttendanceResponse, status_code=201)
def log_attendance(
    att: schemas.AttendanceCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("hr.manage_attendance")),
):
    """Log attendance in both Odoo and local Postgres."""
    try:
        # 1. Find local employee
        local_emp = db.query(models.Employee).filter(models.Employee.id == att.employee_id).first()
        if not local_emp:
            raise HTTPException(status_code=404, detail="Employee not found")

        odoo_id = None
        if local_emp.odoo_id:
            try:
                tz_str = current_user.company.timezone if current_user.company else "Asia/Kolkata"
                vals = {
                    'employee_id': local_emp.odoo_id,
                    'check_in': att.check_in.strftime("%Y-%m-%d %H:%M:%S") if att.check_in else get_company_now(tz_str).strftime("%Y-%m-%d %H:%M:%S")
                }
                odoo_id = odoo_client.create('hr.attendance', vals)
            except Exception as oe:
                print(f"Warning: Failed to log attendance in Odoo: {oe}")

        # 2. Create in local Postgres
        new_att = models.Attendance(
            **att.model_dump(), 
            company_id=current_user.company_id,
            odoo_id=odoo_id
        )
        db.add(new_att)
        db.commit()
        db.refresh(new_att)
        return new_att
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/attendance/{att_id}", response_model=schemas.AttendanceResponse)
def update_attendance(
    att_id: int,
    att: schemas.AttendanceUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_permission("hr.manage_attendance")),
):
    """Update attendance in both Odoo and local Postgres."""
    db_att = db.query(models.Attendance).filter(models.Attendance.id == att_id).first()
    if not db_att:
        raise HTTPException(status_code=404, detail="Attendance record not found")
    
    try:
        # 1. Update in Odoo
        if db_att.odoo_id:
            try:
                vals = {}
                if att.check_in: vals['check_in'] = att.check_in.strftime("%Y-%m-%d %H:%M:%S")
                if att.check_out: vals['check_out'] = att.check_out.strftime("%Y-%m-%d %H:%M:%S")
                odoo_client.write('hr.attendance', [db_att.odoo_id], vals)
            except Exception as oe:
                print(f"Warning: Failed to update attendance in Odoo: {oe}")
        
        # 2. Update locally
        for field, value in att.model_dump(exclude_none=True).items():
            setattr(db_att, field, value)
        db.commit()
        db.refresh(db_att)
        return db_att
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


# ─────────────────────────────────────────────────────────────────────────────
# LEAVES
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/leaves", response_model=List[schemas.LeaveResponse])
def list_leaves(
    employee_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("hr.manage_leaves")),
):
    """List leave requests, filtered by employee or status."""
    query = db.query(models.Leave)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Leave.company_id == current_user.company_id)
    if employee_id:
        query = query.filter(models.Leave.employee_id == employee_id)
    if status:
        query = query.filter(models.Leave.status == status)
    return query.order_by(models.Leave.applied_on.desc()).all()


@router.post("/leaves", response_model=schemas.LeaveResponse, status_code=201)
def apply_leave(
    leave: schemas.LeaveCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("self.apply_leave")),
):
    """Apply for a leave. Any authenticated user can submit on behalf of an employee."""
    if leave.end_date < leave.start_date:
        raise HTTPException(status_code=400, detail="end_date cannot be before start_date")
    new_leave = models.Leave(**leave.model_dump(), company_id=current_user.company_id)
    # Create Odoo leave record if employee linked
    local_emp = db.query(models.Employee).filter(models.Employee.id == leave.employee_id).first()
    odoo_id = None
    if local_emp and local_emp.odoo_id:
        odoo_vals = {
            'name': f"Leave: {leave.leave_type}",
            'employee_id': local_emp.odoo_id,
            'holiday_status_id': (1, 'Leave'),  # Adjust ID/name per Odoo config
            'date_from': datetime.datetime.combine(leave.start_date, datetime.time.min).strftime("%Y-%m-%d %H:%M:%S"),
            'date_to': datetime.datetime.combine(leave.end_date, datetime.time.max).strftime("%Y-%m-%d %H:%M:%S"),
            'state': 'draft',
        }
        try:
            odoo_id = odoo_client.create('hr.leave', odoo_vals)
        except Exception as oe:
            print(f"Warning: Failed to create Odoo leave: {oe}")
            
    new_leave = models.Leave(
        **leave.model_dump(), 
        company_id=current_user.company_id,
        odoo_id=odoo_id
    )
    db.add(new_leave)
    db.commit()
    db.refresh(new_leave)
    return new_leave


@router.put("/leaves/{leave_id}", response_model=schemas.LeaveResponse)
def review_leave(
    leave_id: int,
    review: schemas.LeaveReview,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("hr.manage_leaves")),
):
    """Approve or Reject a leave request."""
    if review.status not in ("Approved", "Rejected"):
        raise HTTPException(status_code=400, detail="Status must be 'Approved' or 'Rejected'")
    db_leave = db.query(models.Leave).filter(models.Leave.id == leave_id).first()
    if not db_leave:
        raise HTTPException(status_code=404, detail="Leave request not found")
    db_leave.status = review.status
    db_leave.reviewed_by = current_user.id
    db.commit()
    db.refresh(db_leave)

    # Trigger Notification
    create_notification(
        db, 
        user_id=db_leave.employee.user_id, 
        title=f"Leave {review.status}", 
        message=f"Your {db_leave.leave_type} leave from {db_leave.start_date} to {db_leave.end_date} has been {review.status.lower()}.",
        link="/hr/leaves"
    )

    return db_leave


# ── POLICY SETTINGS ──────────────────────────────────────────────────────────

@router.get("/settings", response_model=schemas.CompanyHRSettings)
def get_hr_settings(
    db: Session = Depends(get_db),
    current_user = Depends(auth.require_permission("hr.manage_leaves")),
):
    """Get company-level HR settings (leave limits and working hours)."""
    company = db.query(models.Company).filter(models.Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    return schemas.CompanyHRSettings(
        leave_days_casual=company.leave_days_casual if company.leave_days_casual is not None else 10,
        leave_days_sick=company.leave_days_sick if company.leave_days_sick is not None else 10,
        leave_days_annual=company.leave_days_annual if company.leave_days_annual is not None else 15,
        working_hours_required=company.working_hours_required if company.working_hours_required is not None else 8,
        basic_pay=company.basic_pay if company.basic_pay is not None else 3000000,
    )


@router.put("/settings", response_model=schemas.CompanyHRSettings)
def update_hr_settings(
    settings: schemas.CompanyHRSettings,
    db: Session = Depends(get_db),
    current_user = Depends(auth.require_permission("hr.manage_leaves")),
):
    """Update company-level HR settings."""
    company = db.query(models.Company).filter(models.Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company.leave_days_casual = settings.leave_days_casual
    company.leave_days_sick = settings.leave_days_sick
    company.leave_days_annual = settings.leave_days_annual
    company.working_hours_required = settings.working_hours_required
    company.basic_pay = settings.basic_pay if settings.basic_pay is not None else 3000000
    
    db.commit()
    db.refresh(company)
    
    return schemas.CompanyHRSettings(
        leave_days_casual=company.leave_days_casual,
        leave_days_sick=company.leave_days_sick,
        leave_days_annual=company.leave_days_annual,
        working_hours_required=company.working_hours_required,
        basic_pay=company.basic_pay,
    )

