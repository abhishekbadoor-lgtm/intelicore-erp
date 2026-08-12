import psycopg2
import subprocess
import os
import sys

def restore():
    # 1. Force drop and recreate database
    try:
        conn = psycopg2.connect(
            dbname="postgres",
            user="postgres",
            password="abhidb",
            host="localhost",
            port="5432"
        )
        conn.autocommit = True
        cur = conn.cursor()
        
        print("Terminating existing connections and dropping database 'intelicore_erp'...")
        cur.execute("DROP DATABASE IF EXISTS intelicore_erp WITH (FORCE)")
        
        print("Creating database 'intelicore_erp'...")
        cur.execute("CREATE DATABASE intelicore_erp")
        print("Database created successfully!")
        
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error dropping/creating database: {e}")
        return

    # 2. Restore from SQL dump
    backup_file = r"c:\W\MCA\s4\Intelicore ERP\intelicore_erp_backup.sql"
    print(f"Restoring database from {backup_file}...")
    
    env = os.environ.copy()
    env["PGPASSWORD"] = "abhidb"
    
    # We use psql command line tool
    try:
        cmd = [
            "psql",
            "-h", "localhost",
            "-U", "postgres",
            "-d", "intelicore_erp",
            "-f", backup_file
        ]
        result = subprocess.run(cmd, env=env, capture_output=True, text=True)
        if result.returncode != 0:
            print("Error restoring database:")
            print(result.stderr)
            return
        else:
            print("Database restored successfully from SQL dump!")
    except Exception as e:
        print(f"Failed to execute psql: {e}")
        return

    # 3. Connect to intelicore_erp and run migrations to align with new columns
    try:
        conn = psycopg2.connect(
            dbname="intelicore_erp",
            user="postgres",
            password="abhidb",
            host="localhost",
            port="5432"
        )
        conn.autocommit = True
        cur = conn.cursor()
        
        print("Running manual migrations to add missing columns...")
        cur.execute("ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE")
        cur.execute("ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS leave_days_casual INTEGER DEFAULT 10")
        cur.execute("ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS leave_days_sick INTEGER DEFAULT 10")
        cur.execute("ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS leave_days_annual INTEGER DEFAULT 15")
        cur.execute("ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS working_hours_required INTEGER DEFAULT 8")
        cur.execute("ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_status VARCHAR DEFAULT 'unpaid'")
        print("Manual migrations completed successfully.")
        
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error running manual migrations: {e}")
        return

    # 4. Create new tables (like Manufacturing tables) that exist in models but not in the old backup
    try:
        print("Running SQLAlchemy create_all to initialize new tables...")
        # Add the parent folder to the system path so we can import from database and models
        sys.path.append(os.path.dirname(os.path.abspath(__file__)))
        from database import engine, Base
        import models  # loads all model schemas
        
        Base.metadata.create_all(bind=engine)
        print("SQLAlchemy table creation completed successfully!")
    except Exception as e:
        print(f"Error executing SQLAlchemy table creation: {e}")
        return

    # 5. Connect to intelicore_erp and insert new roles if they do not exist
    try:
        conn = psycopg2.connect(
            dbname="intelicore_erp",
            user="postgres",
            password="abhidb",
            host="localhost",
            port="5432"
        )
        conn.autocommit = True
        cur = conn.cursor()
        
        # Check and add Finance role
        cur.execute("SELECT id FROM public.roles WHERE name = 'Finance'")
        fin_role = cur.fetchone()
        if not fin_role:
            print("Adding 'Finance' role...")
            cur.execute("INSERT INTO public.roles (name, description) VALUES ('Finance', 'Finance user operations') RETURNING id")
            fin_role_id = cur.fetchone()[0]
            
            # Map permissions
            fin_perms = ["finance.view_payroll", "finance.manage_payroll", "finance.manage_expenses", "finance.view_reports", "self.view_profile"]
            for perm_name in fin_perms:
                cur.execute("SELECT id FROM public.permissions WHERE name = %s", (perm_name,))
                perm_id = cur.fetchone()
                if perm_id:
                    cur.execute("INSERT INTO public.role_permissions (role_id, permission_id) VALUES (%s, %s)", (fin_role_id, perm_id[0]))
            print("Linked 'Finance' role to financial permissions.")
        else:
            print("'Finance' role already exists.")

        # Check and add Viewer role
        cur.execute("SELECT id FROM public.roles WHERE name = 'Viewer'")
        view_role = cur.fetchone()
        if not view_role:
            print("Adding 'Viewer' role...")
            cur.execute("INSERT INTO public.roles (name, description) VALUES ('Viewer', 'Read-only access to all dashboards and reports') RETURNING id")
            view_role_id = cur.fetchone()[0]
            
            # Map permissions
            cur.execute("SELECT id FROM public.permissions WHERE name = 'self.view_profile'")
            perm_id = cur.fetchone()
            if perm_id:
                cur.execute("INSERT INTO public.role_permissions (role_id, permission_id) VALUES (%s, %s)", (view_role_id, perm_id[0]))
            print("Linked 'Viewer' role to view profile permission.")
        else:
            print("'Viewer' role already exists.")
            
        cur.close()
        conn.close()
        print("Role checks and synchronization completed successfully!")
    except Exception as e:
        print(f"Error checking/adding new roles to database: {e}")

    # 6. Align company enabled modules with default industry modules
    try:
        print("Aligning company enabled modules with default industry modules...")
        import json
        conn = psycopg2.connect(
            dbname="intelicore_erp",
            user="postgres",
            password="abhidb",
            host="localhost",
            port="5432"
        )
        conn.autocommit = True
        cur = conn.cursor()
        
        cur.execute("SELECT id, name, industry, enabled_modules FROM public.companies")
        companies = cur.fetchall()
        
        from industry_config import INDUSTRY_MODULES
        
        for c_id, name, industry, current_modules in companies:
            mod_list = current_modules if current_modules else []
            industry_key = industry if industry in INDUSTRY_MODULES else "Other"
            default_modules = INDUSTRY_MODULES[industry_key]
            
            updated_modules = list(mod_list)
            for m in default_modules:
                if m not in updated_modules:
                    updated_modules.append(m)
            if "finance" not in updated_modules:
                updated_modules.append("finance")
                
            if set(updated_modules) != set(mod_list):
                cur.execute("UPDATE public.companies SET enabled_modules = %s WHERE id = %s", (json.dumps(updated_modules), c_id))
                print(f"  Updated modules for {name} (ID: {c_id}) to: {updated_modules}")
                
        cur.close()
        conn.close()
        print("Company module alignment completed successfully!")
    except Exception as e:
        print(f"Error aligning company modules: {e}")

if __name__ == "__main__":
    restore()
