"""add_student_exam_attendance_fee_timetable

Revision ID: 2a13202f4926
Revises: 6c6862c20a40
Create Date: 2026-06-08 11:14:04.723429

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2a13202f4926'
down_revision: Union[str, Sequence[str], None] = '6c6862c20a40'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # 1. edu_students
    op.create_table(
        'edu_students',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('entity_code', sa.String(length=50), nullable=False),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('institution_type', sa.String(length=50), nullable=False),
        sa.Column('class_id', sa.Integer(), sa.ForeignKey('edu_classes.id'), nullable=True),
        sa.Column('semester_id', sa.Integer(), sa.ForeignKey('edu_semesters.id'), nullable=True),
        sa.Column('full_name', sa.String(length=200), nullable=False),
        sa.Column('date_of_birth', sa.Date(), nullable=True),
        sa.Column('gender', sa.String(length=50), nullable=True),
        sa.Column('guardian_name', sa.String(length=200), nullable=True),
        sa.Column('guardian_phone', sa.String(length=20), nullable=True),
        sa.Column('guardian_email', sa.String(length=200), nullable=True),
        sa.Column('address', sa.Text(), nullable=True),
        sa.Column('admission_date', sa.Date(), nullable=True),
        sa.Column('roll_number', sa.String(length=50), nullable=True),
        sa.Column('blood_group', sa.String(length=10), nullable=True),
        sa.Column('photo_url', sa.String(length=500), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('created_by', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )
    op.create_index(op.f('ix_edu_students_id'), 'edu_students', ['id'], unique=False)
    op.create_index(op.f('ix_edu_students_entity_code'), 'edu_students', ['entity_code'], unique=True)

    # 2. edu_attendance
    op.create_table(
        'edu_attendance',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('student_id', sa.Integer(), sa.ForeignKey('edu_students.id'), nullable=False),
        sa.Column('subject_id', sa.Integer(), sa.ForeignKey('edu_subjects.id'), nullable=True),
        sa.Column('college_subject_id', sa.Integer(), sa.ForeignKey('edu_college_subjects.id'), nullable=True),
        sa.Column('marked_by', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('attendance_date', sa.Date(), nullable=False),
        sa.Column('status', sa.String(length=50), nullable=False),
        sa.Column('remarks', sa.String(length=200), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('company_id', 'student_id', 'subject_id', 'college_subject_id', 'attendance_date', name='uq_edu_attendance_rec')
    )
    op.create_index(op.f('ix_edu_attendance_id'), 'edu_attendance', ['id'], unique=False)

    # 3. edu_exams
    op.create_table(
        'edu_exams',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('entity_code', sa.String(length=50), nullable=False),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('exam_name', sa.String(length=200), nullable=False),
        sa.Column('exam_type', sa.String(length=50), nullable=False),
        sa.Column('subject_id', sa.Integer(), sa.ForeignKey('edu_subjects.id'), nullable=True),
        sa.Column('college_subject_id', sa.Integer(), sa.ForeignKey('edu_college_subjects.id'), nullable=True),
        sa.Column('class_id', sa.Integer(), sa.ForeignKey('edu_classes.id'), nullable=True),
        sa.Column('semester_id', sa.Integer(), sa.ForeignKey('edu_semesters.id'), nullable=True),
        sa.Column('exam_date', sa.Date(), nullable=False),
        sa.Column('start_time', sa.Time(), nullable=True),
        sa.Column('duration_minutes', sa.Integer(), nullable=True),
        sa.Column('total_marks', sa.Float(), nullable=False),
        sa.Column('passing_marks', sa.Float(), nullable=False),
        sa.Column('conducted_by', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('instructions', sa.Text(), nullable=True),
        sa.Column('status', sa.String(length=50), server_default='scheduled', nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True)
    )
    op.create_index(op.f('ix_edu_exams_id'), 'edu_exams', ['id'], unique=False)
    op.create_index(op.f('ix_edu_exams_entity_code'), 'edu_exams', ['entity_code'], unique=True)

    # 4. edu_exam_results
    op.create_table(
        'edu_exam_results',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('exam_id', sa.Integer(), sa.ForeignKey('edu_exams.id'), nullable=False),
        sa.Column('student_id', sa.Integer(), sa.ForeignKey('edu_students.id'), nullable=False),
        sa.Column('marks_obtained', sa.Float(), nullable=True),
        sa.Column('grade', sa.String(length=10), nullable=True),
        sa.Column('remarks', sa.String(length=200), nullable=True),
        sa.Column('is_absent', sa.Boolean(), server_default='false', nullable=True),
        sa.Column('entered_by', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('entered_at', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('exam_id', 'student_id', name='uq_edu_exam_results_exam_student')
    )
    op.create_index(op.f('ix_edu_exam_results_id'), 'edu_exam_results', ['id'], unique=False)

    # 5. edu_fee_records
    op.create_table(
        'edu_fee_records',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('entity_code', sa.String(length=50), nullable=False),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('student_id', sa.Integer(), sa.ForeignKey('edu_students.id'), nullable=False),
        sa.Column('fee_type', sa.String(length=50), nullable=False),
        sa.Column('amount', sa.Float(), nullable=False),
        sa.Column('due_date', sa.Date(), nullable=True),
        sa.Column('paid_date', sa.Date(), nullable=True),
        sa.Column('payment_method', sa.String(length=50), nullable=True),
        sa.Column('status', sa.String(length=50), server_default='pending', nullable=True),
        sa.Column('academic_period', sa.String(length=50), nullable=True),
        sa.Column('collected_by', sa.Integer(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True)
    )
    op.create_index(op.f('ix_edu_fee_records_id'), 'edu_fee_records', ['id'], unique=False)
    op.create_index(op.f('ix_edu_fee_records_entity_code'), 'edu_fee_records', ['entity_code'], unique=True)

    # 6. edu_timetable
    op.create_table(
        'edu_timetable',
        sa.Column('id', sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column('company_id', sa.Integer(), sa.ForeignKey('companies.id'), nullable=False),
        sa.Column('class_id', sa.Integer(), sa.ForeignKey('edu_classes.id'), nullable=True),
        sa.Column('semester_id', sa.Integer(), sa.ForeignKey('edu_semesters.id'), nullable=True),
        sa.Column('subject_id', sa.Integer(), sa.ForeignKey('edu_subjects.id'), nullable=True),
        sa.Column('college_subject_id', sa.Integer(), sa.ForeignKey('edu_college_subjects.id'), nullable=True),
        sa.Column('teacher_id', sa.Integer(), sa.ForeignKey('employees.id'), nullable=False),
        sa.Column('day_of_week', sa.String(length=50), nullable=False),
        sa.Column('start_time', sa.Time(), nullable=False),
        sa.Column('end_time', sa.Time(), nullable=False),
        sa.Column('room_number', sa.String(length=50), nullable=True),
        sa.Column('academic_year', sa.String(length=20), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True)
    )
    op.create_index(op.f('ix_edu_timetable_id'), 'edu_timetable', ['id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('edu_timetable')
    op.drop_table('edu_fee_records')
    op.drop_table('edu_exam_results')
    op.drop_table('edu_exams')
    op.drop_table('edu_attendance')
    op.drop_table('edu_students')

