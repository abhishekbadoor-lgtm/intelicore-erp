
# Mapping of industries to their default modules
# Modules: 'hr', 'finance', 'inventory', 'sales', 'projects', 'documents', 'communication'

INDUSTRY_MODULES = {
    "Technology": ["hr", "projects", "finance", "communication", "documents"],
    "Education": ["education", "hr", "finance", "communication", "documents"],
    "Healthcare": ["healthcare", "hr", "finance", "inventory", "communication", "documents"],
    "Construction": ["projects", "inventory", "finance", "documents", "communication"],
    "Manufacturing": ["manufacturing", "inventory", "sales", "finance", "projects", "documents"],
    "Finance": ["finance", "hr", "projects", "documents", "communication"],
    "Other": ["hr", "finance", "projects", "inventory", "sales", "documents", "communication"]
}

# Industry specific dashboard configurations (KPIs, widgets etc)
INDUSTRY_DASHBOARDS = {
    "Technology": {
        "widgets": ["active_projects", "sprint_status", "hr_summary"],
        "kpis": ["project_completion_rate", "employee_utilization"]
    },
    "Education": {
        "widgets": ["student_attendance", "fee_collection", "teacher_schedule"],
        "kpis": ["attendance_percentage", "outstanding_fees"]
    },
    "Healthcare": {
        "widgets": ["patient_appointments", "pharmacy_stock", "billing_summary"],
        "kpis": ["bed_occupancy", "daily_admissions"]
    },
    "Construction": {
        "widgets": ["site_progress", "material_inventory", "contractor_status"],
        "kpis": ["budget_variance", "milestone_completion"]
    },
    "Manufacturing": {
        "widgets": ["production_line", "warehouse_stock", "procurement_status"],
        "kpis": ["production_yield", "order_fulfillment"]
    },
    "Finance": {
        "widgets": ["billing_summary", "expense_claims", "payroll_status"],
        "kpis": ["operating_margin", "revenue_growth"]
    }
}
