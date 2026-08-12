from fastapi import APIRouter, Depends, HTTPException, status, Response
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import extract, func, desc
from typing import List
import models, schemas
from auth import get_current_user, require_roles, require_permission, require_any_permission, require_module
from database import get_db
from routers.notification_router import create_notification
import datetime
import os

router = APIRouter(
    prefix="/api/sales", 
    tags=["sales"],
    dependencies=[Depends(require_module("sales"))]
)

# ── Customer Endpoints ─────────────────────────────────────────────────────────

@router.get("/customers", response_model=List[schemas.CustomerResponse])
def get_customers(db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_orders", "finance.view_payroll", "finance.manage_payroll"))):
    if current_user.role == "SuperAdmin":
        return db.query(models.Customer).all()
    return db.query(models.Customer).filter(models.Customer.company_id == current_user.company_id).all()

@router.post("/customers", response_model=schemas.CustomerResponse)
def create_customer(customer: schemas.CustomerCreate, db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_orders", "finance.manage_payroll"))):
    new_customer = models.Customer(**customer.dict(), company_id=current_user.company_id)
    db.add(new_customer)
    db.commit()
    db.refresh(new_customer)
    return new_customer

# ── Order Endpoints ──────────────────────────────────────────────────────────

@router.get("/orders", response_model=List[schemas.OrderResponse])
def get_orders(db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_orders", "finance.view_payroll", "finance.manage_payroll"))):
    query = db.query(models.Order)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Order.company_id == current_user.company_id)
    return query.order_by(models.Order.created_at.desc()).all()

@router.post("/orders", response_model=schemas.OrderResponse)
def create_order(order_data: schemas.OrderCreate, db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_orders", "finance.manage_payroll"))):
    company_id = current_user.company_id
    if not company_id and current_user.role != "SuperAdmin":
        raise HTTPException(status_code=400, detail="User is not associated with a company")

    # 1. Validate Customer is in the same company
    customer_query = db.query(models.Customer).filter(models.Customer.id == order_data.customer_id)
    if current_user.role != "SuperAdmin":
        customer_query = customer_query.filter(models.Customer.company_id == company_id)
    customer = customer_query.first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found in your organization")
    
    # 2. Process Items and Validate Stock Availability (Pre-check only, no deduction)
    total_amount = 0
    order_items = []
    
    for item_data in order_data.items:
        product_query = db.query(models.Product).filter(models.Product.id == item_data.product_id)
        if current_user.role != "SuperAdmin":
            product_query = product_query.filter(models.Product.company_id == company_id)
        product = product_query.first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product ID {item_data.product_id} not found in your organization")
        
        if product.stock_quantity < item_data.quantity:
            raise HTTPException(
                status_code=400, 
                detail=f"Insufficient stock for {product.name}. Available: {product.stock_quantity}, Requested: {item_data.quantity}"
            )
        
        # Calculate totals
        item_total = product.price * item_data.quantity
        total_amount += item_total
        
        # Prepare Order Item (stored price in paise, stock is NOT deducted on pending creation)
        order_item = models.OrderItem(
            company_id=company_id,
            product_id=product.id,
            quantity=item_data.quantity,
            unit_price=product.price
        )
        order_items.append(order_item)
        
    req_payment_status = order_data.payment_status or "unpaid"
    req_status = order_data.status or "pending"
    
    # If the order is paid on creation, we auto-confirm it and deduct the stock
    if req_payment_status == "paid" or req_status == "confirmed":
        req_status = "confirmed"
        for item in order_items:
            product = db.query(models.Product).filter(models.Product.id == item.product_id).first()
            if product:
                product.stock_quantity -= item.quantity
                # Record Stock Movement Deduction
                movement = models.StockMovement(
                    company_id=company_id,
                    product_id=product.id,
                    quantity=-item.quantity,
                    type="Order",
                    reason="Stock deduction for paid order creation"
                )
                db.add(movement)

    # 3. Create Order
    new_order = models.Order(
        company_id=company_id,
        customer_id=customer.id,
        total_amount=total_amount,
        status=req_status,
        payment_status=req_payment_status,
        items=order_items
    )
    db.add(new_order)
    db.flush()  # flush to generate new_order.id
    
    # 4. Record Initial Audit History log
    initial_history = models.OrderStatusHistory(
        company_id=company_id,
        order_id=new_order.id,
        old_status=None,
        new_status=req_status,
        changed_by=current_user.id,
        remarks=f"Sales order created in {req_status} state (Payment: {req_payment_status})."
    )
    db.add(initial_history)
    
    db.commit()
    db.refresh(new_order)
    return new_order

@router.get("/orders/{id}", response_model=schemas.OrderResponse)
def get_order(id: int, db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_orders", "finance.view_payroll", "finance.manage_payroll"))):
    query = db.query(models.Order).filter(models.Order.id == id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Order.company_id == current_user.company_id)
    order = query.first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order

# ── Invoice Generation ────────────────────────────────────────────────────────

@router.get("/orders/{id}/invoice")
def get_invoice(id: int, db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_orders", "finance.view_payroll", "finance.manage_payroll"))):
    query = db.query(models.Order).filter(models.Order.id == id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Order.company_id == current_user.company_id)
    order = query.first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    customer = db.query(models.Customer).filter(models.Customer.id == order.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer details missing")
        
    company = db.query(models.Company).filter(models.Company.id == order.company_id).first()
    company_name = company.name if company else "Intelicore Technologies"
    company_address = company.address if company else "Corporate Head Office"
    
    from utils.pdf_generator import generate_invoice_pdf
    pdf_bytes = generate_invoice_pdf(
        order=order,
        customer=customer,
        company_name=company_name,
        company_address=company_address
    )
    
    filename = f"invoice_{order.id:05d}.pdf"
    
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Access-Control-Expose-Headers": "Content-Disposition"
        }
    )


# ── Feature 2 — Order Status Lifecycle transitions ───────────────────────────

VALID_TRANSITIONS = {
    "pending": ["confirmed", "cancelled"],
    "confirmed": ["processing", "cancelled"],
    "processing": ["shipped", "cancelled"],
    "shipped": ["delivered"],
    "delivered": [],
    "cancelled": []
}


@router.patch("/orders/{order_id}/status", response_model=schemas.OrderResponse)
def update_order_status(order_id: int, status_update: schemas.OrderStatusUpdate, db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_orders", "finance.manage_payroll"))):
    company_id = current_user.company_id
    
    order_query = db.query(models.Order).filter(models.Order.id == order_id)
    if current_user.role != "SuperAdmin":
        order_query = order_query.filter(models.Order.company_id == company_id)
    order = order_query.first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    old_status = order.status.lower()
    new_status = status_update.status.lower()
    
    # 1. State transition validity check
    if new_status not in VALID_TRANSITIONS.get(old_status, []):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid transition from '{old_status}' to '{new_status}'. Allowed transitions: {VALID_TRANSITIONS.get(old_status, [])}"
        )
        
    # 2. Role-based granular lifecycle transition validation
    user_role = current_user.role
    if new_status == "confirmed":
        # Only Sales / Admins / Accountants can confirm orders
        if user_role.lower() not in ["superadmin", "admin", "inventory", "accountant", "finance"]:
            raise HTTPException(status_code=403, detail="Action denied. Sales and Admin Staff are authorized to confirm orders")
    elif new_status in ["processing", "shipped", "delivered"]:
        # Only Warehouse Staff / Inventory or Admins can process shipment logistics
        if user_role.lower() not in ["superadmin", "admin", "inventory", "finance"]:
            raise HTTPException(status_code=403, detail="Action denied. Operations/Warehouse Staff are authorized for shipment advancement")
    elif new_status == "cancelled":
        # Only Admins can cancel orders to override / prevent silent mutations
        if user_role.lower() not in ["superadmin", "admin", "finance"]:
            raise HTTPException(status_code=403, detail="Action denied. Only Managers/Admins can cancel orders")

    # 3. Transaction Integrity Block (Atomically complete order changes, stock counts, movement logs, and audit logs)
    try:
        # A. Transition to Confirmed: Deduct Stock
        if new_status == "confirmed":
            for item in order.items:
                product = db.query(models.Product).filter(models.Product.id == item.product_id).first()
                if not product:
                    raise HTTPException(status_code=404, detail=f"Product '{item.product_id}' not found")
                    
                if product.stock_quantity < item.quantity:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Insufficient inventory stock for {product.name} to confirm. Available: {product.stock_quantity}, Requested: {item.quantity}"
                    )
                old_stock = product.stock_quantity
                product.stock_quantity -= item.quantity
                
                # Record Stock Movement Deduction
                movement = models.StockMovement(
                    company_id=order.company_id,
                    product_id=product.id,
                    quantity=-item.quantity,
                    type="Order",
                    reason=f"Sale order #{order.id} stock deduction"
                )
                db.add(movement)
                
                # Trigger Low Stock Alert Notifications
                if product.stock_quantity < 10 and old_stock >= 10:
                    admins = db.query(models.User).filter(
                        models.User.company_id == order.company_id,
                        models.User.role.in_(["Admin", "HR"])
                    ).all()
                    
                    for admin in admins:
                        create_notification(
                            db=db,
                            user_id=admin.id,
                            title="Low Stock Alert (Sales)",
                            message=f"Product '{product.name}' (SKU: {product.sku}) stock dropped to {product.stock_quantity} units.",
                            link="/inventory/alerts",
                            company_id=order.company_id
                        )
                        
        # B. Transition to Cancelled: Restore Stock (Only if stock was previously deducted in confirmed/processing states)
        elif new_status == "cancelled" and old_status in ["confirmed", "processing"]:
            for item in order.items:
                product = db.query(models.Product).filter(models.Product.id == item.product_id).first()
                if product:
                    product.stock_quantity += item.quantity
                    movement = models.StockMovement(
                        company_id=order.company_id,
                        product_id=product.id,
                        quantity=item.quantity,
                        type="Addition",
                        reason=f"Restored stock for cancelled order #{order.id}"
                    )
                    db.add(movement)
                    
        # C. Update status state
        order.status = new_status
        
        # D. Add Audit History Trace Log
        history = models.OrderStatusHistory(
            company_id=order.company_id,
            order_id=order.id,
            old_status=old_status,
            new_status=new_status,
            changed_by=current_user.id,
            remarks=status_update.remarks or f"Transitioned logistics state to {new_status}."
        )
        db.add(history)
        
        db.commit()
        db.refresh(order)
        return order
    except Exception as e:
        db.rollback()
        raise e


# ── Feature 2 — Order Payment Status Lifecycle ──────────────────────────────

@router.patch("/orders/{order_id}/payment-status", response_model=schemas.OrderResponse)
def update_order_payment_status(order_id: int, payment_update: schemas.OrderPaymentStatusUpdate, db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_orders", "finance.manage_payroll"))):
    company_id = current_user.company_id
    
    order_query = db.query(models.Order).filter(models.Order.id == order_id)
    if current_user.role != "SuperAdmin":
        order_query = order_query.filter(models.Order.company_id == company_id)
    order = order_query.first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    # Only Finance Officers (Accountants) or Admins can modify financial lifecycles
    if current_user.role.lower() not in ["superadmin", "admin", "accountant", "finance"]:
        raise HTTPException(status_code=403, detail="Action denied. Finance / Accounting staff authorized only")
        
    valid_payment_statuses = ["unpaid", "partial", "paid", "refunded"]
    new_pay_status = payment_update.payment_status.lower()
    if new_pay_status not in valid_payment_statuses:
        raise HTTPException(status_code=400, detail=f"Payment status must match one of: {valid_payment_statuses}")
        
    try:
        old_pay_status = order.payment_status
        order.payment_status = new_pay_status
        
        # Log payment adjustment to audit trail
        history = models.OrderStatusHistory(
            company_id=order.company_id,
            order_id=order.id,
            old_status=f"payment_{old_pay_status}",
            new_status=f"payment_{new_pay_status}",
            changed_by=current_user.id,
            remarks=payment_update.remarks or f"Adjusted payment status to {new_pay_status}."
        )
        db.add(history)
        
        db.commit()
        db.refresh(order)
        return order
    except Exception as e:
        db.rollback()
        raise e


# ── Feature 3 — Sales Analytics Aggregates ───────────────────────────────

@router.get("/analytics")
def get_sales_analytics(db: Session = Depends(get_db), current_user = Depends(require_permission("inventory.manage_orders"))):
    company_id = current_user.company_id
    if not company_id and current_user.role != "SuperAdmin":
        raise HTTPException(status_code=400, detail="User is not associated with a company")
        
    today = datetime.date.today()
    start_of_month = datetime.date(today.year, today.month, 1)
    
    # 1. Total non-cancelled orders this month
    total_orders_month = db.query(func.count(models.Order.id)).filter(
        models.Order.company_id == company_id,
        models.Order.created_at >= start_of_month,
        models.Order.status != "cancelled"
    ).scalar() or 0
    
    # 2. Revenue Accounting (Add up paid/partial orders, subtract refunded orders)
    revenue_sum = db.query(func.sum(models.Order.total_amount)).filter(
        models.Order.company_id == company_id,
        models.Order.status != "cancelled",
        models.Order.payment_status.in_(["paid", "partial"])
    ).scalar() or 0
    
    refunded_sum = db.query(func.sum(models.Order.total_amount)).filter(
        models.Order.company_id == company_id,
        models.Order.payment_status == "refunded"
    ).scalar() or 0
    
    net_revenue = revenue_sum - refunded_sum
    
    # 3. Logistics distribution count
    logistics_counts = db.query(
        models.Order.status,
        func.count(models.Order.id)
    ).filter(models.Order.company_id == company_id).group_by(models.Order.status).all()
    
    logistics_map = {status: count for status, count in logistics_counts}
    logistics_distribution = {
        "pending": logistics_map.get("pending", 0),
        "confirmed": logistics_map.get("confirmed", 0),
        "processing": logistics_map.get("processing", 0),
        "shipped": logistics_map.get("shipped", 0),
        "delivered": logistics_map.get("delivered", 0),
        "cancelled": logistics_map.get("cancelled", 0)
    }
    
    # 4. Payment distribution count
    payment_counts = db.query(
        models.Order.payment_status,
        func.count(models.Order.id)
    ).filter(models.Order.company_id == company_id).group_by(models.Order.payment_status).all()
    
    payment_map = {status: count for status, count in payment_counts}
    payment_distribution = {
        "unpaid": payment_map.get("unpaid", 0),
        "partial": payment_map.get("partial", 0),
        "paid": payment_map.get("paid", 0),
        "refunded": payment_map.get("refunded", 0)
    }
    
    # 5. Top 5 Products sold (by total quantity in non-cancelled orders)
    top_products_raw = db.query(
        models.Product.name,
        models.Product.sku,
        func.sum(models.OrderItem.quantity).label("total_sold")
    ).join(models.OrderItem, models.OrderItem.product_id == models.Product.id)\
     .join(models.Order, models.OrderItem.order_id == models.Order.id)\
     .filter(models.Order.company_id == company_id, models.Order.status != "cancelled")\
     .group_by(models.Product.id, models.Product.name, models.Product.sku)\
     .order_by(desc("total_sold"))\
     .limit(5).all()
     
    top_products = [{"name": name, "sku": sku, "quantity": qty} for name, sku, qty in top_products_raw]
    
    # 6. Additional KPIs
    total_all_time_orders = db.query(func.count(models.Order.id)).filter(models.Order.company_id == company_id).scalar() or 0
    cancelled_orders = logistics_distribution["cancelled"]
    cancellation_ratio = round((cancelled_orders / total_all_time_orders) * 100, 2) if total_all_time_orders > 0 else 0.0
    
    delivered_orders = logistics_distribution["delivered"]
    paid_orders = payment_distribution["paid"]
    pending_payment_count = payment_distribution["unpaid"] + payment_distribution["partial"]
    
    # 7. Monthly revenue trends (last 6 months)
    trends_list = []
    for i in range(5, -1, -1):
        m = today.month - i
        y = today.year
        if m <= 0:
            m += 12
            y -= 1
        lbl = f"{['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m]} {y}"
        
        m_rev = db.query(func.sum(models.Order.total_amount)).filter(
            models.Order.company_id == company_id,
            models.Order.status != "cancelled",
            models.Order.payment_status.in_(["paid", "partial"]),
            extract('month', models.Order.created_at) == m,
            extract('year', models.Order.created_at) == y
        ).scalar() or 0
        
        m_ref = db.query(func.sum(models.Order.total_amount)).filter(
            models.Order.company_id == company_id,
            models.Order.payment_status == "refunded",
            extract('month', models.Order.created_at) == m,
            extract('year', models.Order.created_at) == y
        ).scalar() or 0
        
        trends_list.append({
            "month": lbl,
            "revenue": m_rev - m_ref
        })
        
    return {
        "total_orders_this_month": total_orders_month,
        "total_revenue": net_revenue,
        "logistics_status_distribution": logistics_distribution,
        "payment_status_distribution": payment_distribution,
        "top_products": top_products,
        "cancellation_ratio": cancellation_ratio,
        "delivered_orders_count": delivered_orders,
        "paid_orders_count": paid_orders,
        "pending_payment_count": pending_payment_count,
        "monthly_trends": trends_list
    }

