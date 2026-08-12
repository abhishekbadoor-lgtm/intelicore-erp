from database import SessionLocal
import models

def activate_all_companies():
    db = SessionLocal()
    try:
        updated = db.query(models.Company).filter(models.Company.is_active == False).update({models.Company.is_active: True})
        db.commit()
        print(f"Activated {updated} companies.")
    finally:
        db.close()

if __name__ == "__main__":
    activate_all_companies()

"""
def 

"""