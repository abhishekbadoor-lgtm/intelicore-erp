from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from database import get_db
import models
import auth
import edu_schemas
from utils.edu_code_generator import generate_class_code, generate_school_subject_code

router = APIRouter(prefix="/api", tags=["education-school"])

# Helper to verify institution type
def get_institution_profile(company_id: int, db: Session, expected: str):
    profile = db.query(models.EduInstitutionProfile).filter(models.EduInstitutionProfile.company_id == company_id).first()
    if not profile:
        raise HTTPException(status_code=400, detail="Educational institution profile not configured yet.")
    if profile.institution_type != expected:
        raise HTTPException(status_code=400, detail="This endpoint is not available for your institution type.")
    return profile

# ─────────────────────────────────────────────────────────────────────────────
# PROFILE ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/profile")
def get_profile(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    if not current_user.company_id:
        raise HTTPException(status_code=400, detail="User is not associated with a company.")
    
    profile = db.query(models.EduInstitutionProfile).filter(
        models.EduInstitutionProfile.company_id == current_user.company_id
    ).first()
    
    if not profile:
        return {"configured": False}
    
    return {
        "configured": True,
        "id": profile.id,
        "company_id": profile.company_id,
        "institution_type": profile.institution_type,
        "institution_name": profile.institution_name,
        "affiliation_board": profile.affiliation_board,
        "established_year": profile.established_year,
        "address": profile.address,
        "phone": profile.phone,
        "email": profile.email,
        "website": profile.website,
        "created_at": profile.created_at,
        "updated_at": profile.updated_at
    }

@router.post("/education/profile", response_model=edu_schemas.EduProfileResponse)
def create_profile(
    body: edu_schemas.EduProfileCreate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    if not current_user.company_id:
        raise HTTPException(status_code=400, detail="User is not associated with a company.")
    
    existing = db.query(models.EduInstitutionProfile).filter(
        models.EduInstitutionProfile.company_id == current_user.company_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Institution profile already exists for this company.")
    
    if body.institution_type not in ["school", "college"]:
        raise HTTPException(status_code=400, detail="Invalid institution type. Must be 'school' or 'college'.")
    
    new_profile = models.EduInstitutionProfile(
        company_id=current_user.company_id,
        institution_type=body.institution_type,
        institution_name=body.institution_name,
        affiliation_board=body.affiliation_board,
        established_year=body.established_year,
        address=body.address,
        phone=body.phone,
        email=body.email,
        website=body.website
    )
    db.add(new_profile)
    db.commit()
    db.refresh(new_profile)
    return new_profile

@router.patch("/education/profile", response_model=edu_schemas.EduProfileResponse)
def update_profile(
    body: edu_schemas.EduProfileUpdate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    if not current_user.company_id:
        raise HTTPException(status_code=400, detail="User is not associated with a company.")
    
    profile = db.query(models.EduInstitutionProfile).filter(
        models.EduInstitutionProfile.company_id == current_user.company_id
    ).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Institution profile not found.")
    
    # Update fields except institution_type
    for key, val in body.dict(exclude_unset=True).items():
        setattr(profile, key, val)
        
    db.commit()
    db.refresh(profile)
    return profile

# ─────────────────────────────────────────────────────────────────────────────
# SCHOOL CLASSES ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/school/classes", response_model=List[edu_schemas.EduClassDetailResponse])
def list_classes(
    academic_year: Optional[str] = None,
    is_active: Optional[bool] = None,
    search: Optional[str] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    query = db.query(models.EduClass).filter(models.EduClass.company_id == company_id)
    
    if academic_year:
        query = query.filter(models.EduClass.academic_year == academic_year)
    if is_active is not None:
        query = query.filter(models.EduClass.is_active == is_active)
    if search:
        query = query.filter(models.EduClass.class_name.ilike(f"%{search}%"))
        
    classes = query.order_by(models.EduClass.class_number.asc(), models.EduClass.section.asc()).all()
    
    # Calculate extra fields
    results = []
    for cls in classes:
        subj_count = db.query(models.EduSubject).filter(
            models.EduSubject.class_id == cls.id,
            models.EduSubject.is_active == True
        ).count()
        
        teacher_name = None
        if cls.class_teacher_id:
            teacher = db.query(models.Employee).filter(models.Employee.id == cls.class_teacher_id).first()
            if teacher:
                teacher_name = teacher.name
                
        detail = edu_schemas.EduClassDetailResponse(
            id=cls.id,
            entity_code=cls.entity_code,
            company_id=cls.company_id,
            class_name=cls.class_name,
            class_number=cls.class_number,
            section=cls.section,
            academic_year=cls.academic_year,
            class_teacher_id=cls.class_teacher_id,
            total_students=cls.total_students,
            description=cls.description,
            is_active=cls.is_active,
            created_at=cls.created_at,
            updated_at=cls.updated_at,
            subject_count=subj_count,
            teacher_name=teacher_name
        )
        results.append(detail)
        
    return results

@router.post("/education/school/classes", response_model=edu_schemas.EduClassResponse)
def create_class(
    body: edu_schemas.EduClassCreate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    # Check duplicate name+section+academic_year
    existing = db.query(models.EduClass).filter(
        models.EduClass.company_id == company_id,
        models.EduClass.class_name == body.class_name,
        models.EduClass.section == body.section,
        models.EduClass.academic_year == body.academic_year
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="A class with this name, section, and academic year already exists.")
    
    # Generate code
    entity_code = generate_class_code(company_id, db)
    
    new_class = models.EduClass(
        entity_code=entity_code,
        company_id=company_id,
        class_name=body.class_name,
        class_number=body.class_number,
        section=body.section,
        academic_year=body.academic_year,
        class_teacher_id=body.class_teacher_id,
        total_students=body.total_students or 0,
        description=body.description
    )
    db.add(new_class)
    db.commit()
    db.refresh(new_class)
    return new_class

@router.patch("/education/school/classes/{class_id}", response_model=edu_schemas.EduClassResponse)
def update_class(
    class_id: int,
    body: edu_schemas.EduClassUpdate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    cls = db.query(models.EduClass).filter(
        models.EduClass.id == class_id,
        models.EduClass.company_id == company_id
    ).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found.")
        
    for key, val in body.dict(exclude_unset=True).items():
        setattr(cls, key, val)
        
    db.commit()
    db.refresh(cls)
    return cls

@router.delete("/education/school/classes/{class_id}")
def delete_class(
    class_id: int,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    cls = db.query(models.EduClass).filter(
        models.EduClass.id == class_id,
        models.EduClass.company_id == company_id
    ).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found.")
        
    # Check active subjects
    active_subjects = db.query(models.EduSubject).filter(
        models.EduSubject.class_id == class_id,
        models.EduSubject.is_active == True
    ).first()
    if active_subjects:
        raise HTTPException(status_code=400, detail="Please remove all subjects before deactivating this class.")
        
    cls.is_active = False
    db.commit()
    return {"message": "Class deactivated successfully."}

# ─────────────────────────────────────────────────────────────────────────────
# SCHOOL SUBJECTS ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/school/classes/{class_id}/subjects", response_model=List[edu_schemas.EduSubjectDetailResponse])
def list_subjects(
    class_id: int,
    current_user: models.User = Depends(auth.require_roles("Admin", "SuperAdmin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    subjects = db.query(models.EduSubject).filter(
        models.EduSubject.class_id == class_id,
        models.EduSubject.company_id == company_id
    ).all()
    
    results = []
    for s in subjects:
        teachers = db.query(models.EduSubjectTeacher).filter(
            models.EduSubjectTeacher.subject_id == s.id
        ).all()
        
        detail = edu_schemas.EduSubjectDetailResponse(
            id=s.id,
            entity_code=s.entity_code,
            company_id=s.company_id,
            class_id=s.class_id,
            subject_name=s.subject_name,
            subject_code_short=s.subject_code_short,
            credits=s.credits,
            is_mandatory=s.is_mandatory,
            description=s.description,
            is_active=s.is_active,
            created_at=s.created_at,
            updated_at=s.updated_at,
            teachers=teachers
        )
        results.append(detail)
        
    return results

@router.post("/education/school/classes/{class_id}/subjects", response_model=edu_schemas.EduSubjectResponse)
def create_subject(
    class_id: int,
    body: edu_schemas.EduSubjectCreate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    cls = db.query(models.EduClass).filter(
        models.EduClass.id == class_id,
        models.EduClass.company_id == company_id
    ).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found.")
        
    # Check duplicate subject_name
    existing = db.query(models.EduSubject).filter(
        models.EduSubject.company_id == company_id,
        models.EduSubject.class_id == class_id,
        models.EduSubject.subject_name == body.subject_name
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Subject already exists in this class.")
        
    # Generate code
    entity_code = generate_school_subject_code(cls.entity_code, db, class_id)
    
    new_subj = models.EduSubject(
        entity_code=entity_code,
        company_id=company_id,
        class_id=class_id,
        subject_name=body.subject_name,
        subject_code_short=body.subject_code_short,
        credits=body.credits,
        is_mandatory=body.is_mandatory if body.is_mandatory is not None else True,
        description=body.description
    )
    db.add(new_subj)
    db.commit()
    db.refresh(new_subj)
    return new_subj

@router.patch("/education/school/subjects/{subject_id}", response_model=edu_schemas.EduSubjectResponse)
def update_subject(
    subject_id: int,
    body: edu_schemas.EduSubjectUpdate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    subj = db.query(models.EduSubject).filter(
        models.EduSubject.id == subject_id,
        models.EduSubject.company_id == company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
        
    for key, val in body.dict(exclude_unset=True).items():
        setattr(subj, key, val)
        
    db.commit()
    db.refresh(subj)
    return subj

@router.delete("/education/school/subjects/{subject_id}")
def delete_subject(
    subject_id: int,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    subj = db.query(models.EduSubject).filter(
        models.EduSubject.id == subject_id,
        models.EduSubject.company_id == company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
        
    # Check assigned teachers
    assigned = db.query(models.EduSubjectTeacher).filter(
        models.EduSubjectTeacher.subject_id == subject_id
    ).first()
    if assigned:
        raise HTTPException(status_code=400, detail="Please remove all assigned teachers before deactivating this subject.")
        
    subj.is_active = False
    db.commit()
    return {"message": "Subject deactivated successfully."}

# ─────────────────────────────────────────────────────────────────────────────
# TEACHER ASSIGNMENT ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/education/school/subjects/{subject_id}/teachers", response_model=List[edu_schemas.EduAssignmentResponse])
def list_subject_teachers(
    subject_id: int,
    current_user: models.User = Depends(auth.require_roles("Admin", "SuperAdmin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    # Verify subject belongs to company
    subj = db.query(models.EduSubject).filter(
        models.EduSubject.id == subject_id,
        models.EduSubject.company_id == company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
        
    assignments = db.query(models.EduSubjectTeacher).filter(
        models.EduSubjectTeacher.subject_id == subject_id
    ).all()
    return assignments

@router.post("/education/school/subjects/{subject_id}/teachers", response_model=edu_schemas.EduAssignmentResponse)
def assign_teacher(
    subject_id: int,
    body: edu_schemas.EduAssignmentCreate,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    # Verify subject
    subj = db.query(models.EduSubject).filter(
        models.EduSubject.id == subject_id,
        models.EduSubject.company_id == company_id
    ).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found.")
        
    # Verify employee exists and belongs to company
    emp = db.query(models.Employee).filter(
        models.Employee.id == body.employee_id,
        models.Employee.company_id == company_id
    ).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found or doesn't belong to your company.")
        
    # Check duplicate
    existing = db.query(models.EduSubjectTeacher).filter(
        models.EduSubjectTeacher.subject_id == subject_id,
        models.EduSubjectTeacher.employee_id == body.employee_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Teacher is already assigned to this subject.")
        
    is_primary = body.is_primary if body.is_primary is not None else True
    
    # Handle primary teacher assignment override
    if is_primary:
        db.query(models.EduSubjectTeacher).filter(
            models.EduSubjectTeacher.subject_id == subject_id,
            models.EduSubjectTeacher.is_primary == True
        ).update({"is_primary": False})
        
    new_assign = models.EduSubjectTeacher(
        company_id=company_id,
        subject_id=subject_id,
        employee_id=body.employee_id,
        is_primary=is_primary
    )
    db.add(new_assign)
    db.commit()
    db.refresh(new_assign)
    return new_assign

@router.delete("/education/school/subjects/{subject_id}/teachers/{employee_id}")
def unassign_teacher(
    subject_id: int,
    employee_id: int,
    current_user: models.User = Depends(auth.require_roles("Admin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    assign = db.query(models.EduSubjectTeacher).filter(
        models.EduSubjectTeacher.company_id == company_id,
        models.EduSubjectTeacher.subject_id == subject_id,
        models.EduSubjectTeacher.employee_id == employee_id
    ).first()
    if not assign:
        raise HTTPException(status_code=404, detail="Assignment not found.")
        
    db.delete(assign)
    db.commit()
    return {"message": "Teacher unassigned successfully."}

@router.get("/education/school/teachers/available", response_model=List[edu_schemas.AvailableTeacherResponse])
def available_teachers(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    employees = db.query(models.Employee).filter(
        models.Employee.company_id == company_id,
        models.Employee.is_active == True
    ).all()
    
    results = []
    for emp in employees:
        sub_count = db.query(models.EduSubjectTeacher).filter(
            models.EduSubjectTeacher.employee_id == emp.id
        ).join(models.EduSubject).filter(models.EduSubject.is_active == True).count()
        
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

@router.patch("/education/school/classes/{class_id}/students", response_model=edu_schemas.EduClassResponse)
def update_class_students(
    class_id: int,
    body: edu_schemas.EduUpdateStudents,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    get_institution_profile(company_id, db, "school")
    
    cls = db.query(models.EduClass).filter(
        models.EduClass.id == class_id,
        models.EduClass.company_id == company_id
    ).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found.")
        
    cls.total_students = body.total_students
    db.commit()
    db.refresh(cls)
    return cls
