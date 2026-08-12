import sys
import os

# Add the current directory to sys.path to import local modules
sys.path.append(os.getcwd())

from database import SessionLocal
from sync_utils import sync_odoo_employees, sync_odoo_attendance, sync_odoo_recruitment
import models

def migrate():
    db = SessionLocal()
    try:
        companies = db.query(models.Company).all()
        if not companies:
            print("No company found in database. Please register a company first.")
            return

        for company in companies:
            print(f"\n--- Starting sync for company: {company.name} (ID: {company.id}) ---")
            print("Syncing Employees...")
            sync_odoo_employees(db, company.id)
            print("Syncing Attendance...")
            sync_odoo_attendance(db, company.id)
            print("Syncing Recruitment (Jobs & Applicants)...")
            sync_odoo_recruitment(db, company.id)
        
        print("\nAll migrations completed successfully!")
    except Exception as e:
        print(f"Migration failed: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    migrate()
