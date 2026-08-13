from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import models as models
from database import engine
from routers import (
    auth_router, hr_router, project_router, finance_router,
    inventory_router, sales_router, document_router,
    communication_router, notification_router, company_router,
    recruitment_router, employee_router, analytics, ai_insights,
    manufacturing
)

# Create Database tables
models.Base.metadata.create_all(bind=engine)

# Silent database migration hook to add payment_status column if it does not exist
try:
    from sqlalchemy import text
    with engine.connect() as connection:
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status VARCHAR NOT NULL DEFAULT 'unpaid';"))
        connection.execute(text("ALTER TABLE employees ADD COLUMN IF NOT EXISTS profile_picture VARCHAR;"))
        
        # Vendor Master integration column migrations
        connection.execute(text("ALTER TABLE finance_odoo_vendors ADD COLUMN IF NOT EXISTS vendor_code VARCHAR;"))
        connection.execute(text("ALTER TABLE finance_odoo_vendors ADD COLUMN IF NOT EXISTS gstin VARCHAR;"))
        connection.execute(text("ALTER TABLE finance_odoo_vendors ADD COLUMN IF NOT EXISTS bank_name VARCHAR;"))
        connection.execute(text("ALTER TABLE finance_odoo_vendors ADD COLUMN IF NOT EXISTS bank_account_no VARCHAR;"))
        connection.execute(text("ALTER TABLE finance_odoo_vendors ADD COLUMN IF NOT EXISTS bank_ifsc VARCHAR;"))
        connection.execute(text("ALTER TABLE finance_odoo_vendors ADD COLUMN IF NOT EXISTS address TEXT;"))
        try:
            connection.execute(text("ALTER TABLE finance_odoo_vendors ALTER COLUMN odoo_partner_id DROP NOT NULL;"))
        except Exception as ex:
            print("Alter column drop not null warning (safe to ignore on SQLite):", ex)
        connection.execute(text("ALTER TABLE finance_vendor_payments ADD COLUMN IF NOT EXISTS vendor_id INTEGER REFERENCES finance_odoo_vendors(id);"))
        
        # Silent migration for production management tables
        try:
            connection.execute(text("ALTER TABLE production_lines ADD COLUMN IF NOT EXISTS capacity INTEGER DEFAULT 0;"))
            connection.execute(text("ALTER TABLE production_lines ADD COLUMN IF NOT EXISTS current_order_id INTEGER;"))
            connection.execute(text("ALTER TABLE production_lines ADD COLUMN IF NOT EXISTS shift_team VARCHAR;"))
            connection.execute(text("ALTER TABLE production_lines ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;"))
            connection.execute(text("ALTER TABLE production_lines ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;"))

            connection.execute(text("ALTER TABLE production_orders ADD COLUMN IF NOT EXISTS product_id INTEGER REFERENCES products(id) ON DELETE SET NULL;"))
            connection.execute(text("ALTER TABLE production_orders ADD COLUMN IF NOT EXISTS line_id INTEGER REFERENCES production_lines(id) ON DELETE SET NULL;"))
            connection.execute(text("ALTER TABLE production_orders ADD COLUMN IF NOT EXISTS planned_qty INTEGER;"))
            connection.execute(text("ALTER TABLE production_orders ADD COLUMN IF NOT EXISTS produced_qty INTEGER DEFAULT 0;"))
            connection.execute(text("ALTER TABLE production_orders ADD COLUMN IF NOT EXISTS progress_percent DOUBLE PRECISION DEFAULT 0.0;"))
            connection.execute(text("ALTER TABLE production_orders ADD COLUMN IF NOT EXISTS target_end_date DATE;"))
            connection.execute(text("ALTER TABLE production_orders ADD COLUMN IF NOT EXISTS actual_end_date DATE;"))
            
            try:
                connection.execute(text("ALTER TABLE production_lines ADD CONSTRAINT fk_production_lines_current_order_id FOREIGN KEY (current_order_id) REFERENCES production_orders(id) ON DELETE SET NULL;"))
            except Exception:
                pass
            print("Silent migration: columns verified successfully.")
        except Exception as ex:
            print("Production tables migration warning:", ex)
        
        connection.commit()
        print("Schema migration: columns verified/created successfully.")
except Exception as e:
    print("Schema migration warning:", e)

import os

app = FastAPI(title="AI-Enhanced ERP System API")

# Configure CORS for Next.js frontend
origins_env = os.getenv("CORS_ORIGINS", "")
origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
if origins_env:
    origins.extend([o.strip() for o in origins_env.split(",") if o.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex="https://.*\\.vercel\\.app",  # Automatically allow Vercel previews & production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth_router.router)
app.include_router(company_router.router)
app.include_router(hr_router.router)
app.include_router(recruitment_router.router)
app.include_router(project_router.router)
app.include_router(finance_router.router)
app.include_router(inventory_router.router)
app.include_router(sales_router.router)
app.include_router(document_router.router)
app.include_router(communication_router.router)
app.include_router(communication_router.ws_router)
app.include_router(notification_router.router)
app.include_router(employee_router.router)
app.include_router(analytics.router)
app.include_router(ai_insights.router, prefix="/ai", tags=["AI Insights"])
app.include_router(manufacturing.router)

from routers import finance_deductions
from routers import finance_vendor_payments
from routers import finance_receivables
from routers import finance_log
from routers import finance_odoo_sync
from routers import finance_vendors

app.include_router(finance_deductions.router)
app.include_router(finance_vendor_payments.router)
app.include_router(finance_receivables.router)
app.include_router(finance_log.router)
app.include_router(finance_odoo_sync.router)
app.include_router(finance_vendors.router)

from routers import edu_school
from routers import edu_college
from routers import edu_employee

app.include_router(edu_school.router)
app.include_router(edu_college.router)
app.include_router(edu_employee.router)

from routers import subscription_router
app.include_router(subscription_router.router)

from fastapi import WebSocket

@app.websocket("/testws")
async def test_websocket_direct(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_text("hello")
    await websocket.close()

print("MAIN.PY HAS BEEN RELOADED SUCCESSFULLY!")
