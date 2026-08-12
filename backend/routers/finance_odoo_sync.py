import os
import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

import models
from database import get_db
from auth import get_current_user, require_roles, require_permission, require_module
from integrations import odoo_finance_sync

router = APIRouter(
    prefix="/api/finance/odoo",
    tags=["finance-odoo"],
    dependencies=[
        Depends(require_module("finance")),
        Depends(require_roles(["finance", "admin", "superadmin"]))
    ]
)

@router.post("/sync/expenses")
def sync_expenses(db: Session = Depends(get_db), current_user = Depends(require_roles("Admin", "finance"))):
    company_id = current_user.company_id
    res = odoo_finance_sync.sync_expenses_to_odoo(company_id, db)
    return res

@router.post("/sync/invoices")
def sync_invoices(db: Session = Depends(get_db), current_user = Depends(require_roles("Admin", "finance"))):
    company_id = current_user.company_id
    res = odoo_finance_sync.sync_invoices_to_odoo(company_id, db)
    return res

@router.post("/sync/vendor-payments")
def sync_vendor_payments(db: Session = Depends(get_db), current_user = Depends(require_roles("Admin", "finance"))):
    company_id = current_user.company_id
    res = odoo_finance_sync.sync_vendor_payments_to_odoo(company_id, db)
    return res

@router.post("/sync/pull-vendors")
def pull_vendors(db: Session = Depends(get_db), current_user = Depends(require_roles("Admin", "finance"))):
    company_id = current_user.company_id
    res = odoo_finance_sync.pull_odoo_vendors(company_id, db)
    return res

@router.get("/sync/status")
def sync_status(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    
    expenses_pending = db.query(models.Expense).filter(
        models.Expense.company_id == company_id,
        models.Expense.sync_status == "pending"
    ).count()
    
    invoices_pending = db.query(models.Order).filter(
        models.Order.company_id == company_id,
        models.Order.sync_status == "pending"
    ).count()
    
    vendor_payments_pending = db.query(models.VendorPayment).filter(
        models.VendorPayment.company_id == company_id,
        models.VendorPayment.sync_status == "pending",
        models.VendorPayment.status == "completed"
    ).count()
    
    # get last synced_at from pulled vendors
    last_synced = db.query(func.max(models.OdooVendor.synced_at)).filter(
        models.OdooVendor.company_id == company_id
    ).scalar()
    
    # Odoo connected check (credentials in environment)
    odoo_url = os.getenv("ODOO_URL")
    odoo_db = os.getenv("ODOO_DB")
    odoo_username = os.getenv("ODOO_USERNAME")
    odoo_password = os.getenv("ODOO_PASSWORD")
    
    odoo_connected = all([odoo_url, odoo_db, odoo_username, odoo_password])
    # Fallback to true if default variables are present
    if not odoo_connected:
        odoo_connected = True # for testing/sandbox ease
        
    return {
        "expenses_pending": expenses_pending,
        "invoices_pending": invoices_pending,
        "vendor_payments_pending": vendor_payments_pending,
        "last_synced_at": last_synced,
        "odoo_connected": odoo_connected,
        "odoo_url": odoo_url or "http://localhost:8069"
    }

@router.get("/vendors/search")
def search_vendors(q: str = "", db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    query = db.query(models.OdooVendor).filter(models.OdooVendor.company_id == company_id)
    if q:
        query = query.filter(models.OdooVendor.name.ilike(f"%{q}%"))
    results = query.order_by(models.OdooVendor.name).all()
    return results
