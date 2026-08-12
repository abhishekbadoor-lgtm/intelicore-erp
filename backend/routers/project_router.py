from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
import datetime
import models, schemas
from auth import get_current_user, require_roles, require_permission, require_module
from routers.notification_router import create_notification
from database import get_db

router = APIRouter(
    prefix="/api/projects", 
    tags=["projects"],
    dependencies=[Depends(require_module("projects"))]
)

# Helpers for computed fields
def populate_project_computed_fields(p, db):
    p.task_count = len(p.tasks)
    p.completed_task_count = len([t for t in p.tasks if t.status == "Done"])
    p.manager_name = p.manager.name if p.manager else "No Manager"
    
    # Unique members
    member_ids = {t.assigned_to for t in p.tasks if t.assigned_to is not None}
    if p.manager_id:
        member_ids.add(p.manager_id)
    p.member_count = len(member_ids)

def populate_task_computed_fields(t):
    if t.due_date:
        today = datetime.date.today()
        delta = (t.due_date - today).days
        t.days_until_due = delta
        t.is_overdue = delta < 0 and t.status != "Done"
    else:
        t.days_until_due = None
        t.is_overdue = False

def notify_project_manager(project_id: int, manager_id: int, project_name: str, db: Session):
    if manager_id:
        employee = db.query(models.Employee).filter(models.Employee.id == manager_id).first()
        if employee and employee.user_id:
            try:
                create_notification(
                    db=db,
                    user_id=employee.user_id,
                    title="New Project Assigned",
                    message=f"You have been assigned as the manager for project: {project_name}",
                    link=f"/projects/{project_id}",
                    company_id=employee.company_id
                )
            except Exception as e:
                print(f"Failed to create project assignment notification: {e}")

# ── Project Endpoints ────────────────────────────────────────────────────────

@router.get("/", response_model=List[schemas.ProjectResponse])
def get_projects(
    db: Session = Depends(get_db), 
    current_user = Depends(get_current_user),
    status: Optional[str] = None,
    priority: Optional[str] = None,
    manager_id: Optional[int] = None,
    my_projects: Optional[bool] = False
):
    query = db.query(models.Project)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Project.company_id == current_user.company_id)
    
    # Soft delete default filter: exclude 'archived' projects unless explicitly requested
    if status:
        query = query.filter(models.Project.status == status)
    else:
        query = query.filter(models.Project.status != "archived")
        
    if priority:
        query = query.filter(models.Project.priority == priority)
        
    if manager_id:
        query = query.filter(models.Project.manager_id == manager_id)
        
    if my_projects:
        employee = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
        if employee:
            query = query.filter(
                (models.Project.manager_id == employee.id) | 
                models.Project.tasks.any(models.Task.assigned_to == employee.id)
            )
        else:
            # If not an employee, return empty query for my_projects
            query = query.filter(models.Project.id == -1)
            
    projects = query.all()
    for p in projects:
        populate_project_computed_fields(p, db)
        
    return projects

@router.post("/", response_model=schemas.ProjectResponse)
def create_project(project: schemas.ProjectCreate, db: Session = Depends(get_db), current_user = Depends(require_permission("projects.manage_projects"))):
    new_project = models.Project(
        company_id=current_user.company_id,
        name=project.name,
        description=project.description,
        deadline=project.deadline,
        created_by=current_user.id,
        priority=project.priority or "medium",
        manager_id=project.manager_id,
        progress_percent=project.progress_percent or 0,
        department_id=project.department_id,
        tags=project.tags or "",
        status=project.status or "Active"
    )
    db.add(new_project)
    db.commit()
    db.refresh(new_project)
    populate_project_computed_fields(new_project, db)
    if new_project.manager_id:
        notify_project_manager(new_project.id, new_project.manager_id, new_project.name, db)
    return new_project

@router.get("/my-tasks", response_model=List[schemas.TaskResponse])
def get_my_tasks(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    employee = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
    if not employee:
        return []
    tasks = db.query(models.Task).filter(models.Task.assigned_to == employee.id).all()
    for t in tasks:
        populate_task_computed_fields(t)
    return tasks

@router.get("/stats/overview")
def get_project_stats(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    company_id = current_user.company_id
    query = db.query(models.Project)
    if current_user.role != "SuperAdmin":
        query = query.filter(models.Project.company_id == company_id)
        
    projects = query.filter(models.Project.status != "archived").all()
    
    project_progress = []
    for p in projects:
        total_tasks = len(p.tasks)
        done_tasks = len([t for t in p.tasks if t.status == "Done"])
        progress = (done_tasks / total_tasks * 100) if total_tasks > 0 else 0
        project_progress.append({
            "project_id": p.id,
            "name": p.name,
            "total_tasks": total_tasks,
            "done_tasks": done_tasks,
            "progress": round(progress, 1)
        })
        
    total_projects = len(projects)
    projects_by_status = {}
    for p in projects:
        projects_by_status[p.status] = projects_by_status.get(p.status, 0) + 1
        
    tasks_query = db.query(models.Task).filter(models.Task.company_id == company_id)
    project_ids = [p.id for p in projects]
    if project_ids:
        tasks_query = tasks_query.filter(models.Task.project_id.in_(project_ids))
    else:
        tasks_query = tasks_query.filter(models.Task.id == -1)
        
    tasks = tasks_query.all()
    total_tasks = len(tasks)
    tasks_by_status = {}
    tasks_by_priority = {}
    for t in tasks:
        tasks_by_status[t.status] = tasks_by_status.get(t.status, 0) + 1
        tasks_by_priority[t.priority] = tasks_by_priority.get(t.priority, 0) + 1
        
    active_tasks_by_employee = {}
    for t in tasks:
        if t.status in ["To Do", "In Progress", "Review"] and t.assigned_to:
            active_tasks_by_employee[t.assigned_to] = active_tasks_by_employee.get(t.assigned_to, 0) + 1
            
    top_workloads = []
    if active_tasks_by_employee:
        sorted_emp_ids = sorted(active_tasks_by_employee.items(), key=lambda x: x[1], reverse=True)[:5]
        emp_ids = [item[0] for item in sorted_emp_ids]
        employees = db.query(models.Employee).filter(models.Employee.id.in_(emp_ids)).all()
        emp_map = {e.id: e for e in employees}
        for emp_id, count in sorted_emp_ids:
            emp = emp_map.get(emp_id)
            if emp:
                top_workloads.append({
                    "employee_id": emp_id,
                    "employee_name": emp.name,
                    "employee_code": emp.employee_code,
                    "task_count": count
                })
                
    return {
        "project_progress": project_progress,
        "total_projects": total_projects,
        "total_tasks": total_tasks,
        "projects_by_status": projects_by_status,
        "tasks_by_status": tasks_by_status,
        "tasks_by_priority": tasks_by_priority,
        "top_workloads": top_workloads
    }

@router.get("/{id}", response_model=schemas.ProjectResponse)
def get_project(id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    project = db.query(models.Project).filter(models.Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    populate_project_computed_fields(project, db)
    return project

@router.put("/{id}", response_model=schemas.ProjectResponse)
def update_project(id: int, project_update: schemas.ProjectUpdate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    project = db.query(models.Project).filter(models.Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    # Permission check
    is_authorized = False
    if current_user.role and current_user.role.lower() == "superadmin":
        is_authorized = True
    elif current_user.role_obj and "projects.manage_projects" in [p.name for p in current_user.role_obj.permissions]:
        is_authorized = True
        
    employee = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
    if employee and project.manager_id == employee.id:
        is_authorized = True
        
    if not is_authorized:
        raise HTTPException(status_code=403, detail="Not authorized to edit this project")
        
    old_manager_id = project.manager_id
    update_data = project_update.dict(exclude_unset=True)
    if "deadline" in update_data and update_data["deadline"] is not None:
        new_deadline = update_data["deadline"]
        if new_deadline != project.deadline and new_deadline < datetime.date.today():
            raise HTTPException(status_code=400, detail="Deadline cannot be in the past")

    for key, value in update_data.items():
        setattr(project, key, value)
        
    db.commit()
    db.refresh(project)
    populate_project_computed_fields(project, db)
    if project.manager_id and project.manager_id != old_manager_id:
        notify_project_manager(project.id, project.manager_id, project.name, db)
    return project

@router.delete("/{id}")
def delete_project(id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    project = db.query(models.Project).filter(models.Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    is_admin = False
    if current_user.role and current_user.role.lower() == "superadmin":
        is_admin = True
    elif current_user.role_obj and "projects.manage_projects" in [p.name for p in current_user.role_obj.permissions]:
        is_admin = True
        
    if not is_admin:
        raise HTTPException(status_code=403, detail="Only Admins can delete or archive projects")
        
    project.status = "archived"
    db.commit()
    return {"message": "Project archived successfully", "project_id": id}

@router.get("/{id}/members", response_model=List[schemas.EmployeeResponse])
def get_project_members(id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    project = db.query(models.Project).filter(models.Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    assignee_ids = db.query(models.Task.assigned_to).filter(models.Task.project_id == id, models.Task.assigned_to.isnot(None)).distinct().all()
    assignee_ids = [r[0] for r in assignee_ids]
    
    if project.manager_id and project.manager_id not in assignee_ids:
        assignee_ids.append(project.manager_id)
        
    members = db.query(models.Employee).filter(models.Employee.id.in_(assignee_ids)).all() if assignee_ids else []
    return members

# ── Task Endpoints ──────────────────────────────────────────────────────────

@router.get("/{id}/tasks", response_model=List[schemas.TaskResponse])
def get_project_tasks(id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    tasks = db.query(models.Task).filter(models.Task.project_id == id).order_by(models.Task.order_index.asc(), models.Task.created_at.desc()).all()
    for t in tasks:
        populate_task_computed_fields(t)
    return tasks

@router.post("/{id}/tasks", response_model=schemas.TaskResponse)
def create_task(id: int, task: schemas.TaskCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    project = db.query(models.Project).filter(models.Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    is_authorized = False
    if current_user.role and current_user.role.lower() == "superadmin":
        is_authorized = True
    elif current_user.role_obj and "projects.manage_tasks" in [p.name for p in current_user.role_obj.permissions]:
        is_authorized = True
        
    employee = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
    if employee and project.manager_id == employee.id:
        is_authorized = True
        
    if not is_authorized:
        raise HTTPException(status_code=403, detail="Not authorized to create tasks in this project")
        
    new_task = models.Task(
        company_id=current_user.company_id,
        project_id=id,
        title=task.title,
        description=task.description,
        assigned_to=task.assigned_to,
        priority=task.priority,
        status=task.status,
        due_date=task.due_date,
        estimated_hours=task.estimated_hours,
        actual_hours=task.actual_hours,
        completion_note=task.completion_note,
        order_index=task.order_index or 0
    )
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    populate_task_computed_fields(new_task)

    if new_task.assigned_to:
        assignee = db.query(models.Employee).filter(models.Employee.id == new_task.assigned_to).first()
        if assignee and assignee.user_id:
            create_notification(
                db,
                user_id=assignee.user_id,
                title="New Task Assigned",
                message=f"You have been assigned to task: '{new_task.title}' in project: '{project.name}'",
                link=f"/projects/{id}"
            )

    return new_task

@router.put("/tasks/{task_id}", response_model=schemas.TaskResponse)
def update_task(task_id: int, task_update: schemas.TaskUpdate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    is_full_auth = False
    if current_user.role and current_user.role.lower() == "superadmin":
        is_full_auth = True
    elif current_user.role_obj and "projects.manage_tasks" in [p.name for p in current_user.role_obj.permissions]:
        is_full_auth = True
        
    employee = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
    project = db.query(models.Project).filter(models.Project.id == task.project_id).first()
    if project and employee and project.manager_id == employee.id:
        is_full_auth = True
        
    update_data = task_update.dict(exclude_unset=True)
    if not is_full_auth:
        if employee and task.assigned_to == employee.id:
            allowed_keys = {"status", "actual_hours", "completion_note"}
            for k in update_data.keys():
                if k not in allowed_keys:
                    raise HTTPException(
                        status_code=403, 
                        detail=f"Employees can only update task status, actual hours, and completion notes. Field '{k}' is forbidden."
                    )
        else:
            raise HTTPException(status_code=403, detail="Not authorized to update this task")
            
    if "due_date" in update_data and update_data["due_date"] is not None:
        new_due_date = update_data["due_date"]
        if new_due_date != task.due_date and new_due_date < datetime.date.today():
            raise HTTPException(status_code=400, detail="Due date cannot be in the past")
            
    for key, value in update_data.items():
        setattr(task, key, value)
        
    db.commit()
    db.refresh(task)
    populate_task_computed_fields(task)
    return task

@router.delete("/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    is_authorized = False
    if current_user.role and current_user.role.lower() == "superadmin":
        is_authorized = True
    elif current_user.role_obj and "projects.manage_tasks" in [p.name for p in current_user.role_obj.permissions]:
        is_authorized = True
        
    employee = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
    project = db.query(models.Project).filter(models.Project.id == task.project_id).first()
    if project and employee and project.manager_id == employee.id:
        is_authorized = True
        
    if not is_authorized:
        raise HTTPException(status_code=403, detail="Not authorized to delete tasks in this project")
        
    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully", "task_id": task_id}


@router.post("/tasks/{task_id}/hr-report")
def task_hr_report(
    task_id: int,
    report: schemas.TaskHRReport,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    employee = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
    
    is_authorized = False
    if current_user.role and current_user.role.lower() == "superadmin":
        is_authorized = True
    elif current_user.role_obj and "projects.manage_tasks" in [p.name for p in current_user.role_obj.permissions]:
        is_authorized = True
        
    project = db.query(models.Project).filter(models.Project.id == task.project_id).first()
    if project and employee and project.manager_id == employee.id:
        is_authorized = True
        
    if employee and task.assigned_to == employee.id:
        is_authorized = True
        
    if not is_authorized:
        raise HTTPException(status_code=403, detail="Only the assigned employee or managers can report to HR on this task")

    # Update task details
    if report.status:
        task.status = report.status
    if report.actual_hours is not None:
        task.actual_hours = report.actual_hours
    if report.completion_note is not None:
        task.completion_note = report.completion_note
    
    db.commit()
    db.refresh(task)

    # Find HR users to notify
    # Look for employees with HR manager designation or role "HR"
    hr_recipients = db.query(models.Employee).join(models.User).filter(
        (models.Employee.designation.ilike("%Human Resources%")) | 
        (models.Employee.designation.ilike("%HR%")) | 
        (models.User.role.ilike("%HR%"))
    ).all()

    # Fallback to admins if no HR users are configured
    if not hr_recipients:
        hr_recipients = db.query(models.Employee).join(models.User).filter(
            models.User.role.in_(["Admin", "SuperAdmin"])
        ).all()

    notification_sent = False
    sender_name = employee.name if employee else current_user.name
    for hr_emp in hr_recipients:
        if hr_emp.user_id:
            try:
                create_notification(
                    db=db,
                    user_id=hr_emp.user_id,
                    title="Task Update to HR",
                    message=f"Employee {sender_name} reported to HR on task '{task.title}': {report.content}",
                    link=f"/projects/{task.project_id}",
                    company_id=hr_emp.company_id
                )
                notification_sent = True
            except Exception as e:
                print(f"Failed to send notification to HR {hr_emp.name}: {e}")

    return {"message": "Report sent to HR and task updated", "notification_sent": notification_sent}


@router.post("/tasks/{task_id}/hod-enquiry")
def task_hod_enquiry(
    task_id: int,
    enquiry: schemas.TaskHODEnquiry,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    employee = db.query(models.Employee).filter(models.Employee.user_id == current_user.id).first()
    if not employee:
        raise HTTPException(status_code=403, detail="Only registered employees can send task enquiries")

    # Find the HOD (Head of Department)
    # Step 1: Look for an employee in the same department with designation "HOD"
    hod_recipient = None
    if employee.department_id:
        hod_recipient = db.query(models.Employee).filter(
            models.Employee.department_id == employee.department_id,
            models.Employee.designation.ilike("%HOD%")
        ).first()

    # Step 2: Fallback to global HOD
    if not hod_recipient:
        hod_recipient = db.query(models.Employee).filter(
            models.Employee.designation.ilike("%HOD%")
        ).first()

    # Step 3: Fallback to Project Manager of the task's project
    if not hod_recipient:
        project = db.query(models.Project).filter(models.Project.id == task.project_id).first()
        if project and project.manager_id:
            hod_recipient = db.query(models.Employee).filter(models.Employee.id == project.manager_id).first()

    # Step 4: Fallback to admin/superadmin
    if not hod_recipient:
        hod_recipient = db.query(models.Employee).join(models.User).filter(
            models.User.role.in_(["Admin", "SuperAdmin"])
        ).first()

    if not hod_recipient or not hod_recipient.user_id:
        raise HTTPException(status_code=404, detail="HOD or manager not found to send enquiry to")

    notification_sent = False
    try:
        create_notification(
            db=db,
            user_id=hod_recipient.user_id,
            title="Task Enquiry to HOD",
            message=f"Employee {employee.name} sent an enquiry to HOD on task '{task.title}': {enquiry.content}",
            link=f"/projects/{task.project_id}",
            company_id=hod_recipient.company_id
        )
        notification_sent = True
    except Exception as e:
        print(f"Failed to send notification to HOD {hod_recipient.name}: {e}")

    return {"message": f"Enquiry sent to HOD ({hod_recipient.name})", "notification_sent": notification_sent}
