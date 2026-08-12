from sqlalchemy.orm import Session
from odoo_client import odoo_client
import models
import schemas
from datetime import datetime

def sync_odoo_employees(db: Session, company_id: int):
    """Fetch employees from Odoo and sync with local Postgres."""
    try:
        fields = ['id', 'name', 'job_title', 'work_phone', 'work_email', 'department_id', 'active']
        odoo_employees = odoo_client.search_read('hr.employee', [], fields=fields)
        
        for o_emp in odoo_employees:
            # Check if exists locally by odoo_id
            local_emp = db.query(models.Employee).filter(models.Employee.odoo_id == o_emp['id']).first()
            
            if local_emp:
                local_emp.name = o_emp.get('name')
                local_emp.designation = o_emp.get('job_title')
                local_emp.phone = o_emp.get('work_phone')
                local_emp.is_active = o_emp.get('active', True)
            else:
                # Find if user with this email exists to link
                user_id = None
                if o_emp.get('work_email'):
                    user = db.query(models.User).filter(models.User.email == o_emp['work_email']).first()
                    if user:
                        user_id = user.id
                
                # Create new local employee record
                new_emp = models.Employee(
                    company_id=company_id,
                    user_id=user_id,
                    name=o_emp.get('name') or "Unknown",
                    odoo_id=o_emp['id'],
                    employee_code=f"ODOO-{o_emp['id']}",
                    designation=o_emp.get('job_title'),
                    phone=o_emp.get('work_phone'),
                    is_active=o_emp.get('active', True)
                )
                db.add(new_emp)
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Error syncing employees: {e}")

def sync_odoo_attendance(db: Session, company_id: int):
    """Fetch attendance from Odoo and sync with local Postgres."""
    try:
        fields = ['id', 'employee_id', 'check_in', 'check_out']
        odoo_att = odoo_client.search_read('hr.attendance', [], fields=fields)
        
        for o_a in odoo_att:
            local_att = db.query(models.Attendance).filter(models.Attendance.odoo_id == o_a['id']).first()
            
            # Find local employee by odoo_id
            local_emp = db.query(models.Employee).filter(models.Employee.odoo_id == o_a['employee_id'][0]).first()
            if not local_emp: continue

            check_in_dt = datetime.strptime(o_a['check_in'], "%Y-%m-%d %H:%M:%S") if o_a.get('check_in') else None
            check_out_dt = datetime.strptime(o_a['check_out'], "%Y-%m-%d %H:%M:%S") if o_a.get('check_out') else None
            
            if local_att:
                local_att.check_in = check_in_dt
                local_att.check_out = check_out_dt
            else:
                new_att = models.Attendance(
                    company_id=company_id,
                    employee_id=local_emp.id,
                    date=check_in_dt.date() if check_in_dt else datetime.now().date(),
                    check_in=check_in_dt,
                    check_out=check_out_dt,
                    odoo_id=o_a['id']
                )
                db.add(new_att)
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Error syncing attendance: {e}")

def sync_odoo_recruitment(db: Session, company_id: int):
    """Fetch jobs and applicants from Odoo."""
    try:
        # Sync Jobs
        job_fields = ['id', 'name', 'no_of_recruitment', 'state']
        odoo_jobs = odoo_client.search_read('hr.job', [], fields=job_fields)
        for o_j in odoo_jobs:
            local_job = db.query(models.JobPosition).filter(models.JobPosition.odoo_id == o_j['id']).first()
            if local_job:
                local_job.name = o_j['name']
                local_job.no_of_recruitment = o_j['no_of_recruitment']
                local_job.state = o_j['state']
            else:
                new_job = models.JobPosition(
                    company_id=company_id,
                    name=o_j['name'],
                    no_of_recruitment=o_j['no_of_recruitment'],
                    state=o_j['state'],
                    odoo_id=o_j['id']
                )
                db.add(new_job)
        
        db.commit()

        # Sync Applicants
        app_fields = ['id', 'name', 'email_from', 'partner_mobile', 'job_id', 'stage_id']
        odoo_apps = odoo_client.search_read('hr.applicant', [], fields=app_fields)
        for o_ap in odoo_apps:
            local_ap = db.query(models.Applicant).filter(models.Applicant.odoo_id == o_ap['id']).first()
            
            # Find local job
            local_job = db.query(models.JobPosition).filter(models.JobPosition.odoo_id == o_ap['job_id'][0]).first() if o_ap.get('job_id') else None
            
            if local_ap:
                local_ap.name = o_ap['name']
                local_ap.stage = o_ap['stage_id'][1] if o_ap.get('stage_id') else "New"
            else:
                new_ap = models.Applicant(
                    company_id=company_id,
                    job_id=local_job.id if local_job else None,
                    name=o_ap['name'],
                    email=o_ap.get('email_from'),
                    phone=o_ap.get('partner_mobile'),
                    stage=o_ap['stage_id'][1] if o_ap.get('stage_id') else "New",
                    odoo_id=o_ap['id']
                )
                db.add(new_ap)
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Error syncing recruitment: {e}")
