from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from database import get_db
import models
import schemas
import auth

router = APIRouter(prefix="/api/companies", tags=["companies"])

@router.post("/register", response_model=schemas.CompanyResponse)
def register_company(reg_request: schemas.CompanyRegistrationRequest, db: Session = Depends(get_db)):
    # 1. Check if email already exists
    existing_user = db.query(models.User).filter(models.User.email == reg_request.admin_user.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    from industry_config import INDUSTRY_MODULES
    modules = INDUSTRY_MODULES.get(reg_request.company.industry, INDUSTRY_MODULES["Other"])

    # 2. Create Company
    db_company = models.Company(
        name=reg_request.company.name,
        email=reg_request.company.email,
        phone=reg_request.company.phone,
        address=reg_request.company.address,
        industry=reg_request.company.industry,
        company_size=reg_request.company.company_size,
        timezone=reg_request.company.timezone,
        is_active=False,  # Needs Super Admin approval
        is_approved=False,
        enabled_modules=modules
    )
    db.add(db_company)
    db.commit()
    db.refresh(db_company)

    # 3. Create Admin User for this company
    # Fetch the "Admin" role object
    admin_role = db.query(models.Role).filter(models.Role.name == "Admin").first()
    
    hashed_pwd = auth.get_password_hash(reg_request.admin_user.password)
    new_user = models.User(
        company_id=db_company.id,
        name=reg_request.admin_user.name,
        email=reg_request.admin_user.email,
        password_hash=hashed_pwd,
        role="Admin", # Legacy role string
        role_id=admin_role.id if admin_role else None
    )
    db.add(new_user)
    db.flush() # Flush to get new_user.id
    
    # Create employee record for Admin user
    emp_code = f"ADM-{new_user.id:04d}"
    new_employee = models.Employee(
        company_id=db_company.id,
        user_id=new_user.id,
        name=new_user.name or "Admin",
        employee_code=emp_code,
        designation="Company Administrator",
        is_active=True
    )
    db.add(new_employee)
    
    # 4. Initial Audit Log
    new_log = models.AuditLog(
        company_id=db_company.id,
        action="COMPANY_REGISTERED",
        details=f"Company {db_company.name} registered by {new_user.email}"
    )
    db.add(new_log)
    
    db.commit()
    db.refresh(db_company)

    return db_company

@router.post("/onboarding/complete")
def complete_onboarding(current_user: models.User = Depends(auth.require_roles("Admin")), db: Session = Depends(get_db)):
    if not current_user.company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
    
    company = db.query(models.Company).filter(models.Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company.onboarding_completed = True
    db.commit()
    return {"message": "Onboarding marked as completed"}

@router.get("/", response_model=List[schemas.CompanyResponse])
def list_companies(
    current_user: models.User = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    """Only SuperAdmin can list all companies."""
    return db.query(models.Company).all()

@router.get("/{company_id}", response_model=schemas.CompanyResponse)
def get_company(
    company_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Users can only see their own company unless they are SuperAdmin."""
    if current_user.role != "SuperAdmin" and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized to view this company")
    
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return company

@router.put("/{company_id}/status")
def update_company_status(
    company_id: int,
    status_update: schemas.CompanyStatusUpdate, # Need to define this or just use a dict/Body
    current_user: models.User = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    """SuperAdmin can approve (activate) or suspend (deactivate) a company."""
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company.is_active = status_update.is_active
    if status_update.is_active:
        company.is_approved = True
    db.commit()
    return {"message": "Company status updated", "is_active": company.is_active}

@router.put("/{company_id}/modules", response_model=schemas.CompanyResponse)
def update_company_modules(
    company_id: int,
    module_update: schemas.CompanyModulesUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Allow Company Admin or SuperAdmin to enable/disable features."""
    if current_user.role != "SuperAdmin" and (current_user.role != "Admin" or current_user.company_id != company_id):
        raise HTTPException(status_code=403, detail="Not authorized to update modules for this company")
    
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company.enabled_modules = module_update.enabled_modules
    db.commit()
    db.refresh(company)
    return company

@router.put("/{company_id}/subscription", response_model=schemas.CompanyResponse)
def update_company_subscription(
    company_id: int,
    subscription_update: schemas.CompanySubscriptionUpdate,
    current_user: models.User = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    """SuperAdmin can update a company's subscription."""
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company.subscription_plan = subscription_update.subscription_plan
    company.subscription_status = subscription_update.subscription_status
    company.subscription_end_date = subscription_update.subscription_end_date
    db.commit()
    db.refresh(company)
    return company
