import datetime
from sqlalchemy import text
from database import SessionLocal

def seed_supply_data():
    session = SessionLocal()
    
    print("Starting supply chain data seeding...")
    
    companies_res = session.execute(text("SELECT id, name FROM companies")).fetchall()
    if not companies_res:
        print("No companies found to seed.")
        return
        
    today = datetime.date.today()
    
    for comp in companies_res:
        comp_id = comp[0]
        comp_name = comp[1]
        print(f"\nSeeding supply chain for company: {comp_name} (ID: {comp_id})")
        
        # Check if already seeded
        existing_count = session.execute(
            text("SELECT COUNT(*) FROM supply_chain_items WHERE company_id = :cid"),
            {"cid": comp_id}
        ).scalar()
        
        if existing_count > 0:
            print(f"  Already has {existing_count} supply chain items. Skipping.")
            continue
            
        sample_items = [
            ("ElectroComponents Corp", "+91 98765 43210", "Microcontroller Boards", 500, 500, "Units", today - datetime.timedelta(days=5), today - datetime.timedelta(days=2), today - datetime.timedelta(days=2), "received", 12000, 6000000),
            ("Apex Moulding Ltd", "+91 98765 43211", "Heavy-duty Casing", 200, 0, "Units", today - datetime.timedelta(days=3), today + datetime.timedelta(days=1), None, "in_transit", 35000, 7000000),
            ("Global Copper Inc", "+91 98765 43212", "Copper Wire Reels", 100, 0, "Units", today - datetime.timedelta(days=7), today - datetime.timedelta(days=2), None, "delayed", 15000, 1500000),
            ("Precision Resistances", "+91 98765 43213", "Resistor Packs", 1000, 0, "Packs", today, today + datetime.timedelta(days=5), None, "ordered", 150, 150000)
        ]
        
        for supplier, contact, mat, qty_ord, qty_rec, unit, ord_date, exp_delivery, act_delivery, status, unit_cost, total_cost in sample_items:
            session.execute(
                text("""
                    INSERT INTO supply_chain_items (company_id, supplier_name, supplier_contact, material_name, quantity_ordered, quantity_received, unit, order_date, expected_delivery, actual_delivery, status, unit_cost, total_cost)
                    VALUES (:cid, :sup, :contact, :mat, :qty_ord, :qty_rec, :unit, :ord_date, :exp, :act, :status, :u_cost, :t_cost)
                """),
                {
                    "cid": comp_id, "sup": supplier, "contact": contact, "mat": mat,
                    "qty_ord": qty_ord, "qty_rec": qty_rec, "unit": unit,
                    "ord_date": ord_date, "exp": exp_delivery, "act": act_delivery,
                    "status": status, "u_cost": unit_cost, "t_cost": total_cost
                }
            )
            
        session.commit()
        print(f"  Seeded 4 supply chain items.")
        
    session.close()
    print("Supply chain seeding complete.")

if __name__ == "__main__":
    seed_supply_data()
