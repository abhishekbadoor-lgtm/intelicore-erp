from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from datetime import timedelta
from database import get_db
import models
import schemas
import auth


router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/register", response_model=schemas.UserResponse)
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):

    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    # Fetch the role object if a role name is provided
    role_obj = db.query(models.Role).filter(models.Role.name == user.role).first()
    hashed_pwd = auth.get_password_hash(user.password)
    new_user = models.User(
        name=user.name,
        email=user.email,
        password_hash=hashed_pwd,
        role=user.role,
        role_id=role_obj.id if role_obj else None,
        company_id=user.company_id,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@router.post("/login", response_model=schemas.Token)
def login(user: schemas.UserLogin, db: Session = Depends(get_db)):
    # Ensure at least one identifier is provided
    if not (user.email or user.username):
        raise HTTPException(status_code=400, detail="No login identifier provided")

    # Build query based on provided identifier
    query = db.query(models.User)
    if user.email:
        query = query.filter(func.lower(models.User.email) == user.email.lower())
    elif user.username:
        query = query.filter(func.lower(models.User.name) == user.username.lower())
    db_user = query.first()

    # Debug logging
    print("DEBUG: Retrieved user:", db_user.email if db_user else None)
    print("DEBUG: Stored hash:", db_user.password_hash if db_user else None)
    print("DEBUG: Password match:", auth.verify_password(user.password, db_user.password_hash) if db_user else False)

    # Verify password
    if not db_user or not auth.verify_password(user.password, db_user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email, username, or password")

    # Check company approval and activation status
    if db_user.company_id:
        company = db.query(models.Company).filter(models.Company.id == db_user.company_id).first()
        if company:
            if not company.is_approved:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Your company registration is pending verification. A Super Admin will review and approve your account shortly."
                )
            if not company.is_active:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Company account is inactive/suspended. Please contact support."
                )

    # Create JWT token
    access_token_expires = timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = auth.create_access_token(
        data={"sub": db_user.email, "role": db_user.role, "company_id": db_user.company_id},
        expires_delta=access_token_expires,
    )
    # Audit log
    new_log = models.AuditLog(
        company_id=db_user.company_id,
        user_id=db_user.id,
        action="LOGIN",
        details=f"User {db_user.email} logged in successfully",
    )
    db.add(new_log)
    db.commit()
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": db_user.role,
        "company_id": db_user.company_id,
        "full_name": db_user.name,
        "user_id": db_user.id
    }

@router.post("/forgot-password")
def forgot_password(req: schemas.ForgotPasswordRequest, db: Session = Depends(get_db)):
    import re
    # Validate email format
    email_regex = r"^[^\s@]+@[^\s@]+\.[^\s@]+$"
    if not re.match(email_regex, req.email):
        raise HTTPException(status_code=400, detail="Invalid email format")

    user = db.query(models.User).filter(models.User.email == req.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="No user registered with this email address")

    # Generate a 6-digit verification code
    import random
    import datetime
    code = "".join([str(random.randint(0, 9)) for _ in range(6)])

    # Delete any previous codes for this email
    db.query(models.PasswordResetCode).filter(models.PasswordResetCode.email == req.email).delete()

    # Store the new verification code (valid for 15 minutes)
    expires_at = datetime.datetime.utcnow() + datetime.timedelta(minutes=15)
    reset_code = models.PasswordResetCode(
        email=req.email,
        code=code,
        expires_at=expires_at,
        is_verified=False
    )
    db.add(reset_code)
    db.commit()

    print(f"PASSWORD RESET VERIFICATION CODE FOR {req.email}: {code}")

    # Dispatch email via SMTP
    from utils.email_sender import send_otp_email
    email_sent = send_otp_email(req.email, code)

    return {
        "message": "Verification code has been sent to your email address." if email_sent else "Verification code generated (please configure Gmail SMTP in backend/.env).",
        "email": req.email,
        "dev_code": code,
        "email_sent": email_sent
    }


@router.post("/verify-code")
def verify_code(req: schemas.VerifyCodeRequest, db: Session = Depends(get_db)):
    import datetime
    db_code = db.query(models.PasswordResetCode).filter(
        models.PasswordResetCode.email == req.email,
        models.PasswordResetCode.code == req.code
    ).first()

    if not db_code:
        raise HTTPException(status_code=400, detail="Invalid verification code")

    if db_code.expires_at < datetime.datetime.utcnow():
        raise HTTPException(status_code=400, detail="Verification code has expired")

    db_code.is_verified = True
    db.commit()

    # Generate a temporary reset token that encodes email verification (valid for 10 minutes)
    reset_token = auth.create_access_token(
        data={"sub": req.email, "verified": True},
        expires_delta=datetime.timedelta(minutes=10)
    )

    return {
        "message": "Code verified successfully.",
        "reset_token": reset_token
    }


@router.post("/reset-password")
def reset_password(req: schemas.PasswordReset, db: Session = Depends(get_db)):
    try:
        payload = auth.decode_token(req.token)
        email = payload.get("sub")
        verified = payload.get("verified", False)

        if not email:
            raise HTTPException(status_code=400, detail="Invalid token payload")

        # Verify that the email was successfully verified via OTP
        if not verified:
            raise HTTPException(status_code=400, detail="Email verification required")

        user = db.query(models.User).filter(models.User.email == email).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        user.password_hash = auth.get_password_hash(req.new_password)
        db.commit()

        # Clean up the reset code
        db.query(models.PasswordResetCode).filter(models.PasswordResetCode.email == email).delete()
        db.commit()

        return {"message": "Password has been reset successfully."}
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=400, detail=f"Failed to reset password: {str(e)}")

@router.get("/profile", response_model=schemas.UserResponse)
def get_profile(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Fetch profile of the current authenticated user."""
    user_response = schemas.UserResponse.model_validate(current_user)
    if user_response.company:
        from routers.edu_employee import get_filtered_modules
        user_response.company.enabled_modules = get_filtered_modules(current_user.company, db)
    return user_response

