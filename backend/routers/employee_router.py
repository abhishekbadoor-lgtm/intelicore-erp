from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import datetime
from datetime import timezone

from database import get_db
import models
import schemas
from auth import get_current_user, get_password_hash, verify_password
from timezone_utils import get_company_now, get_company_today
from odoo_client import odoo_client
from routers.communication_router import get_active_announcements

router = APIRouter(prefix="/api/employee", tags=["employee-portal"])

@router.get("/me", response_model=schemas.EmployeeResponse)
def get_my_employee_profile(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Fetch the employee profile associated with the current user."""
    if not current_user.employee:
        raise HTTPException(status_code=404, detail="Employee record not found for this user")
    return current_user.employee

@router.get("/dashboard-summary", response_model=schemas.EmployeePortalSummary)
def get_dashboard_summary(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Fetch summary data for the employee dashboard."""
    if not current_user.employee:
        raise HTTPException(status_code=404, detail="Employee record not found")
    
    emp = current_user.employee
    # Get today's date in company timezone
    tz_str = current_user.company.timezone if current_user.company else "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    # 1. Attendance today
    attendance = db.query(models.Attendance).filter(
        models.Attendance.employee_id == emp.id,
        models.Attendance.date == today
    ).first()
    
    # 2. Recent Announcements
    announcements = get_active_announcements(
        db,
        company_id=current_user.company_id,
        limit=3
    )
    
    # 3. Tasks (Placeholder logic)
    task_count = db.query(models.Task).filter(
        models.Task.assigned_to == emp.id,
        models.Task.status != "Done"
    ).count()

    # 4. Notifications
    notif_count = db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.is_read == False
    ).count()

    # 5. Dynamic Leave Balance Calculation (Policy settings + Deficits)
    company = current_user.company
    leave_days_casual = company.leave_days_casual if (company and company.leave_days_casual is not None) else 10
    leave_days_sick = company.leave_days_sick if (company and company.leave_days_sick is not None) else 10
    leave_days_annual = company.leave_days_annual if (company and company.leave_days_annual is not None) else 15
    working_hours_required = company.working_hours_required if (company and company.working_hours_required is not None) else 8

    # Fetch approved leave days
    approved_leaves = db.query(models.Leave).filter(
        models.Leave.employee_id == emp.id,
        models.Leave.status == "Approved"
    ).all()

    approved_casual = 0
    approved_sick = 0
    approved_annual = 0

    for l in approved_leaves:
        days = (l.end_date - l.start_date).days + 1
        days = max(1, days)
        l_type = l.leave_type.lower()
        if "casual" in l_type:
            approved_casual += days
        elif "sick" in l_type or "medical" in l_type:
            approved_sick += days
        elif "annual" in l_type or "vacation" in l_type:
            approved_annual += days

    # Fetch attendance deficit
    attendance_records = db.query(models.Attendance).filter(
        models.Attendance.employee_id == emp.id,
        models.Attendance.check_in.isnot(None),
        models.Attendance.check_out.isnot(None)
    ).all()

    total_deficit_hours = 0.0
    for att in attendance_records:
        duration = (att.check_out - att.check_in).total_seconds() / 3600.0
        duration = max(0.0, duration)
        if duration < working_hours_required:
            total_deficit_hours += (working_hours_required - duration)

    automatic_cuts = int(total_deficit_hours // working_hours_required)

    casual_balance = max(0, leave_days_casual - (approved_casual + automatic_cuts))
    sick_balance = max(0, leave_days_sick - approved_sick)
    annual_balance = max(0, leave_days_annual - approved_annual)
    leave_balance = casual_balance + sick_balance + annual_balance

    # 6. Sales Overview (if user has inventory.manage_orders permission)
    total_sales_today = 0
    active_orders_count = 0
    recent_orders = []
    
    has_sales_perm = False
    if current_user.role == "SuperAdmin":
        has_sales_perm = True
    elif current_user.role_obj:
        permissions = [p.name for p in current_user.role_obj.permissions]
        if "inventory.manage_orders" in permissions:
            has_sales_perm = True
            
    if has_sales_perm and current_user.company_id is not None:
        start_of_day = datetime.datetime.combine(today, datetime.time.min)
        end_of_day = datetime.datetime.combine(today, datetime.time.max)
        
        # Calculate total sales today
        orders_today = db.query(models.Order).filter(
            models.Order.company_id == current_user.company_id,
            models.Order.created_at >= start_of_day,
            models.Order.created_at <= end_of_day
        ).all()
        total_sales_today = sum(o.total_amount for o in orders_today)
        
        # Active orders (Pending, Paid, Shipped)
        active_orders_count = db.query(models.Order).filter(
            models.Order.company_id == current_user.company_id,
            models.Order.status.in_(["Paid", "Pending", "Shipped"])
        ).count()
        
        # Recent orders
        recent_orders = db.query(models.Order).filter(
            models.Order.company_id == current_user.company_id
        ).order_by(models.Order.created_at.desc()).limit(4).all()

    return {
        "attendance_today": attendance,
        "leave_balance": leave_balance,
        "casual_balance": casual_balance,
        "sick_balance": sick_balance,
        "annual_balance": annual_balance,
        "automatic_cuts": automatic_cuts,
        "total_deficit_hours": round(total_deficit_hours, 2),
        "working_hours_required": float(working_hours_required),
        "upcoming_tasks": task_count,
        "notifications_count": notif_count,
        "recent_announcements": announcements,
        "total_sales_today": total_sales_today,
        "active_orders_count": active_orders_count,
        "recent_orders": recent_orders
    }

@router.post("/check-in", response_model=schemas.AttendanceResponse)
def employee_check_in(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Self check-in for employees."""
    if not current_user.employee:
        raise HTTPException(status_code=404, detail="Employee record not found")
    
    emp = current_user.employee
    tz_str = current_user.company.timezone if current_user.company else "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    existing = db.query(models.Attendance).filter(
        models.Attendance.employee_id == emp.id,
        models.Attendance.date == today
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Already checked in for today")
    
    new_att = models.Attendance(
        company_id=current_user.company_id,
        employee_id=emp.id,
        date=today,
        check_in=get_company_now(tz_str).replace(tzinfo=None),
        status="Present"
    )
    
    db.add(new_att)
    db.commit()
    db.refresh(new_att)
    
    # Sync to Odoo AFTER local commit
    if emp.odoo_id:
        try:
            # Odoo expects UTC time in string format 'YYYY-MM-DD HH:MM:SS'
            utc_now = datetime.datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
            odoo_att_id = odoo_client.create('hr.attendance', {
                'employee_id': emp.odoo_id,
                'check_in': utc_now
            })
            # Update the local record with the Odoo ID
            new_att.odoo_id = odoo_att_id
            db.commit()
        except Exception as e:
            print(f"Odoo Sync Error (Check-in): {e}")

    return new_att

@router.post("/check-out", response_model=schemas.AttendanceResponse)
def employee_check_out(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Self check-out for employees."""
    if not current_user.employee:
        raise HTTPException(status_code=404, detail="Employee record not found")
    
    emp = current_user.employee
    tz_str = current_user.company.timezone if current_user.company else "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    att = db.query(models.Attendance).filter(
        models.Attendance.employee_id == emp.id,
        models.Attendance.date == today
    ).first()
    
    if not att:
        raise HTTPException(status_code=400, detail="No check-in found for today")
    
    if att.check_out:
        raise HTTPException(status_code=400, detail="Already checked out")
    
    att.check_out = get_company_now(tz_str).replace(tzinfo=None)
    db.commit()
    db.refresh(att)
    
    # Sync to Odoo AFTER local commit
    if att.odoo_id:
        try:
            utc_now = datetime.datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
            odoo_client.write('hr.attendance', [att.odoo_id], {
                'check_out': utc_now
            })
        except Exception as e:
            print(f"Odoo Sync Error (Check-out): {e}")

    return att

@router.get("/leaves", response_model=List[schemas.LeaveResponse])
def get_my_leaves(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if not current_user.employee:
        raise HTTPException(status_code=404, detail="Employee record not found")
    return current_user.employee.leave_requests

@router.post("/leaves", response_model=schemas.LeaveResponse)
def apply_leave(leave: schemas.LeaveCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if not current_user.employee:
        raise HTTPException(status_code=404, detail="Employee record not found")
    
    tz_str = current_user.company.timezone if current_user.company else "Asia/Kolkata"
    today = get_company_today(tz_str)
    if leave.start_date < today:
        raise HTTPException(status_code=400, detail="Leave start date cannot be in the past")

    if leave.end_date < leave.start_date:
        raise HTTPException(status_code=400, detail="End date cannot be before start date")
    
    new_leave = models.Leave(
        **leave.model_dump(exclude={"employee_id"}),  # exclude to avoid duplicate kwarg
        employee_id=current_user.employee.id,
        company_id=current_user.company_id,
        status="Pending"
    )
    db.add(new_leave)
    db.commit()
    db.refresh(new_leave)
    return new_leave

@router.put("/me", response_model=schemas.EmployeeResponse)
def update_my_employee_profile(
    profile_data: schemas.EmployeeProfileUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Update employee details for the logged-in user."""
    if not current_user.employee:
        raise HTTPException(status_code=404, detail="Employee record not found")
    
    emp = current_user.employee
    if profile_data.name is not None:
        emp.name = profile_data.name
        current_user.name = profile_data.name
        
    if profile_data.phone is not None:
        emp.phone = profile_data.phone
        
    if profile_data.address is not None:
        emp.address = profile_data.address
        
    if profile_data.profile_picture is not None:
        emp.profile_picture = profile_data.profile_picture
        
    db.commit()
    db.refresh(emp)
    
    if emp.odoo_id:
        try:
            odoo_payload = {}
            if profile_data.name is not None:
                odoo_payload['name'] = profile_data.name
            if profile_data.phone is not None:
                odoo_payload['mobile_phone'] = profile_data.phone
            if odoo_payload:
                odoo_client.write('hr.employee', [emp.odoo_id], odoo_payload)
        except Exception as e:
            print(f"Odoo Sync Error (Update Profile): {e}")
            
    return emp

@router.post("/change-password")
def change_my_password(
    pwd_data: schemas.EmployeePasswordChange,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Change user password after verifying current password."""
    if not verify_password(pwd_data.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect current password"
        )
    
    current_user.password_hash = get_password_hash(pwd_data.new_password)
    db.commit()
    
    return {"message": "Password changed successfully"}
