from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
import models
from database import get_db
from auth import get_current_user, require_roles, require_permission, require_module
import datetime

router = APIRouter(
    prefix="/api/finance/vendors",
    tags=["finance-vendors"],
    dependencies=[
        Depends(require_module("finance")),
        Depends(require_roles(["finance", "admin", "superadmin"]))
    ]
)

class VendorCreate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    vendor_code: Optional[str] = None
    gstin: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_no: Optional[str] = None
    bank_ifsc: Optional[str] = None
    address: Optional[str] = None

class VendorUpdate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    gstin: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_no: Optional[str] = None
    bank_ifsc: Optional[str] = None
    address: Optional[str] = None

@router.get("")
def get_vendors(search: Optional[str] = None, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    query = db.query(models.OdooVendor).filter(models.OdooVendor.company_id == company_id)
    if search:
        query = query.filter(
            (models.OdooVendor.name.ilike(f"%{search}%")) |
            (models.OdooVendor.vendor_code.ilike(f"%{search}%")) |
            (models.OdooVendor.gstin.ilike(f"%{search}%"))
        )
    vendors = query.order_by(models.OdooVendor.name).all()
    
    # Auto-populate vendor_code if missing
    updated = False
    for idx, v in enumerate(vendors):
        if not v.vendor_code:
            # Generate a default code using ID
            v.vendor_code = f"VEND-L-{v.id:04d}"
            db.add(v)
            updated = True
    if updated:
        db.commit()
        # Reload query to have updated records
        vendors = query.order_by(models.OdooVendor.name).all()
        
    return vendors

@router.post("", status_code=201)
def create_vendor(req: VendorCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    
    # Generate unique vendor code if not provided
    vendor_code = req.vendor_code
    if not vendor_code:
        # Get count or max ID
        max_id = db.query(models.OdooVendor).order_by(models.OdooVendor.id.desc()).first()
        next_id = (max_id.id + 1) if max_id else 1
        vendor_code = f"VEND-L-{next_id:04d}"
        
    # Check duplicate code
    existing = db.query(models.OdooVendor).filter(
        models.OdooVendor.company_id == company_id,
        models.OdooVendor.vendor_code == vendor_code
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Vendor with this code already exists")
        
    new_vendor = models.OdooVendor(
        company_id=company_id,
        name=req.name,
        email=req.email,
        phone=req.phone,
        vendor_code=vendor_code,
        gstin=req.gstin,
        bank_name=req.bank_name,
        bank_account_no=req.bank_account_no,
        bank_ifsc=req.bank_ifsc,
        address=req.address,
        odoo_partner_id=None,
        synced_at=datetime.datetime.utcnow()
    )
    db.add(new_vendor)
    db.commit()
    db.refresh(new_vendor)
    return new_vendor

@router.put("/{id}")
def update_vendor(id: int, req: VendorUpdate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    vendor = db.query(models.OdooVendor).filter(
        models.OdooVendor.id == id,
        models.OdooVendor.company_id == current_user.company_id
    ).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
        
    vendor.name = req.name
    vendor.email = req.email
    vendor.phone = req.phone
    vendor.gstin = req.gstin
    vendor.bank_name = req.bank_name
    vendor.bank_account_no = req.bank_account_no
    vendor.bank_ifsc = req.bank_ifsc
    vendor.address = req.address
    
    db.commit()
    db.refresh(vendor)
    return vendor

@router.delete("/{id}")
def delete_vendor(id: int, db: Session = Depends(get_db), current_user = Depends(require_roles("Admin", "finance"))):
    vendor = db.query(models.OdooVendor).filter(
        models.OdooVendor.id == id,
        models.OdooVendor.company_id == current_user.company_id
    ).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
        
    db.delete(vendor)
    db.commit()
    return {"message": "Vendor deleted successfully"}
