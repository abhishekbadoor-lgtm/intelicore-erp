from sqlalchemy.orm import Session
import models
import datetime

def log_finance_action(
    db: Session,
    company_id: int,
    user_id: int,
    action_type: str,
    entity_name: str,
    description: str,
    entity_id: int = None,
    amount: float = None
):
    """
    Creates a new finance_activity_log record and commits it.
    Call this after every successful write operation in all new finance routers.
    """
    log_entry = models.FinanceActivityLog(
        company_id=company_id,
        user_id=user_id,
        action_type=action_type,
        entity_name=entity_name,
        entity_id=entity_id,
        description=description,
        amount=amount,
        created_at=datetime.datetime.utcnow()
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)
    return log_entry
