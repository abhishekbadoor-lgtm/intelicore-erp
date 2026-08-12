from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
import models
import auth
import edu_schemas
from utils.edu_code_generator import (
    generate_dept_code,
    generate_semester_code,
    generate_college_subject_code,
    generate_batch_code
)

router = APIRouter(prefix="/api", tags=["education-college"])

# Helper to verify institution type
def get_institution_profile(company_id: int, db: Session, expected: str):
    profile = db.query(models.EduInstitutionProfile).filter(models.EduInstitutionProfile.company_id == company_id).first()
    if not profile:
        raise HTTPException(status_code=400, detail="Educational institution profile not configured yet.")
    if profile.institution_type != expected:
        raise HTTPException(status_code=400, detail="This endpoint is not available for your institution type.")
    return profile

def verify_hod_access(dept_id: int, current_user: models.User, db: Session):
    if current_user.role in ["SuperAdmin", "Admin"]:
        dept = db.query(models.EduDepartment).filter(
            models.EduDepartment.id == dept_id,
            models.EduDepartment.company_id == current_user.company_id
        ).first()
        if not dept:
            raise HTTPException(status_code=404, detail="Department not found.")
        return dept
        
    emp = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
    if not emp:
        raise HTTPException(
            status_code=403,
            detail="Access denied. You do not have an associated Employee/Faculty record."
        )
    
    dept = db.query(models.EduDepartment).filter(
        models.EduDepartment.id == dept_id,
        models.EduDepartment.company_id == current_user.company_id
    ).first()
    
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
        
    if dept.hod_employee_id != emp.id:
        raise HTTPException(
            status_code=403,
            detail="Access denied. Only the assigned Head of Department (HOD) can perform this action."
        )
    return dept

def verify_hod_access_by_sem(sem_id: int, current_user: models.User, db: Session):
    sem = db.query(models.EduSemester).filter(
        models.EduSemester.id == sem_id,
        models.EduSemester.company_id == current_user.company_id
    ).first()
    if not sem:
        raise HTTPException(status_code=404, detail="Semester not found.")
    verify_hod_access(sem.department_id, current_user, db)
    return sem

def verify_hod_access_by_subject(subject_id: int, current_user: models.User, db: Session):
    subj = db.query(models.EduCollegeSubject).filter(
        models.EduCollegeSubject.id == subject_id,
        models.EduCollegeSubject.company_id == current_user.company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
    
    sem = db.query(models.EduSemester).filter(models.EduSemester.id == subj.semester_id).first()
    if not sem:
        raise HTTPException(status_code=404, detail="Semester not found.")
        
    verify_hod_access(sem.department_id, current_user, db)
    return subj

# ─────────────────────────────────────────────────────────────────────────────
# COLLEGE DEPARTMENTS ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/college/departments", response_model=List[edu_schemas.EduDepartmentDetailResponse])
def list_departments(
    is_active: Optional[bool] = None,
    search: Optional[str] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    query = db.query(models.EduDepartment).filter(models.EduDepartment.company_id == company_id)
    
    if current_user.role not in ["SuperAdmin", "Admin"]:
        emp = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
        if emp:
            query = query.filter(models.EduDepartment.hod_employee_id == emp.id)
        else:
            return []

    if is_active is not None:
        query = query.filter(models.EduDepartment.is_active == is_active)
    if search:
        query = query.filter(models.EduDepartment.department_name.ilike(f"%{search}%"))
        
    depts = query.order_by(models.EduDepartment.department_name.asc()).all()
    
    results = []
    for d in depts:
        sem_count = db.query(models.EduSemester).filter(
            models.EduSemester.department_id == d.id,
            models.EduSemester.is_active == True
        ).count()
        
        # Count all college subjects across all semesters in this department
        subj_count = db.query(models.EduCollegeSubject).join(models.EduSemester).filter(
            models.EduSemester.department_id == d.id,
            models.EduCollegeSubject.is_active == True
        ).count()
        
        batch_count = db.query(models.EduBatch).filter(
            models.EduBatch.department_id == d.id,
            models.EduBatch.is_active == True
        ).count()
        
        hod_name = None
        if d.hod_employee_id:
            emp = db.query(models.Employee).filter(models.Employee.id == d.hod_employee_id).first()
            if emp:
                hod_name = emp.name
                
        detail = edu_schemas.EduDepartmentDetailResponse(
            id=d.id,
            entity_code=d.entity_code,
            company_id=d.company_id,
            department_name=d.department_name,
            department_short=d.department_short,
            hod_employee_id=d.hod_employee_id,
            total_students=d.total_students,
            number_of_years=d.number_of_years or 0,
            description=d.description,
            is_active=d.is_active,
            created_at=d.created_at,
            updated_at=d.updated_at,
            semester_count=sem_count,
            subject_count=subj_count,
            batch_count=batch_count,
            hod_name=hod_name
        )
        results.append(detail)
        
    return results

@router.post("/education/college/departments", response_model=edu_schemas.EduDepartmentResponse)
def create_department(
    body: edu_schemas.EduDepartmentCreate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    import datetime
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    # Check duplicate name
    existing = db.query(models.EduDepartment).filter(
        models.EduDepartment.company_id == company_id,
        models.EduDepartment.department_name == body.department_name
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="A department with this name already exists.")
        
    # Generate code
    entity_code = generate_dept_code(company_id, db)
    
    new_dept = models.EduDepartment(
        entity_code=entity_code,
        company_id=company_id,
        department_name=body.department_name,
        department_short=body.department_short,
        hod_employee_id=body.hod_employee_id,
        total_students=body.total_students or 0,
        number_of_years=body.number_of_years or 0,
        description=body.description
    )
    db.add(new_dept)
    db.commit()
    db.refresh(new_dept)

    # Auto-generate semesters if config is provided
    if body.semesters_config:
        acad_year = body.academic_year
        if not acad_year:
            current_year = datetime.datetime.utcnow().year
            acad_year = f"{current_year}-{current_year + 1}"
            
        semester_num_seq = 1
        for year_idx, num_sems in enumerate(body.semesters_config):
            for sem_in_year in range(1, num_sems + 1):
                sem_code = generate_semester_code(entity_code, db, new_dept.id)
                new_sem = models.EduSemester(
                    entity_code=sem_code,
                    company_id=company_id,
                    department_id=new_dept.id,
                    semester_number=semester_num_seq,
                    semester_name=f"Semester {semester_num_seq}",
                    academic_year=acad_year
                )
                db.add(new_sem)
                db.flush()
                semester_num_seq += 1
        db.commit()
        db.refresh(new_dept)

    # Sync with HR Department table (Education companies only)
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if company and company.industry == "Education":
        hr_dept = db.query(models.Department).filter(
            models.Department.company_id == company_id,
            models.Department.name == body.department_name
        ).first()
        if not hr_dept:
            hr_dept = models.Department(
                company_id=company_id,
                name=body.department_name,
                description=body.description
            )
            db.add(hr_dept)
            db.commit()
            
    return new_dept

@router.patch("/education/college/departments/{dept_id}", response_model=edu_schemas.EduDepartmentResponse)
def update_department(
    dept_id: int,
    body: edu_schemas.EduDepartmentUpdate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    dept = db.query(models.EduDepartment).filter(
        models.EduDepartment.id == dept_id,
        models.EduDepartment.company_id == company_id
    ).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
        
    if body.is_active is False:
        active_sems = db.query(models.EduSemester).filter(
            models.EduSemester.department_id == dept_id,
            models.EduSemester.is_active == True
        ).first()
        if active_sems:
            raise HTTPException(status_code=400, detail="Please remove all active semesters before deactivating this department.")
            
    old_name = dept.department_name
    
    update_data = body.dict(exclude_unset=True)
    semesters_config = update_data.pop("semesters_config", None)
    academic_year = update_data.pop("academic_year", None)
    
    for key, val in update_data.items():
        setattr(dept, key, val)
        
    db.commit()
    db.refresh(dept)

    # Auto-generate semesters if config is provided and no semesters exist yet
    if semesters_config:
        existing_sems = db.query(models.EduSemester).filter(
            models.EduSemester.department_id == dept.id
        ).count()
        
        if existing_sems == 0:
            if not academic_year:
                current_year = datetime.datetime.utcnow().year
                academic_year = f"{current_year}-{current_year + 1}"
                
            semester_num_seq = 1
            for year_idx, num_sems in enumerate(semesters_config):
                for sem_in_year in range(1, num_sems + 1):
                    sem_code = generate_semester_code(dept.entity_code, db, dept.id)
                    new_sem = models.EduSemester(
                        entity_code=sem_code,
                        company_id=company_id,
                        department_id=dept.id,
                        semester_number=semester_num_seq,
                        semester_name=f"Semester {semester_num_seq}",
                        academic_year=academic_year
                    )
                    db.add(new_sem)
                    db.flush()
                    semester_num_seq += 1
            db.commit()
            db.refresh(dept)

    # Sync with HR Department table (Education companies only)
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if company and company.industry == "Education":
        hr_dept = db.query(models.Department).filter(
            models.Department.company_id == company_id,
            models.Department.name == old_name
        ).first()
        
        if body.is_active is False:
            if hr_dept:
                db.delete(hr_dept)
                db.commit()
        else:
            current_name = body.department_name if body.department_name is not None else old_name
            current_desc = body.description if body.description is not None else dept.description
            
            if not hr_dept and (body.is_active is True or dept.is_active):
                hr_dept = models.Department(
                    company_id=company_id,
                    name=current_name,
                    description=current_desc
                )
                db.add(hr_dept)
                db.commit()
            elif hr_dept:
                if body.department_name is not None:
                    hr_dept.name = body.department_name
                if body.description is not None:
                    hr_dept.description = body.description
                db.commit()
            
    return dept

@router.delete("/education/college/departments/{dept_id}")
def delete_department(
    dept_id: int,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    dept = db.query(models.EduDepartment).filter(
        models.EduDepartment.id == dept_id,
        models.EduDepartment.company_id == company_id
    ).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
        
    # Check active semesters
    active_sems = db.query(models.EduSemester).filter(
        models.EduSemester.department_id == dept_id,
        models.EduSemester.is_active == True
    ).first()
    if active_sems:
        raise HTTPException(status_code=400, detail="Please remove all active semesters before deactivating this department.")
        
    dept_name = dept.department_name
    dept.is_active = False
    db.commit()

    # Sync with HR Department table (Education companies only)
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if company and company.industry == "Education":
        hr_dept = db.query(models.Department).filter(
            models.Department.company_id == company_id,
            models.Department.name == dept_name
        ).first()
        if hr_dept:
            db.delete(hr_dept)
            db.commit()
            
    return {"message": "Department deactivated successfully."}


@router.delete("/education/college/departments/{dept_id}/permanent")
def delete_department_permanently(
    dept_id: int,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    dept = db.query(models.EduDepartment).filter(
        models.EduDepartment.id == dept_id,
        models.EduDepartment.company_id == company_id
    ).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
        
    # Check if any students are enrolled in any semesters associated with this department
    student_exists = db.query(models.EduStudent).join(
        models.EduSemester, models.EduStudent.semester_id == models.EduSemester.id
    ).filter(
        models.EduSemester.department_id == dept_id
    ).first()
    if student_exists:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete department permanently. There are active or registered students enrolled in this department."
        )
        
    # Check if any exams are scheduled under this department's semesters
    exam_exists = db.query(models.EduExam).join(
        models.EduSemester, models.EduExam.semester_id == models.EduSemester.id
    ).filter(
        models.EduSemester.department_id == dept_id
    ).first()
    if exam_exists:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete department permanently. There are exam records associated with this department's semesters."
        )
        
    # Check if there are any timetables associated with this department's semesters
    timetable_exists = db.query(models.EduTimetable).join(
        models.EduSemester, models.EduTimetable.semester_id == models.EduSemester.id
    ).filter(
        models.EduSemester.department_id == dept_id
    ).first()
    if timetable_exists:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete department permanently. There are active timetable records associated with this department."
        )
        
    dept_name = dept.department_name
    
    # Sync with HR Department table (Education companies only)
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if company and company.industry == "Education":
        hr_dept = db.query(models.Department).filter(
            models.Department.company_id == company_id,
            models.Department.name == dept_name
        ).first()
        if hr_dept:
            db.delete(hr_dept)
            
    # Delete the department - cascade rules will delete semesters, batches, subjects, faculty relations
    db.delete(dept)
    db.commit()
    
    return {"message": "Department and all associated batches and semesters permanently deleted."}



# ─────────────────────────────────────────────────────────────────────────────
# COLLEGE BATCHES ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/college/departments/{dept_id}/batches", response_model=List[edu_schemas.EduBatchDetailResponse])
def list_batches(
    dept_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    # Verify department and HOD access
    verify_hod_access(dept_id, current_user, db)
        
    batches = db.query(models.EduBatch).filter(
        models.EduBatch.department_id == dept_id,
        models.EduBatch.company_id == company_id
    ).order_by(models.EduBatch.created_at.desc()).all()
    
    results = []
    for b in batches:
        sem_count = db.query(models.EduSemester).filter(
            models.EduSemester.batch_id == b.id,
            models.EduSemester.is_active == True
        ).count()
        
        detail = edu_schemas.EduBatchDetailResponse(
            id=b.id,
            entity_code=b.entity_code,
            company_id=b.company_id,
            department_id=b.department_id,
            batch_name=b.batch_name,
            academic_year=b.academic_year,
            number_of_semesters=b.number_of_semesters,
            is_active=b.is_active,
            created_at=b.created_at,
            updated_at=b.updated_at,
            semester_count=sem_count
        )
        results.append(detail)
    return results

@router.post("/education/college/departments/{dept_id}/batches", response_model=edu_schemas.EduBatchResponse)
def create_batch(
    dept_id: int,
    body: edu_schemas.EduBatchCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    dept = verify_hod_access(dept_id, current_user, db)
    
    # Check if a batch for this academic year already exists in this department
    existing_batch = db.query(models.EduBatch).filter(
        models.EduBatch.company_id == company_id,
        models.EduBatch.department_id == dept_id,
        models.EduBatch.academic_year == body.academic_year
    ).first()
    if existing_batch:
        raise HTTPException(
            status_code=400,
            detail="A batch for this academic year already exists in this department."
        )
    
    # Auto-generate batch name sequentially
    batch_count = db.query(models.EduBatch).filter(
        models.EduBatch.department_id == dept_id,
        models.EduBatch.company_id == company_id
    ).count()
    batch_name = f"Batch {batch_count + 1}"
        
    entity_code = generate_batch_code(dept.entity_code, db, dept_id)
    
    new_batch = models.EduBatch(
        entity_code=entity_code,
        company_id=company_id,
        department_id=dept_id,
        batch_name=batch_name,
        academic_year=body.academic_year,
        number_of_semesters=body.number_of_semesters,
        is_active=True
    )
    db.add(new_batch)
    db.flush() # flush to get new_batch.id
    
    # Auto-generate semesters
    for sem_num in range(1, body.number_of_semesters + 1):
        sem_code = generate_semester_code(dept.entity_code, db, dept_id)
        new_sem = models.EduSemester(
            entity_code=sem_code,
            company_id=company_id,
            department_id=dept_id,
            batch_id=new_batch.id,
            semester_number=sem_num,
            semester_name=f"Semester {sem_num}",
            academic_year=body.academic_year,
            total_credits=0,
            is_active=True
        )
        db.add(new_sem)
        db.flush() # Flush to update code count for next semester
        
    db.commit()
    db.refresh(new_batch)
    return new_batch

@router.patch("/education/college/batches/{batch_id}", response_model=edu_schemas.EduBatchResponse)
def update_batch(
    batch_id: int,
    body: edu_schemas.EduBatchUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    batch = db.query(models.EduBatch).filter(
        models.EduBatch.id == batch_id,
        models.EduBatch.company_id == company_id
    ).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found.")
        
    dept = verify_hod_access(batch.department_id, current_user, db)
    
    # Update simple fields
    if body.is_active is not None:
        batch.is_active = body.is_active
        
    # Update academic year & sync to semesters
    if body.academic_year is not None:
        batch.academic_year = body.academic_year
        db.query(models.EduSemester).filter(
            models.EduSemester.batch_id == batch.id
        ).update({"academic_year": body.academic_year})
        
    # Update number of semesters
    if body.number_of_semesters is not None:
        new_count = body.number_of_semesters
        current_sems = db.query(models.EduSemester).filter(
            models.EduSemester.batch_id == batch.id
        ).order_by(models.EduSemester.semester_number.asc()).all()
        
        current_count = len(current_sems)
        
        if new_count > current_count:
            # Create more semesters
            for sem_num in range(current_count + 1, new_count + 1):
                sem_code = generate_semester_code(dept.entity_code, db, batch.department_id)
                new_sem = models.EduSemester(
                    entity_code=sem_code,
                    company_id=company_id,
                    department_id=batch.department_id,
                    batch_id=batch.id,
                    semester_number=sem_num,
                    semester_name=f"Semester {sem_num}",
                    academic_year=batch.academic_year,
                    total_credits=0,
                    is_active=True
                )
                db.add(new_sem)
                db.flush() # Flush to update code count for next semester
        elif new_count < current_count:
            # Delete extra semesters, checking constraints
            sems_to_delete = current_sems[new_count:]
            for sem in sems_to_delete:
                # Check active subjects
                subjs = db.query(models.EduCollegeSubject).filter(
                    models.EduCollegeSubject.semester_id == sem.id,
                    models.EduCollegeSubject.is_active == True
                ).first()
                if subjs:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Cannot reduce semesters: Semester {sem.semester_number} has active subjects assigned."
                    )
                # Check active students
                students = db.query(models.EduStudent).filter(
                    models.EduStudent.semester_id == sem.id,
                    models.EduStudent.is_active == True
                ).first()
                if students:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Cannot reduce semesters: Semester {sem.semester_number} has active students enrolled."
                    )
                # Check exams
                exams = db.query(models.EduExam).filter(
                    models.EduExam.semester_id == sem.id
                ).first()
                if exams:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Cannot reduce semesters: Semester {sem.semester_number} has scheduled exams."
                    )
                # Check timetables
                timetables = db.query(models.EduTimetable).filter(
                    models.EduTimetable.semester_id == sem.id,
                    models.EduTimetable.is_active == True
                ).first()
                if timetables:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Cannot reduce semesters: Semester {sem.semester_number} has active timetable records."
                    )
                    
            # Safe to delete
            for sem in sems_to_delete:
                db.delete(sem)
                
        batch.number_of_semesters = new_count
        
    db.commit()
    db.refresh(batch)
    return batch

@router.delete("/education/college/batches/{batch_id}")
def delete_batch(
    batch_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    batch = db.query(models.EduBatch).filter(
        models.EduBatch.id == batch_id,
        models.EduBatch.company_id == company_id
    ).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found.")
        
    verify_hod_access(batch.department_id, current_user, db)
    
    # Check if any semester in this batch is referenced by active records
    sems = db.query(models.EduSemester).filter(models.EduSemester.batch_id == batch.id).all()
    for sem in sems:
        subjs = db.query(models.EduCollegeSubject).filter(
            models.EduCollegeSubject.semester_id == sem.id,
            models.EduCollegeSubject.is_active == True
        ).first()
        if subjs:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot deactivate batch: Semester {sem.semester_number} has active subjects assigned."
            )
        students = db.query(models.EduStudent).filter(
            models.EduStudent.semester_id == sem.id,
            models.EduStudent.is_active == True
        ).first()
        if students:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot deactivate batch: Semester {sem.semester_number} has active students enrolled."
            )
        exams = db.query(models.EduExam).filter(
            models.EduExam.semester_id == sem.id
        ).first()
        if exams:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot deactivate batch: Semester {sem.semester_number} has scheduled exams."
            )
        timetables = db.query(models.EduTimetable).filter(
            models.EduTimetable.semester_id == sem.id,
            models.EduTimetable.is_active == True
        ).first()
        if timetables:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot deactivate batch: Semester {sem.semester_number} has active timetable records."
            )
            
    # Soft-delete the batch and its semesters
    batch.is_active = False
    for sem in sems:
        sem.is_active = False
        
    db.commit()
    return {"message": "Batch and associated semesters deactivated successfully."}

@router.delete("/education/college/batches/{batch_id}/permanent")
def delete_batch_permanent(
    batch_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    batch = db.query(models.EduBatch).filter(
        models.EduBatch.id == batch_id,
        models.EduBatch.company_id == company_id
    ).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found.")
        
    verify_hod_access(batch.department_id, current_user, db)
    
    # Check if any semester in this batch is referenced by records
    sems = db.query(models.EduSemester).filter(models.EduSemester.batch_id == batch.id).all()
    for sem in sems:
        subjs = db.query(models.EduCollegeSubject).filter(
            models.EduCollegeSubject.semester_id == sem.id
        ).first()
        if subjs:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot delete batch: Semester {sem.semester_number} has college subjects assigned."
            )
        students = db.query(models.EduStudent).filter(
            models.EduStudent.semester_id == sem.id
        ).first()
        if students:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot delete batch: Semester {sem.semester_number} has students enrolled."
            )
        exams = db.query(models.EduExam).filter(
            models.EduExam.semester_id == sem.id
        ).first()
        if exams:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot delete batch: Semester {sem.semester_number} has scheduled exams."
            )
        timetables = db.query(models.EduTimetable).filter(
            models.EduTimetable.semester_id == sem.id
        ).first()
        if timetables:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot delete batch: Semester {sem.semester_number} has timetable records."
            )
            
    # Hard-delete the batch (associated semesters will cascade delete)
    db.delete(batch)
    db.commit()
    return {"message": "Batch and associated semesters deleted permanently."}

@router.get("/education/college/batches/{batch_id}/semesters", response_model=List[edu_schemas.EduSemesterDetailResponse])
def list_batch_semesters(
    batch_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    batch = db.query(models.EduBatch).filter(
        models.EduBatch.id == batch_id,
        models.EduBatch.company_id == company_id
    ).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found.")
        
    verify_hod_access(batch.department_id, current_user, db)
        
    semesters = db.query(models.EduSemester).filter(
        models.EduSemester.batch_id == batch_id,
        models.EduSemester.company_id == company_id
    ).order_by(models.EduSemester.semester_number.asc()).all()
    
    results = []
    for sem in semesters:
        subj_count = db.query(models.EduCollegeSubject).filter(
            models.EduCollegeSubject.semester_id == sem.id,
            models.EduCollegeSubject.is_active == True
        ).count()
        
        detail = edu_schemas.EduSemesterDetailResponse(
            id=sem.id,
            entity_code=sem.entity_code,
            company_id=sem.company_id,
            department_id=sem.department_id,
            batch_id=sem.batch_id,
            semester_number=sem.semester_number,
            semester_name=sem.semester_name,
            academic_year=sem.academic_year,
            total_credits=sem.total_credits,
            is_active=sem.is_active,
            created_at=sem.created_at,
            updated_at=sem.updated_at,
            subject_count=subj_count
        )
        results.append(detail)
    return results


# ─────────────────────────────────────────────────────────────────────────────
# COLLEGE SEMESTERS ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/college/departments/{dept_id}/semesters", response_model=List[edu_schemas.EduSemesterDetailResponse])
def list_semesters(
    dept_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    # Verify department and HOD access
    verify_hod_access(dept_id, current_user, db)
        
    semesters = db.query(models.EduSemester).filter(
        models.EduSemester.department_id == dept_id,
        models.EduSemester.company_id == company_id
    ).order_by(models.EduSemester.semester_number.asc()).all()
    
    results = []
    for sem in semesters:
        subj_count = db.query(models.EduCollegeSubject).filter(
            models.EduCollegeSubject.semester_id == sem.id,
            models.EduCollegeSubject.is_active == True
        ).count()
        
        detail = edu_schemas.EduSemesterDetailResponse(
            id=sem.id,
            entity_code=sem.entity_code,
            company_id=sem.company_id,
            department_id=sem.department_id,
            batch_id=sem.batch_id,
            semester_number=sem.semester_number,
            semester_name=sem.semester_name,
            academic_year=sem.academic_year,
            total_credits=sem.total_credits,
            is_active=sem.is_active,
            created_at=sem.created_at,
            updated_at=sem.updated_at,
            subject_count=subj_count
        )
        results.append(detail)
        
    return results

@router.post("/education/college/departments/{dept_id}/semesters", response_model=edu_schemas.EduSemesterResponse)
def create_semester(
    dept_id: int,
    body: edu_schemas.EduSemesterCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    verify_hod_access(dept_id, current_user, db)
    
    dept = db.query(models.EduDepartment).filter(
        models.EduDepartment.id == dept_id,
        models.EduDepartment.company_id == company_id
    ).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
        
    # Validate number
    if body.semester_number < 1 or body.semester_number > 12:
        raise HTTPException(status_code=400, detail="Semester number must be between 1 and 12.")
        
    # Validate duplicates
    existing = db.query(models.EduSemester).filter(
        models.EduSemester.company_id == company_id,
        models.EduSemester.department_id == dept_id,
        models.EduSemester.semester_number == body.semester_number,
        models.EduSemester.academic_year == body.academic_year
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="A semester with this number and academic year already exists in this department.")
        
    # Generate code and name
    entity_code = generate_semester_code(dept.entity_code, db, dept_id)
    semester_name = f"Semester {body.semester_number}"
    
    new_sem = models.EduSemester(
        entity_code=entity_code,
        company_id=company_id,
        department_id=dept_id,
        semester_number=body.semester_number,
        semester_name=semester_name,
        academic_year=body.academic_year
    )
    db.add(new_sem)
    db.commit()
    db.refresh(new_sem)
    return new_sem

@router.patch("/education/college/semesters/{sem_id}", response_model=edu_schemas.EduSemesterResponse)
def update_semester(
    sem_id: int,
    body: edu_schemas.EduSemesterUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    verify_hod_access_by_sem(sem_id, current_user, db)
    
    sem = db.query(models.EduSemester).filter(
        models.EduSemester.id == sem_id,
        models.EduSemester.company_id == company_id
    ).first()
    if not sem:
        raise HTTPException(status_code=404, detail="Semester not found.")
        
    for key, val in body.dict(exclude_unset=True).items():
        setattr(sem, key, val)
        
    db.commit()
    db.refresh(sem)
    return sem

@router.delete("/education/college/semesters/{sem_id}")
def delete_semester(
    sem_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    verify_hod_access_by_sem(sem_id, current_user, db)
    
    sem = db.query(models.EduSemester).filter(
        models.EduSemester.id == sem_id,
        models.EduSemester.company_id == company_id
    ).first()
    if not sem:
        raise HTTPException(status_code=404, detail="Semester not found.")
        
    # Check active subjects
    active_subjs = db.query(models.EduCollegeSubject).filter(
        models.EduCollegeSubject.semester_id == sem_id,
        models.EduCollegeSubject.is_active == True
    ).first()
    if active_subjs:
        raise HTTPException(status_code=400, detail="Please remove all subjects before deactivating this semester.")
        
    sem.is_active = False
    db.commit()
    return {"message": "Semester deactivated successfully."}

# ─────────────────────────────────────────────────────────────────────────────
# COLLEGE SUBJECTS ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/college/semesters/{sem_id}/subjects", response_model=List[edu_schemas.EduCollegeSubjectDetailResponse])
def list_college_subjects(
    sem_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")

    if current_user.role not in ["SuperAdmin", "Admin"]:
        verify_hod_access_by_sem(sem_id, current_user, db)
        
    subjects = db.query(models.EduCollegeSubject).filter(
        models.EduCollegeSubject.semester_id == sem_id,
        models.EduCollegeSubject.company_id == company_id
    ).all()
    
    results = []
    for s in subjects:
        faculty = db.query(models.EduCollegeSubjectTeacher).filter(
            models.EduCollegeSubjectTeacher.subject_id == s.id
        ).all()
        
        detail = edu_schemas.EduCollegeSubjectDetailResponse(
            id=s.id,
            entity_code=s.entity_code,
            company_id=s.company_id,
            semester_id=s.semester_id,
            subject_name=s.subject_name,
            subject_code_short=s.subject_code_short,
            credits=s.credits,
            hours_per_week=s.hours_per_week,
            is_mandatory=s.is_mandatory,
            description=s.description,
            is_active=s.is_active,
            created_at=s.created_at,
            updated_at=s.updated_at,
            faculty=faculty
        )
        results.append(detail)
        
    return results

@router.post("/education/college/semesters/{sem_id}/subjects", response_model=edu_schemas.EduCollegeSubjectResponse)
def create_college_subject(
    sem_id: int,
    body: edu_schemas.EduCollegeSubjectCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    verify_hod_access_by_sem(sem_id, current_user, db)
    
    sem = db.query(models.EduSemester).filter(
        models.EduSemester.id == sem_id,
        models.EduSemester.company_id == company_id
    ).first()
    if not sem:
        raise HTTPException(status_code=404, detail="Semester not found.")
        
    # Check duplicate subject
    existing = db.query(models.EduCollegeSubject).filter(
        models.EduCollegeSubject.company_id == company_id,
        models.EduCollegeSubject.semester_id == sem_id,
        models.EduCollegeSubject.subject_name == body.subject_name
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Subject already exists in this semester.")
        
    # Generate code
    entity_code = generate_college_subject_code(sem.entity_code, db, sem_id)
    
    new_subj = models.EduCollegeSubject(
        entity_code=entity_code,
        company_id=company_id,
        semester_id=sem_id,
        subject_name=body.subject_name,
        subject_code_short=body.subject_code_short,
        credits=body.credits,
        hours_per_week=body.hours_per_week,
        is_mandatory=body.is_mandatory if body.is_mandatory is not None else True,
        description=body.description
    )
    db.add(new_subj)
    db.commit()
    db.refresh(new_subj)
    return new_subj

@router.patch("/education/college/subjects/{subject_id}", response_model=edu_schemas.EduCollegeSubjectResponse)
def update_college_subject(
    subject_id: int,
    body: edu_schemas.EduCollegeSubjectUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    verify_hod_access_by_subject(subject_id, current_user, db)
    
    subj = db.query(models.EduCollegeSubject).filter(
        models.EduCollegeSubject.id == subject_id,
        models.EduCollegeSubject.company_id == company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
        
    for key, val in body.dict(exclude_unset=True).items():
        setattr(subj, key, val)
        
    db.commit()
    db.refresh(subj)
    return subj

@router.delete("/education/college/subjects/{subject_id}")
def delete_college_subject(
    subject_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    verify_hod_access_by_subject(subject_id, current_user, db)
    
    subj = db.query(models.EduCollegeSubject).filter(
        models.EduCollegeSubject.id == subject_id,
        models.EduCollegeSubject.company_id == company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
        
    # Check assigned faculty
    assigned = db.query(models.EduCollegeSubjectTeacher).filter(
        models.EduCollegeSubjectTeacher.subject_id == subject_id
    ).first()
    if assigned:
        raise HTTPException(status_code=400, detail="Please remove all assigned faculty before deactivating this subject.")
        
    subj.is_active = False
    db.commit()
    return {"message": "Subject deactivated successfully."}

# ─────────────────────────────────────────────────────────────────────────────
# FACULTY ASSIGNMENT ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/college/subjects/{subject_id}/faculty", response_model=List[edu_schemas.EduCollegeAssignmentResponse])
def list_subject_faculty(
    subject_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    subj = db.query(models.EduCollegeSubject).filter(
        models.EduCollegeSubject.id == subject_id,
        models.EduCollegeSubject.company_id == company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
        
    assignments = db.query(models.EduCollegeSubjectTeacher).filter(
        models.EduCollegeSubjectTeacher.subject_id == subject_id
    ).all()
    return assignments

@router.post("/education/college/subjects/{subject_id}/faculty", response_model=edu_schemas.EduCollegeAssignmentResponse)
def assign_faculty(
    subject_id: int,
    body: edu_schemas.EduAssignmentCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    verify_hod_access_by_subject(subject_id, current_user, db)
    
    subj = db.query(models.EduCollegeSubject).filter(
        models.EduCollegeSubject.id == subject_id,
        models.EduCollegeSubject.company_id == company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
        
    emp = db.query(models.Employee).filter(
        models.Employee.id == body.employee_id,
        models.Employee.company_id == company_id
    ).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found or doesn't belong to your company.")
        
    existing = db.query(models.EduCollegeSubjectTeacher).filter(
        models.EduCollegeSubjectTeacher.subject_id == subject_id,
        models.EduCollegeSubjectTeacher.employee_id == body.employee_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Faculty member is already assigned to this subject.")
        
    is_primary = body.is_primary if body.is_primary is not None else True
    
    if is_primary:
        db.query(models.EduCollegeSubjectTeacher).filter(
            models.EduCollegeSubjectTeacher.subject_id == subject_id,
            models.EduCollegeSubjectTeacher.is_primary == True
        ).update({"is_primary": False})
        
    new_assign = models.EduCollegeSubjectTeacher(
        company_id=company_id,
        subject_id=subject_id,
        employee_id=body.employee_id,
        is_primary=is_primary
    )
    db.add(new_assign)
    db.commit()
    db.refresh(new_assign)
    return new_assign

@router.delete("/education/college/subjects/{subject_id}/faculty/{employee_id}")
def unassign_faculty(
    subject_id: int,
    employee_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    verify_hod_access_by_subject(subject_id, current_user, db)
    
    assign = db.query(models.EduCollegeSubjectTeacher).filter(
        models.EduCollegeSubjectTeacher.company_id == company_id,
        models.EduCollegeSubjectTeacher.subject_id == subject_id,
        models.EduCollegeSubjectTeacher.employee_id == employee_id
    ).first()
    if not assign:
        raise HTTPException(status_code=404, detail="Assignment not found.")
        
    db.delete(assign)
    db.commit()
    return {"message": "Faculty member unassigned successfully."}

@router.get("/education/college/faculty/available", response_model=List[edu_schemas.AvailableTeacherResponse])
def available_faculty(
    department_id: Optional[int] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    query = db.query(models.Employee).filter(
        models.Employee.company_id == company_id,
        models.Employee.is_active == True
    )
    
    if current_user.role not in ["SuperAdmin", "Admin"]:
        emp = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
        if not emp:
            raise HTTPException(status_code=403, detail="Access denied. You do not have an associated Employee record.")
        
        hod_depts = db.query(models.EduDepartment).filter(
            models.EduDepartment.hod_employee_id == emp.id,
            models.EduDepartment.company_id == company_id,
            models.EduDepartment.is_active == True
        ).all()
        hod_dept_ids = [d.id for d in hod_depts]
        
        if not hod_dept_ids:
            raise HTTPException(status_code=403, detail="Access denied. Only HODs or Administrators can access available faculty list.")
            
        if department_id is not None:
            if department_id not in hod_dept_ids:
                raise HTTPException(status_code=403, detail="Access denied. You can only view faculty for your own department.")
        else:
            hr_dept_ids = []
            for d in hod_depts:
                hr_dept = db.query(models.Department).filter(
                    models.Department.name == d.department_name,
                    models.Department.company_id == company_id
                ).first()
                if hr_dept:
                    hr_dept_ids.append(hr_dept.id)
            query = query.filter(models.Employee.department_id.in_(hr_dept_ids) if hr_dept_ids else False)
    
    if department_id is not None:
        edu_dept = db.query(models.EduDepartment).filter(
            models.EduDepartment.id == department_id,
            models.EduDepartment.company_id == company_id
        ).first()
        if edu_dept:
            hr_dept = db.query(models.Department).filter(
                models.Department.name == edu_dept.department_name,
                models.Department.company_id == company_id
            ).first()
            if hr_dept:
                query = query.filter(models.Employee.department_id == hr_dept.id)
            else:
                return []
        else:
            raise HTTPException(status_code=404, detail="Department not found.")
            
    employees = query.all()
    
    results = []
    for emp in employees:
        sub_count = db.query(models.EduCollegeSubjectTeacher).filter(
            models.EduCollegeSubjectTeacher.employee_id == emp.id
        ).join(models.EduCollegeSubject).filter(models.EduCollegeSubject.is_active == True).count()
        
        dept_name = emp.department.name if emp.department else None
        
        resp = edu_schemas.AvailableTeacherResponse(
            id=emp.id,
            name=emp.name,
            employee_code=emp.employee_code or f"EMP{emp.id:03d}",
            designation=emp.designation,
            subject_count=sub_count,
            department_name=dept_name
        )
        results.append(resp)
        
    return results

@router.get("/education/college/current-employee")
def get_current_employee_info(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    emp = db.query(models.Employee).filter(
        models.Employee.user_id == current_user.id,
        models.Employee.company_id == company_id
    ).first()
    
    hod_depts = []
    if emp:
        depts = db.query(models.EduDepartment).filter(
            models.EduDepartment.hod_employee_id == emp.id,
            models.EduDepartment.company_id == company_id,
            models.EduDepartment.is_active == True
        ).all()
        hod_depts = [d.id for d in depts]
        
    return {
        "employee_id": emp.id if emp else None,
        "name": current_user.name,
        "role": current_user.role,
        "is_hod": len(hod_depts) > 0,
        "hod_departments": hod_depts
    }

@router.patch("/education/college/departments/{dept_id}/students", response_model=edu_schemas.EduDepartmentResponse)
def update_department_students(
    dept_id: int,
    body: edu_schemas.EduUpdateStudents,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "college")
    
    dept = db.query(models.EduDepartment).filter(
        models.EduDepartment.id == dept_id,
        models.EduDepartment.company_id == company_id
    ).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
        
    dept.total_students = body.total_students
    db.commit()
    db.refresh(dept)
    return dept
