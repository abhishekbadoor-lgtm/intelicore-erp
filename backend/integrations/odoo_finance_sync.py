import datetime
from sqlalchemy.orm import Session
from odoo_client import odoo_client
import models

def sync_expenses_to_odoo(company_id: int, db: Session):
    """
    Query expenses from existing expenses table where sync_status = "pending"
    Create records in Odoo hr.expense.
    """
    expenses = db.query(models.Expense).filter(
        models.Expense.company_id == company_id,
        models.Expense.sync_status == "pending"
    ).all()
    
    synced = 0
    failed = 0
    skipped = 0
    
    for exp in expenses:
        try:
            # Look up employee in Odoo by name/email
            emp_user = db.query(models.User).filter(models.User.id == exp.submitted_by).first()
            odoo_emp_id = None
            if emp_user:
                domain = []
                if emp_user.email:
                    domain = [('work_email', '=', emp_user.email)]
                if domain:
                    res = odoo_client.search_read('hr.employee', domain, ['id'])
                    if res:
                        odoo_emp_id = res[0]['id']
                if not odoo_emp_id:
                    res = odoo_client.search_read('hr.employee', [('name', '=', emp_user.name)], ['id'])
                    if res:
                        odoo_emp_id = res[0]['id']
            
            # Map fields
            # amount is stored in paise, convert to rupees/dollars (float)
            amt = float(exp.amount) / 100.0
            vals = {
                'name': exp.title,
                'unit_amount': amt,
                'total_amount': amt,
                'date': str(exp.date),
            }
            if odoo_emp_id:
                vals['employee_id'] = odoo_emp_id
                
            # Create in Odoo
            odoo_id = odoo_client.create('hr.expense', vals)
            
            exp.sync_status = "synced"
            exp.odoo_id = odoo_id
            synced += 1
        except Exception as e:
            print(f"Failed to sync expense #{exp.id} to Odoo: {e}")
            exp.sync_status = "failed"
            failed += 1
            
    db.commit()
    return {"synced": synced, "failed": failed, "skipped": skipped}

def sync_invoices_to_odoo(company_id: int, db: Session):
    """
    Query orders from existing order table where sync_status = "pending"
    Create records in Odoo account.move with move_type = "out_invoice"
    """
    orders = db.query(models.Order).filter(
        models.Order.company_id == company_id,
        models.Order.sync_status == "pending"
    ).all()
    
    synced = 0
    failed = 0
    skipped = 0
    
    for order in orders:
        try:
            # Look up customer
            customer = db.query(models.Customer).filter(models.Customer.id == order.customer_id).first()
            partner_id = None
            if customer:
                res = odoo_client.search_read('res.partner', [('name', '=', customer.name)], ['id'])
                if res:
                    partner_id = res[0]['id']
                else:
                    partner_id = odoo_client.create('res.partner', {
                        'name': customer.name,
                        'email': customer.email,
                        'phone': customer.phone
                    })
                    
            # Map fields
            amt = float(order.total_amount) / 100.0
            vals = {
                'move_type': 'out_invoice',
                'invoice_date': str(order.created_at.date()),
                'name': f"INV-{order.id}",
                'amount_total': amt,
                'invoice_line_ids': [
                    (0, 0, {
                        'name': 'Order Payment Total',
                        'price_unit': amt,
                        'quantity': 1.0
                    })
                ]
            }
            if partner_id:
                vals['partner_id'] = partner_id
                
            # Create in Odoo
            odoo_id = odoo_client.create('account.move', vals)
            
            order.sync_status = "synced"
            order.odoo_id = odoo_id
            synced += 1
        except Exception as e:
            print(f"Failed to sync order #{order.id} to Odoo: {e}")
            order.sync_status = "failed"
            failed += 1
            
    db.commit()
    return {"synced": synced, "failed": failed, "skipped": skipped}

def sync_vendor_payments_to_odoo(company_id: int, db: Session):
    """
    Query finance_vendor_payments where sync_status = "pending" and status = "completed"
    Create records in Odoo account.payment
    """
    payments = db.query(models.VendorPayment).filter(
        models.VendorPayment.company_id == company_id,
        models.VendorPayment.sync_status == "pending",
        models.VendorPayment.status == "completed"
    ).all()
    
    synced = 0
    failed = 0
    skipped = 0
    
    for payment in payments:
        try:
            # Look up partner
            res = odoo_client.search_read('res.partner', [('name', '=', payment.vendor_name)], ['id'])
            partner_id = None
            if res:
                partner_id = res[0]['id']
            else:
                partner_id = odoo_client.create('res.partner', {
                    'name': payment.vendor_name,
                    'email': payment.vendor_email,
                    'phone': payment.vendor_contact
                })
                
            # Map payment_method to journal
            journal_type = 'bank' if payment.payment_method in ['bank_transfer', 'upi'] else 'cash'
            journals = odoo_client.search_read('account.journal', [('type', '=', journal_type)], ['id'])
            journal_id = journals[0]['id'] if journals else 1
            
            vals = {
                'payment_type': 'outbound',
                'partner_type': 'supplier',
                'amount': float(payment.amount),
                'date': str(payment.payment_date),
                'journal_id': journal_id
            }
            if partner_id:
                vals['partner_id'] = partner_id
                
            # Create payment in Odoo
            odoo_id = odoo_client.create('account.payment', vals)
            
            payment.sync_status = "synced"
            payment.odoo_id = odoo_id
            synced += 1
        except Exception as e:
            print(f"Failed to sync vendor payment #{payment.id} to Odoo: {e}")
            payment.sync_status = "failed"
            failed += 1
            
    db.commit()
    return {"synced": synced, "failed": failed, "skipped": skipped}

def pull_odoo_vendors(company_id: int, db: Session):
    """
    Fetch suppliers from Odoo res.partner where supplier_rank > 0 and upsert
    """
    pulled = 0
    updated = 0
    
    try:
        # Try supplier_rank (v13+), fallback to supplier (v12-)
        try:
            odoo_partners = odoo_client.search_read('res.partner', [('supplier_rank', '>', 0)], ['id', 'name', 'email', 'phone', 'vat'])
        except Exception:
            odoo_partners = odoo_client.search_read('res.partner', [('supplier', '=', True)], ['id', 'name', 'email', 'phone', 'vat'])
            
        for partner in odoo_partners:
            # Check if partner exists locally
            local_vendor = db.query(models.OdooVendor).filter(
                models.OdooVendor.company_id == company_id,
                models.OdooVendor.odoo_partner_id == partner['id']
            ).first()
            
            # Generate vendor code if not exists
            code = f"VEND-O-{partner['id']:04d}"
            
            # Clean values from Odoo which returns False for empty text fields
            name_val = partner.get('name')
            if name_val is False or name_val is None:
                name_val = "Unknown"
            else:
                name_val = str(name_val)
                
            email_val = partner.get('email')
            email_val = str(email_val) if (email_val is not False and email_val is not None) else None
            
            phone_val = partner.get('phone')
            phone_val = str(phone_val) if (phone_val is not False and phone_val is not None) else None
            
            gstin_val = partner.get('vat')
            gstin_val = str(gstin_val) if (gstin_val is not False and gstin_val is not None) else None
            
            if local_vendor:
                local_vendor.name = name_val
                local_vendor.email = email_val
                local_vendor.phone = phone_val
                local_vendor.gstin = gstin_val
                if not local_vendor.vendor_code:
                    local_vendor.vendor_code = code
                local_vendor.synced_at = datetime.datetime.utcnow()
                updated += 1
            else:
                new_vendor = models.OdooVendor(
                    company_id=company_id,
                    odoo_partner_id=partner['id'],
                    name=name_val,
                    email=email_val,
                    phone=phone_val,
                    gstin=gstin_val,
                    vendor_code=code
                )
                db.add(new_vendor)
                pulled += 1
                
        db.commit()
    except Exception as e:
        print(f"Error pulling Odoo vendors: {e}")
        db.rollback()
        raise e
        
    return {"pulled": pulled, "updated": updated}
