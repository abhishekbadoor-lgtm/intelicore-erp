import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc

import models
from database import get_db
from auth import get_current_user, require_roles, require_permission, require_module

router = APIRouter(
    prefix="/api/finance/activity-log",
    tags=["finance-activity-log"],
    dependencies=[
        Depends(require_module("finance")),
        Depends(require_roles(["admin", "viewer"]))
    ]
)

@router.get("")
def get_activity_log(
    action_type: Optional[str] = None,
    user_id: Optional[int] = None,
    start_date: Optional[datetime.date] = None,
    end_date: Optional[datetime.date] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    company_id = current_user.company_id
    
    # Query logs joined with users
    query = db.query(
        models.FinanceActivityLog,
        models.User.name.label("user_name")
    ).join(
        models.User,
        models.FinanceActivityLog.user_id == models.User.id
    ).filter(
        models.FinanceActivityLog.company_id == company_id
    )
    
    if action_type:
        query = query.filter(models.FinanceActivityLog.action_type == action_type)
    if user_id:
        query = query.filter(models.FinanceActivityLog.user_id == user_id)
    if start_date:
        query = query.filter(models.FinanceActivityLog.created_at >= start_date)
    if end_date:
        # include full day for end_date by adding a day
        end_date_limit = end_date + datetime.timedelta(days=1)
        query = query.filter(models.FinanceActivityLog.created_at < end_date_limit)
        
    query = query.order_by(desc(models.FinanceActivityLog.created_at))
    
    total = query.count()
    pages = (total + page_size - 1) // page_size
    
    # paginate
    offset = (page - 1) * page_size
    results = query.offset(offset).limit(page_size).all()
    
    logs_list = []
    for log, uname in results:
        logs_list.append({
            "id": log.id,
            "company_id": log.company_id,
            "user_id": log.user_id,
            "user_name": uname or "Unknown User",
            "action_type": log.action_type,
            "entity_name": log.entity_name,
            "entity_id": log.entity_id,
            "description": log.description,
            "amount": log.amount,
            "created_at": log.created_at
        })
        
    return {
        "logs": logs_list,
        "total": total,
        "page": page,
        "pages": pages
    }
