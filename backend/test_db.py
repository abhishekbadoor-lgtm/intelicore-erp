from database import SessionLocal
import models
import schemas
from datetime import date

def test_create():
    db = SessionLocal()
    try:
        # Mock data
        emp_data = {
            "name": "Test User",
            "employee_code": "TEST001",
            "designation": "Tester",
            "is_active": True
        }
        
        print("Testing local Employee creation...")
        new_emp = models.Employee(
            name=emp_data["name"],
            employee_code=emp_data["employee_code"],
            designation=emp_data["designation"],
            company_id=1, # Assume company 1 exists
            is_active=True,
            odoo_id=999 # Mock Odoo ID
        )
        db.add(new_emp)
        db.commit()
        print("Successfully created employee in Postgres.")
        
        # Cleanup
        db.delete(new_emp)
        db.commit()
        print("Test record cleaned up.")
        
    except Exception as e:
        print(f"Error during creation: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    test_create()
