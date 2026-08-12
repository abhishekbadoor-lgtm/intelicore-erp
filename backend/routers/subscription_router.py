from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
import datetime
import json

from database import get_db
import models
import auth
from config.modules_config import FREE_MODULES, PAID_MODULES
from utils.subscription_utils import (
    can_access_module,
    create_module_data_snapshot,
    mark_module_active
)
from pydantic import BaseModel

router = APIRouter(prefix="/api/subscription", tags=["subscription"])

# ─── PYDANTIC SCHEMAS ───
class SubscribeRequest(BaseModel):
    modules: List[str]
    plan_type: str  # "monthly", "yearly"
    payment_reference: Optional[str] = None

class ToggleModuleRequest(BaseModel):
    module_key: str
    enabled: bool

class CancelRequest(BaseModel):
    reason: Optional[str] = None

class CalculatePriceRequest(BaseModel):
    modules: List[str]
    plan_type: str

class SuperAdminExtendRequest(BaseModel):
    company_id: int
    days: int

class SuperAdminModifyModulesRequest(BaseModel):
    company_id: int
    modules: List[str]

class UpdatePricingRequest(BaseModel):
    modules: dict

class SuperAdminModifySubscriptionRequest(BaseModel):
    company_id: int
    plan_type: str
    status: str
    billing_amount: float
    end_date: datetime.date
    auto_renew: bool
    payment_reference: Optional[str] = None
    notes: Optional[str] = None


# ─── HELPER FOR STATUS RESPONSE ───
def get_subscription_status_response(company_id: int, db: Session):
    # Get active or most recent subscription
    sub = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.company_id == company_id
    ).order_by(models.CompanySubscription.id.desc()).first()

    today = datetime.date.today()
    
    sub_status = "none"
    plan_type = "monthly"
    end_date_str = None
    days_remaining = 0
    subscribed_list = []
    billing_amount = 0.0
    trial_end_date_str = None
    next_billing_date_str = None
    auto_renew = True
    payment_ref = None
    
    if sub:
        plan_type = sub.plan_type
        auto_renew = sub.auto_renew
        billing_amount = sub.billing_amount
        payment_ref = sub.payment_reference
        
        try:
            subscribed_list = json.loads(sub.subscribed_modules)
        except:
            subscribed_list = []
            
        if sub.trial_end_date:
            trial_end_date_str = sub.trial_end_date.isoformat()
            
        if sub.end_date:
            end_date_str = sub.end_date.isoformat()
            next_billing_date_str = end_date_str
            days_remaining = (sub.end_date - today).days
            if days_remaining < 0:
                days_remaining = 0
                
        # Determine current status
        if sub.end_date < today:
            sub_status = "expired"
        else:
            sub_status = sub.status
            
    # Get module statuses (toggles)
    toggles = db.query(models.CompanyModuleStatus).filter(
        models.CompanyModuleStatus.company_id == company_id
    ).all()
    toggle_map = {t.module_key: t.is_enabled for t in toggles}
    
    # Compile all module statuses
    module_statuses = []
    can_access_map = {}
    
    # Free modules
    for m_key in FREE_MODULES:
        name = "HR Management" if m_key == "hr_management" else "Document Vault"
        icon = "👥" if m_key == "hr_management" else "📁"
        desc = "Employee profiles, department directories, and basic attendance records" if m_key == "hr_management" else "Centralized file storage, document sharing, and folder structures"
        m_status = {
            "module_key": m_key,
            "name": name,
            "tier": "free",
            "is_subscribed": True,
            "is_enabled": True,
            "is_free": True,
            "price_monthly": 0,
            "price_yearly": 0,
            "category": "Core",
            "icon": icon,
            "description": desc
        }
        module_statuses.append(m_status)
        can_access_map[m_key] = True
        
    # Paid modules
    for m_key, m_info in PAID_MODULES.items():
        is_sub = m_key in subscribed_list and sub_status in ["active", "trial", "cancelled"]
        is_en = toggle_map.get(m_key, True)
        is_active = m_info.get("is_active", True)
        
        if not is_active and not is_sub:
            continue
            
        m_status = {
            "module_key": m_key,
            "name": m_info["name"],
            "tier": "paid",
            "is_subscribed": is_sub,
            "is_enabled": is_en,
            "is_free": False,
            "price_monthly": m_info["price_monthly"],
            "price_yearly": m_info["price_yearly"],
            "category": m_info["category"],
            "icon": m_info["icon"],
            "description": m_info["description"]
        }
        module_statuses.append(m_status)
        
        # Access evaluation
        if is_sub and is_en:
            can_access_map[m_key] = True
        else:
            can_access_map[m_key] = False
            
    accessible_modules = [m for m, val in can_access_map.items() if val]
    total_paid_modules = len([m for m in subscribed_list if m in PAID_MODULES])
    
    # Retrieve previous data snapshots
    snapshots = db.query(models.ModuleDataSnapshot).filter(
        models.ModuleDataSnapshot.company_id == company_id,
        models.ModuleDataSnapshot.frozen_at.isnot(None)
    ).all()
    
    snapshot_list = []
    for s in snapshots:
        try:
            counts = json.loads(s.record_counts) if s.record_counts else {}
        except:
            counts = {}
        snapshot_list.append({
            "module_key": s.module_key,
            "record_counts": counts,
            "frozen_at": s.frozen_at.isoformat() if s.frozen_at else None
        })
        
    return {
        "free_modules": FREE_MODULES,
        "subscription": {
            "status": sub_status,
            "plan_type": plan_type,
            "end_date": end_date_str,
            "days_remaining": days_remaining,
            "subscribed_modules": subscribed_list,
            "billing_amount": billing_amount,
            "trial_end_date": trial_end_date_str,
            "auto_renew": auto_renew,
            "payment_reference": payment_ref
        },
        "module_statuses": module_statuses,
        "accessible_modules": accessible_modules,
        "total_paid_modules": total_paid_modules,
        "next_billing_date": next_billing_date_str if auto_renew and sub_status in ["active", "trial"] else None,
        "can_access_module": can_access_map,
        "previous_data_snapshots": snapshot_list
    }


# ─── ENDPOINTS ───

@router.get("/status")
def get_status(
    current_user = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    if not current_user.company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
    return get_subscription_status_response(current_user.company_id, db)


@router.post("/subscribe")
def subscribe(
    req: SubscribeRequest,
    current_user = Depends(auth.require_roles("Admin", "SuperAdmin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
        
    # Calculate price
    total_amount = 0.0
    valid_modules = []
    for m in req.modules:
        if m in PAID_MODULES:
            valid_modules.append(m)
            if req.plan_type == "yearly":
                total_amount += PAID_MODULES[m]["price_yearly"]
            else:
                total_amount += PAID_MODULES[m]["price_monthly"]

    today = datetime.date.today()
    duration = 365 if req.plan_type == "yearly" else 30
    end_date = today + datetime.timedelta(days=duration)
    
    # Check if there is any previous subscription
    existing_sub = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.company_id == company_id
    ).first()
    
    trial_end = None
    sub_status = "active"
    
    if not existing_sub:
        trial_end = today + datetime.timedelta(days=14)
        sub_status = "trial"

    # Create new subscription
    new_sub = models.CompanySubscription(
        company_id=company_id,
        plan_type=req.plan_type,
        status=sub_status,
        subscribed_modules=json.dumps(valid_modules),
        billing_amount=total_amount,
        billing_currency="INR",
        start_date=today,
        end_date=end_date,
        trial_end_date=trial_end,
        auto_renew=True,
        payment_reference=req.payment_reference or f"MOCK-PAY-{int(datetime.datetime.utcnow().timestamp())}"
    )
    db.add(new_sub)
    db.commit()
    db.refresh(new_sub)

    # Initialize/update CompanyModuleStatus and snapshots for each paid module
    for m in valid_modules:
        status_row = db.query(models.CompanyModuleStatus).filter(
            models.CompanyModuleStatus.company_id == company_id,
            models.CompanyModuleStatus.module_key == m
        ).first()
        if not status_row:
            status_row = models.CompanyModuleStatus(
                company_id=company_id,
                module_key=m,
                is_enabled=True,
                enabled_at=datetime.datetime.utcnow()
            )
            db.add(status_row)
        else:
            status_row.is_enabled = True
            status_row.enabled_at = datetime.datetime.utcnow()
            
        # Resubscribe logic: update snapshot
        mark_module_active(company_id, m, db)

    # Log to subscription history
    history = models.SubscriptionHistory(
        company_id=company_id,
        subscription_id=new_sub.id,
        event_type="subscribed",
        new_amount=total_amount,
        performed_by=current_user.id,
        notes=f"Subscribed to modules: {', '.join(valid_modules)}. Plan: {req.plan_type}."
    )
    db.add(history)
    db.commit()

    # Synchronize Company.enabled_modules in DB
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if company:
        from routers.edu_employee import get_filtered_modules
        company.enabled_modules = get_filtered_modules(company, db)
        db.commit()

    return get_subscription_status_response(company_id, db)


@router.post("/toggle-module")
def toggle_module(
    req: ToggleModuleRequest,
    current_user = Depends(auth.require_roles("Admin", "SuperAdmin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
        
    if req.module_key in FREE_MODULES:
        raise HTTPException(status_code=400, detail="Free modules cannot be disabled.")

    # Check if module is subscribed
    sub = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.company_id == company_id,
        models.CompanySubscription.status.in_(["active", "trial", "cancelled"])
    ).order_by(models.CompanySubscription.id.desc()).first()

    if not sub:
        raise HTTPException(status_code=400, detail="No active subscription found.")

    try:
        subscribed = json.loads(sub.subscribed_modules)
    except:
        subscribed = []

    if req.module_key not in subscribed:
        raise HTTPException(status_code=400, detail="Module is not part of your active subscription.")

    status_row = db.query(models.CompanyModuleStatus).filter(
        models.CompanyModuleStatus.company_id == company_id,
        models.CompanyModuleStatus.module_key == req.module_key
    ).first()

    now = datetime.datetime.utcnow()
    if not status_row:
        status_row = models.CompanyModuleStatus(
            company_id=company_id,
            module_key=req.module_key,
            is_enabled=req.enabled
        )
        db.add(status_row)
    else:
        status_row.is_enabled = req.enabled

    if req.enabled:
        status_row.enabled_at = now
        event = "module_enabled"
        mark_module_active(company_id, req.module_key, db)
    else:
        status_row.disabled_at = now
        status_row.disabled_by = current_user.id
        event = "module_disabled"
        # Take data snapshot when disabled
        create_module_data_snapshot(company_id, req.module_key, db)

    history = models.SubscriptionHistory(
        company_id=company_id,
        subscription_id=sub.id,
        event_type=event,
        module_key=req.module_key,
        performed_by=current_user.id,
        notes=f"Module {req.module_key} toggled to {req.enabled}."
    )
    db.add(history)
    db.commit()

    # Synchronize Company.enabled_modules in DB
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if company:
        from routers.edu_employee import get_filtered_modules
        company.enabled_modules = get_filtered_modules(company, db)
        db.commit()

    return {
        "module_key": req.module_key,
        "is_enabled": req.enabled,
        "message": f"Module {req.module_key} successfully {'enabled' if req.enabled else 'disabled'}."
    }


@router.post("/cancel")
def cancel_subscription(
    req: CancelRequest,
    current_user = Depends(auth.require_roles("Admin", "SuperAdmin")),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")

    sub = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.company_id == company_id,
        models.CompanySubscription.status.in_(["active", "trial"])
    ).order_by(models.CompanySubscription.id.desc()).first()

    if not sub:
        raise HTTPException(status_code=400, detail="No active subscription found to cancel.")

    sub.auto_renew = False
    sub.status = "cancelled"
    
    # Save snapshots for all subscribed modules
    try:
        subscribed = json.loads(sub.subscribed_modules)
    except:
        subscribed = []
        
    for m in subscribed:
        create_module_data_snapshot(company_id, m, db)

    history = models.SubscriptionHistory(
        company_id=company_id,
        subscription_id=sub.id,
        event_type="cancelled",
        performed_by=current_user.id,
        notes=f"Subscription cancelled. Reason: {req.reason or 'Not provided'}"
    )
    db.add(history)
    db.commit()

    return {
        "message": "Subscription cancelled successfully at end of current period.",
        "access_until": sub.end_date.isoformat() if sub.end_date else None
    }


@router.get("/history")
def get_history(
    limit: int = 10,
    offset: int = 0,
    current_user = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")

    records = db.query(models.SubscriptionHistory).filter(
        models.SubscriptionHistory.company_id == company_id
    ).order_by(models.SubscriptionHistory.created_at.desc()).offset(offset).limit(limit).all()

    total = db.query(models.SubscriptionHistory).filter(
        models.SubscriptionHistory.company_id == company_id
    ).count()

    result = []
    for r in records:
        result.append({
            "id": r.id,
            "event_type": r.event_type,
            "module_key": r.module_key,
            "previous_amount": r.previous_amount,
            "new_amount": r.new_amount,
            "notes": r.notes,
            "created_at": r.created_at.isoformat()
        })

    return {"history": result, "total": total}


@router.get("/pricing")
def get_pricing():
    # Group paid modules by category
    categories = {}
    for m_key, m_info in PAID_MODULES.items():
        cat = m_info["category"]
        if cat not in categories:
            categories[cat] = []
        categories[cat].append({
            "module_key": m_key,
            "name": m_info["name"],
            "description": m_info["description"],
            "price_monthly": m_info["price_monthly"],
            "price_yearly": m_info["price_yearly"],
            "icon": m_info["icon"],
            "is_active": m_info.get("is_active", True)
        })
        
    result = []
    for cat, mods in categories.items():
        result.append({
            "category": cat,
            "modules": mods
        })
        
    return result


@router.post("/calculate-price")
def calculate_price(req: CalculatePriceRequest):
    monthly_total = 0.0
    yearly_total = 0.0
    
    for m in req.modules:
        if m in PAID_MODULES:
            monthly_total += PAID_MODULES[m]["price_monthly"]
            yearly_total += PAID_MODULES[m]["price_yearly"]
            
    # Calculate savings compared to 12 months of monthly plan
    savings = (monthly_total * 12) - yearly_total
    if savings < 0:
        savings = 0.0
        
    return {
        "monthly_total": monthly_total,
        "yearly_total": yearly_total,
        "savings": savings
    }


# ─── SUPERADMIN ENDPOINTS ───

@router.get("/admin/companies")
def superadmin_list_subscriptions(
    current_user = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    companies = db.query(models.Company).all()
    result = []
    for comp in companies:
        # Get active/latest sub
        sub = db.query(models.CompanySubscription).filter(
            models.CompanySubscription.company_id == comp.id
        ).order_by(models.CompanySubscription.id.desc()).first()
        
        try:
            mods = json.loads(sub.subscribed_modules) if sub else []
        except:
            mods = []
            
        result.append({
            "company_id": comp.id,
            "company_name": comp.name,
            "active_modules_count": len(mods),
            "subscribed_modules": mods,
            "plan_type": sub.plan_type if sub else "Free",
            "status": sub.status if sub else "none",
            "end_date": sub.end_date.isoformat() if sub and sub.end_date else None,
            "billing_amount": sub.billing_amount if sub else 0.0,
            "billing_currency": sub.billing_currency if sub else "INR",
            "auto_renew": sub.auto_renew if sub else False,
            "payment_reference": sub.payment_reference if sub else None,
            "notes": sub.notes if sub else None
        })
    return result


@router.post("/admin/extend")
def superadmin_extend_subscription(
    req: SuperAdminExtendRequest,
    current_user = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    sub = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.company_id == req.company_id,
        models.CompanySubscription.status.in_(["active", "trial", "cancelled"])
    ).order_by(models.CompanySubscription.id.desc()).first()
    
    if not sub:
        # Create a basic trial/active sub since none exists
        today = datetime.date.today()
        sub = models.CompanySubscription(
            company_id=req.company_id,
            plan_type="monthly",
            status="active",
            subscribed_modules="[]",
            billing_amount=0.0,
            start_date=today,
            end_date=today + datetime.timedelta(days=req.days),
            auto_renew=True
        )
        db.add(sub)
    else:
        sub.end_date = sub.end_date + datetime.timedelta(days=req.days)
        if sub.status == "expired":
            sub.status = "active"
            
    db.commit()
    db.refresh(sub)
    
    history = models.SubscriptionHistory(
        company_id=req.company_id,
        subscription_id=sub.id,
        event_type="renewed",
        performed_by=current_user.id,
        notes=f"Subscription extended by {req.days} days by SuperAdmin."
    )
    db.add(history)
    db.commit()
    
    return {"message": f"Extended subscription by {req.days} days.", "new_end_date": sub.end_date.isoformat()}


@router.post("/admin/modify-modules")
def superadmin_modify_modules(
    req: SuperAdminModifyModulesRequest,
    current_user = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    # Retrieve active subscription
    sub = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.company_id == req.company_id,
        models.CompanySubscription.status.in_(["active", "trial"])
    ).order_by(models.CompanySubscription.id.desc()).first()
    
    today = datetime.date.today()
    
    # Calculate price
    total_amount = 0.0
    valid_modules = []
    plan_type = "monthly"
    
    if sub:
        plan_type = sub.plan_type
        
    for m in req.modules:
        if m in PAID_MODULES:
            valid_modules.append(m)
            if plan_type == "yearly":
                total_amount += PAID_MODULES[m]["price_yearly"]
            else:
                total_amount += PAID_MODULES[m]["price_monthly"]

    if not sub:
        # Create a new subscription
        sub = models.CompanySubscription(
            company_id=req.company_id,
            plan_type="monthly",
            status="active",
            subscribed_modules=json.dumps(valid_modules),
            billing_amount=total_amount,
            start_date=today,
            end_date=today + datetime.timedelta(days=30),
            auto_renew=True
        )
        db.add(sub)
    else:
        sub.subscribed_modules = json.dumps(valid_modules)
        sub.billing_amount = total_amount
        
    db.commit()
    db.refresh(sub)

    # Make sure all enabled status rows exist and are true, disabled ones handled
    for m in valid_modules:
        status_row = db.query(models.CompanyModuleStatus).filter(
            models.CompanyModuleStatus.company_id == req.company_id,
            models.CompanyModuleStatus.module_key == m
        ).first()
        if not status_row:
            status_row = models.CompanyModuleStatus(
                company_id=req.company_id,
                module_key=m,
                is_enabled=True,
                enabled_at=datetime.datetime.utcnow()
            )
            db.add(status_row)
        else:
            status_row.is_enabled = True
            status_row.enabled_at = datetime.datetime.utcnow()
        mark_module_active(req.company_id, m, db)

    history = models.SubscriptionHistory(
        company_id=req.company_id,
        subscription_id=sub.id,
        event_type="module_added" if len(valid_modules) > 0 else "module_removed",
        performed_by=current_user.id,
        notes=f"Modules modified by SuperAdmin: {', '.join(valid_modules)}."
    )
    db.add(history)
    db.commit()

    # Synchronize Company.enabled_modules in DB
    company = db.query(models.Company).filter(models.Company.id == req.company_id).first()
    if company:
        from routers.edu_employee import get_filtered_modules
        company.enabled_modules = get_filtered_modules(company, db)
        db.commit()
    
    return {"message": "Subscription modules successfully updated by SuperAdmin.", "subscribed_modules": valid_modules}


@router.get("/admin/metrics")
def superadmin_metrics(
    current_user = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    active_subs = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.status.in_(["active", "trial"])
    ).all()
    
    total_mrr = 0.0
    active_companies = len(active_subs)
    
    for sub in active_subs:
        if sub.status == "trial":
            continue
        # If plan is yearly, we divide by 12 for MRR calculation
        if sub.plan_type == "yearly":
            total_mrr += sub.billing_amount / 12.0
        else:
            total_mrr += sub.billing_amount
            
    return {
        "monthly_recurring_revenue": total_mrr,
        "total_active_subscribers": active_companies,
        "total_trial_subscribers": len([s for s in active_subs if s.status == "trial"])
    }


@router.post("/admin/update-pricing")
def superadmin_update_pricing(
    req: UpdatePricingRequest,
    current_user = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    from config.modules_config import PAID_MODULES, save_paid_modules
    
    current_config = dict(PAID_MODULES)
    for m_key, fields in req.modules.items():
        if m_key in current_config:
            if "name" in fields:
                current_config[m_key]["name"] = str(fields["name"])
            if "icon" in fields:
                current_config[m_key]["icon"] = str(fields["icon"])
            if "category" in fields:
                current_config[m_key]["category"] = str(fields["category"])
            if "description" in fields:
                current_config[m_key]["description"] = str(fields["description"])
            if "price_monthly" in fields:
                current_config[m_key]["price_monthly"] = float(fields["price_monthly"])
            if "price_yearly" in fields:
                current_config[m_key]["price_yearly"] = float(fields["price_yearly"])
            if "is_active" in fields:
                current_config[m_key]["is_active"] = bool(fields["is_active"])
                
    save_paid_modules(current_config)
    return {"message": "Pricing and module configuration updated successfully", "pricing": PAID_MODULES}


@router.post("/admin/modify-subscription")
def superadmin_modify_subscription(
    req: SuperAdminModifySubscriptionRequest,
    current_user = Depends(auth.require_roles("SuperAdmin")),
    db: Session = Depends(get_db)
):
    sub = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.company_id == req.company_id
    ).order_by(models.CompanySubscription.id.desc()).first()
    
    today = datetime.date.today()
    previous_amount = sub.billing_amount if sub else 0.0
    
    if not sub:
        # Create a new subscription
        sub = models.CompanySubscription(
            company_id=req.company_id,
            plan_type=req.plan_type,
            status=req.status,
            subscribed_modules="[]",
            billing_amount=req.billing_amount,
            start_date=today,
            end_date=req.end_date,
            auto_renew=req.auto_renew,
            payment_reference=req.payment_reference,
            notes=req.notes
        )
        db.add(sub)
    else:
        sub.plan_type = req.plan_type
        sub.status = req.status
        sub.billing_amount = req.billing_amount
        sub.end_date = req.end_date
        sub.auto_renew = req.auto_renew
        sub.payment_reference = req.payment_reference
        sub.notes = req.notes
        
    db.commit()
    db.refresh(sub)
    
    # Add history log
    history = models.SubscriptionHistory(
        company_id=req.company_id,
        subscription_id=sub.id,
        event_type="plan_change",
        previous_amount=previous_amount,
        new_amount=req.billing_amount,
        performed_by=current_user.id,
        notes=f"Subscription parameters modified by SuperAdmin. Plan: {req.plan_type}, Status: {req.status}, Billing Amount: {req.billing_amount}, End Date: {req.end_date}."
    )
    db.add(history)
    db.commit()
    
    # Synchronize company modules just in case subscription status or plan change changes anything
    company = db.query(models.Company).filter(models.Company.id == req.company_id).first()
    if company:
        from routers.edu_employee import get_filtered_modules
        company.enabled_modules = get_filtered_modules(company, db)
        db.commit()
        
    return {"message": "Subscription details modified successfully by SuperAdmin."}

