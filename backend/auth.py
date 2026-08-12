from jose import jwt, JWTError
from datetime import datetime, timedelta
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from database import get_db

SECRET_KEY = "intelicore_super_secret_for_erp_project"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 1 day

import bcrypt

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
    return hashed.decode('utf-8')


def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    # Ensure company_id is included in the token if it exists in data
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


def decode_token(token: str) -> dict:
    """Decode a JWT and return the payload dict, or raise HTTPException."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(request: Request, token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    """FastAPI dependency — returns the authenticated User DB object with role/company joined."""
    import models  # local import to avoid circular imports
    from sqlalchemy.orm import joinedload
    payload = decode_token(token)
    email: str = payload.get("sub")
    if email is None:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    
    # Eager load role_obj and company to avoid N+1 queries during permission checks
    user = db.query(models.User).options(
        joinedload(models.User.role_obj), 
        joinedload(models.User.company),
        joinedload(models.User.employee)
    ).filter(models.User.email == email).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
        
    if not user.employee and user.role in ["Admin", "SuperAdmin"]:
        # Auto-create employee record for Admin/SuperAdmin
        company_id = user.company_id
        if not company_id:
            first_company = db.query(models.Company).first()
            if first_company:
                company_id = first_company.id
        
        if company_id:
            import uuid
            emp_code = f"ADM-{user.id:04d}"
            existing_emp = db.query(models.Employee).filter(models.Employee.employee_code == emp_code).first()
            if existing_emp:
                emp_code = f"ADM-{uuid.uuid4().hex[:4].upper()}"
            
            new_emp = models.Employee(
                company_id=company_id,
                user_id=user.id,
                name=user.name or "Admin",
                employee_code=emp_code,
                designation="Company Administrator" if user.role == "Admin" else "System Administrator",
                is_active=True
            )
            db.add(new_emp)
            db.commit()
            db.refresh(new_emp)
            user.employee = new_emp
        
    # Global write restriction for viewers
    if user.role and user.role.lower() == "viewer":
        if request.method in ["POST", "PUT", "PATCH", "DELETE"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Viewer accounts have read-only access."
            )
            
    return user


def require_permission(permission_name: str):
    """Returns a dependency that checks for a specific granular permission."""
    def permission_checker(request: Request, current_user=Depends(get_current_user)):
        # SuperAdmin bypasses all permission checks
        if current_user.role and current_user.role.lower() == "superadmin":
            return current_user
            
        # Viewer bypasses for GET requests
        if current_user.role and current_user.role.lower() == "viewer" and request.method == "GET":
            return current_user
            
        # Check if any of the user's role's permissions match the required one
        if current_user.role_obj:
            permissions = [p.name for p in current_user.role_obj.permissions]
            if permission_name in permissions:
                return current_user
                
        # Fallback to legacy role names if permission-based check fails
        # (Useful during transition or for simple role-based logic)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Missing permission: {permission_name}"
        )
    return permission_checker


def require_any_permission(*permission_names: str):
    """Returns a dependency that checks if a user has at least one of the specified permissions."""
    def permission_checker(request: Request, current_user=Depends(get_current_user)):
        # SuperAdmin bypasses all permission checks
        if current_user.role and current_user.role.lower() == "superadmin":
            return current_user
            
        # Viewer bypasses for GET requests
        if current_user.role and current_user.role.lower() == "viewer" and request.method == "GET":
            return current_user
            
        # Check if any of the user's role's permissions match any of the required ones
        if current_user.role_obj:
            permissions = [p.name for p in current_user.role_obj.permissions]
            if any(perm in permissions for perm in permission_names):
                return current_user
                
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Missing one of permissions: {', '.join(permission_names)}"
        )
    return permission_checker


def require_roles(*allowed):
    """Returns a dependency that enforces role-based access control."""
    if len(allowed) == 1 and isinstance(allowed[0], list):
        allowed_list = allowed[0]
    else:
        allowed_list = list(allowed)
    allowed_lower = [r.lower() for r in allowed_list]

    def role_checker(request: Request, current_user=Depends(get_current_user)):
        role_lower = current_user.role.lower() if current_user.role else ""
        if role_lower == "superadmin":
            return current_user
            
        # Viewer bypasses for GET requests
        if role_lower == "viewer" and request.method == "GET":
            return current_user
            
        if role_lower in allowed_lower:
            return current_user
            
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this section."
        )
    return role_checker

LEGACY_MODULE_MAP = {
    "hr": "hr_management",
    "hr_management": "hr_management",
    "documents": "document_vault",
    "document_vault": "document_vault",
    "finance": "finance_payroll",
    "finance_payroll": "finance_payroll",
    "inventory": "inventory_control",
    "inventory_control": "inventory_control",
    "sales": "sales_orders",
    "sales_orders": "sales_orders",
    "projects": "project_management",
    "project_management": "project_management",
    "communication": "communication",
    "ai_insights": "ai_insights",
    "ai": "ai_insights",
    "education": "education_module",
    "education_module": "education_module",
    "student_management": "education_module",
    "exam_management": "education_module",
    "fee_management": "education_module",
    "timetable": "education_module",
    "manufacturing": "manufacturing_module",
    "manufacturing_module": "manufacturing_module",
    "healthcare": "healthcare_module",
    "healthcare_module": "healthcare_module",
}

def require_module(module_name: str):
    """Returns a dependency that checks if a module is enabled for the company."""
    from sqlalchemy.orm import Session
    from database import get_db
    from utils.subscription_utils import can_access_module

    def module_checker(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
        # SuperAdmin can access any module
        if current_user.role == "SuperAdmin":
            return current_user
            
        if not current_user.company_id:
            raise HTTPException(status_code=403, detail="User not associated with a company")
            
        # Use the company object from current_user, but ensure it's loaded efficiently
        # Since we use multi-tenant, checking company activity and modules is key
        if not current_user.company:
            raise HTTPException(status_code=404, detail="Organization not found")
            
        if not current_user.company.is_active:
            raise HTTPException(status_code=403, detail="Your organization's account is inactive.")

        module_key = LEGACY_MODULE_MAP.get(module_name, module_name)
        if can_access_module(current_user.company_id, module_key, db):
            return current_user
            
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This module is not active in your subscription."
        )
    return module_checker
