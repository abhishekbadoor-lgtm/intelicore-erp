from typing import Optional, List
from pydantic import BaseModel, EmailStr
import datetime
from schemas import EmployeeResponse

class EduProfileCreate(BaseModel):
    institution_type: str  # "school" or "college"
    institution_name: Optional[str] = None
    affiliation_board: Optional[str] = None
    established_year: Optional[int] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None

class EduProfileUpdate(BaseModel):
    institution_name: Optional[str] = None
    affiliation_board: Optional[str] = None
    established_year: Optional[int] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None

class EduProfileResponse(BaseModel):
    id: int
    company_id: int
    institution_type: str
    institution_name: Optional[str] = None
    affiliation_board: Optional[str] = None
    established_year: Optional[int] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True

class EduClassCreate(BaseModel):
    class_name: str
    class_number: Optional[int] = None
    section: Optional[str] = None
    academic_year: str
    class_teacher_id: Optional[int] = None
    total_students: Optional[int] = 0
    description: Optional[str] = None

class EduClassUpdate(BaseModel):
    class_name: Optional[str] = None
    section: Optional[str] = None
    class_teacher_id: Optional[int] = None
    total_students: Optional[int] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None

class EduClassResponse(BaseModel):
    id: int
    entity_code: str
    company_id: int
    class_name: str
    class_number: Optional[int] = None
    section: Optional[str] = None
    academic_year: str
    class_teacher_id: Optional[int] = None
    total_students: int
    description: Optional[str] = None
    is_active: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True

class EduClassDetailResponse(EduClassResponse):
    subject_count: int = 0
    teacher_name: Optional[str] = None

    class Config:
        from_attributes = True

class EduSubjectCreate(BaseModel):
    subject_name: str
    subject_code_short: Optional[str] = None
    credits: Optional[int] = None
    is_mandatory: Optional[bool] = True
    description: Optional[str] = None

class EduSubjectUpdate(BaseModel):
    subject_name: Optional[str] = None
    subject_code_short: Optional[str] = None
    credits: Optional[int] = None
    is_mandatory: Optional[bool] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None

class EduSubjectResponse(BaseModel):
    id: int
    entity_code: str
    company_id: int
    class_id: int
    subject_name: str
    subject_code_short: Optional[str] = None
    credits: Optional[int] = None
    is_mandatory: bool
    description: Optional[str] = None
    is_active: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True

class EduAssignmentCreate(BaseModel):
    employee_id: int
    is_primary: Optional[bool] = True

class EduAssignmentResponse(BaseModel):
    id: int
    company_id: int
    subject_id: int
    employee_id: int
    is_primary: bool
    assigned_at: datetime.datetime
    employee: Optional[EmployeeResponse] = None

    class Config:
        from_attributes = True

class EduSubjectDetailResponse(EduSubjectResponse):
    teachers: List[EduAssignmentResponse] = []

    class Config:
        from_attributes = True

class EduDepartmentCreate(BaseModel):
    department_name: str
    department_short: Optional[str] = None
    hod_employee_id: Optional[int] = None
    total_students: Optional[int] = 0
    number_of_years: Optional[int] = 0
    semesters_config: Optional[List[int]] = None
    academic_year: Optional[str] = None
    description: Optional[str] = None

class EduDepartmentUpdate(BaseModel):
    department_name: Optional[str] = None
    department_short: Optional[str] = None
    hod_employee_id: Optional[int] = None
    total_students: Optional[int] = None
    number_of_years: Optional[int] = None
    semesters_config: Optional[List[int]] = None
    academic_year: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None

class EduDepartmentResponse(BaseModel):
    id: int
    entity_code: str
    company_id: int
    department_name: str
    department_short: Optional[str] = None
    hod_employee_id: Optional[int] = None
    total_students: int
    number_of_years: int = 0
    description: Optional[str] = None
    is_active: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True

class EduDepartmentDetailResponse(EduDepartmentResponse):
    semester_count: int = 0
    subject_count: int = 0
    batch_count: int = 0
    hod_name: Optional[str] = None

    class Config:
        from_attributes = True

# Batch schemas
class EduBatchCreate(BaseModel):
    academic_year: str
    number_of_semesters: int = 4

class EduBatchUpdate(BaseModel):
    academic_year: Optional[str] = None
    number_of_semesters: Optional[int] = None
    is_active: Optional[bool] = None

class EduBatchResponse(BaseModel):
    id: int
    entity_code: str
    company_id: int
    department_id: int
    batch_name: str
    academic_year: str
    number_of_semesters: int
    is_active: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True

class EduBatchDetailResponse(EduBatchResponse):
    semester_count: int = 0

    class Config:
        from_attributes = True

class EduSemesterCreate(BaseModel):
    semester_number: int
    academic_year: str

class EduSemesterUpdate(BaseModel):
    academic_year: Optional[str] = None
    is_active: Optional[bool] = None

class EduSemesterResponse(BaseModel):
    id: int
    entity_code: str
    company_id: int
    department_id: int
    batch_id: Optional[int] = None
    semester_number: int
    semester_name: str
    academic_year: str
    total_credits: int
    is_active: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True

class EduSemesterDetailResponse(EduSemesterResponse):
    subject_count: int = 0

    class Config:
        from_attributes = True

class EduCollegeSubjectCreate(BaseModel):
    subject_name: str
    subject_code_short: Optional[str] = None
    credits: Optional[int] = None
    hours_per_week: Optional[int] = None
    is_mandatory: Optional[bool] = True
    description: Optional[str] = None

class EduCollegeSubjectUpdate(BaseModel):
    subject_name: Optional[str] = None
    subject_code_short: Optional[str] = None
    credits: Optional[int] = None
    hours_per_week: Optional[int] = None
    is_mandatory: Optional[bool] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None

class EduCollegeSubjectResponse(BaseModel):
    id: int
    entity_code: str
    company_id: int
    semester_id: int
    subject_name: str
    subject_code_short: Optional[str] = None
    credits: Optional[int] = None
    hours_per_week: Optional[int] = None
    is_mandatory: bool
    description: Optional[str] = None
    is_active: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True

class EduCollegeAssignmentResponse(BaseModel):
    id: int
    company_id: int
    subject_id: int
    employee_id: int
    is_primary: bool
    assigned_at: datetime.datetime
    employee: Optional[EmployeeResponse] = None

    class Config:
        from_attributes = True

class EduCollegeSubjectDetailResponse(EduCollegeSubjectResponse):
    faculty: List[EduCollegeAssignmentResponse] = []

    class Config:
        from_attributes = True

class AvailableTeacherResponse(BaseModel):
    id: int
    name: str
    employee_code: str
    designation: Optional[str] = None
    subject_count: int = 0
    department_name: Optional[str] = None

    class Config:
        from_attributes = True

class EduUpdateStudents(BaseModel):
    total_students: int
