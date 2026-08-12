import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func, extract

import models
from database import get_db
from auth import get_current_user, require_roles, require_permission, require_module
from utils.finance_logger import log_finance_action

router = APIRouter(
    prefix="/api/finance/receivables",
    tags=["finance-receivables"],
    dependencies=[
        Depends(require_module("finance")),
        Depends(require_roles(["finance", "admin", "superadmin"]))
    ]
)

# ── Pydantic Models ──────────────────────────────────────────────────────────

class ReceivableCreate(BaseModel):
    customer_name: str
    invoice_amount: float
    due_date: Optional[datetime.date] = None
    invoice_id: Optional[int] = None
    notes: Optional[str] = None
    amount_received: Optional[float] = 0.0
    payment_date: Optional[datetime.date] = None
    payment_method: Optional[str] = None
    status: Optional[str] = "unpaid"

class ReceivableRecordPayment(BaseModel):
    amount_received: float
    payment_date: datetime.date
    payment_method: str  # "bank_transfer","cash","cheque","upi","other"
    notes: Optional[str] = None

# ── Helper to format/override status ─────────────────────────────────────────

def format_receivable(r: models.InvoicePayment, today: datetime.date):
    # Convert DB model to dict or object and adjust status
    res_dict = {
        "id": r.id,
        "company_id": r.company_id,
        "invoice_id": r.invoice_id,
        "customer_name": r.customer_name,
        "invoice_amount": r.invoice_amount,
        "amount_received": r.amount_received,
        "payment_date": r.payment_date,
        "payment_method": r.payment_method,
        "status": r.status,
        "due_date": r.due_date,
        "notes": r.notes,
        "odoo_id": r.odoo_id,
        "sync_status": r.sync_status,
        "created_at": r.created_at,
        "updated_at": r.updated_at
    }
    
    if r.status in ["unpaid", "partial"] and r.due_date and r.due_date < today:
        res_dict["status"] = "overdue"
        
    return res_dict

# ── Endpoints ────────────────────────────────────────────────────────────────

@router.get("")
def get_receivables(
    status: Optional[str] = None,
    start_date: Optional[datetime.date] = None,
    end_date: Optional[datetime.date] = None,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    company_id = current_user.company_id
    query = db.query(models.InvoicePayment).filter(models.InvoicePayment.company_id == company_id)
    
    if start_date:
        query = query.filter(models.InvoicePayment.due_date >= start_date)
    if end_date:
        query = query.filter(models.InvoicePayment.due_date <= end_date)
        
    all_raw = query.all()
    today = datetime.date.today()
    
    # Format all records, dynamically applying "overdue" status
    formatted_receivables = [format_receivable(r, today) for r in all_raw]
    
    # Filter by status if provided (note status can be 'overdue' which is dynamic)
    if status:
        formatted_receivables = [r for r in formatted_receivables if r["status"] == status]
        
    # Calculate summary metrics
    outstanding = sum(r["invoice_amount"] - r["amount_received"] for r in formatted_receivables if r["status"] != "paid")
    overdue = sum(r["invoice_amount"] - r["amount_received"] for r in formatted_receivables if r["status"] == "overdue")
    
    # collected this month
    collected_query = db.query(models.InvoicePayment).filter(
        models.InvoicePayment.company_id == company_id,
        models.InvoicePayment.payment_date != None,
        extract('month', models.InvoicePayment.payment_date) == today.month,
        extract('year', models.InvoicePayment.payment_date) == today.year
    )
    collected_this_month = sum(r.amount_received for r in collected_query.all())
    
    return {
        "receivables": formatted_receivables,
        "summary": {
            "outstanding": outstanding,
            "overdue": overdue,
            "collected_this_month": collected_this_month
        }
    }

@router.post("", status_code=201)
def create_receivable(req: ReceivableCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    if req.invoice_amount <= 0:
        raise HTTPException(status_code=400, detail="Invoice amount must be greater than zero")
        
    new_receivable = models.InvoicePayment(
        company_id=current_user.company_id,
        invoice_id=req.invoice_id,
        customer_name=req.customer_name,
        invoice_amount=req.invoice_amount,
        amount_received=req.amount_received if req.amount_received is not None else 0.0,
        due_date=req.due_date,
        notes=req.notes,
        status=req.status if req.status is not None else "unpaid",
        payment_date=req.payment_date,
        payment_method=req.payment_method
    )
    db.add(new_receivable)
    db.commit()
    db.refresh(new_receivable)
    
    log_finance_action(
        db=db,
        company_id=current_user.company_id,
        user_id=current_user.id,
        action_type="invoice_created",
        entity_name="InvoicePayment",
        entity_id=new_receivable.id,
        amount=new_receivable.invoice_amount,
        description=f"Recorded receivable invoice from {new_receivable.customer_name} for {new_receivable.invoice_amount}"
    )
    return format_receivable(new_receivable, datetime.date.today())

@router.patch("/{id}")
def record_payment(id: int, req: ReceivableRecordPayment, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    receivable = db.query(models.InvoicePayment).filter(
        models.InvoicePayment.id == id,
        models.InvoicePayment.company_id == current_user.company_id
    ).first()
    if not receivable:
        raise HTTPException(status_code=404, detail="Receivable record not found")
        
    if req.amount_received < 0:
        raise HTTPException(status_code=400, detail="Amount received cannot be negative")
        
    receivable.amount_received = req.amount_received
    receivable.payment_date = req.payment_date
    receivable.payment_method = req.payment_method
    if req.notes is not None:
        receivable.notes = req.notes
        
    # Auto-calculate and update status
    if receivable.amount_received == 0:
        receivable.status = "unpaid"
    elif receivable.amount_received < receivable.invoice_amount:
        receivable.status = "partial"
    else:
        receivable.status = "paid"
        
    db.commit()
    db.refresh(receivable)
    
    log_finance_action(
        db=db,
        company_id=current_user.company_id,
        user_id=current_user.id,
        action_type="receivable_updated",
        entity_name="InvoicePayment",
        entity_id=receivable.id,
        amount=receivable.amount_received,
        description=f"Recorded payment of {receivable.amount_received} from {receivable.customer_name} via {receivable.payment_method}"
    )
    return format_receivable(receivable, datetime.date.today())

@router.get("/summary")
def get_receivables_summary(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    today = datetime.date.today()
    
    all_raw = db.query(models.InvoicePayment).filter(models.InvoicePayment.company_id == company_id).all()
    formatted = [format_receivable(r, today) for r in all_raw]
    
    total_outstanding = sum(r["invoice_amount"] - r["amount_received"] for r in formatted if r["status"] != "paid")
    total_overdue = sum(r["invoice_amount"] - r["amount_received"] for r in formatted if r["status"] == "overdue")
    
    collected_query = db.query(models.InvoicePayment).filter(
        models.InvoicePayment.company_id == company_id,
        models.InvoicePayment.payment_date != None,
        extract('month', models.InvoicePayment.payment_date) == today.month,
        extract('year', models.InvoicePayment.payment_date) == today.year
    )
    collected_this_month = sum(r.amount_received for r in collected_query.all())
    
    # count by status
    status_counts = {
        "unpaid": 0,
        "partial": 0,
        "paid": 0,
        "overdue": 0
    }
    for r in formatted:
        status_counts[r["status"]] = status_counts.get(r["status"], 0) + 1
        
    return {
        "total_outstanding": total_outstanding,
        "total_overdue": total_overdue,
        "collected_this_month": collected_this_month,
        "status_counts": status_counts
    }
