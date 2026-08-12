from sqlalchemy.sql import text
from database import engine

with engine.connect() as conn:
    try:
        conn.execute(text('ALTER TABLE companies ADD COLUMN subscription_plan VARCHAR DEFAULT \'Free\''))
        print("Added subscription_plan")
    except Exception as e:
        print(e)
    try:
        conn.execute(text('ALTER TABLE companies ADD COLUMN subscription_status VARCHAR DEFAULT \'Active\''))
        print("Added subscription_status")
    except Exception as e:
        print(e)
    try:
        conn.execute(text('ALTER TABLE companies ADD COLUMN subscription_end_date TIMESTAMP'))
        print("Added subscription_end_date")
    except Exception as e:
        print(e)
    conn.commit()
    print("Migration finished.")
