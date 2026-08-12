import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func, extract, desc

import models
from database import get_db
from auth import get_current_user, require_roles, require_permission, require_module
from utils.finance_logger import log_finance_action

router = APIRouter(
    prefix="/api/finance/vendor-payments",
    tags=["finance-vendor-payments"],
    dependencies=[
        Depends(require_module("finance")),
        Depends(require_roles(["finance", "admin", "superadmin"]))
    ]
)

# ── Pydantic Models ──────────────────────────────────────────────────────────

class VendorPaymentCreate(BaseModel):
    vendor_name: str
    vendor_id: Optional[int] = None
    vendor_contact: Optional[str] = None
    vendor_email: Optional[str] = None
    payment_reference: Optional[str] = None
    amount: float
    currency: Optional[str] = "INR"
    payment_date: datetime.date
    payment_method: str  # "bank_transfer","cash","cheque","upi","other"
    category: str
    notes: Optional[str] = None

class VendorPaymentUpdate(BaseModel):
    status: str  # "pending","completed","failed","cancelled"
    notes: Optional[str] = None

# ── Endpoints ────────────────────────────────────────────────────────────────

@router.get("")
def get_vendor_payments(
    status: Optional[str] = None,
    category: Optional[str] = None,
    start_date: Optional[datetime.date] = None,
    end_date: Optional[datetime.date] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    company_id = current_user.company_id
    query = db.query(models.VendorPayment).filter(models.VendorPayment.company_id == company_id)
    
    if status:
        query = query.filter(models.VendorPayment.status == status)
    if category:
        query = query.filter(models.VendorPayment.category == category)
    if start_date:
        query = query.filter(models.VendorPayment.payment_date >= start_date)
    if end_date:
        query = query.filter(models.VendorPayment.payment_date <= end_date)
    if search:
        query = query.filter(models.VendorPayment.vendor_name.ilike(f"%{search}%"))
        
    payments = query.all()
    
    # Calculate summary metrics
    total_paid = sum(p.amount for p in payments if p.status == "completed")
    total_pending = sum(p.amount for p in payments if p.status == "pending")
    vendor_count = len(list(set(p.vendor_name for p in payments)))
    payment_count = len(payments)
    
    return {
        "payments": payments,
        "summary": {
            "total_paid": total_paid,
            "total_pending": total_pending,
            "vendor_count": vendor_count,
            "payment_count": payment_count
        }
    }

@router.post("", status_code=201)
def create_vendor_payment(req: VendorPaymentCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be greater than zero")
        
    new_payment = models.VendorPayment(
        company_id=current_user.company_id,
        vendor_id=req.vendor_id,
        vendor_name=req.vendor_name,
        vendor_contact=req.vendor_contact,
        vendor_email=req.vendor_email,
        payment_reference=req.payment_reference,
        amount=req.amount,
        currency=req.currency or "INR",
        payment_date=req.payment_date,
        payment_method=req.payment_method,
        category=req.category,
        notes=req.notes,
        status="pending",
        created_by=current_user.id
    )
    db.add(new_payment)
    db.commit()
    db.refresh(new_payment)
    
    log_finance_action(
        db=db,
        company_id=current_user.company_id,
        user_id=current_user.id,
        action_type="vendor_payment_added",
        entity_name="VendorPayment",
        entity_id=new_payment.id,
        amount=new_payment.amount,
        description=f"Created vendor payment to {new_payment.vendor_name} for {new_payment.amount} {new_payment.currency}"
    )
    return new_payment

@router.patch("/{id}")
def update_vendor_payment(id: int, req: VendorPaymentUpdate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    payment = db.query(models.VendorPayment).filter(
        models.VendorPayment.id == id,
        models.VendorPayment.company_id == current_user.company_id
    ).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Vendor payment not found")
        
    if req.status in ["completed", "approved"]:
        role_lower = current_user.role.lower() if current_user.role else ""
        if role_lower not in ["admin", "superadmin", "finance"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Admin or Finance staff can set payment status to completed or approved."
            )

    if req.status not in ["pending", "completed", "failed", "cancelled"]:
        raise HTTPException(status_code=400, detail="Invalid status value")
        
    payment.status = req.status
    if req.notes is not None:
        payment.notes = req.notes
        
    db.commit()
    db.refresh(payment)
    
    log_finance_action(
        db=db,
        company_id=current_user.company_id,
        user_id=current_user.id,
        action_type="payment_recorded",
        entity_name="VendorPayment",
        entity_id=payment.id,
        amount=payment.amount,
        description=f"Updated status of vendor payment to {payment.vendor_name} to '{payment.status}'"
    )
    return payment

@router.get("/summary")
def get_vendor_payments_summary(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    today = datetime.date.today()
    month, year = today.month, today.year
    
    # query this month's payments
    this_month_query = db.query(models.VendorPayment).filter(
        models.VendorPayment.company_id == company_id,
        extract('month', models.VendorPayment.payment_date) == month,
        extract('year', models.VendorPayment.payment_date) == year
    )
    
    payments_this_month = this_month_query.all()
    
    total_paid_this_month = sum(p.amount for p in payments_this_month if p.status == "completed")
    total_pending_this_month = sum(p.amount for p in payments_this_month if p.status == "pending")
    
    # breakdown by category
    categories_breakdown = db.query(
        models.VendorPayment.category,
        func.sum(models.VendorPayment.amount)
    ).filter(
        models.VendorPayment.company_id == company_id,
        models.VendorPayment.status == "completed",
        extract('month', models.VendorPayment.payment_date) == month,
        extract('year', models.VendorPayment.payment_date) == year
    ).group_by(models.VendorPayment.category).all()
    
    category_list = [
        {"category": c[0], "total": float(c[1] or 0.0)}
        for c in categories_breakdown
    ]
    
    # top 5 vendors by total amount this month
    top_vendors = db.query(
        models.VendorPayment.vendor_name,
        func.sum(models.VendorPayment.amount).label("total_amount")
    ).filter(
        models.VendorPayment.company_id == company_id,
        models.VendorPayment.status == "completed",
        extract('month', models.VendorPayment.payment_date) == month,
        extract('year', models.VendorPayment.payment_date) == year
    ).group_by(models.VendorPayment.vendor_name).order_by(desc("total_amount")).limit(5).all()
    
    vendor_list = [
        {"vendor_name": v[0], "total": float(v[1] or 0.0)}
        for v in top_vendors
    ]
    
    return {
        "total_paid_this_month": total_paid_this_month,
        "total_pending_this_month": total_pending_this_month,
        "categories_breakdown": category_list,
        "top_vendors": vendor_list
    }
