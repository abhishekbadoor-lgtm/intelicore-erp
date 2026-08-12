import datetime
from sqlalchemy import text
from database import SessionLocal

def seed_data():
    session = SessionLocal()
    
    print("Starting production data seeding...")
    
    # 1. Fetch all companies
    companies_res = session.execute(text("SELECT id, name FROM companies")).fetchall()
    if not companies_res:
        print("No companies found to seed.")
        return
        
    today = datetime.date.today()
    
    for comp in companies_res:
        comp_id = comp[0]
        comp_name = comp[1]
        print(f"\nSeeding for company: {comp_name} (ID: {comp_id})")
        
        # 2. Ensure at least some products exist for this company
        products_res = session.execute(
            text("SELECT id, name FROM products WHERE company_id = :cid"),
            {"cid": comp_id}
        ).fetchall()
        
        product_ids = [p[0] for p in products_res]
        product_names = [p[1] for p in products_res]
        
        if len(product_ids) < 3:
            sample_prods = [
                ("Microcontroller Chip", "MCU-001", 12000, "Semiconductors"),
                ("LED Screen Panel", "LED-55", 45000, "Displays"),
                ("Li-Ion Battery Pack", "BAT-48V", 80000, "Power Units")
            ]
            for name, sku, price, cat in sample_prods:
                # check if SKU exists globally to prevent constraint violation
                sku_exists = session.execute(
                    text("SELECT id FROM products WHERE sku = :sku"),
                    {"sku": f"{sku}-{comp_id}"}
                ).fetchone()
                
                if not sku_exists:
                    res = session.execute(
                        text("""
                            INSERT INTO products (company_id, sku, name, description, price, stock_quantity, category, created_at)
                            VALUES (:cid, :sku, :name, 'Sample product for production testing', :price, 100, :cat, NOW())
                            RETURNING id, name
                        """),
                        {"cid": comp_id, "sku": f"{sku}-{comp_id}", "name": name, "price": price, "cat": cat}
                    )
                    row = res.fetchone()
                    product_ids.append(row[0])
                    product_names.append(row[1])
            session.commit()
            
        # 3. Create 3 Production Lines if not exist
        lines_res = session.execute(
            text("SELECT id, name FROM production_lines WHERE company_id = :cid"),
            {"cid": comp_id}
        ).fetchall()
        
        line_ids = {}
        if not lines_res:
            sample_lines = [
                ("Assembly Line Alpha", "Main board assembly line", "active", 500, "Team Red"),
                ("SMT Placement Line Beta", "Surface mount placement line", "active", 1200, "Team Yellow"),
                ("Packaging Line Gamma", "Final packaging and labelling line", "idle", 800, "Team Green")
            ]
            for name, desc, status, cap, team in sample_lines:
                res = session.execute(
                    text("""
                        INSERT INTO production_lines (company_id, name, description, status, capacity_per_day, capacity, current_output, efficiency_percent, shift_team)
                        VALUES (:cid, :name, :desc, :status, :cap, :cap, 0, 0.0, :team)
                        RETURNING id, name
                    """),
                    {"cid": comp_id, "name": name, "desc": desc, "status": status, "cap": cap, "team": team}
                )
                row = res.fetchone()
                line_ids[row[1]] = row[0]
            session.commit()
            print(f"  Created 3 production lines.")
        else:
            for l in lines_res:
                line_ids[l[1]] = l[0]
                
        # 4. Create 5 Production Orders if not exist
        orders_count = session.execute(
            text("SELECT COUNT(*) FROM production_orders WHERE company_id = :cid"),
            {"cid": comp_id}
        ).scalar()
        
        if orders_count == 0:
            p_ids = product_ids
            p_names = product_names
            
            line_a_id = line_ids.get("Assembly Line Alpha")
            line_b_id = line_ids.get("SMT Placement Line Beta")
            line_c_id = line_ids.get("Packaging Line Gamma")
            
            sample_orders = [
                ("PO-0001", p_ids[0], p_names[0], line_a_id, "Assembly Line Alpha", "Team Red", 200, 160, "high", "in_progress", today - datetime.timedelta(days=1), today + datetime.timedelta(days=2)),
                ("PO-0002", p_ids[1], p_names[1], line_a_id, "Assembly Line Alpha", "Team Red", 100, 0, "medium", "planned", today + datetime.timedelta(days=2), today + datetime.timedelta(days=5)),
                ("PO-0003", p_ids[2], p_names[2], line_b_id, "SMT Placement Line Beta", "Team Yellow", 50, 50, "low", "completed", today - datetime.timedelta(days=3), today - datetime.timedelta(days=1)),
                ("PO-0004", p_ids[0], p_names[0], line_b_id, "SMT Placement Line Beta", "Team Yellow", 300, 120, "critical", "in_progress", today - datetime.timedelta(days=1), today + datetime.timedelta(days=3)),
                ("PO-0005", p_ids[1], p_names[1], line_c_id, "Packaging Line Gamma", "Team Green", 500, 0, "medium", "planned", today + datetime.timedelta(days=4), today + datetime.timedelta(days=8))
            ]
            
            for ord_num, prod_id, prod_name, line_id, line_name, team, plan_qty, prod_qty, priority, status, start, end in sample_orders:
                prog = round((prod_qty / plan_qty) * 100, 2) if plan_qty > 0 else 0.0
                actual_end = end if status == "completed" else None
                
                # Check order number uniqueness
                ord_exists = session.execute(
                    text("SELECT id FROM production_orders WHERE order_number = :ord_num"),
                    {"ord_num": ord_num}
                ).fetchone()
                
                # If order number is not unique, append company_id to keep it unique
                ord_num_unique = ord_num if not ord_exists else f"{ord_num}-{comp_id}"
                
                session.execute(
                    text("""
                        INSERT INTO production_orders (
                            company_id, order_number, product_name, quantity_planned, quantity_produced,
                            unit, production_line, assigned_team, start_date, end_date, status, priority,
                            created_at, updated_at, product_id, line_id, planned_qty, produced_qty,
                            progress_percent, target_end_date, actual_end_date
                        ) VALUES (
                            :cid, :ord_num, :prod_name, :plan_qty, :prod_qty,
                            'Units', :line_name, :team, :start, :end, :status, :priority,
                            NOW(), NOW(), :prod_id, :line_id, :plan_qty, :prod_qty,
                            :prog, :end, :actual_end
                        )
                    """),
                    {
                        "cid": comp_id, "ord_num": ord_num_unique, "prod_name": prod_name,
                        "plan_qty": plan_qty, "prod_qty": prod_qty, "line_name": line_name,
                        "team": team, "start": start, "end": end, "status": status,
                        "priority": priority, "prod_id": prod_id, "line_id": line_id, "prog": prog, "actual_end": actual_end
                    }
                )
            session.commit()
            print(f"  Seeded 5 production orders.")
            
            # Now, assign one of the active orders back to the line's current_order_id
            # Let's assign PO-0001 (or PO-0001-{comp_id}) to Assembly Line Alpha
            po_row = session.execute(
                text("SELECT id FROM production_orders WHERE company_id = :cid AND order_number LIKE 'PO-0001%'"),
                {"cid": comp_id}
            ).fetchone()
            
            if po_row and line_a_id:
                session.execute(
                    text("UPDATE production_lines SET current_order_id = :oid, current_output = 160, efficiency_percent = 32.0 WHERE id = :lid"),
                    {"oid": po_row[0], "lid": line_a_id}
                )
                session.commit()
                print(f"  Associated PO-0001 to Assembly Line Alpha.")
                
    session.close()
    print("Production data seeding complete!")

if __name__ == '__main__':
    seed_data()
