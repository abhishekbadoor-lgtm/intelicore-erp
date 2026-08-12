from typing import List, Optional, Any, Dict
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
import models
import schemas
from auth import get_current_user, require_permission
from odoo_client import odoo_client
from sync_utils import sync_odoo_recruitment

router = APIRouter(prefix="/api/hr/recruitment", tags=["recruitment"])

@router.get("/jobs", response_model=List[schemas.JobPositionResponse])
def list_jobs(
    sync: bool = Query(False),
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("hr.view_employees"))
):
    """List job positions from local Postgres. Sync with Odoo if requested."""
    if sync:
        sync_odoo_recruitment(db, current_user.company_id)
    
    return db.query(models.JobPosition).filter(models.JobPosition.company_id == current_user.company_id).all()

@router.get("/applicants", response_model=List[schemas.ApplicantResponse])
def list_applicants(
    job_id: Optional[int] = Query(None),
    sync: bool = Query(False),
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("hr.view_employees"))
):
    """List applicants from local Postgres. Sync with Odoo if requested."""
    if sync:
        sync_odoo_recruitment(db, current_user.company_id)
        
    query = db.query(models.Applicant).filter(models.Applicant.company_id == current_user.company_id)
    if job_id:
        query = query.filter(models.Applicant.job_id == job_id)
    return query.all()

@router.post("/applicants", response_model=schemas.ApplicantResponse, status_code=201)
def create_applicant(
    applicant_data: schemas.ApplicantCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("hr.manage_employees"))
):
    """Create a new applicant in both Odoo and Postgres."""
    # 1. Find local Job Position
    local_job = None
    if applicant_data.job_id:
        local_job = db.query(models.JobPosition).filter(models.JobPosition.id == applicant_data.job_id).first()
        if not local_job:
            raise HTTPException(status_code=404, detail="Job position not found")

    try:
        # 2. Create in Odoo if linked
        odoo_id = None
        if local_job and local_job.odoo_id:
            try:
                vals = {
                    'name': applicant_data.name,
                    'email_from': applicant_data.email,
                    'partner_mobile': applicant_data.phone,
                    'job_id': local_job.odoo_id
                }
                odoo_id = odoo_client.create('hr.applicant', vals)
            except Exception as oe:
                print(f"Warning: Failed to create applicant in Odoo: {oe}")

        # 3. Create locally
        new_ap = models.Applicant(
            **applicant_data.model_dump(),
            company_id=current_user.company_id,
            odoo_id=odoo_id
        )
        db.add(new_ap)
        db.commit()
        db.refresh(new_ap)
        return new_ap
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
