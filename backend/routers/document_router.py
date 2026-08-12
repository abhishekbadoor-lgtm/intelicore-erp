import os
import shutil
import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from database import get_db
import models
import schemas
from auth import get_current_user, require_roles, require_permission, require_module

router = APIRouter(
    prefix="/api/documents", 
    tags=["documents"],
    dependencies=[Depends(require_module("documents"))]
)

UPLOAD_DIR = "uploads"
if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

@router.post("/upload", response_model=schemas.DocumentResponse)
async def upload_document(
    file: UploadFile = File(...),
    category: str = Form("General"),
    department_id: Optional[int] = Form(None),
    change_note: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    company_id = current_user.company_id
    
    # Check if a document with same name and category already exists inside this company
    existing_doc = db.query(models.Document).filter(
        models.Document.company_id == company_id,
        models.Document.name == file.filename,
        models.Document.category == category
    ).first()
    
    if existing_doc:
        # Check if there are already entries in document_versions table
        existing_versions = db.query(models.DocumentVersion).filter(
            models.DocumentVersion.document_id == existing_doc.id
        ).all()
        
        if not existing_versions:
            # First time creating version history (legacy document case).
            # Create version 1 representing existing document first.
            legacy_version = models.DocumentVersion(
                document_id=existing_doc.id,
                version_number=1,
                file_path=existing_doc.file_path,
                file_size=existing_doc.size or 0,
                uploaded_by=existing_doc.uploaded_by or current_user.id,
                uploaded_at=existing_doc.created_at,
                change_note="Initial version"
            )
            db.add(legacy_version)
            db.flush()
            max_ver = 1
        else:
            max_ver = max(v.version_number for v in existing_versions)
            
        next_ver = max_ver + 1
        
        # Save new version file to disk with unique path
        name_parts = os.path.splitext(file.filename)
        file_path = os.path.join(UPLOAD_DIR, f"{name_parts[0]}_v{next_ver}_{os.urandom(4).hex()}{name_parts[1]}")
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # Create new version record
        new_version = models.DocumentVersion(
            document_id=existing_doc.id,
            version_number=next_ver,
            file_path=file_path,
            file_size=os.path.getsize(file_path),
            uploaded_by=current_user.id,
            change_note=change_note or f"Version {next_ver}"
        )
        db.add(new_version)
        
        # Update the parent Document row to point to the latest file metadata
        existing_doc.file_path = file_path
        existing_doc.size = os.path.getsize(file_path)
        existing_doc.uploaded_by = current_user.id
        existing_doc.created_at = datetime.datetime.utcnow()
        if department_id:
            existing_doc.department_id = department_id
            
        db.commit()
        db.refresh(existing_doc)
        return existing_doc
    else:
        # Standard first upload path
        file_path = os.path.join(UPLOAD_DIR, file.filename)
        if os.path.exists(file_path):
            name_parts = os.path.splitext(file.filename)
            file_path = os.path.join(UPLOAD_DIR, f"{name_parts[0]}_{os.urandom(4).hex()}{name_parts[1]}")

        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        new_doc = models.Document(
            name=file.filename,
            file_path=file_path,
            file_type=file.content_type,
            size=os.path.getsize(file_path),
            category=category,
            uploaded_by=current_user.id,
            department_id=department_id,
            company_id=company_id
        )
        db.add(new_doc)
        db.flush() # Flush to get new_doc.id generated
        
        # Also create initial version 1 inside DocumentVersion
        initial_version = models.DocumentVersion(
            document_id=new_doc.id,
            version_number=1,
            file_path=file_path,
            file_size=new_doc.size,
            uploaded_by=current_user.id,
            change_note=change_note or "Initial upload"
        )
        db.add(initial_version)
        
        db.commit()
        db.refresh(new_doc)
        return new_doc

@router.get("", response_model=List[schemas.DocumentResponse])
def list_documents(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    department_id: Optional[int] = Query(None),
    uploaded_after: Optional[datetime.date] = Query(None),
    uploaded_before: Optional[datetime.date] = Query(None),
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    query = db.query(models.Document)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Document.company_id == current_user.company_id)
        
    if search:
        query = query.filter(models.Document.name.ilike(f"%{search}%"))
    if category and category.lower() != "all":
        query = query.filter(models.Document.category == category)
    if department_id:
        query = query.filter(models.Document.department_id == department_id)
    if uploaded_after:
        start_dt = datetime.datetime.combine(uploaded_after, datetime.time.min)
        query = query.filter(models.Document.created_at >= start_dt)
    if uploaded_before:
        end_dt = datetime.datetime.combine(uploaded_before, datetime.time.max)
        query = query.filter(models.Document.created_at <= end_dt)
        
    return query.order_by(models.Document.created_at.desc()).all()

@router.get("/{doc_id}/download")
def download_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    query = db.query(models.Document).filter(models.Document.id == doc_id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Document.company_id == current_user.company_id)
    doc = query.first()
    
    if not doc or not os.path.exists(doc.file_path):
        raise HTTPException(status_code=404, detail="Document not found on disk")
    
    return FileResponse(doc.file_path, filename=doc.name, media_type=doc.file_type)

@router.delete("/{doc_id}", status_code=204)
def delete_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("system.manage_settings"))
):
    query = db.query(models.Document).filter(models.Document.id == doc_id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Document.company_id == current_user.company_id)
    doc = query.first()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document record not found")
    
    # Remove all historical files from disk
    versions = db.query(models.DocumentVersion).filter(models.DocumentVersion.document_id == doc_id).all()
    for v in versions:
        if os.path.exists(v.file_path):
            try:
                os.remove(v.file_path)
            except Exception as e:
                print(f"Error removing historical file {v.file_path} from disk:", e)
                
    # Remove parent file from disk
    if os.path.exists(doc.file_path):
        try:
            os.remove(doc.file_path)
        except Exception as e:
            print(f"Error removing main file {doc.file_path} from disk:", e)
    
    db.delete(doc)
    db.commit()

@router.get("/{document_id}/versions", response_model=List[schemas.DocumentVersionResponse])
def list_document_versions(
    document_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    query = db.query(models.Document).filter(models.Document.id == document_id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Document.company_id == current_user.company_id)
    doc = query.first()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    versions = db.query(models.DocumentVersion).filter(
        models.DocumentVersion.document_id == document_id
    ).order_by(models.DocumentVersion.version_number.asc()).all()
    
    return versions

@router.get("/{document_id}/versions/{version_id}/download")
def download_document_version(
    document_id: int,
    version_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("self.view_profile"))
):
    query = db.query(models.Document).filter(models.Document.id == document_id)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Document.company_id == current_user.company_id)
    doc = query.first()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    version = db.query(models.DocumentVersion).filter(
        models.DocumentVersion.id == version_id,
        models.DocumentVersion.document_id == document_id
    ).first()
    
    if not version:
        raise HTTPException(status_code=404, detail="Document version not found")
        
    if not os.path.exists(version.file_path):
        raise HTTPException(status_code=404, detail="Version file not found on disk")
        
    return FileResponse(version.file_path, filename=f"v{version.version_number}_{doc.name}", media_type=doc.file_type)
