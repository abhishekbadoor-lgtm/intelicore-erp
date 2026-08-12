"""add_education_module

Revision ID: 6c6862c20a40
Revises: e3f3eb779c54
Create Date: 2026-06-05 12:15:12.018402

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '6c6862c20a40'
down_revision: Union[str, Sequence[str], None] = 'e3f3eb779c54'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # 1. edu_institution_profile
    op.create_table(
        'edu_institution_profile',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), unique=True, nullable=False),
        sa.Column('institution_type', sa.String(length=50), nullable=False),
        sa.Column('institution_name', sa.String(length=200), nullable=True),
        sa.Column('affiliation_board', sa.String(length=200), nullable=True),
        sa.Column('established_year', sa.Integer(), nullable=True),
        sa.Column('address', sa.Text(), nullable=True),
        sa.Column('phone', sa.String(length=20), nullable=True),
        sa.Column('email', sa.String(length=200), nullable=True),
        sa.Column('website', sa.String(length=200), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )
    op.create_index(op.f('ix_edu_institution_profile_id'), 'edu_institution_profile', ['id'], unique=False)

    # 2. edu_classes
    op.create_table(
        'edu_classes',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('entity_code', sa.String(length=50), unique=True, nullable=False),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('class_name', sa.String(length=100), nullable=False),
        sa.Column('class_number', sa.Integer(), nullable=True),
        sa.Column('section', sa.String(length=10), nullable=True),
        sa.Column('academic_year', sa.String(length=20), nullable=False),
        sa.Column('class_teacher_id', sa.Integer(), sa.ForeignKey('employees.id'), nullable=True),
        sa.Column('total_students', sa.Integer(), server_default='0', nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('company_id', 'class_name', 'section', 'academic_year', name='uq_edu_classes_company_class_section_year')
    )
    op.create_index(op.f('ix_edu_classes_id'), 'edu_classes', ['id'], unique=False)
    op.create_index(op.f('ix_edu_classes_entity_code'), 'edu_classes', ['entity_code'], unique=True)

    # 3. edu_subjects
    op.create_table(
        'edu_subjects',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('entity_code', sa.String(length=50), unique=True, nullable=False),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('class_id', sa.Integer(), sa.ForeignKey('edu_classes.id'), nullable=False),
        sa.Column('subject_name', sa.String(length=200), nullable=False),
        sa.Column('subject_code_short', sa.String(length=20), nullable=True),
        sa.Column('credits', sa.Integer(), nullable=True),
        sa.Column('is_mandatory', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('company_id', 'class_id', 'subject_name', name='uq_edu_subjects_company_class_name')
    )
    op.create_index(op.f('ix_edu_subjects_id'), 'edu_subjects', ['id'], unique=False)
    op.create_index(op.f('ix_edu_subjects_entity_code'), 'edu_subjects', ['entity_code'], unique=True)

    # 4. edu_subject_teachers
    op.create_table(
        'edu_subject_teachers',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('subject_id', sa.Integer(), sa.ForeignKey('edu_subjects.id'), nullable=False),
        sa.Column('employee_id', sa.Integer(), sa.ForeignKey('employees.id'), nullable=False),
        sa.Column('is_primary', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('assigned_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('subject_id', 'employee_id', name='uq_edu_subject_teachers_subject_employee')
    )
    op.create_index(op.f('ix_edu_subject_teachers_id'), 'edu_subject_teachers', ['id'], unique=False)

    # 5. edu_departments
    op.create_table(
        'edu_departments',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('entity_code', sa.String(length=50), unique=True, nullable=False),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('department_name', sa.String(length=200), nullable=False),
        sa.Column('department_short', sa.String(length=20), nullable=True),
        sa.Column('hod_employee_id', sa.Integer(), sa.ForeignKey('employees.id'), nullable=True),
        sa.Column('total_students', sa.Integer(), server_default='0', nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('company_id', 'department_name', name='uq_edu_departments_company_name')
    )
    op.create_index(op.f('ix_edu_departments_id'), 'edu_departments', ['id'], unique=False)
    op.create_index(op.f('ix_edu_departments_entity_code'), 'edu_departments', ['entity_code'], unique=True)

    # 6. edu_semesters
    op.create_table(
        'edu_semesters',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('entity_code', sa.String(length=50), unique=True, nullable=False),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('department_id', sa.Integer(), sa.ForeignKey('edu_departments.id'), nullable=False),
        sa.Column('semester_number', sa.Integer(), nullable=False),
        sa.Column('semester_name', sa.String(length=100), nullable=False),
        sa.Column('academic_year', sa.String(length=20), nullable=False),
        sa.Column('total_credits', sa.Integer(), server_default='0', nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('company_id', 'department_id', 'semester_number', 'academic_year', name='uq_edu_semesters_comp_dept_num_year')
    )
    op.create_index(op.f('ix_edu_semesters_id'), 'edu_semesters', ['id'], unique=False)
    op.create_index(op.f('ix_edu_semesters_entity_code'), 'edu_semesters', ['entity_code'], unique=True)

    # 7. edu_college_subjects
    op.create_table(
        'edu_college_subjects',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('entity_code', sa.String(length=50), unique=True, nullable=False),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('semester_id', sa.Integer(), sa.ForeignKey('edu_semesters.id'), nullable=False),
        sa.Column('subject_name', sa.String(length=200), nullable=False),
        sa.Column('subject_code_short', sa.String(length=20), nullable=True),
        sa.Column('credits', sa.Integer(), nullable=True),
        sa.Column('hours_per_week', sa.Integer(), nullable=True),
        sa.Column('is_mandatory', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('company_id', 'semester_id', 'subject_name', name='uq_edu_college_subjects_comp_sem_name')
    )
    op.create_index(op.f('ix_edu_college_subjects_id'), 'edu_college_subjects', ['id'], unique=False)
    op.create_index(op.f('ix_edu_college_subjects_entity_code'), 'edu_college_subjects', ['entity_code'], unique=True)

    # 8. edu_college_subject_teachers
    op.create_table(
        'edu_college_subject_teachers',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('subject_id', sa.Integer(), sa.ForeignKey('edu_college_subjects.id'), nullable=False),
        sa.Column('employee_id', sa.Integer(), sa.ForeignKey('employees.id'), nullable=False),
        sa.Column('is_primary', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('assigned_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('subject_id', 'employee_id', name='uq_edu_college_subject_teachers_subject_employee')
    )
    op.create_index(op.f('ix_edu_college_subject_teachers_id'), 'edu_college_subject_teachers', ['id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('edu_college_subject_teachers')
    op.drop_table('edu_college_subjects')
    op.drop_table('edu_semesters')
    op.drop_table('edu_departments')
    op.drop_table('edu_subject_teachers')
    op.drop_table('edu_subjects')
    op.drop_table('edu_classes')
    op.drop_table('edu_institution_profile')
