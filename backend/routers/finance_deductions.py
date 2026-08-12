import sys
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

# Run silent migration for new columns upon import
try:
    from sqlalchemy import text
    from database import engine
    with engine.connect() as connection:
        connection.execute(text("ALTER TABLE expenses ADD COLUMN IF NOT EXISTS sync_status VARCHAR(20) DEFAULT 'pending';"))
        connection.execute(text("ALTER TABLE expenses ADD COLUMN IF NOT EXISTS odoo_id INTEGER;"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS sync_status VARCHAR(20) DEFAULT 'pending';"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS odoo_id INTEGER;"))
        connection.execute(text("ALTER TABLE finance_deduction_rules ADD COLUMN IF NOT EXISTS employee_id INTEGER;"))
        connection.commit()
        print("Silent migration: columns verified successfully.")
except Exception as e:
    print("Silent migration warning:", e)


router = APIRouter(
    prefix="/api/finance/deductions",
    tags=["finance-deductions"],
    dependencies=[
        Depends(require_module("finance")),
        Depends(require_roles(["finance", "admin", "superadmin"]))
    ]
)

class RuleCreate(BaseModel):
    rule_name: str
    deduction_type: str  # "percentage", "fixed_amount"
    value: float
    applies_to: str = "all_employees"  # "all_employees", "specific_department", "specific_employee"
    department_id: Optional[int] = None
    employee_id: Optional[int] = None
    description: Optional[str] = None

class RuleUpdate(BaseModel):
    rule_name: Optional[str] = None
    value: Optional[float] = None
    is_active: Optional[bool] = None
    description: Optional[str] = None
    applies_to: Optional[str] = None
    department_id: Optional[int] = None
    employee_id: Optional[int] = None

class CalculationRequest(BaseModel):
    employee_ids: List[int]
    month: int
    year: int

# ── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/rules")
def get_rules(is_active: Optional[bool] = None, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    query = db.query(models.DeductionRule).filter(models.DeductionRule.company_id == current_user.company_id)
    if is_active is not None:
        query = query.filter(models.DeductionRule.is_active == is_active)
    return query.all()

@router.post("/rules", status_code=201)
def create_rule(req: RuleCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    if req.value <= 0:
        raise HTTPException(status_code=400, detail="Value must be greater than zero")
    if req.deduction_type == "percentage" and req.value > 100:
        raise HTTPException(status_code=400, detail="Percentage value cannot exceed 100%")
    
    new_rule = models.DeductionRule(
        company_id=current_user.company_id,
        rule_name=req.rule_name,
        deduction_type=req.deduction_type,
        value=req.value,
        applies_to=req.applies_to,
        department_id=req.department_id if req.applies_to == "specific_department" else None,
        employee_id=req.employee_id if req.applies_to == "specific_employee" else None,
        description=req.description,
        is_active=True
    )
    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)
    
    log_finance_action(
        db=db,
        company_id=current_user.company_id,
        user_id=current_user.id,
        action_type="budget_updated",
        entity_name="DeductionRule",
        entity_id=new_rule.id,
        description=f"Created deduction rule: {new_rule.rule_name}"
    )
    return new_rule

@router.patch("/rules/{rule_id}")
def update_rule(rule_id: int, req: RuleUpdate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    rule = db.query(models.DeductionRule).filter(
        models.DeductionRule.id == rule_id,
        models.DeductionRule.company_id == current_user.company_id
    ).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Deduction rule not found")
        
    if req.rule_name is not None:
        rule.rule_name = req.rule_name
    if req.value is not None:
        if req.value <= 0:
            raise HTTPException(status_code=400, detail="Value must be greater than zero")
        if rule.deduction_type == "percentage" and req.value > 100:
            raise HTTPException(status_code=400, detail="Percentage value cannot exceed 100%")
        rule.value = req.value
    if req.is_active is not None:
        rule.is_active = req.is_active
    if req.description is not None:
        rule.description = req.description
        
    if req.applies_to is not None:
        rule.applies_to = req.applies_to
        
    applies = req.applies_to or rule.applies_to
    if applies == "specific_department":
        if req.department_id is not None:
            rule.department_id = req.department_id
        rule.employee_id = None
    elif applies == "specific_employee":
        if req.employee_id is not None:
            rule.employee_id = req.employee_id
        rule.department_id = None
    else: # all_employees
        rule.department_id = None
        rule.employee_id = None
        
    db.commit()
    db.refresh(rule)
    
    log_finance_action(
        db=db,
        company_id=current_user.company_id,
        user_id=current_user.id,
        action_type="budget_updated",
        entity_name="DeductionRule",
        entity_id=rule.id,
        description=f"Updated deduction rule: {rule.rule_name}"
    )
    return rule
@router.delete("/rules/{rule_id}")
def delete_rule(rule_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    rule = db.query(models.DeductionRule).filter(
        models.DeductionRule.id == rule_id,
        models.DeductionRule.company_id == current_user.company_id
    ).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Deduction rule not found")
        
    # Delete associated employee deductions first to avoid foreign key violations
    db.query(models.EmployeeDeduction).filter(models.EmployeeDeduction.rule_id == rule_id).delete()
    
    db.delete(rule)
    db.commit()
    
    log_finance_action(
        db=db,
        company_id=current_user.company_id,
        user_id=current_user.id,
        action_type="budget_updated",
        entity_name="DeductionRule",
        entity_id=rule_id,
        description=f"Permanently deleted deduction rule: {rule.rule_name}"
    )
    return {"message": "Deduction rule successfully deleted permanently"}

@router.get("/summary")
def get_summary(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    total_rules = db.query(models.DeductionRule).filter(models.DeductionRule.company_id == company_id).count()
    active_rules = db.query(models.DeductionRule).filter(
        models.DeductionRule.company_id == company_id,
        models.DeductionRule.is_active == True
    ).count()
    
    # current month deductions list
    today = datetime.date.today()
    month, year = today.month, today.year
    
    results = db.query(
        models.DeductionRule.rule_name,
        func.count(models.EmployeeDeduction.employee_id.distinct()).label("employees_affected"),
        func.sum(models.EmployeeDeduction.deduction_amount).label("total_deducted")
    ).join(
        models.EmployeeDeduction,
        models.DeductionRule.id == models.EmployeeDeduction.rule_id
    ).filter(
        models.DeductionRule.company_id == company_id,
        models.EmployeeDeduction.payroll_month == month,
        models.EmployeeDeduction.payroll_year == year
    ).group_by(models.DeductionRule.rule_name).all()
    
    monthly_list = [
        {
            "rule_name": r[0],
            "employees_affected": r[1],
            "total_deducted": float(r[2] or 0.0)
        }
        for r in results
    ]
    
    return {
        "total_rules": total_rules,
        "active_rules": active_rules,
        "monthly_deductions": monthly_list
    }

@router.post("/calculate")
def calculate_deductions(req: CalculationRequest, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    
    # Fetch active rules for the company
    rules = db.query(models.DeductionRule).filter(
        models.DeductionRule.company_id == company_id,
        models.DeductionRule.is_active == True
    ).all()
    
    calculation_results = []
    
    for emp_id in req.employee_ids:
        emp = db.query(models.Employee).filter(
            models.Employee.id == emp_id,
            models.Employee.company_id == company_id
        ).first()
        if not emp:
            continue
            
        # gross salary in Float (paise to rupees/dollars)
        gross_salary = float(emp.salary or 3000000) / 100.0
        total_deductions = 0.0
        
        # Calculate each rule
        for rule in rules:
            applies = False
            if rule.applies_to == "all_employees":
                applies = True
            elif rule.applies_to == "specific_department" and emp.department_id == rule.department_id:
                applies = True
            elif rule.applies_to == "specific_employee" and emp.id == rule.employee_id:
                applies = True
                
            if applies:
                if rule.deduction_type == "percentage":
                    ded_amount = gross_salary * (rule.value / 100.0)
                else:
                    ded_amount = rule.value
                
                # cap deduction at gross salary
                ded_amount = min(ded_amount, gross_salary - total_deductions)
                total_deductions += ded_amount
                
                # Check if this deduction record already exists for the month/year/rule
                existing = db.query(models.EmployeeDeduction).filter(
                    models.EmployeeDeduction.employee_id == emp.id,
                    models.EmployeeDeduction.rule_id == rule.id,
                    models.EmployeeDeduction.payroll_month == req.month,
                    models.EmployeeDeduction.payroll_year == req.year
                ).first()
                
                if existing:
                    existing.gross_salary = gross_salary
                    existing.deduction_amount = ded_amount
                    existing.net_salary = gross_salary - ded_amount
                else:
                    new_emp_ded = models.EmployeeDeduction(
                        company_id=company_id,
                        employee_id=emp.id,
                        rule_id=rule.id,
                        payroll_month=req.month,
                        payroll_year=req.year,
                        gross_salary=gross_salary,
                        deduction_amount=ded_amount,
                        net_salary=gross_salary - ded_amount
                    )
                    db.add(new_emp_ded)
                    
        net_salary = gross_salary - total_deductions
        calculation_results.append({
            "employee_name": emp.name,
            "gross": gross_salary,
            "deductions": total_deductions,
            "net": net_salary
        })
        
    db.commit()
    
    log_finance_action(
        db=db,
        company_id=company_id,
        user_id=current_user.id,
        action_type="deduction_calculated",
        entity_name="EmployeeDeduction",
        description=f"Calculated monthly deductions for {len(calculation_results)} employees for {req.month}/{req.year}"
    )
    return calculation_results

@router.get("/employee/{employee_id}")
def get_employee_deductions(employee_id: int, year: Optional[int] = None, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    query = db.query(models.EmployeeDeduction).filter(
        models.EmployeeDeduction.employee_id == employee_id,
        models.EmployeeDeduction.company_id == current_user.company_id
    )
    if year is not None:
        query = query.filter(models.EmployeeDeduction.payroll_year == year)
    return query.all()


# ── Route Monkeypatching hook for Date Parameters on existing routes ─────────

@router.on_event("startup")
def patch_finance_routes():
    """
    Programmatically intercepts existing routes to support start_date and end_date filtering.
    """
    main_module = sys.modules.get("main")
    if not main_module or not hasattr(main_module, "app"):
        print("Monkeypatching warning: main app instance not found.")
        return
        
    app = main_module.app
    
    # Remove existing routes to avoid conflicts
    paths_to_remove = [
        "/api/finance/payroll",
        "/api/finance/expenses",
        "/api/finance/budgets",
        "/api/finance/reports/data"
    ]
    app.router.routes[:] = [
        r for r in app.router.routes 
        if not (hasattr(r, "path") and r.path in paths_to_remove and hasattr(r, "methods") and "GET" in r.methods)
    ]
    
    # Register the patched versions
    
    @app.get("/api/finance/payroll", tags=["finance"])
    def patched_get_payroll_records(
        start_date: Optional[datetime.date] = None,
        end_date: Optional[datetime.date] = None,
        db: Session = Depends(get_db),
        current_user = Depends(require_permission("finance.view_payroll"))
    ):
        query = db.query(models.PayrollRecord)
        if current_user.role != "SuperAdmin":
            query = query.filter(models.PayrollRecord.company_id == current_user.company_id)
        
        if start_date and end_date:
            start_year, start_month = start_date.year, start_date.month
            end_year, end_month = end_date.year, end_date.month
            query = query.filter(
                (models.PayrollRecord.year > start_year) | 
                ((models.PayrollRecord.year == start_year) & (models.PayrollRecord.month >= start_month))
            ).filter(
                (models.PayrollRecord.year < end_year) | 
                ((models.PayrollRecord.year == end_year) & (models.PayrollRecord.month <= end_month))
            )
        return query.all()

    @app.get("/api/finance/expenses", tags=["finance"])
    def patched_get_expenses(
        start_date: Optional[datetime.date] = None,
        end_date: Optional[datetime.date] = None,
        db: Session = Depends(get_db),
        current_user = Depends(get_current_user)
    ):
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
        
        if start_date and end_date:
            query = query.filter(models.Expense.date >= start_date, models.Expense.date <= end_date)
        return query.all()

    @app.get("/api/finance/budgets", tags=["finance"])
    def patched_get_budgets(
        start_date: Optional[datetime.date] = None,
        end_date: Optional[datetime.date] = None,
        db: Session = Depends(get_db),
        current_user = Depends(require_permission("finance.manage_expenses"))
    ):
        query = db.query(models.Budget)
        if current_user.role != "SuperAdmin":
            query = query.filter(models.Budget.company_id == current_user.company_id)
        
        if start_date and end_date:
            start_period = f"{start_date.year}-{start_date.month:02d}"
            end_period = f"{end_date.year}-{end_date.month:02d}"
            query = query.filter(models.Budget.period >= start_period, models.Budget.period <= end_period)
        return query.all()

    @app.get("/api/finance/reports/data", tags=["finance"])
    def patched_get_reports_data(
        start_date: Optional[datetime.date] = None,
        end_date: Optional[datetime.date] = None,
        db: Session = Depends(get_db),
        current_user = Depends(require_permission("finance.view_reports"))
    ):
        if start_date is None:
            today = datetime.date.today()
            start_month = today.month - 5
            start_year = today.year
            if start_month <= 0:
                start_month += 12
                start_year -= 1
            start_date = datetime.date(start_year, start_month, 1)
        if end_date is None:
            today = datetime.date.today()
            if today.month == 12:
                end_date = datetime.date(today.year, 12, 31)
            else:
                end_date = datetime.date(today.year, today.month + 1, 1) - datetime.timedelta(days=1)

        company_id = current_user.company_id
        
        months_list = []
        curr = start_date.replace(day=1)
        loop_limit = 100
        while curr <= end_date and loop_limit > 0:
            lbl = f"{['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][curr.month]} {curr.year}"
            months_list.append((curr.month, curr.year, lbl))
            if curr.month == 12:
                curr = datetime.date(curr.year + 1, 1, 1)
            else:
                curr = datetime.date(curr.year, curr.month + 1, 1)
            loop_limit -= 1
            
        labels = [item[2] for item in months_list]
        num_months = len(months_list)
        payroll_totals = []
        expense_totals = []
        
        categories = ["Travel", "Office", "Marketing", "Salary", "Other"]
        category_outflows = {cat: [0]*num_months for cat in categories}
        
        summary_table = []
        
        for idx, (m, y, lbl) in enumerate(months_list):
            payroll_sum = db.query(func.sum(models.PayrollRecord.net_salary)).filter(
                models.PayrollRecord.company_id == company_id,
                models.PayrollRecord.month == m,
                models.PayrollRecord.year == y
            ).scalar() or 0
            payroll_totals.append(payroll_sum)
            category_outflows["Salary"][idx] = payroll_sum
            
            expense_sum = db.query(func.sum(models.Expense.amount)).filter(
                models.Expense.company_id == company_id,
                models.Expense.status == "Approved",
                extract('month', models.Expense.date) == m,
                extract('year', models.Expense.date) == y
            ).scalar() or 0
            expense_totals.append(expense_sum)
            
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

    print("Successfully monkeypatched existing finance routes with date parameters.")
