from database import SessionLocal
import models
import schemas
from routers.company_router import register_company
from routers.auth_router import login
from routers.hr_router import create_employee
from fastapi import HTTPException

import uuid

def run_test():
    db = SessionLocal()
    try:
        suffix = uuid.uuid4().hex[:8]
        company_name = f"Debug Corp {suffix}"
        company_email = f"contact_{suffix}@debug.com"
        admin_email = f"admin_{suffix}@debug.com"
        employee_email = f"employee_{suffix}@debug.com"
        employee_code = f"EMP-{suffix[:4].upper()}"

        # 1. Register a new company and admin user
        print("\n--- TEST 1: Registering new company ---")
        reg_request = schemas.CompanyRegistrationRequest(
            company=schemas.CompanyCreate(
                name=company_name,
                email=company_email,
                phone="9876543210",
                address="456 Style Ave",
                industry="Technology",
                company_size="11-50",
                timezone="UTC"
            ),
            admin_user=schemas.UserCreate(
                name="Debug Admin",
                email=admin_email,
                password="password123",
                role="Admin"
            )
        )
        
        comp_response = register_company(reg_request, db)
        print("Registration success! Company ID:", comp_response.id)
        print("Company is_active default:", comp_response.is_active)
        
        # Approve and activate company for testing login
        comp_response.is_active = True
        comp_response.is_approved = True
        db.commit()
        db.refresh(comp_response)
        print("Company manually activated and approved for testing.")

        # 2. Try to log in as the new admin
        print("\n--- TEST 2: Admin Login ---")
        login_data = schemas.UserLogin(email=admin_email, password="password123")
        login_resp = login(login_data, db)
        print("Login success! Response:", login_resp)

        # 3. Simulate creating an employee (while Odoo is offline / unreachable)
        print("\n--- TEST 3: Creating an employee (resiliency test) ---")
        admin_user = db.query(models.User).filter(models.User.email == admin_email).first()
        
        # We need a Role record for "Employee" in DB for the endpoint to link to
        emp_role = db.query(models.Role).filter(models.Role.name == "Employee").first()
        if not emp_role:
            print("Creating default 'Employee' role...")
            emp_role = models.Role(name="Employee", description="Regular employee")
            db.add(emp_role)
            db.commit()
            db.refresh(emp_role)

        employee_data = schemas.EmployeeCreate(
            name="John Designer",
            email=employee_email,
            password="employeepassword123",
            employee_code=employee_code,
            designation="UI Designer",
            phone="555-0199",
            address="789 Pixel St",
            is_active=True
        )

        # We pass the admin user as current_user to simulate authentication context
        emp_response = create_employee(
            emp=employee_data,
            db=db,
            current_user=admin_user
        )
        print("Employee creation success! Employee ID:", emp_response.id, "Odoo ID:", emp_response.odoo_id)
        print("Employee local user ID:", emp_response.user_id)

        # 4. Try to log in as the newly created employee
        print("\n--- TEST 4: Employee Login ---")
        emp_login_data = schemas.UserLogin(email=employee_email, password="employeepassword123")
        emp_login_resp = login(emp_login_data, db)
        print("Employee login success! Response:", emp_login_resp)
        print("\nAll verification tests passed successfully!")

    except Exception as e:
        import traceback
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    run_test()
