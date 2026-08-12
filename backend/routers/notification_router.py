from typing import List
import asyncio
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from database import get_db
import models
import schemas
from auth import get_current_user, require_roles
import json

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

# Simple in-memory manager for real-time notifications
class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[int, List[WebSocket]] = {}

    async def connect(self, user_id: int, websocket: WebSocket):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket):
        if user_id in self.active_connections:
            self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def send_personal_message(self, message: str, user_id: int):
        if user_id in self.active_connections:
            for connection in self.active_connections[user_id]:
                await connection.send_text(message)

manager = ConnectionManager()

# ── Endpoints ───────────────────────────────────────────────────────────────

@router.get("", response_model=List[schemas.NotificationResponse])
def get_notifications(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    return db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id
    ).order_by(models.Notification.created_at.desc()).limit(limit).all()

@router.put("/{notif_id}/read", response_model=schemas.NotificationResponse)
def mark_notification_read(
    notif_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    notif = db.query(models.Notification).filter(
        models.Notification.id == notif_id,
        models.Notification.user_id == current_user.id
    ).first()
    
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return notif

@router.put("/mark-all-read")
def mark_all_read(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read"}

@router.post("/send", response_model=schemas.NotificationSendResult)
def send_notifications(
    payload: schemas.NotificationCreate,
    db: Session = Depends(get_db),
    current_user = Depends(require_roles("Admin", "SuperAdmin"))
):
    employee_ids = list(dict.fromkeys(payload.employee_ids))
    if payload.employee_id is not None:
        employee_ids.append(payload.employee_id)

    target_user_ids: List[int] = []

    if payload.user_id is not None:
        target_user = db.query(models.User).filter(models.User.id == payload.user_id).first()
        if not target_user:
            raise HTTPException(status_code=404, detail="Target user not found")
        if current_user.role != "SuperAdmin" and target_user.company_id != current_user.company_id:
            raise HTTPException(status_code=403, detail="Cannot notify a user from another company")
        target_user_ids.append(target_user.id)

    if employee_ids:
        employee_query = db.query(models.Employee).filter(models.Employee.id.in_(employee_ids))
        if current_user.role != "SuperAdmin":
            employee_query = employee_query.filter(models.Employee.company_id == current_user.company_id)
        employees = employee_query.all()

        if len(employees) != len(set(employee_ids)):
            raise HTTPException(status_code=404, detail="One or more employees were not found")

        missing_accounts = [emp.name for emp in employees if not emp.user_id]
        if missing_accounts:
            raise HTTPException(
                status_code=400,
                detail=f"These employees do not have login accounts: {', '.join(missing_accounts)}"
            )

        target_user_ids.extend(emp.user_id for emp in employees if emp.user_id)

    target_user_ids = list(dict.fromkeys(target_user_ids))
    if not target_user_ids:
        raise HTTPException(status_code=400, detail="Select at least one employee or user")

    notifications = [
        create_notification(
            db=db,
            user_id=user_id,
            title=payload.title,
            message=payload.message,
            link=payload.link,
            company_id=current_user.company_id if current_user.role != "SuperAdmin" else None,
        )
        for user_id in target_user_ids
    ]

    return {
        "message": f"Notification sent to {len(notifications)} employee(s)",
        "notifications": notifications,
    }

# ── Real-time WebSocket ─────────────────────────────────────────────────────

@router.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: int):
    # In a real app, we'd validate the token here
    await manager.connect(user_id, websocket)
    try:
        while True:
            # Keep connection alive
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(user_id, websocket)

# ── Utility Function (to be used by other routers) ──────────────────────────

def _dispatch_realtime_notification(notification: models.Notification):
    payload = json.dumps(
        {
            "id": notification.id,
            "company_id": notification.company_id,
            "user_id": notification.user_id,
            "title": notification.title,
            "message": notification.message,
            "link": notification.link,
            "is_read": notification.is_read,
            "created_at": notification.created_at.isoformat() if notification.created_at else None,
        }
    )
    try:
        asyncio.run(manager.send_personal_message(payload, notification.user_id))
    except Exception:
        pass


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str = None,
    link: str = None,
    company_id: int = None
):
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found")

    resolved_company_id = company_id or target_user.company_id
    if not resolved_company_id:
        raise HTTPException(status_code=400, detail="Target user is not associated with a company")

    new_notif = models.Notification(
        company_id=resolved_company_id,
        user_id=user_id,
        title=title,
        message=message,
        link=link
    )
    db.add(new_notif)
    db.commit()
    db.refresh(new_notif)
    _dispatch_realtime_notification(new_notif)
    return new_notif
