from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from typing import List
import models, schemas
from auth import get_current_user, require_roles, require_permission, require_any_permission, require_module
from database import get_db
from routers.notification_router import create_notification

router = APIRouter(
    prefix="/api/inventory", 
    tags=["inventory"],
    dependencies=[Depends(require_module("inventory"))]
)

# ── Product Endpoints ────────────────────────────────────────────────────────

@router.get("/products", response_model=List[schemas.ProductResponse])
def get_products(db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_stock", "inventory.manage_orders"))):
    # Enforce multi-tenancy: filter by the logged-in user's company
    if current_user.role == "SuperAdmin":
        return db.query(models.Product).all()
    return db.query(models.Product).filter(models.Product.company_id == current_user.company_id).all()

@router.post("/products", response_model=schemas.ProductResponse)
def create_product(product: schemas.ProductCreate, db: Session = Depends(get_db), current_user = Depends(require_permission("inventory.manage_stock"))):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your account is not linked to any company. Please join or select an organization before creating products."
        )
        
    # Determine the SKU to use. If not provided, auto-generate sequentially.
    raw_sku = product.sku.strip() if product.sku else ""
    sku_to_use = raw_sku
    if not sku_to_use:
        last_product = db.query(models.Product).order_by(models.Product.id.desc()).first()
        next_id = (last_product.id + 1) if last_product else 1
        sku_to_use = f"SKU{str(next_id).zfill(4)}"

    # The DB enforces a global unique index on SKU, so check globally here too.
    existing = db.query(models.Product).filter(models.Product.sku == sku_to_use).first()

    if existing:
        if raw_sku:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, 
                detail=f"A product with SKU '{sku_to_use}' already exists. Please use a different SKU."
            )
        else:
            # If auto-generated SKU already exists, increment until a unique one is found.
            attempts = 1
            while existing:
                sku_to_use = f"SKU{str(next_id + attempts).zfill(4)}"
                existing = db.query(models.Product).filter(models.Product.sku == sku_to_use).first()
                attempts += 1

    try:
        # Set company_id to enforce multi-tenant separation
        new_product = models.Product(
            company_id=company_id,
            sku=sku_to_use,
            name=product.name,
            description=product.description,
            price=product.price,
            stock_quantity=product.stock_quantity,
            category=product.category
        )
        db.add(new_product)
        db.flush() # Secure new_product.id for the movement reference before committing
        
        # If initial stock is > 0, record a movement
        if product.stock_quantity > 0:
            movement = models.StockMovement(
                company_id=company_id,
                product_id=new_product.id,
                quantity=product.stock_quantity,
                type="Addition",
                reason="Initial Stock"
            )
            db.add(movement)

        db.commit()
        db.refresh(new_product)
        return new_product
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to create the product because the SKU already exists or the organization data is invalid."
        )

@router.get("/products/{id}", response_model=schemas.ProductResponse)
def get_product(id: int, db: Session = Depends(get_db), current_user = Depends(require_any_permission("inventory.manage_stock", "inventory.manage_orders"))):
    query = db.query(models.Product).filter(models.Product.id == id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Product.company_id == current_user.company_id)
    product = query.first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product

@router.put("/products/{id}", response_model=schemas.ProductResponse)
def update_product(id: int, product_update: schemas.ProductUpdate, db: Session = Depends(get_db), current_user = Depends(require_permission("inventory.manage_stock"))):
    query = db.query(models.Product).filter(models.Product.id == id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Product.company_id == current_user.company_id)
    product = query.first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    for key, value in product_update.dict(exclude_unset=True).items():
        if key != "stock_quantity": # Stock should be updated via /adjust endpoint
            setattr(product, key, value)
    
    db.commit()
    db.refresh(product)
    return product

@router.post("/products/{id}/adjust", response_model=schemas.ProductResponse)
def adjust_stock(id: int, adj: schemas.StockAdjustment, db: Session = Depends(get_db), current_user = Depends(require_permission("inventory.manage_stock"))):
    query = db.query(models.Product).filter(models.Product.id == id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Product.company_id == current_user.company_id)
    product = query.first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    company_id = current_user.company_id
    old_stock = product.stock_quantity
    product.stock_quantity += adj.quantity
    
    movement = models.StockMovement(
        company_id=company_id,
        product_id=product.id,
        quantity=adj.quantity,
        type="Addition" if adj.quantity > 0 else "Deduction",
        reason=adj.reason or "Manual Adjustment"
    )
    db.add(movement)
    
    # ── Real-time Alert Trigger ──
    # Check if stock dropped below 10 due to this deduction
    if product.stock_quantity < 10 and old_stock >= 10:
        # Notify all company Admins and HRs
        admins = db.query(models.User).filter(
            models.User.company_id == company_id,
            models.User.role.in_(["Admin", "HR"])
        ).all()
        
        for admin in admins:
            create_notification(
                db=db,
                user_id=admin.id,
                title="Low Stock Alert",
                message=f"Product '{product.name}' (SKU: {product.sku}) has fallen below threshold. Remaining: {product.stock_quantity} units.",
                link="/inventory/alerts",
                company_id=company_id
            )
    
    db.commit()
    db.refresh(product)
    return product

# ── Reporting & History ──────────────────────────────────────────────────────

@router.get("/movements", response_model=List[schemas.StockMovementResponse])
def get_movements(product_id: int = None, db: Session = Depends(get_db), current_user = Depends(require_permission("inventory.manage_stock"))):
    query = db.query(models.StockMovement)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.StockMovement.company_id == current_user.company_id)
        
    if product_id:
        # Verify the product actually belongs to this company
        product_check = db.query(models.Product).filter(models.Product.id == product_id).first()
        if not product_check or (current_user.role != "SuperAdmin" and product_check.company_id != current_user.company_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to requested product movements")
        query = query.filter(models.StockMovement.product_id == product_id)
        
    return query.order_by(models.StockMovement.date.desc()).all()

@router.get("/alerts", response_model=List[schemas.ProductResponse])
def get_low_stock_alerts(threshold: int = 10, db: Session = Depends(get_db), current_user = Depends(require_permission("inventory.manage_stock"))):
    query = db.query(models.Product).filter(models.Product.stock_quantity < threshold)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Product.company_id == current_user.company_id)
    return query.all()
