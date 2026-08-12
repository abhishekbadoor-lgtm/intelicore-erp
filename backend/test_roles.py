import uuid
from fastapi import Request, HTTPException
from database import SessionLocal
import models
import schemas
import auth
from routers.company_router import register_company
from routers.auth_router import login
from routers.hr_router import create_employee
from routers.finance_router import get_expenses, create_expense

# Mock Request class to simulate FastAPI request object
class MockRequest:
    def __init__(self, method: str):
        self.method = method

def test_roles_and_permissions():
    db = SessionLocal()
    try:
        suffix = uuid.uuid4().hex[:6]
        company_name = f"Roles Test Corp {suffix}"
        company_email = f"contact_{suffix}@testcorp.com"
        admin_email = f"admin_{suffix}@testcorp.com"
        
        # 1. Register and activate company
        reg_request = schemas.CompanyRegistrationRequest(
            company=schemas.CompanyCreate(
                name=company_name,
                email=company_email,
                phone="9998887776",
                address="123 Verification St",
                industry="Technology",
                company_size="11-50",
                timezone="UTC"
            ),
            admin_user=schemas.UserCreate(
                name="Roles Admin",
                email=admin_email,
                password="adminpassword123",
                role="Admin"
            )
        )
        comp_response = register_company(reg_request, db)
        comp_response.is_active = True
        comp_response.is_approved = True
        db.commit()
        db.refresh(comp_response)
        
        admin_user = db.query(models.User).filter(models.User.email == admin_email).first()
        print("Admin user created:", admin_user.email, "Role:", admin_user.role)

        # 2. Create Finance User
        print("\n--- Onboarding Finance User ---")
        finance_email = f"finance_{suffix}@testcorp.com"
        finance_data = schemas.EmployeeCreate(
            name="Finance Analyst",
            email=finance_email,
            password="financepassword123",
            employee_code=f"FIN-{suffix.upper()}",
            designation="Finance Lead",
            role="finance"
        )
        emp_finance = create_employee(emp=finance_data, db=db, current_user=admin_user)
        db.refresh(emp_finance)
        finance_user = emp_finance.user
        print("Finance user created:", finance_user.email, "Role:", finance_user.role)
        assert finance_user.role == "Finance", "Role name in DB must be capitalized 'Finance'"

        # 3. Create Viewer User
        print("\n--- Onboarding Viewer User ---")
        viewer_email = f"viewer_{suffix}@testcorp.com"
        viewer_data = schemas.EmployeeCreate(
            name="Auditor Viewer",
            email=viewer_email,
            password="viewerpassword123",
            employee_code=f"VIEW-{suffix.upper()}",
            designation="Auditor",
            role="viewer"
        )
        emp_viewer = create_employee(emp=viewer_data, db=db, current_user=admin_user)
        db.refresh(emp_viewer)
        viewer_user = emp_viewer.user
        print("Viewer user created:", viewer_user.email, "Role:", viewer_user.role)
        assert viewer_user.role == "Viewer", "Role name in DB must be capitalized 'Viewer'"

        # Generate tokens
        admin_token = auth.create_access_token(data={"sub": admin_user.email, "role": admin_user.role, "company_id": admin_user.company_id})
        finance_token = auth.create_access_token(data={"sub": finance_user.email, "role": finance_user.role, "company_id": finance_user.company_id})
        viewer_token = auth.create_access_token(data={"sub": viewer_user.email, "role": viewer_user.role, "company_id": viewer_user.company_id})

        # 4. Test Viewer Global Write Restrictions in get_current_user
        print("\n--- Testing Viewer Write Restrictions ---")
        req_get = MockRequest(method="GET")
        user_get = auth.get_current_user(request=req_get, token=viewer_token, db=db)
        print("Viewer GET check in get_current_user: SUCCESS")
        assert user_get.id == viewer_user.id
        
        for write_method in ["POST", "PUT", "PATCH", "DELETE"]:
            req_write = MockRequest(method=write_method)
            try:
                auth.get_current_user(request=req_write, token=viewer_token, db=db)
                assert False, f"Viewer write operation {write_method} was not blocked in get_current_user!"
            except HTTPException as e:
                print(f"Blocked write {write_method}: code={e.status_code}, detail={e.detail}")
                assert e.status_code == 403
                assert e.detail == "Viewer accounts have read-only access."

        # 5. Test Viewer GET bypass in require_roles and require_permission
        print("\n--- Testing Viewer GET Bypass ---")
        role_checker = auth.require_roles("finance", "admin", "superadmin")
        
        # A Viewer doing a GET request on finance endpoints should bypass and return user
        allowed_user = role_checker(req_get, current_user=viewer_user)
        print("Viewer bypass on GET require_roles: SUCCESS")
        assert allowed_user == viewer_user

        permission_checker = auth.require_permission("finance.manage_expenses")
        allowed_user_perm = permission_checker(req_get, current_user=viewer_user)
        print("Viewer bypass on GET require_permission: SUCCESS")
        assert allowed_user_perm == viewer_user

        # 6. Test Viewer POST rejection in require_roles and require_permission
        print("\n--- Testing Viewer POST Rejection ---")
        req_post = MockRequest(method="POST")
        try:
            auth.get_current_user(request=req_post, token=viewer_token, db=db)
            assert False, "Should have raised 403 in get_current_user"
        except HTTPException as e:
            print("Viewer POST block in get_current_user: SUCCESS (detail:", e.detail, ")")
            assert e.status_code == 403

        # 7. Test Finance User Permissions
        print("\n--- Testing Finance User Permissions ---")
        req_post = MockRequest(method="POST")
        
        # Get current user for Finance POST should work
        user_fin = auth.get_current_user(request=req_post, token=finance_token, db=db)
        assert user_fin.id == finance_user.id
        print("Finance POST check in get_current_user: SUCCESS")
        
        # Finance user is allowed to access finance roles
        role_checker_fin = auth.require_roles("finance", "admin", "superadmin")
        allowed_user_fin = role_checker_fin(req_post, current_user=finance_user)
        print("Finance user allowed on require_roles: SUCCESS")
        assert allowed_user_fin == finance_user

        # Finance user is allowed to view/manage expenses
        permission_checker_fin = auth.require_permission("finance.manage_expenses")
        allowed_user_perm_fin = permission_checker_fin(req_post, current_user=finance_user)
        print("Finance user allowed on require_permission: SUCCESS")
        assert allowed_user_perm_fin == finance_user

        # Finance user should NOT be allowed on HR employee management (no hr.manage_employees permission)
        permission_checker_hr = auth.require_permission("hr.manage_employees")
        try:
            permission_checker_hr(req_post, current_user=finance_user)
            assert False, "Finance user should not have HR manage permissions!"
        except HTTPException as e:
            print("Finance user blocked from HR manage: SUCCESS (detail:", e.detail, ")")
            assert e.status_code == 403

        print("\nAll Role and Permission verification tests passed successfully!")

    except Exception as e:
        import traceback
        traceback.print_exc()
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    test_roles_and_permissions()
