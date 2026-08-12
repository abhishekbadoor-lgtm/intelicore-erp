from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
import datetime
from database import get_db
import models
from auth import get_current_user
from timezone_utils import get_company_today

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

def get_target_company_id(current_user: models.User, db: Session) -> int:
    """Helper to retrieve company_id for filtering. SuperAdmin defaults to the first company."""
    if current_user.role == "SuperAdmin":
        first_company = db.query(models.Company).first()
        if not first_company:
            raise HTTPException(status_code=404, detail="No companies exist in the system.")
        return first_company.id
    
    if not current_user.company_id:
        raise HTTPException(status_code=400, detail="User is not associated with a company.")
    return current_user.company_id

def to_date_str(val) -> str:
    """Safely converts a date/datetime database value to YYYY-MM-DD string format."""
    if val is None:
        return ""
    if hasattr(val, "strftime"):
        return val.strftime("%Y-%m-%d")
    # In case it's returned as a string already from SQLite/Postgres
    val_str = str(val)
    if " " in val_str:
        return val_str.split(" ")[0]
    return val_str

# ── 1. HR Analytics Endpoint ──────────────────────────────────────────────────
@router.get("/hr")
def get_hr_analytics(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)
    start_of_month = datetime.date(today.year, today.month, 1)

    # Total employees (active)
    total_employees = db.query(func.count(models.Employee.id)).filter(
        models.Employee.company_id == company_id,
        models.Employee.is_active == True
    ).scalar() or 0

    # Department-wise headcount
    depts = db.query(models.Department).filter(models.Department.company_id == company_id).all()
    dept_headcount = []
    for d in depts:
        count = db.query(func.count(models.Employee.id)).filter(
            models.Employee.department_id == d.id,
            models.Employee.is_active == True
        ).scalar() or 0
        dept_headcount.append({"department": d.name, "count": count})

    # Catch employees without department
    unassigned_count = db.query(func.count(models.Employee.id)).filter(
        models.Employee.company_id == company_id,
        models.Employee.department_id == None,
        models.Employee.is_active == True
    ).scalar() or 0
    if unassigned_count > 0:
        dept_headcount.append({"department": "Unassigned", "count": unassigned_count})

    # Attendance rate this month
    attendance_records = db.query(models.Attendance.status).filter(
        models.Attendance.company_id == company_id,
        models.Attendance.date >= start_of_month
    ).all()
    total_att = len(attendance_records)
    present_att = sum(1 for r in attendance_records if r.status in ["Present", "Late", "Half-Day"])
    attendance_rate = round((present_att / total_att) * 100, 2) if total_att > 0 else 100.0

    # Leave requests pending vs approved
    pending_leaves = db.query(func.count(models.Leave.id)).filter(
        models.Leave.company_id == company_id,
        models.Leave.status == "Pending"
    ).scalar() or 0
    approved_leaves = db.query(func.count(models.Leave.id)).filter(
        models.Leave.company_id == company_id,
        models.Leave.status == "Approved"
    ).scalar() or 0

    return {
        "total_employees": total_employees,
        "department_headcount": dept_headcount,
        "attendance_rate": attendance_rate,
        "leaves_summary": {
            "pending": pending_leaves,
            "approved": approved_leaves
        }
    }

# ── 2. Finance Analytics Endpoint ─────────────────────────────────────────────
@router.get("/finance")
def get_finance_analytics(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)
    start_of_month = datetime.date(today.year, today.month, 1)

    # Total payroll this month (sum of net_salary of PayrollRecord)
    total_payroll = db.query(func.sum(models.PayrollRecord.net_salary)).filter(
        models.PayrollRecord.company_id == company_id,
        models.PayrollRecord.month == today.month,
        models.PayrollRecord.year == today.year
    ).scalar() or 0

    # Total expenses this month
    total_expenses = db.query(func.sum(models.Expense.amount)).filter(
        models.Expense.company_id == company_id,
        models.Expense.status == "Approved",
        models.Expense.date >= start_of_month
    ).scalar() or 0

    # Expense breakdown by category (all-time approved)
    expense_categories = db.query(
        models.Expense.category,
        func.sum(models.Expense.amount).label("total_amount")
    ).filter(
        models.Expense.company_id == company_id,
        models.Expense.status == "Approved"
    ).group_by(models.Expense.category).all()
    
    expense_breakdown = [{"category": cat, "amount": amt} for cat, amt in expense_categories]

    return {
        "total_payroll": total_payroll,
        "total_expenses": total_expenses,
        "expense_breakdown": expense_breakdown
    }

# ── 3. Inventory Analytics Endpoint ───────────────────────────────────────────
@router.get("/inventory")
def get_inventory_analytics(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)
    thirty_days_ago = today - datetime.timedelta(days=30)

    # Total products
    total_products = db.query(func.count(models.Product.id)).filter(
        models.Product.company_id == company_id
    ).scalar() or 0

    # Low stock count
    low_stock_count = db.query(func.count(models.Product.id)).filter(
        models.Product.company_id == company_id,
        models.Product.stock_quantity < 10
    ).scalar() or 0

    # Stock movement summary (last 30 days)
    movements = db.query(
        models.StockMovement.type,
        func.sum(models.StockMovement.quantity).label("total_quantity")
    ).filter(
        models.StockMovement.company_id == company_id,
        models.StockMovement.date >= datetime.datetime.combine(thirty_days_ago, datetime.time.min)
    ).group_by(models.StockMovement.type).all()

    movement_summary = [{"type": m_type, "quantity": qty} for m_type, qty in movements]

    # Daily stock movement trend (last 30 days)
    movement_trend_raw = db.query(
        func.date(models.StockMovement.date).label("m_date"),
        models.StockMovement.type,
        func.sum(models.StockMovement.quantity).label("total_quantity")
    ).filter(
        models.StockMovement.company_id == company_id,
        models.StockMovement.date >= datetime.datetime.combine(thirty_days_ago, datetime.time.min)
    ).group_by(func.date(models.StockMovement.date), models.StockMovement.type).all()

    trend_map = {}
    for i in range(30):
        d = thirty_days_ago + datetime.timedelta(days=i)
        trend_map[d.strftime("%Y-%m-%d")] = {"date": d.strftime("%b %d"), "additions": 0, "deductions": 0}

    for m_date, m_type, qty in movement_trend_raw:
        date_str = to_date_str(m_date)
        if date_str in trend_map:
            q = abs(qty)
            if m_type == "Addition":
                trend_map[date_str]["additions"] += q
            else:
                # Deductions/Sales count as outflow
                trend_map[date_str]["deductions"] += q

    stock_movement_trend = [trend_map[(thirty_days_ago + datetime.timedelta(days=i)).strftime("%Y-%m-%d")] for i in range(30)]

    return {
        "total_products": total_products,
        "low_stock_count": low_stock_count,
        "movement_summary": movement_summary,
        "stock_movement_trend": stock_movement_trend
    }

# ── 4. Sales Analytics Endpoint ───────────────────────────────────────────────
@router.get("/sales")
def get_sales_analytics(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)
    start_of_month = datetime.date(today.year, today.month, 1)

    # Total orders this month
    total_orders = db.query(func.count(models.Order.id)).filter(
        models.Order.company_id == company_id,
        models.Order.created_at >= datetime.datetime.combine(start_of_month, datetime.time.min)
    ).scalar() or 0

    # Total revenue this month
    total_revenue = db.query(func.sum(models.Order.total_amount)).filter(
        models.Order.company_id == company_id,
        models.Order.status != "Cancelled",
        models.Order.created_at >= datetime.datetime.combine(start_of_month, datetime.time.min)
    ).scalar() or 0

    # Top 5 customers by order value (all-time approved)
    top_custs = db.query(
        models.Customer.name,
        func.sum(models.Order.total_amount).label("revenue")
    ).join(models.Order, models.Order.customer_id == models.Customer.id)\
     .filter(models.Customer.company_id == company_id, models.Order.status != "Cancelled")\
     .group_by(models.Customer.id, models.Customer.name)\
     .order_by(desc("revenue"))\
     .limit(5).all()

    top_customers = [{"name": name, "value": rev} for name, rev in top_custs]

    # Daily revenue trend (this month)
    days_in_month = (today - start_of_month).days + 1
    revenue_trend_raw = db.query(
        func.date(models.Order.created_at).label("o_date"),
        func.sum(models.Order.total_amount).label("daily_rev")
    ).filter(
        models.Order.company_id == company_id,
        models.Order.status != "Cancelled",
        models.Order.created_at >= datetime.datetime.combine(start_of_month, datetime.time.min)
    ).group_by(func.date(models.Order.created_at)).all()

    rev_map = {}
    for i in range(days_in_month):
        d = start_of_month + datetime.timedelta(days=i)
        rev_map[d.strftime("%Y-%m-%d")] = {"date": d.strftime("%b %d"), "revenue": 0}

    for o_date, rev in revenue_trend_raw:
        date_str = to_date_str(o_date)
        if date_str in rev_map:
            rev_map[date_str]["revenue"] = rev

    revenue_trend = [rev_map[(start_of_month + datetime.timedelta(days=i)).strftime("%Y-%m-%d")] for i in range(days_in_month)]

    return {
        "total_orders": total_orders,
        "total_revenue": total_revenue,
        "top_customers": top_customers,
        "revenue_trend": revenue_trend
    }

# ── 5. Combined Summary Endpoint ──────────────────────────────────────────────
@router.get("/summary")
def get_dashboard_summary(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    return {
        "hr": get_hr_analytics(db, current_user),
        "finance": get_finance_analytics(db, current_user),
        "inventory": get_inventory_analytics(db, current_user),
        "sales": get_sales_analytics(db, current_user)
    }
