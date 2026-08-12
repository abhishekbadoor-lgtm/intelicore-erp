from sqlalchemy import text
import os
from database import engine

def update_db():
    with engine.connect() as conn:
        print(f"Connecting to {URL}...")
        
        # Helper to execute and commit
        def run_sql(sql):
            try:
                conn.execute(text(sql))
                conn.commit()
                print(f"Executed: {sql}")
            except Exception as e:
                print(f"Failed: {sql} | Error: {e}")

        # List of columns to add
        run_sql("ALTER TABLE employees ADD COLUMN IF NOT EXISTS name VARCHAR NOT NULL DEFAULT 'Unknown';")
        run_sql("ALTER TABLE employees ADD COLUMN IF NOT EXISTS odoo_id INTEGER;")
        run_sql("ALTER TABLE departments ADD COLUMN IF NOT EXISTS odoo_id INTEGER;")
        run_sql("ALTER TABLE attendance ADD COLUMN IF NOT EXISTS odoo_id INTEGER;")
        run_sql("ALTER TABLE leaves ADD COLUMN IF NOT EXISTS odoo_id INTEGER;")
        
        # Recruitment tables might not have been created yet if create_all failed
        # But we added them to models.py, so create_all should handle them if we restart.
        # Let's check if they exist or add columns if they do.
        run_sql("ALTER TABLE job_positions ADD COLUMN IF NOT EXISTS odoo_id INTEGER;")
        run_sql("ALTER TABLE applicants ADD COLUMN IF NOT EXISTS odoo_id INTEGER;")

        # HR Policy Configurations on companies table
        run_sql("ALTER TABLE companies ADD COLUMN IF NOT EXISTS leave_days_casual INTEGER DEFAULT 10;")
        run_sql("ALTER TABLE companies ADD COLUMN IF NOT EXISTS leave_days_sick INTEGER DEFAULT 10;")
        run_sql("ALTER TABLE companies ADD COLUMN IF NOT EXISTS leave_days_annual INTEGER DEFAULT 15;")
        run_sql("ALTER TABLE companies ADD COLUMN IF NOT EXISTS working_hours_required INTEGER DEFAULT 8;")

        print("Database synchronization complete.")

if __name__ == "__main__":
    update_db()
