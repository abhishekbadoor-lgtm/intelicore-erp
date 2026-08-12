import models
from database import engine, Base
from sqlalchemy.orm import Session
from database import SessionLocal
import auth

def reset_database():
    print("Dropping all tables...")
    Base.metadata.drop_all(bind=engine)
    print("Recreating all tables...")
    Base.metadata.create_all(bind=engine)
    print("Database reset successfully.")

    db: Session = SessionLocal()
    
    # 1. Seed Permissions
    permissions_data = [
        # HR Permissions
        ("hr.view_employees", "View all employee records"),
        ("hr.manage_employees", "Create and update employee records"),
        ("hr.manage_attendance", "Manage attendance logs"),
        ("hr.manage_leaves", "Manage leave requests"),
        
        # Finance Permissions
        ("finance.view_payroll", "View payroll records"),
        ("finance.manage_payroll", "Process payroll and view salary structures"),
        ("finance.manage_expenses", "Manage company expenses"),
        ("finance.view_reports", "View financial dashboards and reports"),
        
        # Inventory Permissions
        ("inventory.manage_stock", "Update stock and product listings"),
        ("inventory.manage_orders", "Manage purchase and sales orders"),
        
        # Project Permissions
        ("projects.manage_projects", "Create and manage projects"),
        ("projects.manage_tasks", "Assign and track tasks"),
        
        # System Permissions
        ("system.manage_users", "Manage company users and roles"),
        ("system.manage_settings", "Configure company-level settings"),
        ("platform.admin", "Global platform administration"),
        
        # Employee Permissions (Self-service)
        ("self.view_profile", "View own profile and documents"),
        ("self.apply_leave", "Apply for leave"),
    ]
    
    permission_objs = {}
    for name, desc in permissions_data:
        p = models.Permission(name=name, description=desc)
        db.add(p)
        permission_objs[name] = p
    db.commit()
    print(f"Seeded {len(permissions_data)} permissions.")

    # 2. Seed System Roles
    roles_data = [
        ("Admin", "Full control over the company", list(permission_objs.keys())),
        ("HR", "Manage employee lifecycle", ["hr.view_employees", "hr.manage_employees", "hr.manage_attendance", "hr.manage_leaves", "self.view_profile"]),
        ("Accountant", "Manage financial operations", ["finance.view_payroll", "finance.manage_payroll", "finance.manage_expenses", "finance.view_reports", "self.view_profile"]),
        ("Manager", "Team level supervision", ["projects.manage_tasks", "hr.view_employees", "hr.manage_leaves", "self.view_profile"]),
        ("Employee", "Regular staff access", ["self.view_profile", "self.apply_leave"]),
        ("Inventory", "Operations and stock management", ["inventory.manage_stock", "inventory.manage_orders", "self.view_profile"]),
        ("Finance", "Finance user operations", ["finance.view_payroll", "finance.manage_payroll", "finance.manage_expenses", "finance.view_reports", "self.view_profile"]),
        ("Viewer", "Read-only access to all dashboards and reports", ["self.view_profile"]),
    ]

    role_objs = {}
    for name, desc, perms in roles_data:
        r = models.Role(name=name, description=desc)
        r.permissions = [permission_objs[p] for p in perms]
        db.add(r)
        role_objs[name] = r
    db.commit()
    print(f"Seeded {len(roles_data)} system roles.")

    # 3. Create SuperAdmin
    print("Creating SuperAdmin account...")
    hashed_pwd = auth.get_password_hash("admin123")
    super_admin = models.User(
        name="adminabhi",
        email="admin@intelicore.com",
        password_hash=hashed_pwd,
        role="SuperAdmin", # Legacy role string
        company_id=None,
        role_id=None # SuperAdmin doesn't need a specific granular role object as they bypass
    )
    db.add(super_admin)
    db.commit()
    print("SuperAdmin created: admin@intelicore.com / admin123")
    
    db.close()

if __name__ == "__main__":
    reset_database()
