from sqlalchemy.orm import Session
import models

def generate_class_code(company_id: int, db: Session) -> str:
    # Find all existing class codes for this company
    existing_codes = db.query(models.EduClass.entity_code).filter(
        models.EduClass.company_id == company_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"CLS-{company_id}-{next_num:03d}"

def generate_school_subject_code(class_code: str, db: Session, class_id: int) -> str:
    # Find all existing subject codes for this class
    clean_class = class_code.replace("-", "")
    existing_codes = db.query(models.EduSubject.entity_code).filter(
        models.EduSubject.class_id == class_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"SUB-{clean_class}-{next_num:03d}"

def generate_dept_code(company_id: int, db: Session) -> str:
    # Find all existing department codes for this company
    existing_codes = db.query(models.EduDepartment.entity_code).filter(
        models.EduDepartment.company_id == company_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"DEPT-{company_id}-{next_num:03d}"

def generate_semester_code(dept_code: str, db: Session, dept_id: int) -> str:
    # Find all existing semester codes for this department
    clean_dept = dept_code.replace("-", "")
    existing_codes = db.query(models.EduSemester.entity_code).filter(
        models.EduSemester.department_id == dept_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"SEM-{clean_dept}-{next_num:02d}"

def generate_college_subject_code(sem_code: str, db: Session, sem_id: int) -> str:
    # Find all existing college subject codes for this semester
    clean_sem = sem_code.replace("-", "")
    existing_codes = db.query(models.EduCollegeSubject.entity_code).filter(
        models.EduCollegeSubject.semester_id == sem_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"SUB-{clean_sem}-{next_num:03d}"

def generate_student_code(company_id: int, db: Session) -> str:
    # Find all existing student codes for this company
    existing_codes = db.query(models.EduStudent.entity_code).filter(
        models.EduStudent.company_id == company_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"STU-{company_id}-{next_num:04d}"

def generate_exam_code(company_id: int, db: Session) -> str:
    # Find all existing exam codes for this company
    existing_codes = db.query(models.EduExam.entity_code).filter(
        models.EduExam.company_id == company_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"EXAM-{company_id}-{next_num:03d}"

def generate_fee_code(company_id: int, db: Session) -> str:
    # Find all existing fee record codes for this company
    existing_codes = db.query(models.EduFeeRecord.entity_code).filter(
        models.EduFeeRecord.company_id == company_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"FEE-{company_id}-{next_num:03d}"

def generate_batch_code(dept_code: str, db: Session, dept_id: int) -> str:
    # Find all existing batch codes for this department
    clean_dept = dept_code.replace("-", "")
    existing_codes = db.query(models.EduBatch.entity_code).filter(
        models.EduBatch.department_id == dept_id
    ).all()
    nums = []
    for (code,) in existing_codes:
        try:
            num = int(code.split("-")[-1])
            nums.append(num)
        except ValueError:
            pass
    next_num = max(nums) + 1 if nums else 1
    return f"BAT-{clean_dept}-{next_num:02d}"
