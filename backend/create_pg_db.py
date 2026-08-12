import psycopg2

def create_database():
    try:
        # Connect to default postgres to execute CREATE DATABASE
        conn = psycopg2.connect(
            dbname="postgres",
            user="postgres",
            password="abhidb",
            host="localhost",
            port="5432"
        )
        # Cannot run CREATE DATABASE inside a transaction block
        conn.autocommit = True
        
        cur = conn.cursor()
        
        # Check if database exists
        cur.execute("SELECT 1 FROM pg_catalog.pg_database WHERE datname = 'intelicore_erp'")
        exists = cur.fetchone()
        
        if not exists:
            cur.execute("CREATE DATABASE intelicore_erp")
            print("Database intelicore_erp created successfully!")
        else:
            print("Database intelicore_erp already exists.")
            
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error creating database: {e}")

if __name__ == "__main__":
    create_database()
