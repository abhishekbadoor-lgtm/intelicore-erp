from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
import datetime

import models
import schemas
from auth import get_current_user, require_module
from database import get_db
from timezone_utils import get_company_today

router = APIRouter(
    prefix="/api/manufacturing",
    tags=["Manufacturing"],
    dependencies=[Depends(require_module("manufacturing"))]
)

# ── PRODUCTION LINE ENDPOINTS ──────────────────────────────────────────────────

@router.get("/production/orders", response_model=List[schemas.ProductionOrderResponse])
def get_production_orders(
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    line: Optional[str] = Query(None),
    line_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    query = db.query(models.ProductionOrder).filter(models.ProductionOrder.company_id == current_user.company_id)
    
    if status:
        query = query.filter(models.ProductionOrder.status == status.lower())
    if priority:
        query = query.filter(models.ProductionOrder.priority == priority.lower())
    if line:
        query = query.filter(models.ProductionOrder.production_line == line)
    if line_id:
        query = query.filter(models.ProductionOrder.line_id == line_id)
        
    return query.order_by(models.ProductionOrder.created_at.desc()).all()


@router.post("/production/orders", response_model=schemas.ProductionOrderResponse, status_code=201)
def create_production_order(
    order: schemas.ProductionOrderCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
        
    # Auto-generate order number sequentially
    last_order = db.query(models.ProductionOrder).filter(
        models.ProductionOrder.company_id == company_id
    ).order_by(models.ProductionOrder.id.desc()).first()
    
    next_id = (last_order.id + 1) if last_order else 1
    order_number = f"PO-{str(next_id).zfill(4)}"
    
    # Resolve product_name if product_id is supplied
    product_name = order.product_name
    if order.product_id:
        prod = db.query(models.Product).filter(models.Product.id == order.product_id, models.Product.company_id == company_id).first()
        if not prod:
            raise HTTPException(status_code=404, detail="Product not found")
        product_name = prod.name
        
    # Resolve production_line name if line_id is supplied
    production_line = order.production_line
    if order.line_id:
        ln = db.query(models.ProductionLine).filter(models.ProductionLine.id == order.line_id, models.ProductionLine.company_id == company_id).first()
        if not ln:
            raise HTTPException(status_code=404, detail="Production line not found")
        production_line = ln.name

    planned_qty = order.planned_qty if order.planned_qty is not None else order.quantity_planned
    produced_qty = order.produced_qty if order.produced_qty is not None else 0
    progress_percent = round((produced_qty / planned_qty) * 100, 2) if planned_qty > 0 else 0.0

    new_order = models.ProductionOrder(
        company_id=company_id,
        order_number=order_number,
        product_name=product_name,
        quantity_planned=planned_qty,
        quantity_produced=produced_qty,
        unit=order.unit,
        production_line=production_line,
        assigned_team=order.assigned_team,
        start_date=order.start_date,
        end_date=order.end_date or order.target_end_date,
        status="planned",
        priority=order.priority.lower() if order.priority else "medium",
        notes=order.notes,
        product_id=order.product_id,
        line_id=order.line_id,
        planned_qty=planned_qty,
        produced_qty=produced_qty,
        progress_percent=progress_percent,
        target_end_date=order.target_end_date or order.end_date,
        actual_end_date=None
    )
    
    db.add(new_order)
    db.commit()
    db.refresh(new_order)
    
    # Associate the line with this order if line_id is provided
    if order.line_id:
        ln = db.query(models.ProductionLine).filter(models.ProductionLine.id == order.line_id).first()
        if ln:
            ln.current_order_id = new_order.id
            db.commit()
            
    return new_order


@router.patch("/production/orders/{id}", response_model=schemas.ProductionOrderResponse)
def update_production_order(
    id: int,
    order_update: schemas.ProductionOrderUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    query = db.query(models.ProductionOrder).filter(
        models.ProductionOrder.id == id,
        models.ProductionOrder.company_id == current_user.company_id
    )
    db_order = query.first()
    if not db_order:
        raise HTTPException(status_code=404, detail="Production order not found")
        
    update_data = order_update.model_dump(exclude_unset=True)
    
    # Handle alias alignments
    if "produced_qty" in update_data:
        update_data["quantity_produced"] = update_data["produced_qty"]
    elif "quantity_produced" in update_data:
        update_data["produced_qty"] = update_data["quantity_produced"]
        
    if "planned_qty" in update_data:
        update_data["quantity_planned"] = update_data["planned_qty"]
    elif "quantity_planned" in update_data:
        update_data["planned_qty"] = update_data["quantity_planned"]

    for key, value in update_data.items():
        if key == "status" and value:
            setattr(db_order, key, value.lower())
            if value.lower() == "completed":
                db_order.actual_end_date = get_company_today(
                    current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
                )
        elif key == "priority" and value:
            setattr(db_order, key, value.lower())
        else:
            setattr(db_order, key, value)
            
    # Auto-update progress
    planned = db_order.planned_qty if db_order.planned_qty is not None else db_order.quantity_planned
    produced = db_order.produced_qty if db_order.produced_qty is not None else db_order.quantity_produced
    if planned and planned > 0:
        db_order.progress_percent = round((produced / planned) * 100, 2)
    else:
        db_order.progress_percent = 0.0

    db.commit()
    db.refresh(db_order)
    return db_order


@router.delete("/production/orders/{id}", status_code=204)
def delete_production_order(
    id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    db_order = db.query(models.ProductionOrder).filter(
        models.ProductionOrder.id == id,
        models.ProductionOrder.company_id == current_user.company_id
    ).first()
    if not db_order:
        raise HTTPException(status_code=404, detail="Production order not found")
        
    # Remove references to this order from production lines
    lines = db.query(models.ProductionLine).filter(models.ProductionLine.current_order_id == id).all()
    for line in lines:
        line.current_order_id = None
        
    db.delete(db_order)
    db.commit()
    return None


@router.get("/production/lines", response_model=List[schemas.ProductionLineResponse])
def get_production_lines(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    lines = db.query(models.ProductionLine).filter(models.ProductionLine.company_id == company_id).all()
    
    if not lines:
        seed_lines = [
            models.ProductionLine(company_id=company_id, name="Assembly Line A", description="Primary assembly for mainboards", status="active", capacity_per_day=500, capacity=500, current_output=420, efficiency_percent=84.0, shift_team="Team Alpha"),
            models.ProductionLine(company_id=company_id, name="Packaging Line B", description="Final product packaging and labelling", status="active", capacity_per_day=800, capacity=800, current_output=760, efficiency_percent=95.0, shift_team="Team Beta"),
            models.ProductionLine(company_id=company_id, name="SMT Line C", description="Surface-mount technology line", status="idle", capacity_per_day=1200, capacity=1200, current_output=0, efficiency_percent=0.0, shift_team="Team Gamma"),
            models.ProductionLine(company_id=company_id, name="Testing Bay D", description="Quality assurance testing line", status="maintenance", capacity_per_day=400, capacity=400, current_output=150, efficiency_percent=37.5, shift_team="Team Delta"),
        ]
        for line in seed_lines:
            db.add(line)
        db.commit()
        lines = db.query(models.ProductionLine).filter(models.ProductionLine.company_id == company_id).all()
        
    return lines


@router.post("/production/lines", response_model=schemas.ProductionLineResponse, status_code=201)
def create_production_line(
    line: schemas.ProductionLineCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
        
    capacity = line.capacity if line.capacity is not None else line.capacity_per_day
    new_line = models.ProductionLine(
        company_id=company_id,
        name=line.name,
        description=line.description,
        status=line.status.lower() if line.status else "idle",
        capacity_per_day=capacity,
        capacity=capacity,
        current_output=line.current_output,
        efficiency_percent=line.efficiency_percent,
        shift_team=line.shift_team or "Team Unassigned"
    )
    db.add(new_line)
    db.commit()
    db.refresh(new_line)
    return new_line


@router.patch("/production/lines/{id}", response_model=schemas.ProductionLineResponse)
def update_production_line(
    id: int,
    line_update: schemas.ProductionLineUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    db_line = db.query(models.ProductionLine).filter(
        models.ProductionLine.id == id,
        models.ProductionLine.company_id == current_user.company_id
    ).first()
    if not db_line:
        raise HTTPException(status_code=404, detail="Production line not found")
        
    update_data = line_update.model_dump(exclude_unset=True)
    
    if "capacity" in update_data:
        update_data["capacity_per_day"] = update_data["capacity"]
    elif "capacity_per_day" in update_data:
        update_data["capacity"] = update_data["capacity_per_day"]

    for key, value in update_data.items():
        if key == "status" and value:
            setattr(db_line, key, value.lower())
        else:
            setattr(db_line, key, value)
            
    # Auto-adjust efficiency if current output or status changes
    if db_line.status in ["idle", "offline", "down"]:
        db_line.current_output = 0
        db_line.efficiency_percent = 0.0
    elif db_line.capacity_per_day > 0:
        db_line.efficiency_percent = round((db_line.current_output / db_line.capacity_per_day) * 100, 2)
        
    db.commit()
    db.refresh(db_line)
    return db_line


@router.get("/production/stats")
def get_production_stats(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    tz_str = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz_str)
    
    total_orders = db.query(models.ProductionOrder).filter(
        models.ProductionOrder.company_id == company_id
    ).count()
    
    in_progress_count = db.query(models.ProductionOrder).filter(
        models.ProductionOrder.company_id == company_id,
        models.ProductionOrder.status == "in_progress"
    ).count()
    
    completed_today_count = db.query(models.ProductionOrder).filter(
        models.ProductionOrder.company_id == company_id,
        models.ProductionOrder.status == "completed",
        models.ProductionOrder.end_date == today
    ).count()
    
    completed_today_count_alt = db.query(models.ProductionOrder).filter(
        models.ProductionOrder.company_id == company_id,
        models.ProductionOrder.status == "completed",
        models.ProductionOrder.actual_end_date == today
    ).count()
    completed_today_count = max(completed_today_count, completed_today_count_alt)
    
    avg_efficiency = db.query(func.avg(models.ProductionLine.efficiency_percent)).filter(
        models.ProductionLine.company_id == company_id
    ).scalar() or 0.0
    
    return {
        "total_orders": total_orders,
        "in_progress_count": in_progress_count,
        "completed_today_count": completed_today_count,
        "avg_efficiency_percent": round(float(avg_efficiency), 2)
    }


@router.get("/production/summary")
def get_production_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    stats = get_production_stats(db, current_user)
    return {
        "total_orders": stats["total_orders"],
        "in_progress": stats["in_progress_count"],
        "completed_today": stats["completed_today_count"],
        "avg_efficiency": stats["avg_efficiency_percent"]
    }

# ── SUPPLY CHAIN ENDPOINTS ────────────────────────────────────────────────────

@router.get("/supply-chain", response_model=List[schemas.SupplyChainItemResponse])
def get_supply_chain(
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    query = db.query(models.SupplyChainItem).filter(models.SupplyChainItem.company_id == current_user.company_id)
    if status:
        query = query.filter(models.SupplyChainItem.status == status.lower())
    return query.order_by(models.SupplyChainItem.order_date.desc()).all()


@router.post("/supply-chain", response_model=schemas.SupplyChainItemResponse, status_code=201)
def create_supply_order(
    item: schemas.SupplyChainItemCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
        
    new_item = models.SupplyChainItem(
        company_id=company_id,
        supplier_name=item.supplier_name,
        supplier_contact=item.supplier_contact,
        material_name=item.material_name,
        quantity_ordered=item.quantity_ordered,
        quantity_received=0,
        unit=item.unit,
        order_date=item.order_date,
        expected_delivery=item.expected_delivery,
        status="ordered",
        unit_cost=item.unit_cost,
        total_cost=item.total_cost
    )
    
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item


@router.patch("/supply-chain/{id}", response_model=schemas.SupplyChainItemResponse)
def update_supply_order(
    id: int,
    item_update: schemas.SupplyChainItemUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    db_item = db.query(models.SupplyChainItem).filter(
        models.SupplyChainItem.id == id,
        models.SupplyChainItem.company_id == current_user.company_id
    ).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Supply chain item not found")
        
    update_data = item_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if key == "status" and value:
            setattr(db_item, key, value.lower())
        else:
            setattr(db_item, key, value)
            
    # Auto-adjust delivery date if marked received
    if db_item.status == "received" and not db_item.actual_delivery:
        tz_str = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
        db_item.actual_delivery = get_company_today(tz_str)
        db_item.quantity_received = db_item.quantity_ordered
        
    db.commit()
    db.refresh(db_item)
    return db_item


@router.get("/supply-chain/summary")
def get_supply_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    
    total_ordered = db.query(models.SupplyChainItem).filter(
        models.SupplyChainItem.company_id == company_id
    ).count()
    
    in_transit = db.query(models.SupplyChainItem).filter(
        models.SupplyChainItem.company_id == company_id,
        models.SupplyChainItem.status == "in_transit"
    ).count()
    
    delayed = db.query(models.SupplyChainItem).filter(
        models.SupplyChainItem.company_id == company_id,
        models.SupplyChainItem.status == "delayed"
    ).count()
    
    total_value = db.query(func.sum(models.SupplyChainItem.total_cost)).filter(
        models.SupplyChainItem.company_id == company_id
    ).scalar() or 0
    
    return {
        "total_ordered": total_ordered,
        "in_transit": in_transit,
        "delayed": delayed,
        "total_value": total_value
    }


@router.delete("/supply-chain/{id}", status_code=204)
def delete_supply_order(
    id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    db_item = db.query(models.SupplyChainItem).filter(
        models.SupplyChainItem.id == id,
        models.SupplyChainItem.company_id == current_user.company_id
    ).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Supply chain item not found")
    db.delete(db_item)
    db.commit()
    return None


# ── WAREHOUSE ENDPOINTS ───────────────────────────────────────────────────────

@router.get("/warehouse", response_model=List[schemas.WarehouseLocationResponse])
def get_warehouse_locations(
    zone: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    query = db.query(models.WarehouseLocation).filter(models.WarehouseLocation.company_id == current_user.company_id)
    if zone:
        query = query.filter(models.WarehouseLocation.zone == zone)
    return query.order_by(models.WarehouseLocation.zone, models.WarehouseLocation.aisle).all()


@router.post("/warehouse", response_model=schemas.WarehouseLocationResponse, status_code=201)
def create_warehouse_location(
    loc: schemas.WarehouseLocationCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
        
    # Check if aisle number already exists for this company
    existing = db.query(models.WarehouseLocation).filter(
        models.WarehouseLocation.company_id == company_id,
        func.lower(models.WarehouseLocation.aisle) == loc.aisle.lower().strip()
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Aisle Number '{loc.aisle}' already exists. Aisle numbers must be unique.")
        
    # Check if SKU already exists for this company
    existing_sku = db.query(models.WarehouseLocation).filter(
        models.WarehouseLocation.company_id == company_id,
        func.lower(models.WarehouseLocation.sku) == loc.sku.lower().strip()
    ).first()
    if existing_sku:
        raise HTTPException(status_code=400, detail=f"SKU / Part Code '{loc.sku}' already exists. SKU codes must be unique.")
        
    new_loc = models.WarehouseLocation(
        company_id=company_id,
        zone=loc.zone,
        aisle=loc.aisle,
        rack=loc.rack,
        bin=loc.bin,
        product_name=loc.product_name,
        sku=loc.sku,
        quantity=loc.quantity,
        min_quantity=loc.min_quantity,
        max_capacity=loc.max_capacity
    )
    
    db.add(new_loc)
    db.commit()
    db.refresh(new_loc)
    return new_loc


@router.patch("/warehouse/{id}", response_model=schemas.WarehouseLocationResponse)
def update_warehouse_location(
    id: int,
    loc_update: schemas.WarehouseLocationUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    db_loc = db.query(models.WarehouseLocation).filter(
        models.WarehouseLocation.id == id,
        models.WarehouseLocation.company_id == current_user.company_id
    ).first()
    if not db_loc:
        raise HTTPException(status_code=404, detail="Warehouse location not found")
        
    update_data = loc_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_loc, key, value)
        
    db.commit()
    db.refresh(db_loc)
    return db_loc


@router.get("/warehouse/summary")
def get_warehouse_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    
    total_locations = db.query(models.WarehouseLocation).filter(
        models.WarehouseLocation.company_id == company_id
    ).count()
    
    low_stock = db.query(models.WarehouseLocation).filter(
        models.WarehouseLocation.company_id == company_id,
        models.WarehouseLocation.quantity <= models.WarehouseLocation.min_quantity
    ).count()
    
    total_items = db.query(func.sum(models.WarehouseLocation.quantity)).filter(
        models.WarehouseLocation.company_id == company_id
    ).scalar() or 0
    
    unique_zones = db.query(models.WarehouseLocation.zone).filter(
        models.WarehouseLocation.company_id == company_id
    ).distinct().all()
    
    zones_list = [z[0] for z in unique_zones]
    
    return {
        "total_locations": total_locations,
        "low_stock_locations": low_stock,
        "total_items": total_items,
        "zones_list": zones_list
    }


# ── PROCUREMENT ENDPOINTS ─────────────────────────────────────────────────────

@router.get("/procurement", response_model=List[schemas.ProcurementRequestResponse])
def get_procurement_requests(
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    query = db.query(models.ProcurementRequest).filter(models.ProcurementRequest.company_id == current_user.company_id)
    if status:
        query = query.filter(models.ProcurementRequest.status == status.lower())
    if priority:
        query = query.filter(models.ProcurementRequest.priority == priority.lower())
    return query.order_by(models.ProcurementRequest.created_at.desc()).all()


@router.post("/procurement", response_model=schemas.ProcurementRequestResponse, status_code=201)
def create_procurement_request(
    req: schemas.ProcurementRequestCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
        
    new_req = models.ProcurementRequest(
        company_id=company_id,
        requested_by=current_user.id,
        item_name=req.item_name,
        quantity=req.quantity,
        unit=req.unit,
        estimated_cost=req.estimated_cost,
        vendor_name=req.vendor_name,
        reason=req.reason,
        priority=req.priority.lower() if req.priority else "medium",
        status="submitted"
    )
    
    db.add(new_req)
    db.commit()
    db.refresh(new_req)
    return new_req


@router.patch("/procurement/{id}/status", response_model=schemas.ProcurementRequestResponse)
def update_procurement_status(
    id: int,
    status_update: schemas.ProcurementRequestStatusUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    db_req = db.query(models.ProcurementRequest).filter(
        models.ProcurementRequest.id == id,
        models.ProcurementRequest.company_id == current_user.company_id
    ).first()
    if not db_req:
        raise HTTPException(status_code=404, detail="Procurement request not found")
        
    new_status = status_update.status.lower()
    if new_status in ["approved", "rejected"]:
        role_lower = current_user.role.lower() if current_user.role else ""
        if role_lower not in ["admin", "superadmin"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Admin can change status to approved or rejected."
            )
        db_req.approved_by = current_user.id
    
    db_req.status = new_status
        
    db.commit()
    db.refresh(db_req)
    return db_req


@router.get("/procurement/summary")
def get_procurement_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    
    pending_approvals = db.query(models.ProcurementRequest).filter(
        models.ProcurementRequest.company_id == company_id,
        models.ProcurementRequest.status == "submitted"
    ).count()
    
    urgent_requests = db.query(models.ProcurementRequest).filter(
        models.ProcurementRequest.company_id == company_id,
        models.ProcurementRequest.priority == "urgent"
    ).count()
    
    # Approved this month summary calculations
    tz_str = current_user.company.timezone if (current_user.company and current_user.company.timezone) else "Asia/Kolkata"
    today = get_company_today(tz_str)
    start_of_month = datetime.date(today.year, today.month, 1)
    
    approved_this_month = db.query(models.ProcurementRequest).filter(
        models.ProcurementRequest.company_id == company_id,
        models.ProcurementRequest.status == "approved",
        models.ProcurementRequest.updated_at >= datetime.datetime.combine(start_of_month, datetime.time.min)
    ).count()
    
    total_spend_this_month = db.query(func.sum(models.ProcurementRequest.estimated_cost)).filter(
        models.ProcurementRequest.company_id == company_id,
        models.ProcurementRequest.status.in_(["approved", "ordered", "received"]),
        models.ProcurementRequest.updated_at >= datetime.datetime.combine(start_of_month, datetime.time.min)
    ).scalar() or 0
    
    return {
        "pending_approvals": pending_approvals,
        "urgent_requests": urgent_requests,
        "approved_this_month": approved_this_month,
        "total_spend_this_month": total_spend_this_month
    }


# ── QUALITY CONTROL ENDPOINTS ─────────────────────────────────────────────────

@router.get("/quality", response_model=List[schemas.QualityCheckResponse])
def get_quality_checks(
    result: Optional[str] = Query(None),
    start_date: Optional[datetime.date] = Query(None),
    end_date: Optional[datetime.date] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    query = db.query(models.QualityCheck).filter(models.QualityCheck.company_id == current_user.company_id)
    if result:
        query = query.filter(models.QualityCheck.result == result.lower())
    if start_date:
        query = query.filter(models.QualityCheck.check_date >= start_date)
    if end_date:
        query = query.filter(models.QualityCheck.check_date <= end_date)
    return query.order_by(models.QualityCheck.check_date.desc()).all()


@router.post("/quality", response_model=schemas.QualityCheckResponse, status_code=201)
def create_quality_check(
    check: schemas.QualityCheckCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    if not company_id:
        raise HTTPException(status_code=400, detail="User not associated with a company")
        
    new_check = models.QualityCheck(
        company_id=company_id,
        production_order_id=check.production_order_id,
        product_name=check.product_name,
        batch_number=check.batch_number,
        checked_by=current_user.id,
        check_date=check.check_date,
        total_units_checked=check.total_units_checked,
        units_passed=check.units_passed,
        units_failed=check.units_failed,
        defect_type=check.defect_type,
        result=check.result.lower(),
        remarks=check.remarks
    )
    
    db.add(new_check)
    db.commit()
    db.refresh(new_check)
    return new_check


@router.get("/quality/summary")
def get_quality_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    company_id = current_user.company_id
    
    total_checks = db.query(models.QualityCheck).filter(
        models.QualityCheck.company_id == company_id
    ).count()
    
    # Calculate overall pass rate percent
    # Sum of units_passed / Sum of total_units_checked
    passed_total = db.query(func.sum(models.QualityCheck.units_passed)).filter(
        models.QualityCheck.company_id == company_id
    ).scalar() or 0
    
    checked_total = db.query(func.sum(models.QualityCheck.total_units_checked)).filter(
        models.QualityCheck.company_id == company_id
    ).scalar() or 0
    
    pass_rate = round((passed_total / checked_total) * 100, 2) if checked_total > 0 else 0.0
    
    failed_units = db.query(func.sum(models.QualityCheck.units_failed)).filter(
        models.QualityCheck.company_id == company_id
    ).scalar() or 0
    
    # Find most common defect type
    most_common_defect_query = db.query(
        models.QualityCheck.defect_type, 
        func.count(models.QualityCheck.defect_type).label("defect_count")
    ).filter(
        models.QualityCheck.company_id == company_id,
        models.QualityCheck.defect_type != None,
        models.QualityCheck.defect_type != ""
    ).group_by(
        models.QualityCheck.defect_type
    ).order_by(
        func.count(models.QualityCheck.defect_type).desc()
    ).first()
    
    most_common_defect = most_common_defect_query[0] if most_common_defect_query else "None"
    
    return {
        "total_checks": total_checks,
        "pass_rate_percent": pass_rate,
        "failed_units_total": failed_units,
        "most_common_defect": most_common_defect
    }
