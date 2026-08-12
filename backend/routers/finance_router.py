from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy.orm import Session
from sqlalchemy import extract, func
from typing import List, Optional
import models, schemas
from auth import get_current_user, require_roles, require_permission, require_module
from database import get_db
import datetime

# Modular & Extensible Payroll and PDF modules
from utils.payroll_calculator import get_payroll_breakdown
from utils.pdf_generator import generate_payslip_pdf

router = APIRouter(
    prefix="/api/finance", 
    tags=["finance"],
    dependencies=[
        Depends(require_module("finance")),
        Depends(require_roles(["finance", "admin", "superadmin", "hr"]))
    ]
)

# ── Expense Endpoints ────────────────────────────────────────────────────────

@router.get("/expenses", response_model=List[schemas.ExpenseResponse])
def get_expenses(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    role_lower = current_user.role.lower() if current_user.role else ""
    if role_lower not in ["finance", "accountant", "admin", "superadmin", "hr"]:
        if current_user.role_obj:
            permissions = [p.name for p in current_user.role_obj.permissions]
            if "finance.manage_expenses" not in permissions:
                raise HTTPException(status_code=403, detail="Not authorized to view expenses")
        else:
            raise HTTPException(status_code=403, detail="Not authorized to view expenses")

    query = db.query(models.Expense)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Expense.company_id == current_user.company_id)
    return query.all()

@router.post("/expenses", response_model=schemas.ExpenseResponse)
def create_expense(expense: schemas.ExpenseCreate, db: Session = Depends(get_db), current_user = Depends(require_permission("finance.manage_expenses"))):
    new_expense = models.Expense(
        company_id=current_user.company_id,
        title=expense.title,
        amount=expense.amount,
        category=expense.category,
        description=expense.description,
        date=expense.date,
        submitted_by=current_user.id,
        status="Pending"
    )
    db.add(new_expense)
    db.commit()
    db.refresh(new_expense)
    return new_expense

@router.patch("/expenses/{expense_id}/status", response_model=schemas.ExpenseResponse)
def update_expense_status(
    expense_id: int,
    req: schemas.ExpenseStatusUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    role_lower = current_user.role.lower() if current_user.role else ""
    if role_lower not in ["admin", "superadmin", "hr"]:
        raise HTTPException(
            status_code=403,
            detail="Access denied. Only HR and Admin can approve or reject expenses."
        )
    
    if req.status not in ["Approved", "Rejected", "Pending"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid status. Allowed values are Approved, Rejected, Pending."
        )
        
    expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense request not found")
        
    if current_user.role != "SuperAdmin" and expense.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not authorized to manage this expense resource")
        
    expense.status = req.status
    db.commit()
    db.refresh(expense)
    
    # Log action
    from utils.finance_logger import log_finance_action
    log_finance_action(
        db=db,
        company_id=current_user.company_id,
        user_id=current_user.id,
        action_type="expense_status_updated",
        entity_name="Expense",
        entity_id=expense.id,
        amount=expense.amount,
        description=f"Expense '{expense.title}' status updated to '{expense.status}' by {current_user.name}"
    )
    return expense

# ── Payroll Endpoints ────────────────────────────────────────────────────────

@router.get("/payroll", response_model=List[schemas.PayrollRecordResponse])
def get_payroll_records(db: Session = Depends(get_db), current_user = Depends(require_permission("finance.view_payroll"))):
    query = db.query(models.PayrollRecord)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.PayrollRecord.company_id == current_user.company_id)
    return query.all()

@router.post("/payroll/generate", status_code=201)
def generate_payroll(req: schemas.PayrollGenerate, db: Session = Depends(get_db), current_user = Depends(require_permission("finance.manage_payroll"))):
    # 1. Get all active employees for this company
    query = db.query(models.Employee).filter(models.Employee.is_active == True)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Employee.company_id == current_user.company_id)
    employees = query.all()
    
    generated_count = 0
    for emp in employees:
        # Check if record already exists for this month/year
        existing = db.query(models.PayrollRecord).filter(
            models.PayrollRecord.employee_id == emp.id,
            models.PayrollRecord.month == req.month,
            models.PayrollRecord.year == req.year
        ).first()
        
        if existing:
            continue
            
        # 2. Calculate attendance for the month
        # Simple logic: count days from the 1st to the last day of requested month
        # For MVP, we look for 'Absent' records in the Attendance table
        # We assume 30 days standard month
        absences = db.query(models.Attendance).filter(
            models.Attendance.employee_id == emp.id,
            models.Attendance.status == "Absent",
            models.Attendance.date >= datetime.date(req.year, req.month, 1)
        ).count()
        
        days_present = 30 - absences
        if days_present < 0: days_present = 0
        
        # 3. Calculate salary
        # Net = Base - (Base/30 * absences)
        base_salary = emp.salary or 3000000 # fallback
        daily_rate = base_salary // 30
        deductions = daily_rate * absences
        net_salary = base_salary - deductions
        
        new_payroll = models.PayrollRecord(
            company_id=current_user.company_id,
            employee_id=emp.id,
            month=req.month,
            year=req.year,
            base_salary=base_salary,
            days_present=days_present,
            days_absent=absences,
            total_days=30,
            deductions=deductions,
            bonuses=0,
            net_salary=net_salary,
            status="Paid" # In a real system this would be 'Draft' first
        )
        db.add(new_payroll)
        generated_count += 1
        
    db.commit()
    return {"message": f"Generated {generated_count} payroll records", "month": req.month, "year": req.year}

@router.get("/stats/summary")
def get_finance_summary(db: Session = Depends(get_db), current_user = Depends(require_permission("finance.view_reports"))):
    # Total expenses
    expense_query = db.query(models.Expense).filter(models.Expense.status == "Approved")
    if current_user.role != "SuperAdmin":
        expense_query = expense_query.filter(models.Expense.company_id == current_user.company_id)
    total_expenses = expense_query.all()
    expense_sum = sum(e.amount for e in total_expenses)
    
    # Total payroll (current year)
    current_year = datetime.datetime.now().year
    payroll_query = db.query(models.PayrollRecord).filter(models.PayrollRecord.year == current_year)
    if current_user.role != "SuperAdmin":
        payroll_query = payroll_query.filter(models.PayrollRecord.company_id == current_user.company_id)
    payroll_this_year = payroll_query.all()
    payroll_sum = sum(p.net_salary for p in payroll_this_year)
    
    return {
        "total_expenses": expense_sum,
        "total_payroll_ytd": payroll_sum,
        "currency": "INR",
        "format": "paise"
    }


# ── Feature 1 — Modular Payslip PDF Generator ────────────────────────────────

@router.get("/payroll/{payroll_id}/payslip")
def download_payslip(payroll_id: int, db: Session = Depends(get_db), current_user = Depends(require_permission("finance.view_payroll"))):
    record = db.query(models.PayrollRecord).filter(models.PayrollRecord.id == payroll_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Payroll record not found")
        
    # Enforce multi-tenant boundaries
    if current_user.role != "SuperAdmin" and record.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this payslip")
        
    # Fetch employee and company contexts
    employee = db.query(models.Employee).filter(models.Employee.id == record.employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
        
    company = db.query(models.Company).filter(models.Company.id == record.company_id).first()
    company_name = company.name if company else "Intelicore ERP"
    
    # Calculate dynamic and modular breakdown of components
    breakdown = get_payroll_breakdown(record)
    
    # Generate in-memory PDF stream
    pdf_bytes = generate_payslip_pdf(
        record=record,
        breakdown=breakdown,
        employee_name=employee.name,
        employee_code=employee.employee_code,
        department_name=employee.department.name if employee.department else "General Operations",
        company_name=company_name
    )
    
    month_lbl = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][record.month]
    filename = f"payslip_{employee.employee_code}_{month_lbl}_{record.year}.pdf"
    
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Access-Control-Expose-Headers": "Content-Disposition"
        }
    )


# ── Feature 2 — Budget Management CRUD & Comparisons ───────────────────────

def parse_period(period_str: str):
    """
    Robust period parser handling MM/YYYY or YYYY-MM inputs.
    """
    period_str = period_str.strip()
    if "-" in period_str:
        parts = period_str.split("-")
        if len(parts[0]) == 4:
            return int(parts[1]), int(parts[0])
        else:
            return int(parts[0]), int(parts[1])
    elif "/" in period_str:
        parts = period_str.split("/")
        if len(parts[1]) == 4:
            return int(parts[0]), int(parts[1])
        else:
            return int(parts[1]), int(parts[0])
    raise ValueError("Period must match YYYY-MM or MM/YYYY")


@router.get("/budgets", response_model=List[schemas.BudgetResponse])
def get_budgets(db: Session = Depends(get_db), current_user = Depends(require_permission("finance.manage_expenses"))):
    query = db.query(models.Budget)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Budget.company_id == current_user.company_id)
    return query.all()


@router.post("/budgets", response_model=schemas.BudgetResponse, status_code=201)
def create_budget(req: schemas.BudgetCreate, db: Session = Depends(get_db), current_user = Depends(require_roles("Admin", "Finance"))):
    try:
        month, year = parse_period(req.period)
        period_std = f"{year}-{month:02d}"
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid period format. Use YYYY-MM or MM/YYYY")
        
    # Check if budget already exists
    existing = db.query(models.Budget).filter(
        models.Budget.company_id == current_user.company_id,
        models.Budget.category == req.category,
        models.Budget.period == period_std,
        models.Budget.department_id == req.department_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail=f"Budget already created for category '{req.category}' in period '{period_std}'")
        
    new_budget = models.Budget(
        company_id=current_user.company_id,
        department_id=req.department_id,
        category=req.category,
        amount=req.amount,
        period=period_std,
        spent_amount=0
    )
    db.add(new_budget)
    db.commit()
    db.refresh(new_budget)
    return new_budget


@router.put("/budgets/{budget_id}", response_model=schemas.BudgetResponse)
def update_budget(budget_id: int, req: schemas.BudgetUpdate, db: Session = Depends(get_db), current_user = Depends(require_roles("Admin", "Finance"))):
    budget = db.query(models.Budget).filter(models.Budget.id == budget_id).first()
    if not budget:
        raise HTTPException(status_code=404, detail="Budget target not found")
        
    if current_user.role != "SuperAdmin" and budget.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not authorized to edit this budget resource")
        
    if req.category is not None:
        budget.category = req.category
    if req.amount is not None:
        budget.amount = req.amount
    if req.period is not None:
        try:
            month, year = parse_period(req.period)
            budget.period = f"{year}-{month:02d}"
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid period format")
    if req.department_id is not None:
        budget.department_id = req.department_id if req.department_id > 0 else None
        
    db.commit()
    db.refresh(budget)
    return budget


@router.delete("/budgets/{budget_id}", status_code=204)
def delete_budget(budget_id: int, db: Session = Depends(get_db), current_user = Depends(require_roles("Admin", "Finance"))):
    budget = db.query(models.Budget).filter(models.Budget.id == budget_id).first()
    if not budget:
        raise HTTPException(status_code=404, detail="Budget target not found")
        
    if current_user.role != "SuperAdmin" and budget.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not authorized to edit this budget resource")
        
    db.delete(budget)
    db.commit()
    return Response(status_code=204)


@router.get("/budgets/compare", response_model=List[schemas.BudgetComparison])
def compare_budgets(db: Session = Depends(get_db), current_user = Depends(require_permission("finance.manage_expenses"))):
    company_id = current_user.company_id
    budgets = db.query(models.Budget).filter(models.Budget.company_id == company_id).all()
    
    comparisons = []
    for b in budgets:
        try:
            year, month = map(int, b.period.split("-"))
        except Exception:
            continue
            
        actual_spent = 0
        if b.category == "Salary":
            query = db.query(func.sum(models.PayrollRecord.net_salary))
            if b.department_id:
                query = query.join(models.Employee, models.PayrollRecord.employee_id == models.Employee.id).filter(models.Employee.department_id == b.department_id)
            query = query.filter(
                models.PayrollRecord.company_id == company_id,
                models.PayrollRecord.month == month,
                models.PayrollRecord.year == year
            )
            actual_spent = query.scalar() or 0
        else:
            # sum approved expenses
            query = db.query(func.sum(models.Expense.amount)).filter(
                models.Expense.company_id == company_id,
                models.Expense.status == "Approved",
                models.Expense.category == b.category,
                extract('month', models.Expense.date) == month,
                extract('year', models.Expense.date) == year
            )
            actual_spent = query.scalar() or 0
            
        percentage = round((actual_spent / b.amount) * 100, 2) if b.amount > 0 else 0.0
        
        # Sync spent_amount in budget table
        if b.spent_amount != actual_spent:
            b.spent_amount = actual_spent
            db.add(b)
            
        comparisons.append(schemas.BudgetComparison(
            category=b.category,
            period=b.period,
            budgeted_amount=b.amount,
            actual_spent=actual_spent,
            percentage=percentage,
            department_name=b.department.name if b.department else None
        ))
        
    db.commit()
    return comparisons


# ── Feature 3 — Finance Reports Analytics Aggregate ────────────────────────

@router.get("/reports/data")
def get_reports_data(db: Session = Depends(get_db), current_user = Depends(require_permission("finance.view_reports"))):
    company_id = current_user.company_id
    
    months_list = []
    today = datetime.date.today()
    current_year = today.year
    current_month = today.month
    
    # Generate past 6 months
    for i in range(5, -1, -1):
        m = current_month - i
        y = current_year
        if m <= 0:
            m += 12
            y -= 1
        lbl = f"{['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m]} {y}"
        months_list.append((m, y, lbl))
        
    labels = [item[2] for item in months_list]
    payroll_totals = []
    expense_totals = []
    
    # Standard ERP expense categories + Salary payroll outflow
    categories = ["Travel", "Office", "Marketing", "Salary", "Other"]
    category_outflows = {cat: [0]*6 for cat in categories}
    
    summary_table = []
    
    for idx, (m, y, lbl) in enumerate(months_list):
        # A. Calculate total payroll outflow (sum of net payouts)
        payroll_sum = db.query(func.sum(models.PayrollRecord.net_salary)).filter(
            models.PayrollRecord.company_id == company_id,
            models.PayrollRecord.month == m,
            models.PayrollRecord.year == y
        ).scalar() or 0
        payroll_totals.append(payroll_sum)
        category_outflows["Salary"][idx] = payroll_sum
        
        # B. Calculate total expenses outflow for this month
        expense_sum = db.query(func.sum(models.Expense.amount)).filter(
            models.Expense.company_id == company_id,
            models.Expense.status == "Approved",
            extract('month', models.Expense.date) == m,
            extract('year', models.Expense.date) == y
        ).scalar() or 0
        expense_totals.append(expense_sum)
        
        # C. Expenses categorizations
        for cat in categories:
            if cat == "Salary":
                continue
            cat_sum = db.query(func.sum(models.Expense.amount)).filter(
                models.Expense.company_id == company_id,
                models.Expense.status == "Approved",
                models.Expense.category == cat,
                extract('month', models.Expense.date) == m,
                extract('year', models.Expense.date) == y
            ).scalar() or 0
            category_outflows[cat][idx] = cat_sum
            
        # D. Net balance outflow (sum of outflow is negative cash balance)
        net = - (payroll_sum + expense_sum)
        
        summary_table.append({
            "month": lbl,
            "payroll": payroll_sum,
            "expenses": expense_sum,
            "net": net
        })
        
    return {
        "months": labels,
        "payroll_data": payroll_totals,
        "expense_data": expense_totals,
        "expenses_by_category": category_outflows,
        "summary_table": summary_table
    }
