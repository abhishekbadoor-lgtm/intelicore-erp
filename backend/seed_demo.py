import sys
import os
import datetime
from sqlalchemy import text

# Add backend directory to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import models
from database import SessionLocal
import auth

def seed_demo_data():
    db = SessionLocal()
    try:
        print("Starting Demo Corp data seeding...")

        # 1. Clean up old Demo Corp data if it exists
        old_company = db.query(models.Company).filter(models.Company.name == "Demo Corp").first()
        if old_company:
            print("Cleaning up old Demo Corp records...")
            # Delete related entities to avoid foreign key violations
            # (In models.py, relationship cascades or direct deletes are required depending on constraints)
            comp_id = old_company.id
            db.query(models.AuditLog).filter(models.AuditLog.user_id.in_(db.query(models.User.id).filter(models.User.company_id == comp_id))).delete(synchronize_session=False)
            db.query(models.Employee).filter(models.Employee.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.User).filter(models.User.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.Department).filter(models.Department.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.Project).filter(models.Project.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.Task).filter(models.Task.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.Expense).filter(models.Expense.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.Product).filter(models.Product.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.Customer).filter(models.Customer.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.Order).filter(models.Order.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.SupplyChainItem).filter(models.SupplyChainItem.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.ProductionOrder).filter(models.ProductionOrder.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.ProductionLine).filter(models.ProductionLine.company_id == comp_id).delete(synchronize_session=False)
            db.query(models.Company).filter(models.Company.id == comp_id).delete(synchronize_session=False)
            db.commit()
            print("Cleanup completed.")

        # 2. Create the Demo Company
        demo_company = models.Company(
            name="Demo Corp",
            email="contact@demo.com",
            phone="+91 99999 88888",
            address="404 Innovation Tower, Tech Park, Bangalore",
            industry="Manufacturing",
            company_size="11-50",
            timezone="Asia/Kolkata",
            is_active=True,
            is_approved=True,
            onboarding_completed=True,
            enabled_modules=["hr", "finance", "inventory", "sales", "projects", "documents", "communication", "manufacturing"],
            subscription_plan="Professional",
            subscription_status="Active"
        )
        db.add(demo_company)
        db.commit()
        db.refresh(demo_company)
        print(f"Created company: {demo_company.name} (ID: {demo_company.id})")

        # 3. Fetch Roles
        admin_role = db.query(models.Role).filter(models.Role.name == "Admin").first()
        employee_role = db.query(models.Role).filter(models.Role.name == "Employee").first()

        if not admin_role or not employee_role:
            print("System roles missing. Please run reset_db.py first!")
            return

        # 4. Create Demo Admin User
        admin_user = models.User(
            company_id=demo_company.id,
            role_id=admin_role.id,
            name="Demo Admin",
            email="admin@demo.com",
            password_hash=auth.get_password_hash("admin123"),
            role="Admin"
        )
        db.add(admin_user)

        # 5. Create Demo Employee User
        employee_user = models.User(
            company_id=demo_company.id,
            role_id=employee_role.id,
            name="Demo Employee",
            email="employee@demo.com",
            password_hash=auth.get_password_hash("employee123"),
            role="Employee"
        )
        db.add(employee_user)
        db.commit()
        db.refresh(admin_user)
        db.refresh(employee_user)
        print("Demo users created: admin@demo.com and employee@demo.com")

        # 6. Create Departments
        depts = {
            "hr": models.Department(company_id=demo_company.id, name="Human Resources", description="Talent acquisition and employee relations"),
            "engineering": models.Department(company_id=demo_company.id, name="Engineering", description="Product design and hardware development"),
            "finance": models.Department(company_id=demo_company.id, name="Finance", description="Accounting, budget tracking, and payroll"),
            "operations": models.Department(company_id=demo_company.id, name="Operations", description="Factory floor management and supply chain logistics")
        }
        for dept in depts.values():
            db.add(dept)
        db.commit()
        for key in depts:
            db.refresh(depts[key])
        print("Created departments.")

        # 7. Create Employee profiles
        emp_admin = models.Employee(
            company_id=demo_company.id,
            user_id=admin_user.id,
            department_id=depts["operations"].id,
            name="Demo Admin",
            employee_code="EMP-DEMO-001",
            designation="Operations Director",
            phone="+91 99999 88881",
            address="Bangalore, India",
            date_of_joining=datetime.date.today() - datetime.timedelta(days=365),
            salary=150000,
            is_active=True
        )
        emp_staff = models.Employee(
            company_id=demo_company.id,
            user_id=employee_user.id,
            department_id=depts["engineering"].id,
            name="Demo Employee",
            employee_code="EMP-DEMO-002",
            designation="Senior Systems Designer",
            phone="+91 99999 88882",
            address="Chennai, India",
            date_of_joining=datetime.date.today() - datetime.timedelta(days=180),
            salary=90000,
            is_active=True
        )
        
        # Add a couple of mock employees for analytics dashboards
        emp_jane = models.Employee(
            company_id=demo_company.id,
            department_id=depts["engineering"].id,
            name="Jane Doe",
            employee_code="EMP-DEMO-003",
            designation="Firmware Developer",
            phone="+91 99999 88883",
            address="Bangalore, India",
            date_of_joining=datetime.date.today() - datetime.timedelta(days=120),
            salary=75000,
            is_active=True
        )
        emp_john = models.Employee(
            company_id=demo_company.id,
            department_id=depts["hr"].id,
            name="John Smith",
            employee_code="EMP-DEMO-004",
            designation="HR Specialist",
            phone="+91 99999 88884",
            address="Bangalore, India",
            date_of_joining=datetime.date.today() - datetime.timedelta(days=90),
            salary=60000,
            is_active=True
        )
        emp_alice = models.Employee(
            company_id=demo_company.id,
            department_id=depts["finance"].id,
            name="Alice Johnson",
            employee_code="EMP-DEMO-005",
            designation="Senior Accountant",
            phone="+91 99999 88885",
            address="Bangalore, India",
            date_of_joining=datetime.date.today() - datetime.timedelta(days=200),
            salary=85000,
            is_active=True
        )
        db.add(emp_admin)
        db.add(emp_staff)
        db.add(emp_jane)
        db.add(emp_john)
        db.add(emp_alice)
        db.commit()
        print("Employee profiles created.")

        # 8. Seed Products
        products = [
            models.Product(company_id=demo_company.id, sku="PROD-MCU-01", name="MCU Board 32-Bit", description="32-bit Cortex-M4 Microcontroller Development Board", price=1250.00, stock_quantity=450, category="Electronics"),
            models.Product(company_id=demo_company.id, sku="PROD-BAT-48", name="Li-Ion Battery Pack", description="48V 10Ah Lithium-Ion Power Unit", price=8500.00, stock_quantity=120, category="Power Units"),
            models.Product(company_id=demo_company.id, sku="PROD-CAS-09", name="Aluminium Enclosure", description="Anodized aluminium project casing", price=450.00, stock_quantity=800, category="Enclosures")
        ]
        for prod in products:
            db.add(prod)
        db.commit()
        print("Products seeded.")

        # 9. Seed Customers
        customers = [
            models.Customer(company_id=demo_company.id, name="TechSolutions Ltd", email="contact@techsolutions.com", phone="+91 98765 00001", address="Industrial Zone, Bangalore"),
            models.Customer(company_id=demo_company.id, name="GreenEnergy Systems", email="sales@greenenergy.com", phone="+91 98765 00002", address="E-City Phase II, Bangalore")
        ]
        for cust in customers:
            db.add(cust)
        db.commit()
        print("Customers seeded.")

        # 10. Seed Orders & Items
        order1 = models.Order(company_id=demo_company.id, customer_id=customers[0].id, total_amount=15500.00, status="completed", payment_status="paid")
        order2 = models.Order(company_id=demo_company.id, customer_id=customers[1].id, total_amount=85000.00, status="pending", payment_status="unpaid")
        db.add(order1)
        db.add(order2)
        db.commit()
        print("Orders seeded.")

        # 11. Seed Projects & Tasks
        project1 = models.Project(
            company_id=demo_company.id,
            name="Dashboard Redesign v2",
            description="Upgrading Next.js dashboard charts and theme layouts",
            deadline=datetime.date.today() + datetime.timedelta(days=30),
            status="In Progress",
            priority="high",
            progress_percent=70.0,
            department_id=depts["engineering"].id
        )
        project2 = models.Project(
            company_id=demo_company.id,
            name="Odoo Sync Migration",
            description="Migrating local inventory data hooks to secure Odoo partners",
            deadline=datetime.date.today() + datetime.timedelta(days=60),
            status="Planning",
            priority="medium",
            progress_percent=15.0,
            department_id=depts["operations"].id
        )
        db.add(project1)
        db.add(project2)
        db.commit()
        print("Projects seeded.")

        # 12. Seed Supply Chain items
        supply_items = [
            models.SupplyChainItem(
                company_id=demo_company.id,
                supplier_name="Apex Solder Ltd",
                supplier_contact="+91 98888 77777",
                material_name="Lead-free Solder Wire Reels",
                quantity_ordered=50,
                quantity_received=50,
                unit="Reels",
                order_date=datetime.date.today() - datetime.timedelta(days=10),
                expected_delivery=datetime.date.today() - datetime.timedelta(days=3),
                actual_delivery=datetime.date.today() - datetime.timedelta(days=3),
                status="received",
                unit_cost=1500.00,
                total_cost=75000.00
            ),
            models.SupplyChainItem(
                company_id=demo_company.id,
                supplier_name="Global Copper Inc",
                supplier_contact="+91 98888 77776",
                material_name="Copper Cable Roll",
                quantity_ordered=100,
                quantity_received=0,
                unit="Rolls",
                order_date=datetime.date.today() - datetime.timedelta(days=2),
                expected_delivery=datetime.date.today() + datetime.timedelta(days=5),
                actual_delivery=None,
                status="in_transit",
                unit_cost=800.00,
                total_cost=80000.00
            )
        ]
        for item in supply_items:
            db.add(item)
        db.commit()
        print("Supply chain items seeded.")

        # 13. Seed Production Lines & Orders
        line1 = models.ProductionLine(
            company_id=demo_company.id,
            name="Main Board SMT Line",
            description="High speed surface mount assembly line",
            status="active",
            capacity_per_day=500,
            current_output=450,
            efficiency_percent=92.0,
            last_maintenance_date=datetime.date.today() - datetime.timedelta(days=15),
            capacity=1000,
            shift_team="Shift A"
        )
        db.add(line1)
        db.commit()
        db.refresh(line1)

        po1 = models.ProductionOrder(
            company_id=demo_company.id,
            order_number="PO-DEMO-101",
            product_name="MCU Board 32-Bit",
            quantity_planned=1000,
            quantity_produced=650,
            unit="Units",
            production_line=line1.name,
            assigned_team="Team Alpha",
            start_date=datetime.date.today() - datetime.timedelta(days=5),
            end_date=datetime.date.today() + datetime.timedelta(days=3),
            status="running",
            priority="high",
            product_id=products[0].id,
            line_id=line1.id,
            planned_qty=1000,
            produced_qty=650,
            progress_percent=65.0,
            target_end_date=datetime.date.today() + datetime.timedelta(days=3)
        )
        db.add(po1)
        db.commit()
        print("Manufacturing tables seeded.")

        # 14. Seed Expenses
        expenses = [
            models.Expense(company_id=demo_company.id, title="AWS Cloud Infrastructure", amount=12000.00, category="Software Services", description="Monthly hosting cost for development and testing servers", date=datetime.date.today() - datetime.timedelta(days=15), status="approved"),
            models.Expense(company_id=demo_company.id, title="Office Stationery Supply", amount=1450.00, category="Operations", description="Refilling whiteboard markers and paper rims", date=datetime.date.today() - datetime.timedelta(days=5), status="approved"),
            models.Expense(company_id=demo_company.id, title="PCB Fabrication Vendor Payment", amount=45000.00, category="Manufacturing Hardware", description="First batch prototyping of Cortex development boards", date=datetime.date.today() - datetime.timedelta(days=2), status="pending")
        ]
        for exp in expenses:
            db.add(exp)
        db.commit()
        print("Expenses seeded.")

        print("Seeding completed successfully! Default accounts:")
        print("  - Admin: admin@demo.com / admin123")
        print("  - Staff: employee@demo.com / employee123")

    except Exception as e:
        print("Error during seeding demo data:", e)
        db.rollback()
        import traceback
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    seed_demo_data()
