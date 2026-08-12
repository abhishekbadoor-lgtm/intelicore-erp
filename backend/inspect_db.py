from database import SessionLocal
import models

def inspect():
    db = SessionLocal()
    try:
        print("--- COMPANIES ---")
        companies = db.query(models.Company).all()
        for c in companies:
            print(f"ID: {c.id}, Name: {c.name}, Is Active: {c.is_active}, Is Approved: {c.is_approved}, Plan: {c.subscription_plan}, Status: {c.subscription_status}")

        print("\n--- USERS ---")
        users = db.query(models.User).all()
        for u in users:
            print(f"ID: {u.id}, Name: {u.name}, Email: {u.email}, Role: {u.role}, Company ID: {u.company_id}")

        print("\n--- EMPLOYEES ---")
        employees = db.query(models.Employee).all()
        for e in employees:
            print(f"ID: {e.id}, Name: {e.name}, Code: {e.employee_code}, Active: {e.is_active}, User ID: {e.user_id}, Company ID: {e.company_id}")

    except Exception as e:
        print("Error:", e)
    finally:
        db.close()

if __name__ == "__main__":
    inspect()
