import datetime
import json
from sqlalchemy.orm import Session
from config.modules_config import FREE_MODULES
import models

def can_access_module(company_id: int, module_key: str, db: Session) -> bool:
    if module_key in FREE_MODULES:
        return True

    # Get active subscription
    subscription = db.query(models.CompanySubscription).filter(
        models.CompanySubscription.company_id == company_id,
        models.CompanySubscription.status.in_(["active", "trial", "cancelled"])
    ).order_by(models.CompanySubscription.id.desc()).first()

    if not subscription:
        return False

    # Check status and end date
    if subscription.status == "expired":
        return False
    
    today = datetime.date.today()
    if subscription.end_date < today:
        # If subscription has expired but status is not updated in DB, we should return False
        return False

    try:
        subscribed = json.loads(subscription.subscribed_modules)
    except Exception:
        subscribed = []

    if module_key not in subscribed:
        return False

    # Check module status (ON/OFF toggle)
    module_status = db.query(models.CompanyModuleStatus).filter(
        models.CompanyModuleStatus.company_id == company_id,
        models.CompanyModuleStatus.module_key == module_key
    ).first()

    if not module_status:
        return True # default enabled

    return module_status.is_enabled

def create_module_data_snapshot(company_id: int, module_key: str, db: Session):
    counts = {}
    try:
        if module_key == "finance_payroll":
            payroll_count = db.query(models.PayrollRecord).filter(models.PayrollRecord.company_id == company_id).count()
            expense_count = db.query(models.Expense).filter(models.Expense.company_id == company_id).count()
            counts = {"payroll_records": payroll_count, "expenses": expense_count}
        elif module_key == "inventory_control":
            product_count = db.query(models.Product).filter(models.Product.company_id == company_id).count()
            movement_count = db.query(models.StockMovement).filter(models.StockMovement.company_id == company_id).count()
            counts = {"products": product_count, "stock_movements": movement_count}
        elif module_key == "sales_orders":
            order_count = db.query(models.Order).filter(models.Order.company_id == company_id).count()
            customer_count = db.query(models.Customer).filter(models.Customer.company_id == company_id).count()
            counts = {"orders": order_count, "customers": customer_count}
        elif module_key == "project_management":
            project_count = db.query(models.Project).filter(models.Project.company_id == company_id).count()
            task_count = db.query(models.Task).filter(models.Task.company_id == company_id).count()
            counts = {"projects": project_count, "tasks": task_count}
        elif module_key == "communication":
            message_count = db.query(models.Message).filter(models.Message.company_id == company_id).count()
            announcement_count = db.query(models.Announcement).filter(models.Announcement.company_id == company_id).count()
            counts = {"messages": message_count, "announcements": announcement_count}
        elif module_key == "education_module":
            student_count = db.query(models.EduStudent).filter(models.EduStudent.company_id == company_id).count()
            class_count = db.query(models.EduClass).filter(models.EduClass.company_id == company_id).count()
            counts = {"students": student_count, "classes": class_count}
        elif module_key == "manufacturing_module":
            order_count = db.query(models.ProductionOrder).filter(models.ProductionOrder.company_id == company_id).count()
            line_count = db.query(models.ProductionLine).filter(models.ProductionLine.company_id == company_id).count()
            counts = {"production_orders": order_count, "production_lines": line_count}
        elif module_key == "healthcare_module":
            counts = {"patients": 0, "appointments": 0}
        elif module_key == "ai_insights":
            counts = {"insights_generated": 0}
    except Exception as e:
        print(f"Error gathering snapshot counts for {module_key}: {e}")
        counts = {}

    snapshot = db.query(models.ModuleDataSnapshot).filter(
        models.ModuleDataSnapshot.company_id == company_id,
        models.ModuleDataSnapshot.module_key == module_key
    ).first()

    now = datetime.datetime.utcnow()
    if not snapshot:
        snapshot = models.ModuleDataSnapshot(
            company_id=company_id,
            module_key=module_key,
            last_active_at=now,
            record_counts=json.dumps(counts),
            frozen_at=now
        )
        db.add(snapshot)
    else:
        snapshot.record_counts = json.dumps(counts)
        snapshot.frozen_at = now
    
    db.commit()

def mark_module_active(company_id: int, module_key: str, db: Session):
    snapshot = db.query(models.ModuleDataSnapshot).filter(
        models.ModuleDataSnapshot.company_id == company_id,
        models.ModuleDataSnapshot.module_key == module_key
    ).first()
    
    now = datetime.datetime.utcnow()
    if not snapshot:
        snapshot = models.ModuleDataSnapshot(
            company_id=company_id,
            module_key=module_key,
            last_active_at=now,
            record_counts="{}",
            frozen_at=None
        )
        db.add(snapshot)
    else:
        snapshot.last_active_at = now
        snapshot.frozen_at = None
    db.commit()
