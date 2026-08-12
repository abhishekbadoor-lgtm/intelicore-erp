from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import datetime
from datetime import timezone
import math
from database import get_db
import models
from auth import get_current_user
from timezone_utils import get_company_today
from routers.analytics import get_target_company_id

router = APIRouter() # No prefix or tags here, we include them in main.py

# Response Formatter
def format_response(data, success=True, message=None):
    return {
        "success": success,
        "data": data,
        "message": message,
        "generated_at": datetime.datetime.now(timezone.utc).isoformat()
    }

# Helper to format month names chronologically
def get_month_name(year: int, month: int) -> str:
    dt = datetime.date(year, month, 1)
    return dt.strftime("%B")

# Helper to get the previous N months (including current month)
def get_past_months(today: datetime.date, count: int):
    results = []
    curr_year = today.year
    curr_month = today.month
    for _ in range(count):
        results.append((curr_year, curr_month))
        curr_month -= 1
        if curr_month == 0:
            curr_month = 12
            curr_year -= 1
    results.reverse()
    return results

# Helper to get weekdays between two dates
def get_weekdays_count(start_date: datetime.date, end_date: datetime.date) -> int:
    count = 0
    curr = start_date
    while curr <= end_date:
        if curr.weekday() < 5:  # 0=Monday, 4=Friday
            count += 1
        curr += datetime.timedelta(days=1)
    return max(1, count)

# ── FEATURE 1 — Employee Performance Score ──────────────────────────────────────
@router.get("/employee-performance")
def get_employee_performance(month: int = None, year: int = None, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)

    if month and year:
        import calendar
        last_day = calendar.monthrange(year, month)[1]
        start_date = datetime.date(year, month, 1)
        end_date = datetime.date(year, month, last_day)
        
        # Cap end_date to today if it's the current month/year
        if year == today.year and month == today.month:
            end_date = today
    else:
        start_date = today - datetime.timedelta(days=29)
        end_date = today

    # Fetch active employees
    employees = db.query(models.Employee).filter(
        models.Employee.company_id == company_id,
        models.Employee.is_active == True
    ).all()

    if not employees:
        return format_response(
            data=[],
            message="No active employees found in the company."
        )

    total_weekdays = get_weekdays_count(start_date, end_date)
    rankings = []

    for emp in employees:
        # Component A: Attendance Rate
        attendance_records = db.query(models.Attendance).filter(
            models.Attendance.employee_id == emp.id,
            models.Attendance.date >= start_date,
            models.Attendance.date <= end_date,
            models.Attendance.status.in_(["Present", "Half-Day", "Late"])
        ).all()
        
        present_days = len(attendance_records)
        attendance_rate_percent = min(100.0, round((present_days / total_weekdays) * 100, 1))
        attendance_score = min(33.3, (present_days / total_weekdays) * 33.3)

        # Component B: Task Completion Rate
        tasks = db.query(models.Task).filter(
            models.Task.assigned_to == emp.id,
            models.Task.due_date >= start_date,
            models.Task.due_date <= end_date
        ).all()
        
        total_tasks = len(tasks)
        if total_tasks > 0:
            completed_tasks = sum(1 for t in tasks if t.status.lower() in ["done", "completed"])
            task_completion_percent = round((completed_tasks / total_tasks) * 100, 1)
            task_score = (completed_tasks / total_tasks) * 33.3
        else:
            task_completion_percent = 0.0
            task_score = 16.5  # Neutral score

        # Component C: Leave Frequency
        leaves = db.query(models.Leave).filter(
            models.Leave.employee_id == emp.id,
            models.Leave.status == "Approved"
        ).all()
        
        approved_leave_days = 0
        leave_penalty = 0.0
        for l in leaves:
            overlap_start = max(l.start_date, start_date)
            overlap_end = min(l.end_date, end_date)
            if overlap_start <= overlap_end:
                days = (overlap_end - overlap_start).days + 1
                approved_leave_days += days
                ltype = l.leave_type.lower()
                if "sick" in ltype or "medical" in ltype:
                    leave_penalty += days * 0.5
                elif "annual" in ltype or "earned" in ltype or "privilege" in ltype:
                    leave_penalty += days * 1.0
                elif "casual" in ltype:
                    leave_penalty += days * 1.5
                else:
                    leave_penalty += days * 3.5

        leave_score = max(0.0, 33.3 - leave_penalty)

        # Total score
        total_score = round(attendance_score + task_score + leave_score, 1)
        
        # Classification
        if total_score >= 85.0:
            performance_label = "Excellent"
        elif total_score >= 70.0:
            performance_label = "Good"
        elif total_score >= 50.0:
            performance_label = "Needs Attention"
        else:
            performance_label = "At Risk"

        # Check department
        dept_name = emp.department.name if emp.department else "Unassigned"

        rankings.append({
            "employee_id": emp.id,
            "employee_name": emp.name,
            "department_name": dept_name,
            "profile_photo": None, # Not available in db schema
            "attendance_score": round(attendance_score, 1),
            "task_score": round(task_score, 1),
            "leave_score": round(leave_score, 1),
            "total_score": total_score,
            "performance_label": performance_label,
            "attendance_rate_percent": attendance_rate_percent,
            "task_completion_percent": task_completion_percent,
            "leave_days_taken": approved_leave_days
        })

    # Sort descending by score
    rankings.sort(key=lambda x: x["total_score"], reverse=True)
    return format_response(data=rankings)


@router.get("/employee-performance/{employee_id}/details")
def get_employee_performance_details(employee_id: int, month: int = None, year: int = None, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)

    if month and year:
        import calendar
        last_day = calendar.monthrange(year, month)[1]
        start_date = datetime.date(year, month, 1)
        end_date = datetime.date(year, month, last_day)
        
        # Cap end_date to today if it's the current month/year
        if year == today.year and month == today.month:
            end_date = today
    else:
        start_date = today - datetime.timedelta(days=29)
        end_date = today

    # Fetch employee
    emp = db.query(models.Employee).filter(
        models.Employee.id == employee_id,
        models.Employee.company_id == company_id
    ).first()

    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    # Fetch company leave policies
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    leave_days_casual = company.leave_days_casual if (company and company.leave_days_casual is not None) else 10
    leave_days_sick = company.leave_days_sick if (company and company.leave_days_sick is not None) else 10
    leave_days_annual = company.leave_days_annual if (company and company.leave_days_annual is not None) else 15

    # Leave calculations in the selected calendar year
    year_start = datetime.date(start_date.year, 1, 1)
    year_end = datetime.date(start_date.year, 12, 31)

    approved_leaves = db.query(models.Leave).filter(
        models.Leave.employee_id == employee_id,
        models.Leave.status == "Approved",
        models.Leave.end_date >= year_start,
        models.Leave.start_date <= year_end
    ).all()

    taken_casual = 0
    taken_sick = 0
    taken_annual = 0
    taken_unpaid = 0

    for l in approved_leaves:
        overlap_start = max(l.start_date, year_start)
        overlap_end = min(l.end_date, year_end)
        if overlap_start <= overlap_end:
            days = (overlap_end - overlap_start).days + 1
            ltype = l.leave_type.lower()
            if "casual" in ltype:
                taken_casual += days
            elif "sick" in ltype:
                taken_sick += days
            elif "annual" in ltype or "privilege" in ltype or "earned" in ltype:
                taken_annual += days
            else:
                taken_unpaid += days

    # List of all leave requests (for history tab)
    all_leaves = db.query(models.Leave).filter(
        models.Leave.employee_id == employee_id
    ).order_by(models.Leave.applied_on.desc()).all()

    leaves_list = []
    for l in all_leaves:
        leaves_list.append({
            "id": l.id,
            "leave_type": l.leave_type,
            "start_date": l.start_date.isoformat(),
            "end_date": l.end_date.isoformat(),
            "reason": l.reason,
            "status": l.status,
            "applied_on": l.applied_on.isoformat() if l.applied_on else None,
            "days": (l.end_date - l.start_date).days + 1
        })

    # Department and User details
    dept_name = emp.department.name if emp.department else "Unassigned"
    email = emp.user.email if emp.user else "N/A"

    # Tasks list and stats for the selected period
    tasks = db.query(models.Task).filter(
        models.Task.assigned_to == employee_id,
        models.Task.due_date >= start_date,
        models.Task.due_date <= end_date
    ).order_by(models.Task.due_date.desc()).all()

    task_counts = {"to_do": 0, "in_progress": 0, "review": 0, "done": 0}
    tasks_list = []
    for t in tasks:
        status_lower = t.status.lower().replace(" ", "_")
        if status_lower in task_counts:
            task_counts[status_lower] += 1
        elif status_lower == "completed":
            task_counts["done"] += 1
        
        tasks_list.append({
            "id": t.id,
            "title": t.title,
            "priority": t.priority,
            "status": t.status,
            "due_date": t.due_date.isoformat() if t.due_date else None,
            "project_name": t.project.name if t.project else "General"
        })

    # Attendance logs for the selected period
    attendance_records = db.query(models.Attendance).filter(
        models.Attendance.employee_id == employee_id,
        models.Attendance.date >= start_date,
        models.Attendance.date <= end_date
    ).order_by(models.Attendance.date.desc()).all()

    # Generate daily status trend data for the selected period
    trend = []
    present_count = 0
    absent_count = 0
    half_day_count = 0
    late_count = 0
    leave_count = 0

    total_days_in_period = (end_date - start_date).days + 1
    for i in range(total_days_in_period):
        d = start_date + datetime.timedelta(days=i)
        d_str = d.strftime("%b %d")
        
        att = next((a for a in attendance_records if a.date == d), None)
        on_leave = next((l for l in approved_leaves if l.start_date <= d and l.end_date >= d), None)
        
        status_label = "Absent"
        val = 0.0
        
        if att:
            status_label = att.status
            if att.status == "Present":
                val = 1.0
                present_count += 1
            elif att.status == "Half-Day":
                val = 0.5
                half_day_count += 1
            elif att.status == "Late":
                val = 0.5
                late_count += 1
            elif att.status == "Absent":
                val = 0.0
                absent_count += 1
        elif on_leave:
            status_label = "Leave"
            val = 0.8
            leave_count += 1
        elif d.weekday() >= 5:
            status_label = "Weekend"
            val = None
        else:
            status_label = "Absent"
            val = 0.0
            absent_count += 1
            
        trend.append({
            "date": d_str,
            "full_date": d.isoformat(),
            "value": val,
            "status": status_label
        })

    last_30_days_stats = {
        "Present": present_count,
        "Absent": absent_count,
        "Half-Day": half_day_count,
        "Late": late_count,
        "Leave": leave_count
    }

    # Calculations for Scorecard Summary metrics
    total_weekdays = get_weekdays_count(start_date, end_date)
    present_days = sum(1 for t in trend if t["status"] in ["Present", "Half-Day", "Late"])
    attendance_rate_percent = min(100.0, round((present_days / total_weekdays) * 100, 1))
    attendance_score = min(33.3, (present_days / total_weekdays) * 33.3)

    total_tasks_count = len(tasks)
    if total_tasks_count > 0:
        completed_tasks = sum(1 for t in tasks if t.status.lower() in ["done", "completed"])
        task_completion_percent = round((completed_tasks / total_tasks_count) * 100, 1)
        task_score = (completed_tasks / total_tasks_count) * 33.3
    else:
        task_completion_percent = 0.0
        task_score = 16.5

    approved_leave_days_range = 0
    leave_penalty = 0.0
    for l in approved_leaves:
        overlap_start = max(l.start_date, start_date)
        overlap_end = min(l.end_date, end_date)
        if overlap_start <= overlap_end:
            days = (overlap_end - overlap_start).days + 1
            approved_leave_days_range += days
            ltype = l.leave_type.lower()
            if "sick" in ltype or "medical" in ltype:
                leave_penalty += days * 0.5
            elif "annual" in ltype or "earned" in ltype or "privilege" in ltype:
                leave_penalty += days * 1.0
            elif "casual" in ltype:
                leave_penalty += days * 1.5
            else:
                leave_penalty += days * 3.5

    leave_score = max(0.0, 33.3 - leave_penalty)
    total_score = round(attendance_score + task_score + leave_score, 1)

    if total_score >= 85.0:
        performance_label = "Excellent"
    elif total_score >= 70.0:
        performance_label = "Good"
    elif total_score >= 50.0:
        performance_label = "Needs Attention"
    else:
        performance_label = "At Risk"

    attendance_list = []
    for a in attendance_records:
        attendance_list.append({
            "id": a.id,
            "date": a.date.isoformat(),
            "check_in": a.check_in.isoformat() if a.check_in else None,
            "check_out": a.check_out.isoformat() if a.check_out else None,
            "status": a.status
        })

    data = {
        "employee_id": emp.id,
        "employee_name": emp.name,
        "employee_code": emp.employee_code,
        "designation": emp.designation or "Staff Member",
        "department_name": dept_name,
        "phone": emp.phone or "N/A",
        "address": emp.address or "N/A",
        "date_of_joining": emp.date_of_joining.isoformat() if emp.date_of_joining else "N/A",
        "salary": emp.salary / 100.0 if emp.salary else 0.0,
        "is_active": emp.is_active,
        "email": email,
        "scores": {
            "attendance_score": round(attendance_score, 1),
            "task_score": round(task_score, 1),
            "leave_score": round(leave_score, 1),
            "total_score": total_score,
            "performance_label": performance_label,
            "attendance_rate_percent": attendance_rate_percent,
            "task_completion_percent": task_completion_percent,
            "leave_days_taken_30": approved_leave_days_range
        },
        "leave_summary": {
            "casual": {"allocated": leave_days_casual, "taken": taken_casual, "remaining": max(0, leave_days_casual - taken_casual)},
            "sick": {"allocated": leave_days_sick, "taken": taken_sick, "remaining": max(0, leave_days_sick - taken_sick)},
            "annual": {"allocated": leave_days_annual, "taken": taken_annual, "remaining": max(0, leave_days_annual - taken_annual)},
            "unpaid": {"taken": taken_unpaid}
        },
        "leave_history": leaves_list,
        "task_summary": {
            "counts": task_counts,
            "list": tasks_list
        },
        "attendance_summary": {
            "last_30_days": last_30_days_stats,
            "trend": trend,
            "list": attendance_list
        }
    }

    return format_response(data=data)


# ── FEATURE 2 — Inventory Demand Forecasting ────────────────────────────────────
@router.get("/inventory-forecast")
def get_inventory_forecast(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)
    start_date = today - datetime.timedelta(days=89)

    products = db.query(models.Product).filter(
        models.Product.company_id == company_id
    ).all()

    if not products:
        return format_response(
            data=[],
            message="No inventory products found in the company."
        )

    forecasts = []

    for p in products:
        movements = db.query(models.StockMovement).filter(
            models.StockMovement.product_id == p.id,
            models.StockMovement.date >= datetime.datetime.combine(start_date, datetime.time.min)
        ).all()

        total_consumed = sum(
            abs(m.quantity) for m in movements 
            if m.type in ["Deduction", "Order (Sale)"] or m.quantity < 0
        )

        avg_daily_consumption = total_consumed / 90.0

        if avg_daily_consumption == 0:
            days_remaining = None
            forecast_status = "No Movement"
            estimated_stockout_date = "Never"
            reorder_quantity_suggestion = 0
        else:
            days_remaining = int(round(p.stock_quantity / avg_daily_consumption))
            reorder_quantity_suggestion = math.ceil(avg_daily_consumption * 30)
            estimated_stockout_date = (today + datetime.timedelta(days=days_remaining)).strftime("%Y-%m-%d")

            if days_remaining < 7:
                forecast_status = "Critical"
            elif days_remaining <= 14:
                forecast_status = "Warning"
            elif days_remaining <= 30:
                forecast_status = "Monitor"
            else:
                forecast_status = "Healthy"

        forecasts.append({
            "product_id": p.id,
            "product_name": p.name,
            "sku": p.sku,
            "current_stock": p.stock_quantity,
            "unit": "units", # Default unit
            "total_consumed_90_days": total_consumed,
            "avg_daily_consumption": round(avg_daily_consumption, 2),
            "days_remaining": days_remaining,
            "forecast_status": forecast_status,
            "estimated_stockout_date": estimated_stockout_date,
            "reorder_quantity_suggestion": reorder_quantity_suggestion
        })

    # Sort: Critical (1), Warning (2), Monitor (3), Healthy (4), No Movement (5)
    status_order = {"Critical": 1, "Warning": 2, "Monitor": 3, "Healthy": 4, "No Movement": 5}
    forecasts.sort(key=lambda x: status_order.get(x["forecast_status"], 6))
    
    return format_response(data=forecasts)

# ── FEATURE 3 — Finance Expense Anomaly Detection ──────────────────────────────
@router.get("/expense-anomalies")
def get_expense_anomalies(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)

    current_month_start = datetime.date(today.year, today.month, 1)

    # Fetch last 6 complete months
    complete_months = get_past_months(current_month_start - datetime.timedelta(days=1), 6)
    
    start_year, start_month = complete_months[0]
    start_date = datetime.date(start_year, start_month, 1)
    end_date = current_month_start - datetime.timedelta(days=1)

    # Fetch approved expenses
    current_expenses = db.query(models.Expense).filter(
        models.Expense.company_id == company_id,
        models.Expense.status == "Approved",
        models.Expense.date >= current_month_start
    ).all()

    historical_expenses = db.query(models.Expense).filter(
        models.Expense.company_id == company_id,
        models.Expense.status == "Approved",
        models.Expense.date >= start_date,
        models.Expense.date <= end_date
    ).all()

    if not current_expenses and not historical_expenses:
        return format_response(
            data={"anomalies": [], "normal_categories": []},
            message="No approved expenses found in the company for analysis."
        )

    # Categories list
    categories = set([e.category for e in current_expenses + historical_expenses])
    
    anomalies = []
    normal_categories = []
    total_extra_spend = 0.0

    for cat in categories:
        # Current month spend (in standard unit)
        current_spend = sum(e.amount for e in current_expenses if e.category == cat) / 100.0
        
        # Monthly breakdown for the 6 historical months
        monthly_map = {}
        for y, m in complete_months:
            monthly_map[(y, m)] = 0.0

        for e in historical_expenses:
            if e.category == cat:
                key = (e.date.year, e.date.month)
                if key in monthly_map:
                    monthly_map[key] += e.amount

        breakdown = []
        for y, m in complete_months:
            breakdown.append({
                "month": get_month_name(y, m),
                "year": y,
                "amount": monthly_map[(y, m)] / 100.0
            })

        total_historical_spend = sum(monthly_map.values()) / 100.0
        avg_monthly_spend = total_historical_spend / 6.0

        if avg_monthly_spend > 0:
            deviation_percent = round(((current_spend - avg_monthly_spend) / avg_monthly_spend) * 100, 1)
        else:
            deviation_percent = 100.0 if current_spend > 0 else 0.0

        # Anomaly threshold: current > 1.5 * average
        is_anomalous = current_spend > (avg_monthly_spend * 1.5) and current_spend > 0

        card_data = {
            "category": cat,
            "current_month_spend": round(current_spend, 2),
            "avg_monthly_spend": round(avg_monthly_spend, 2),
            "deviation_percent": deviation_percent
        }

        if is_anomalous:
            severity = "High" if deviation_percent > 100.0 else "Medium"
            card_data["severity"] = severity
            card_data["monthly_breakdown"] = breakdown
            anomalies.append(card_data)
            
            # Sum up extra spend
            extra = max(0.0, current_spend - avg_monthly_spend)
            total_extra_spend += extra
        else:
            normal_categories.append(card_data)

    summary = {
        "total_anomalies_found": len(anomalies),
        "total_extra_spend": round(total_extra_spend, 2),
        "analysis_period": "last 6 months"
    }

    return format_response(data={
        "anomalies": anomalies,
        "normal_categories": normal_categories,
        "summary": summary
    })

# ── FEATURE 4 — Sales Revenue Forecasting ──────────────────────────────────────
@router.get("/sales-forecast")
def get_sales_forecast(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = get_target_company_id(current_user, db)
    tz = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz)

    # Get last 6 complete months
    complete_months = get_past_months(today - datetime.timedelta(days=today.day), 6)
    
    start_year, start_month = complete_months[0]
    start_date = datetime.date(start_year, start_month, 1)
    end_year, end_month = complete_months[-1]
    # Get last day of end month
    if end_month == 12:
        end_date = datetime.date(end_year, 12, 31)
    else:
        end_date = datetime.date(end_year, end_month + 1, 1) - datetime.timedelta(days=1)

    # Fetch orders (excluding Cancelled)
    orders = db.query(models.Order).filter(
        models.Order.company_id == company_id,
        models.Order.status.ilike("cancelled") == False,
        models.Order.created_at >= datetime.datetime.combine(start_date, datetime.time.min),
        models.Order.created_at <= datetime.datetime.combine(end_date, datetime.time.max)
    ).all()

    # If fewer than 2 months of data exist
    # Let's verify that we have at least some orders.
    # Group orders by month
    monthly_rev_map = {}
    monthly_count_map = {}
    for y, m in complete_months:
        monthly_rev_map[(y, m)] = 0.0
        monthly_count_map[(y, m)] = 0

    for o in orders:
        key = (o.created_at.year, o.created_at.month)
        if key in monthly_rev_map:
            monthly_rev_map[key] += o.total_amount
            monthly_count_map[key] += 1

    # Check how many months actually have orders or data
    months_with_data = sum(1 for v in monthly_rev_map.values() if v > 0)
    
    # Wait, the prompt says "If there are fewer than 2 months of data, do not forecast — return a message instead"
    # Even if they are 0 revenue, we have the months structure, but if the database has less than 2 months with non-zero orders,
    # let's return a friendly explanation message.
    if months_with_data < 2:
        return format_response(
            data={
                "monthly_revenue": [],
                "projected_next_month": None,
                "avg_monthly_growth_rate_percent": 0.0,
                "revenue_trend": "Stable",
                "best_month": None,
                "worst_month": None,
                "total_revenue_6_months": 0.0
            },
            message="Fewer than 2 months of sales order data available. Unable to forecast sales trends."
        )

    monthly_revenue = []
    revenues_list = []
    
    for y, m in complete_months:
        rev_std = monthly_rev_map[(y, m)] / 100.0
        revenues_list.append(rev_std)
        monthly_revenue.append({
            "month_name": get_month_name(y, m),
            "year": y,
            "month_number": m,
            "revenue": round(rev_std, 2),
            "order_count": monthly_count_map[(y, m)]
        })

    # Calculate MoM growth rates
    mom_growth_rates = []
    for i in range(1, len(revenues_list)):
        prev = revenues_list[i - 1]
        curr = revenues_list[i]
        if prev > 0:
            rate = (curr - prev) / prev
            mom_growth_rates.append(rate)
        else:
            if curr > 0:
                mom_growth_rates.append(1.0) # 100% growth
            else:
                mom_growth_rates.append(0.0)

    avg_growth_rate = sum(mom_growth_rates) / len(mom_growth_rates) if mom_growth_rates else 0.0
    projected_revenue = revenues_list[-1] * (1.0 + avg_growth_rate)
    projected_revenue = max(0.0, projected_revenue)

    # Next month calendar info
    next_month_year = end_year
    next_month_num = end_month + 1
    if next_month_num == 13:
        next_month_num = 1
        next_month_year += 1

    projected_next_month = {
        "month_name": get_month_name(next_month_year, next_month_num),
        "year": next_month_year,
        "projected_revenue": round(projected_revenue, 2),
        "confidence": "Indicative"
    }

    # Trend
    avg_growth_percent = avg_growth_rate * 100.0
    if avg_growth_percent > 5.0:
        revenue_trend = "Growing"
    elif avg_growth_percent >= -5.0:
        revenue_trend = "Stable"
    else:
        revenue_trend = "Declining"

    # Best and worst months
    indexed_revenue = [(get_month_name(y, m), monthly_rev_map[(y, m)] / 100.0) for y, m in complete_months]
    indexed_revenue.sort(key=lambda x: x[1])

    worst_month = {
        "month_name": indexed_revenue[0][0],
        "revenue": round(indexed_revenue[0][1], 2)
    }
    best_month = {
        "month_name": indexed_revenue[-1][0],
        "revenue": round(indexed_revenue[-1][1], 2)
    }

    total_revenue_6_months = sum(revenues_list)

    return format_response(data={
        "monthly_revenue": monthly_revenue,
        "projected_next_month": projected_next_month,
        "avg_monthly_growth_rate_percent": round(avg_growth_percent, 2),
        "revenue_trend": revenue_trend,
        "best_month": best_month,
        "worst_month": worst_month,
        "total_revenue_6_months": round(total_revenue_6_months, 2)
    })
