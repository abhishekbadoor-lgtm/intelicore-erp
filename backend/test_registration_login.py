from database import SessionLocal
import models
import schemas
from routers.company_router import register_company
from routers.auth_router import login
from fastapi import HTTPException

def run_test():
    db = SessionLocal()
    try:
        # Check if the test company already exists, delete if so to make test repeatable
        old_comp = db.query(models.Company).filter(models.Company.name == "Test Corp").first()
        if old_comp:
            print("Cleaning up old Test Corp...")
            # delete related audit logs first to satisfy FK constraints
            db.query(models.AuditLog).filter(models.AuditLog.user_id.in_(db.query(models.User.id).filter(models.User.company_id == old_comp.id))).delete(synchronize_session=False)
            # delete users
            db.query(models.User).filter(models.User.company_id == old_comp.id).delete(synchronize_session=False)
            # delete company
            db.query(models.Company).filter(models.Company.id == old_comp.id).delete(synchronize_session=False)
            db.commit()

        # 1. Register a new company and admin user
        print("Registering company 'Test Corp' with admin 'testadmin@test.com'...")
        reg_request = schemas.CompanyRegistrationRequest(
            company=schemas.CompanyCreate(
                name="Test Corp",
                email="contact@test.com",
                phone="1234567890",
                address="123 Test St",
                industry="Technology",
                company_size="1-10",
                timezone="UTC"
            ),
            admin_user=schemas.UserCreate(
                name="Test Admin",
                email="testadmin@test.com",
                password="password123",
                role="Admin"
            )
        )
        
        comp_response = register_company(reg_request, db)
        print("Registration success! Company ID:", comp_response.id, "Is Active:", comp_response.is_active)
        
        # 2. Try to log in as the new admin
        print("\nTrying to log in as the registered company admin...")
        login_data = schemas.UserLogin(email="testadmin@test.com", password="password123")
        try:
            login_resp = login(login_data, db)
            print("Login success! Response:", login_resp)
        except HTTPException as he:
            print(f"Login failed with HTTPException: status_code={he.status_code}, detail={he.detail}")
        except Exception as e:
            print("Login failed with unexpected exception:", e)

    except Exception as e:
        import traceback
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    run_test()
