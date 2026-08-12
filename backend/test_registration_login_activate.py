from database import SessionLocal
import models
import schemas
from routers.auth_router import login
from fastapi import HTTPException

def run_test():
    db = SessionLocal()
    try:
        # Activate company 1
        company = db.query(models.Company).filter(models.Company.id == 1).first()
        if company:
            company.is_active = True
            db.commit()
            print("Set Company 1 is_active = True")

        # Try to log in as the admin
        print("\nTrying to log in as the registered company admin (after activating company)...")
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
