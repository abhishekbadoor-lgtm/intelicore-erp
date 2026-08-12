from typing import List, Optional
import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from database import get_db
import models
import schemas
from auth import get_current_user, require_roles, require_permission, require_module

router = APIRouter(
    prefix="/api/communication", 
    tags=["communication"],
    dependencies=[Depends(require_module("communication"))]
)

NOTICE_TTL_HOURS = 24


def _notice_expiry_cutoff() -> datetime.datetime:
    return datetime.datetime.utcnow() - datetime.timedelta(hours=NOTICE_TTL_HOURS)


def _delete_expired_announcements(db: Session, company_id: Optional[int] = None):
    query = db.query(models.Announcement).filter(
        models.Announcement.created_at < _notice_expiry_cutoff()
    )
    if company_id is not None:
        query = query.filter(models.Announcement.company_id == company_id)
    query.delete(synchronize_session=False)
    db.commit()


def _serialize_announcement(announcement: models.Announcement):
    return {
        "id": announcement.id,
        "title": announcement.title,
        "content": announcement.content,
        "priority": announcement.priority,
        "created_by": announcement.created_by,
        "created_at": announcement.created_at,
        "expires_at": announcement.created_at + datetime.timedelta(hours=NOTICE_TTL_HOURS),
        "creator": announcement.creator,
    }


def get_active_announcements(
    db: Session,
    company_id: Optional[int] = None,
    limit: Optional[int] = None
):
    _delete_expired_announcements(db, company_id)

    query = db.query(models.Announcement)
    if company_id is not None:
        query = query.filter(models.Announcement.company_id == company_id)

    query = query.order_by(models.Announcement.created_at.desc())
    if limit is not None:
        query = query.limit(limit)

    return [_serialize_announcement(announcement) for announcement in query.all()]

# ── Announcements ───────────────────────────────────────────────────────────

@router.get("/announcements", response_model=List[schemas.AnnouncementResponse])
def get_announcements(
    limit: int = 10,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    company_id = None if current_user.role == "SuperAdmin" else current_user.company_id
    return get_active_announcements(db, company_id=company_id, limit=limit)

@router.post("/announcements", response_model=schemas.AnnouncementResponse)
def create_announcement(
    ann: schemas.AnnouncementCreate,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("system.manage_settings"))
):
    new_ann = models.Announcement(
        title=ann.title,
        content=ann.content,
        priority=ann.priority,
        created_by=current_user.id,
        company_id=current_user.company_id
    )
    db.add(new_ann)
    db.commit()
    db.refresh(new_ann)
    return _serialize_announcement(new_ann)

# ── Messaging ───────────────────────────────────────────────────────────────

@router.get("/messages", response_model=List[schemas.MessageResponse])
def get_messages(
    other_user_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    query = db.query(models.Message).filter(
        or_(
            models.Message.sender_id == current_user.id,
            models.Message.recipient_id == current_user.id
        )
    )
    
    if other_user_id:
        query = query.filter(
            or_(
                (models.Message.sender_id == current_user.id) & (models.Message.recipient_id == other_user_id),
                (models.Message.sender_id == other_user_id) & (models.Message.recipient_id == current_user.id)
            )
        )
        
    return query.order_by(models.Message.created_at.desc()).all()

@router.post("/messages", response_model=schemas.MessageResponse)
def send_message(
    msg: schemas.MessageCreate,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    # Verify recipient exists
    recipient = db.query(models.User).filter(models.User.id == msg.recipient_id).first()
    if not recipient:
        raise HTTPException(status_code=404, detail="Recipient not found")
        
    new_msg = models.Message(
        sender_id=current_user.id,
        recipient_id=msg.recipient_id,
        content=msg.content
    )
    db.add(new_msg)
    db.commit()
    db.refresh(new_msg)
    return new_msg

@router.put("/messages/{msg_id}/read", response_model=schemas.MessageResponse)
def mark_message_read(
    msg_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    msg = db.query(models.Message).filter(
        models.Message.id == msg_id,
        models.Message.recipient_id == current_user.id
    ).first()
    
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")
        
    msg.is_read = True
    db.commit()
    db.refresh(msg)
    return msg


# ── Chat Real-Time System ───────────────────────────────────────────────────

from fastapi import WebSocket, WebSocketDisconnect

class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[int, List[WebSocket]] = {}

    def connect(self, room_id: int, websocket: WebSocket):
        if room_id not in self.active_connections:
            self.active_connections[room_id] = []
        self.active_connections[room_id].append(websocket)

    def disconnect(self, room_id: int, websocket: WebSocket):
        if room_id in self.active_connections:
            if websocket in self.active_connections[room_id]:
                self.active_connections[room_id].remove(websocket)
            if not self.active_connections[room_id]:
                del self.active_connections[room_id]

    async def broadcast(self, room_id: int, message: dict):
        if room_id in self.active_connections:
            for connection in self.active_connections[room_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    pass

manager = ConnectionManager()

ws_router = APIRouter(tags=["chat_ws"])

@ws_router.websocket("/ws/chat/{room_id}")
async def websocket_chat_endpoint(
    websocket: WebSocket,
    room_id: int,
    db: Session = Depends(get_db)
):
    await websocket.accept()
    
    token = websocket.query_params.get("token")
    if not token:
        try:
            auth_msg = await websocket.receive_json()
            token = auth_msg.get("token")
            if not token:
                await websocket.close(code=1008, reason="Authentication token required")
                return
        except Exception:
            await websocket.close(code=1008, reason="Authentication failed")
            return
            
    from jose import jwt
    from auth import SECRET_KEY, ALGORITHM
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        if not email:
            await websocket.close(code=1008, reason="Invalid token payload")
            return
        user = db.query(models.User).filter(models.User.email == email).first()
        if not user:
            await websocket.close(code=1008, reason="User not found")
            return
    except Exception:
        await websocket.close(code=1008, reason="Token validation failed")
        return

    room = db.query(models.ChatRoom).filter(
        models.ChatRoom.id == room_id,
        models.ChatRoom.company_id == user.company_id
    ).first()
    
    if not room:
        await websocket.close(code=1008, reason="Chat room not found")
        return
        
    has_access = False
    if room.room_type == "direct":
        if room.user1_id == user.id or room.user2_id == user.id:
            has_access = True
    else:  # channel
        if user.role in ["Admin", "SuperAdmin"]:
            has_access = True
        else:
            dept_id = user.employee.department_id if user.employee else None
            if room.department_id is None or room.department_id == dept_id:
                has_access = True
                
    if not has_access:
        await websocket.close(code=1008, reason="Access denied to this chat room")
        return

    manager.connect(room_id, websocket)
    
    try:
        while True:
            data = await websocket.receive_json()
            content = data.get("content")
            if not content or not content.strip():
                continue
                
            new_msg = models.ChatMessage(
                room_id=room_id,
                sender_id=user.id,
                content=content.strip()
            )
            db.add(new_msg)
            db.commit()
            db.refresh(new_msg)
            
            broadcast_data = {
                "id": new_msg.id,
                "room_id": new_msg.room_id,
                "sender_id": new_msg.sender_id,
                "sender_name": user.name,
                "content": new_msg.content,
                "sent_at": new_msg.sent_at.isoformat(),
                "is_read": new_msg.is_read
            }
            await manager.broadcast(room_id, broadcast_data)
            
    except WebSocketDisconnect:
        manager.disconnect(room_id, websocket)
    except Exception:
        manager.disconnect(room_id, websocket)


@router.get("/chat/rooms")
def get_chat_rooms(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    dept_id = None
    if current_user.employee:
        dept_id = current_user.employee.department_id
        
    query = db.query(models.ChatRoom).filter(models.ChatRoom.company_id == current_user.company_id)
    
    if current_user.role in ["Admin", "SuperAdmin"]:
        query = query.filter(
            or_(
                models.ChatRoom.room_type == "channel",
                (models.ChatRoom.room_type == "direct") & (
                    (models.ChatRoom.user1_id == current_user.id) | 
                    (models.ChatRoom.user2_id == current_user.id)
                )
            )
        )
    else:
        query = query.filter(
            or_(
                (models.ChatRoom.room_type == "channel") & (
                    (models.ChatRoom.department_id == dept_id) |
                    (models.ChatRoom.department_id == None)
                ),
                (models.ChatRoom.room_type == "direct") & (
                    (models.ChatRoom.user1_id == current_user.id) | 
                    (models.ChatRoom.user2_id == current_user.id)
                )
            )
        )
        
    rooms = query.all()
    
    serialized = []
    for room in rooms:
        room_name = room.name
        other_user = None
        if room.room_type == "direct":
            other_id = room.user2_id if room.user1_id == current_user.id else room.user1_id
            other_user = db.query(models.User).filter(models.User.id == other_id).first()
            room_name = other_user.name if other_user else "Direct Message"
            
        unread_count = db.query(models.ChatMessage).filter(
            models.ChatMessage.room_id == room.id,
            models.ChatMessage.sender_id != current_user.id,
            models.ChatMessage.is_read == False
        ).count()
        
        serialized.append({
            "id": room.id,
            "room_type": room.room_type,
            "name": room_name or f"Channel #{room.id}",
            "department_id": room.department_id,
            "created_at": room.created_at,
            "unread_count": unread_count,
            "other_user": {
                "id": other_user.id,
                "name": other_user.name,
                "email": other_user.email
            } if other_user else None
        })
        
    return serialized


@router.post("/chat/rooms")
def create_chat_room(
    payload: schemas.ChatRoomCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    if current_user.role not in ["Admin", "SuperAdmin"]:
        raise HTTPException(
            status_code=403,
            detail="Access denied. Only company administrators can create chat rooms."
        )

    if payload.room_type == "direct":
        if not payload.recipient_id:
            raise HTTPException(status_code=400, detail="recipient_id is required for direct rooms")
        if payload.recipient_id == current_user.id:
            raise HTTPException(status_code=400, detail="Cannot chat with yourself")
            
        recipient = db.query(models.User).filter(models.User.id == payload.recipient_id).first()
        if not recipient:
            raise HTTPException(status_code=404, detail="Recipient user not found")
            
        existing = db.query(models.ChatRoom).filter(
            models.ChatRoom.company_id == current_user.company_id,
            models.ChatRoom.room_type == "direct",
            or_(
                (models.ChatRoom.user1_id == current_user.id) & (models.ChatRoom.user2_id == payload.recipient_id),
                (models.ChatRoom.user1_id == payload.recipient_id) & (models.ChatRoom.user2_id == current_user.id)
            )
        ).first()
        
        if existing:
            return {
                "id": existing.id,
                "room_type": existing.room_type,
                "name": recipient.name,
                "created_at": existing.created_at
            }
            
        new_room = models.ChatRoom(
            company_id=current_user.company_id,
            room_type="direct",
            user1_id=current_user.id,
            user2_id=payload.recipient_id
        )
        db.add(new_room)
        db.commit()
        db.refresh(new_room)
        return {
            "id": new_room.id,
            "room_type": new_room.room_type,
            "name": recipient.name,
            "created_at": new_room.created_at
        }
    else:  # channel
        if not payload.name:
            raise HTTPException(status_code=400, detail="Channel name is required")
            
        new_room = models.ChatRoom(
            company_id=current_user.company_id,
            room_type="channel",
            name=payload.name,
            department_id=payload.department_id
        )
        db.add(new_room)
        db.commit()
        db.refresh(new_room)
        return {
            "id": new_room.id,
            "room_type": new_room.room_type,
            "name": new_room.name,
            "department_id": new_room.department_id,
            "created_at": new_room.created_at
        }


@router.get("/chat/rooms/{room_id}/messages")
def get_room_messages(
    room_id: int,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    room = db.query(models.ChatRoom).filter(
        models.ChatRoom.id == room_id,
        models.ChatRoom.company_id == current_user.company_id
    ).first()
    
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
        
    has_access = False
    if room.room_type == "direct":
        if room.user1_id == current_user.id or room.user2_id == current_user.id:
            has_access = True
    else:  # channel
        if current_user.role in ["Admin", "SuperAdmin"]:
            has_access = True
        else:
            dept_id = current_user.employee.department_id if current_user.employee else None
            if room.department_id is None or room.department_id == dept_id:
                has_access = True
                
    if not has_access:
        raise HTTPException(status_code=403, detail="Access denied to this chat room")
        
    unread_messages = db.query(models.ChatMessage).filter(
        models.ChatMessage.room_id == room_id,
        models.ChatMessage.sender_id != current_user.id,
        models.ChatMessage.is_read == False
    ).all()
    for m in unread_messages:
        m.is_read = True
    db.commit()
    
    offset = (page - 1) * limit
    messages_query = db.query(models.ChatMessage).filter(
        models.ChatMessage.room_id == room_id
    ).order_by(models.ChatMessage.sent_at.desc())
    
    total = messages_query.count()
    messages = messages_query.offset(offset).limit(limit).all()
    
    messages.reverse()
    
    return {
        "messages": [{
            "id": m.id,
            "room_id": m.room_id,
            "sender_id": m.sender_id,
            "sender_name": m.sender.name,
            "content": m.content,
            "sent_at": m.sent_at,
            "is_read": m.is_read
        } for m in messages],
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit
        }
    }
