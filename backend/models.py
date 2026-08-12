from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey, Text, Boolean, JSON, Float
from sqlalchemy.orm import relationship
from database import Base
import datetime


class Company(Base):
    __tablename__ = "companies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    email = Column(String, index=True)
    phone = Column(String)
    address = Column(Text)
    industry = Column(String)  # e.g. Technology, Education, Healthcare
    company_size = Column(String)  # e.g. 1-10, 11-50, 51-200
    timezone = Column(String, default="Asia/Kolkata")
    is_active = Column(Boolean, default=True)
    is_approved = Column(Boolean, default=False)
    onboarding_completed = Column(Boolean, default=False)
    enabled_modules = Column(JSON, default=list) # List of module IDs
    subscription_plan = Column(String, default="Free") # Free, Professional, Enterprise
    subscription_status = Column(String, default="Active") # Active, Past Due, Canceled
    subscription_end_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # HR Policy Configurations
    leave_days_casual = Column(Integer, default=10)
    leave_days_sick = Column(Integer, default=10)
    leave_days_annual = Column(Integer, default=15)
    working_hours_required = Column(Integer, default=8)
    basic_pay = Column(Integer, default=3000000)


    users = relationship("User", back_populates="company")
    departments = relationship("Department", back_populates="company")
    employees = relationship("Employee", back_populates="company")
    projects = relationship("Project", back_populates="company")
    expenses = relationship("Expense", back_populates="company")
    products = relationship("Product", back_populates="company")
    customers = relationship("Customer", back_populates="company")
    orders = relationship("Order", back_populates="company")


from sqlalchemy import Table

# Association table for Many-to-Many relationship between Roles and Permissions
role_permissions = Table(
    "role_permissions",
    Base.metadata,
    Column("role_id", Integer, ForeignKey("roles.id"), primary_key=True),
    Column("permission_id", Integer, ForeignKey("permissions.id"), primary_key=True),
)


class Permission(Base):
    __tablename__ = "permissions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)  # e.g., "hr.view_employees"
    description = Column(String)

    roles = relationship("Role", secondary=role_permissions, back_populates="permissions")


class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)  # Null for global/system roles
    name = Column(String, index=True, nullable=False)
    description = Column(String)

    permissions = relationship("Permission", secondary=role_permissions, back_populates="roles")
    users = relationship("User", back_populates="role_obj")
    company = relationship("Company")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=True)  # Link to the granular Role
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    password_hash = Column(String)
    role = Column(String, default="Employee")  # Kept for compatibility/convenience (redundant with role_id.name)

    company = relationship("Company", back_populates="users")
    role_obj = relationship("Role", back_populates="users")
    employee = relationship("Employee", back_populates="user", uselist=False)


class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    name = Column(String, index=True)
    description = Column(Text, nullable=True)
    odoo_id = Column(Integer, nullable=True)

    company = relationship("Company", back_populates="departments")
    employees = relationship("Employee", back_populates="department")


class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    name = Column(String, nullable=False)
    employee_code = Column(String, unique=True, index=True)  # e.g. EMP001
    designation = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    address = Column(Text, nullable=True)
    date_of_joining = Column(Date, nullable=True)
    salary = Column(Integer, default=3000000)  # Default 30,000.00 stored in paise
    is_active = Column(Boolean, default=True)
    odoo_id = Column(Integer, nullable=True)
    profile_picture = Column(String, nullable=True)

    company = relationship("Company", back_populates="employees")
    user = relationship("User", back_populates="employee")
    department = relationship("Department", back_populates="employees")
    attendance_records = relationship("Attendance", back_populates="employee")
    leave_requests = relationship("Leave", back_populates="employee")


class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    employee_id = Column(Integer, ForeignKey("employees.id"))
    date = Column(Date, nullable=False)
    check_in = Column(DateTime, nullable=True)
    check_out = Column(DateTime, nullable=True)
    status = Column(String, default="Present")  # Present, Absent, Half-Day, Late
    odoo_id = Column(Integer, nullable=True)

    employee = relationship("Employee", back_populates="attendance_records")


class Leave(Base):
    __tablename__ = "leaves"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    employee_id = Column(Integer, ForeignKey("employees.id"))
    leave_type = Column(String, nullable=False)  # Casual, Sick, Annual, Unpaid
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    reason = Column(Text, nullable=True)
    status = Column(String, default="Pending")  # Pending, Approved, Rejected
    applied_on = Column(DateTime, default=datetime.datetime.utcnow)
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    odoo_id = Column(Integer, nullable=True)

    employee = relationship("Employee", back_populates="leave_requests")


class JobPosition(Base):
    __tablename__ = "job_positions"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    name = Column(String, nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    no_of_recruitment = Column(Integer, default=0)
    state = Column(String, default="recruit")
    odoo_id = Column(Integer, nullable=True)

    company = relationship("Company")
    department = relationship("Department")


class Applicant(Base):
    __tablename__ = "applicants"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("job_positions.id"), nullable=True)
    name = Column(String, nullable=False)
    email = Column(String)
    phone = Column(String)
    stage = Column(String, default="New")
    odoo_id = Column(Integer, nullable=True)

    company = relationship("Company")
    job = relationship("JobPosition")


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 3 — PROJECT & TASK MANAGEMENT
# ─────────────────────────────────────────────────────────────────────────────

class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    name = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)
    deadline = Column(Date, nullable=True)
    status = Column(String, default="Active")  # Active, Completed, On Hold, Cancelled
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # New fields for redesign
    priority = Column(String(20), nullable=True, server_default="medium")
    manager_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    progress_percent = Column(Integer, nullable=True, server_default="0")
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    tags = Column(String(200), nullable=True, server_default="")

    company = relationship("Company", back_populates="projects")
    tasks = relationship("Task", back_populates="project", cascade="all, delete-orphan")
    creator = relationship("User", foreign_keys=[created_by])
    manager = relationship("Employee", foreign_keys=[manager_id])
    department = relationship("Department")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    assigned_to = Column(Integer, ForeignKey("employees.id"), nullable=True)
    priority = Column(String, default="Medium")  # Low, Medium, High, Critical
    status = Column(String, default="To Do")      # To Do, In Progress, Review, Done
    due_date = Column(Date, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # New fields for task detail and kanban tracking
    estimated_hours = Column(Float, nullable=True)
    actual_hours = Column(Float, nullable=True)
    completion_note = Column(Text, nullable=True)
    order_index = Column(Integer, nullable=True, server_default="0")

    project = relationship("Project", back_populates="tasks")
    assignee = relationship("Employee", foreign_keys=[assigned_to])


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 4 — PAYROLL & FINANCE
# ─────────────────────────────────────────────────────────────────────────────

class PayrollRecord(Base):
    __tablename__ = "payroll_records"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=False)
    month = Column(Integer, nullable=False)   # 1–12
    year = Column(Integer, nullable=False)
    base_salary = Column(Integer, nullable=False, default=0)   # stored in paise / cents
    days_present = Column(Integer, default=0)
    days_absent = Column(Integer, default=0)
    total_days = Column(Integer, default=30)
    deductions = Column(Integer, default=0)
    bonuses = Column(Integer, default=0)
    net_salary = Column(Integer, default=0)
    status = Column(String, default="Draft")  # Draft, Paid
    generated_at = Column(DateTime, default=datetime.datetime.utcnow)

    employee = relationship("Employee", foreign_keys=[employee_id])


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    title = Column(String, nullable=False)
    amount = Column(Integer, nullable=False)   # stored in paise / cents
    category = Column(String, nullable=False)  # Travel, Office, Marketing, Salary, Other
    description = Column(Text, nullable=True)
    date = Column(Date, nullable=False)
    submitted_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    status = Column(String, default="Pending")  # Pending, Approved, Rejected
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    sync_status = Column(String(20), default="pending", server_default="pending", nullable=True)
    odoo_id = Column(Integer, nullable=True)

    company = relationship("Company", back_populates="expenses")
    submitter = relationship("User", foreign_keys=[submitted_by])


class Budget(Base):
    __tablename__ = "budgets"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    category = Column(String, nullable=False)  # Travel, Office, Marketing, Salary, Other
    amount = Column(Integer, nullable=False)   # stored in paise / cents
    period = Column(String, nullable=False)     # stored as "MM/YYYY" or "YYYY-MM"
    spent_amount = Column(Integer, default=0)   # stored in paise / cents

    company = relationship("Company")
    department = relationship("Department")


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 5 — INVENTORY MANAGEMENT
# ─────────────────────────────────────────────────────────────────────────────

class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    sku = Column(String, unique=True, index=True)
    name = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)
    price = Column(Integer, nullable=False)  # in paise
    stock_quantity = Column(Integer, default=0)
    category = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    company = relationship("Company", back_populates="products")
    movements = relationship("StockMovement", back_populates="product", cascade="all, delete-orphan")


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"))
    quantity = Column(Integer, nullable=False)  # can be negative for deduction
    type = Column(String, nullable=False)       # Addition, Deduction, Order (Sale)
    reason = Column(String, nullable=True)      # e.g. "Order #123", "Restock"
    date = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="movements")


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 6 — SALES & ORDER MANAGEMENT
# ─────────────────────────────────────────────────────────────────────────────

class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    name = Column(String, nullable=False, index=True)
    email = Column(String, unique=True, index=True, nullable=True)
    phone = Column(String, index=True, nullable=True)
    address = Column(Text, nullable=True)

    company = relationship("Company", back_populates="customers")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id"))
    total_amount = Column(Integer, nullable=False) # in paise
    status = Column(String, default="pending")     # pending, confirmed, processing, shipped, delivered, cancelled
    payment_status = Column(String, default="unpaid") # unpaid, partial, paid, refunded
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    sync_status = Column(String(20), default="pending", server_default="pending", nullable=True)
    odoo_id = Column(Integer, nullable=True)

    company = relationship("Company", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    customer = relationship("Customer")
    status_history = relationship("OrderStatusHistory", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Integer, nullable=False) # unit price at the time of sale (paise)

    order = relationship("Order", back_populates="items")
    product = relationship("Product")


class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    old_status = Column(String, nullable=True)
    new_status = Column(String, nullable=False)
    changed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    changed_at = Column(DateTime, default=datetime.datetime.utcnow)
    remarks = Column(Text, nullable=True)

    order = relationship("Order", back_populates="status_history")
    user = relationship("User")


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 7 — DOCUMENT VAULT
# ─────────────────────────────────────────────────────────────────────────────

class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    name = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    file_type = Column(String)  # mime type
    size = Column(Integer)      # in bytes
    category = Column(String)   # HR, Project, Finance, Inventory, General
    uploaded_by = Column(Integer, ForeignKey("users.id"))
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    uploader = relationship("User")
    versions = relationship("DocumentVersion", back_populates="document", cascade="all, delete-orphan")


class DocumentVersion(Base):
    __tablename__ = "document_versions"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    version_number = Column(Integer, nullable=False)
    file_path = Column(String, nullable=False)
    file_size = Column(Integer, nullable=False) # In bytes
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    uploaded_at = Column(DateTime, default=datetime.datetime.utcnow)
    change_note = Column(String, nullable=True)

    document = relationship("Document", back_populates="versions")
    uploader = relationship("User")


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 8 — INTERNAL COMMUNICATION
# ─────────────────────────────────────────────────────────────────────────────

class Announcement(Base):
    __tablename__ = "announcements"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    priority = Column(String, default="Medium")  # High, Medium, Low
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    creator = relationship("User")


class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    sender_id = Column(Integer, ForeignKey("users.id"))
    recipient_id = Column(Integer, ForeignKey("users.id"))
    content = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    sender = relationship("User", foreign_keys=[sender_id])
    recipient = relationship("User", foreign_keys=[recipient_id])


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 9 — NOTIFICATION SYSTEM
# ─────────────────────────────────────────────────────────────────────────────

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    message = Column(Text, nullable=True)
    link = Column(String, nullable=True)     # Link to click (e.g. /hr/leaves)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User")

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String, nullable=False)  # e.g. LOGIN, LOGOUT, DELETE_EMPLOYEE
    details = Column(Text)
    ip_address = Column(String)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)


class ChatRoom(Base):
    __tablename__ = "chat_rooms"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    room_type = Column(String, nullable=False)  # "direct" or "channel"
    name = Column(String, nullable=True)  # Name for channels
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    user1_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    user2_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    company = relationship("Company")
    department = relationship("Department")
    user1 = relationship("User", foreign_keys=[user1_id])
    user2 = relationship("User", foreign_keys=[user2_id])
    messages = relationship("ChatMessage", back_populates="room", cascade="all, delete-orphan")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("chat_rooms.id", ondelete="CASCADE"), nullable=False)
    sender_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    sent_at = Column(DateTime, default=datetime.datetime.utcnow)
    is_read = Column(Boolean, default=False)

    room = relationship("ChatRoom", back_populates="messages")
    sender = relationship("User")


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 10 — MANUFACTURING
# ─────────────────────────────────────────────────────────────────────────────

class ProductionOrder(Base):
    __tablename__ = "production_orders"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    order_number = Column(String, unique=True, index=True, nullable=False)
    product_name = Column(String, nullable=False)
    quantity_planned = Column(Integer, nullable=False)
    quantity_produced = Column(Integer, default=0)
    unit = Column(String, nullable=False)
    production_line = Column(String, nullable=False)
    assigned_team = Column(String, nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    status = Column(String, default="planned")  # planned / in_progress / completed / on_hold / cancelled
    priority = Column(String, default="medium")  # low / medium / high / critical
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # New columns for production orders
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=True)
    planned_qty = Column(Integer, nullable=True)
    produced_qty = Column(Integer, default=0)
    progress_percent = Column(Float, default=0.0)
    target_end_date = Column(Date, nullable=True)
    actual_end_date = Column(Date, nullable=True)

    company = relationship("Company")
    product = relationship("Product")
    line = relationship("ProductionLine", foreign_keys=[line_id])


class ProductionLine(Base):
    __tablename__ = "production_lines"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String, default="idle")  # active / idle / maintenance / offline
    capacity_per_day = Column(Integer, default=0)
    current_output = Column(Integer, default=0)
    efficiency_percent = Column(Float, default=0.0)
    last_maintenance_date = Column(Date, nullable=True)

    # New columns for production lines
    capacity = Column(Integer, default=0)
    current_order_id = Column(Integer, ForeignKey("production_orders.id", use_alter=True, name="fk_production_lines_current_order_id"), nullable=True)
    shift_team = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    current_order = relationship("ProductionOrder", foreign_keys=[current_order_id], post_update=True)


class SupplyChainItem(Base):
    __tablename__ = "supply_chain_items"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    supplier_name = Column(String, nullable=False)
    supplier_contact = Column(String, nullable=False)
    material_name = Column(String, nullable=False)
    quantity_ordered = Column(Integer, nullable=False)
    quantity_received = Column(Integer, default=0)
    unit = Column(String, nullable=False)
    order_date = Column(Date, nullable=False)
    expected_delivery = Column(Date, nullable=False)
    actual_delivery = Column(Date, nullable=True)
    status = Column(String, default="ordered")  # ordered / in_transit / received / delayed / cancelled
    unit_cost = Column(Integer, nullable=False)  # in paise
    total_cost = Column(Integer, nullable=False)  # in paise

    company = relationship("Company")


class WarehouseLocation(Base):
    __tablename__ = "warehouse_locations"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    zone = Column(String, nullable=False)
    aisle = Column(String, nullable=False)
    rack = Column(String, nullable=False)
    bin = Column(String, nullable=False)
    product_name = Column(String, nullable=False)
    sku = Column(String, nullable=False)
    quantity = Column(Integer, default=0)
    min_quantity = Column(Integer, default=0)
    max_capacity = Column(Integer, default=0)
    last_updated = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")


class ProcurementRequest(Base):
    __tablename__ = "procurement_requests"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    requested_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    item_name = Column(String, nullable=False)
    quantity = Column(Integer, nullable=False)
    unit = Column(String, nullable=False)
    estimated_cost = Column(Integer, nullable=False)  # in paise
    vendor_name = Column(String, nullable=False)
    reason = Column(Text, nullable=False)
    priority = Column(String, default="medium")  # low / medium / high / urgent
    status = Column(String, default="draft")  # draft / submitted / approved / rejected / ordered / received
    approved_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    requester = relationship("User", foreign_keys=[requested_by])
    approver = relationship("User", foreign_keys=[approved_by])


class QualityCheck(Base):
    __tablename__ = "quality_checks"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    production_order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=True)
    product_name = Column(String, nullable=False)
    batch_number = Column(String, nullable=False)
    checked_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    check_date = Column(Date, nullable=False)
    total_units_checked = Column(Integer, nullable=False)
    units_passed = Column(Integer, nullable=False)
    units_failed = Column(Integer, nullable=False)
    defect_type = Column(String, nullable=True)
    result = Column(String, nullable=False)  # passed / failed / partial
    remarks = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    company = relationship("Company")
    production_order = relationship("ProductionOrder")
    inspector = relationship("User", foreign_keys=[checked_by])


# ── New Finance Module Models ────────────────────────────────────────────────

class DeductionRule(Base):
    __tablename__ = "finance_deduction_rules"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    rule_name = Column(String(100), nullable=False)
    deduction_type = Column(String, nullable=False)  # "percentage" or "fixed_amount"
    value = Column(Float, nullable=False)
    applies_to = Column(String, default="all_employees")  # "all_employees" or "specific_department"
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    is_active = Column(Boolean, default=True, server_default="true")
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    department = relationship("Department")
    employee = relationship("Employee")


class EmployeeDeduction(Base):
    __tablename__ = "finance_employee_deductions"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=False)
    rule_id = Column(Integer, ForeignKey("finance_deduction_rules.id"), nullable=False)
    payroll_month = Column(Integer, nullable=False)
    payroll_year = Column(Integer, nullable=False)
    gross_salary = Column(Float, nullable=False)
    deduction_amount = Column(Float, nullable=False)
    net_salary = Column(Float, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    company = relationship("Company")
    employee = relationship("Employee")
    rule = relationship("DeductionRule")


class VendorPayment(Base):
    __tablename__ = "finance_vendor_payments"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    vendor_id = Column(Integer, ForeignKey("finance_odoo_vendors.id"), nullable=True)
    vendor_name = Column(String(200), nullable=False)
    vendor_contact = Column(String(100), nullable=True)
    vendor_email = Column(String(200), nullable=True)
    payment_reference = Column(String(100), nullable=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR", server_default="INR")
    payment_date = Column(Date, nullable=False)
    payment_method = Column(String, nullable=False)  # "bank_transfer","cash","cheque","upi","other"
    category = Column(String(100), nullable=False)
    status = Column(String, default="pending", server_default="pending")  # "pending","completed","failed","cancelled"
    notes = Column(Text, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    odoo_id = Column(Integer, nullable=True)
    sync_status = Column(String(20), nullable=True, server_default="pending")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    creator = relationship("User")
    vendor = relationship("OdooVendor")


class InvoicePayment(Base):
    __tablename__ = "finance_invoice_payments"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    invoice_id = Column(Integer, ForeignKey("orders.id"), nullable=True)
    customer_name = Column(String(200), nullable=False)
    invoice_amount = Column(Float, nullable=False)
    amount_received = Column(Float, default=0.0, server_default="0")
    payment_date = Column(Date, nullable=True)
    payment_method = Column(String, nullable=True)  # "bank_transfer","cash","cheque","upi","other"
    status = Column(String, default="unpaid", server_default="unpaid")  # "unpaid","partial","paid","overdue"
    due_date = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)
    odoo_id = Column(Integer, nullable=True)
    sync_status = Column(String(20), nullable=True, server_default="pending")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    invoice = relationship("Order")


class FinanceActivityLog(Base):
    __tablename__ = "finance_activity_log"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action_type = Column(String, nullable=False)  # enum values mapped to strings
    entity_name = Column(String(100), nullable=False)
    entity_id = Column(Integer, nullable=True)
    description = Column(String(500), nullable=False)
    amount = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    company = relationship("Company")
    user = relationship("User")


class OdooVendor(Base):
    __tablename__ = "finance_odoo_vendors"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    odoo_partner_id = Column(Integer, nullable=True)
    name = Column(String(200), nullable=False)
    email = Column(String(200), nullable=True)
    phone = Column(String(50), nullable=True)
    synced_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    # New fields for Vendor Master Integration
    vendor_code = Column(String(50), nullable=True)
    gstin = Column(String(50), nullable=True)
    bank_name = Column(String(100), nullable=True)
    bank_account_no = Column(String(100), nullable=True)
    bank_ifsc = Column(String(50), nullable=True)
    address = Column(Text, nullable=True)

    company = relationship("Company")


from sqlalchemy import UniqueConstraint, Index, text

# ─────────────────────────────────────────────────────────────────────────────
# MODULE 11 — EDUCATION MODULE
# ─────────────────────────────────────────────────────────────────────────────

class EduInstitutionProfile(Base):
    __tablename__ = "edu_institution_profile"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), unique=True, nullable=False)
    institution_type = Column(String(50), nullable=False)  # "school" or "college"
    institution_name = Column(String(200), nullable=True)
    affiliation_board = Column(String(200), nullable=True)
    established_year = Column(Integer, nullable=True)
    address = Column(Text, nullable=True)
    phone = Column(String(20), nullable=True)
    email = Column(String(200), nullable=True)
    website = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")


class EduClass(Base):
    __tablename__ = "edu_classes"

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    class_name = Column(String(100), nullable=False)
    class_number = Column(Integer, nullable=True)
    section = Column(String(10), nullable=True)
    academic_year = Column(String(20), nullable=False)
    class_teacher_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    total_students = Column(Integer, default=0, server_default="0")
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, server_default="true")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('company_id', 'class_name', 'section', 'academic_year', name='uq_edu_classes_company_class_section_year'),
    )

    company = relationship("Company")
    class_teacher = relationship("Employee", foreign_keys=[class_teacher_id])
    subjects = relationship("EduSubject", back_populates="class_obj", cascade="all, delete-orphan")


class EduSubject(Base):
    __tablename__ = "edu_subjects"

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("edu_classes.id"), nullable=False)
    subject_name = Column(String(200), nullable=False)
    subject_code_short = Column(String(20), nullable=True)
    credits = Column(Integer, nullable=True)
    is_mandatory = Column(Boolean, default=True, server_default="true")
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, server_default="true")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('company_id', 'class_id', 'subject_name', name='uq_edu_subjects_company_class_name'),
    )

    company = relationship("Company")
    class_obj = relationship("EduClass", back_populates="subjects")
    teachers = relationship("EduSubjectTeacher", back_populates="subject", cascade="all, delete-orphan")


class EduSubjectTeacher(Base):
    __tablename__ = "edu_subject_teachers"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("edu_subjects.id"), nullable=False)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=False)
    is_primary = Column(Boolean, default=True, server_default="true")
    assigned_at = Column(DateTime, default=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('subject_id', 'employee_id', name='uq_edu_subject_teachers_subject_employee'),
    )

    company = relationship("Company")
    subject = relationship("EduSubject", back_populates="teachers")
    employee = relationship("Employee")


class EduDepartment(Base):
    __tablename__ = "edu_departments"

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    department_name = Column(String(200), nullable=False)
    department_short = Column(String(20), nullable=True)
    hod_employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    total_students = Column(Integer, default=0, server_default="0")
    number_of_years = Column(Integer, default=0, server_default="0")
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, server_default="true")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('company_id', 'department_name', name='uq_edu_departments_company_name'),
    )

    company = relationship("Company")
    hod = relationship("Employee", foreign_keys=[hod_employee_id])
    semesters = relationship("EduSemester", back_populates="department", cascade="all, delete-orphan")
    batches = relationship("EduBatch", back_populates="department", cascade="all, delete-orphan")


class EduBatch(Base):
    __tablename__ = "edu_batches"

    __table_args__ = (
        UniqueConstraint('company_id', 'department_id', 'academic_year', name='uq_edu_batches_comp_dept_year'),
    )

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    department_id = Column(Integer, ForeignKey("edu_departments.id"), nullable=False)
    batch_name = Column(String(200), nullable=False)
    academic_year = Column(String(50), nullable=False)
    number_of_semesters = Column(Integer, default=4, server_default="4")
    is_active = Column(Boolean, default=True, server_default="true")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    department = relationship("EduDepartment", back_populates="batches")
    semesters = relationship("EduSemester", back_populates="batch", cascade="all, delete-orphan")


class EduSemester(Base):
    __tablename__ = "edu_semesters"

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    department_id = Column(Integer, ForeignKey("edu_departments.id"), nullable=False)
    batch_id = Column(Integer, ForeignKey("edu_batches.id"), nullable=True)
    semester_number = Column(Integer, nullable=False)
    semester_name = Column(String(100), nullable=False)
    academic_year = Column(String(20), nullable=False)
    total_credits = Column(Integer, default=0, server_default="0")
    is_active = Column(Boolean, default=True, server_default="true")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('company_id', 'department_id', 'semester_number', 'academic_year', name='uq_edu_semesters_comp_dept_num_year'),
    )

    company = relationship("Company")
    department = relationship("EduDepartment", back_populates="semesters")
    batch = relationship("EduBatch", back_populates="semesters")
    subjects = relationship("EduCollegeSubject", back_populates="semester", cascade="all, delete-orphan")


class EduCollegeSubject(Base):
    __tablename__ = "edu_college_subjects"

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    semester_id = Column(Integer, ForeignKey("edu_semesters.id"), nullable=False)
    subject_name = Column(String(200), nullable=False)
    subject_code_short = Column(String(20), nullable=True)
    credits = Column(Integer, nullable=True)
    hours_per_week = Column(Integer, nullable=True)
    is_mandatory = Column(Boolean, default=True, server_default="true")
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, server_default="true")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('company_id', 'semester_id', 'subject_name', name='uq_edu_college_subjects_comp_sem_name'),
    )

    company = relationship("Company")
    semester = relationship("EduSemester", back_populates="subjects")
    faculty = relationship("EduCollegeSubjectTeacher", back_populates="subject", cascade="all, delete-orphan")


class EduCollegeSubjectTeacher(Base):
    __tablename__ = "edu_college_subject_teachers"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("edu_college_subjects.id"), nullable=False)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=False)
    is_primary = Column(Boolean, default=True, server_default="true")
    assigned_at = Column(DateTime, default=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('subject_id', 'employee_id', name='uq_edu_college_subject_teachers_subject_employee'),
    )

    company = relationship("Company")
    subject = relationship("EduCollegeSubject", back_populates="faculty")
    employee = relationship("Employee")


# ── Dynamic Education Submodule Models ──────────────────────────────────────

from sqlalchemy import Time

class EduStudent(Base):
    __tablename__ = "edu_students"

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    institution_type = Column(String(50), nullable=False)  # "school" or "college"
    class_id = Column(Integer, ForeignKey("edu_classes.id"), nullable=True)
    semester_id = Column(Integer, ForeignKey("edu_semesters.id"), nullable=True)
    full_name = Column(String(200), nullable=False)
    date_of_birth = Column(Date, nullable=True)
    gender = Column(String(50), nullable=True)  # male, female, other
    guardian_name = Column(String(200), nullable=True)
    guardian_phone = Column(String(20), nullable=True)
    guardian_email = Column(String(200), nullable=True)
    address = Column(Text, nullable=True)
    admission_date = Column(Date, nullable=True)
    roll_number = Column(String(50), nullable=True)
    blood_group = Column(String(10), nullable=True)
    photo_url = Column(String(500), nullable=True)
    is_active = Column(Boolean, default=True, server_default="true")
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    class_obj = relationship("EduClass", foreign_keys=[class_id])
    semester = relationship("EduSemester", foreign_keys=[semester_id])
    creator = relationship("User", foreign_keys=[created_by])


class EduAttendance(Base):
    __tablename__ = "edu_attendance"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    student_id = Column(Integer, ForeignKey("edu_students.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("edu_subjects.id"), nullable=True)
    college_subject_id = Column(Integer, ForeignKey("edu_college_subjects.id"), nullable=True)
    marked_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    attendance_date = Column(Date, nullable=False)
    status = Column(String(50), nullable=False)  # present, absent, late, half_day
    remarks = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint(
            "company_id", "student_id", "subject_id", "college_subject_id", "attendance_date",
            name="uq_edu_attendance_rec"
        ),
    )

    company = relationship("Company")
    student = relationship("EduStudent", foreign_keys=[student_id])
    subject = relationship("EduSubject", foreign_keys=[subject_id])
    college_subject = relationship("EduCollegeSubject", foreign_keys=[college_subject_id])
    teacher = relationship("User", foreign_keys=[marked_by])


class EduExam(Base):
    __tablename__ = "edu_exams"

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    exam_name = Column(String(200), nullable=False)
    exam_type = Column(String(50), nullable=False)  # unit_test, midterm, final, assignment, quiz, practical, other
    subject_id = Column(Integer, ForeignKey("edu_subjects.id"), nullable=True)
    college_subject_id = Column(Integer, ForeignKey("edu_college_subjects.id"), nullable=True)
    class_id = Column(Integer, ForeignKey("edu_classes.id"), nullable=True)
    semester_id = Column(Integer, ForeignKey("edu_semesters.id"), nullable=True)
    exam_date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=True)
    duration_minutes = Column(Integer, nullable=True)
    total_marks = Column(Float, nullable=False)
    passing_marks = Column(Float, nullable=False)
    conducted_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    instructions = Column(Text, nullable=True)
    status = Column(String(50), default="scheduled", server_default="scheduled")  # scheduled, ongoing, completed, cancelled
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    subject = relationship("EduSubject", foreign_keys=[subject_id])
    college_subject = relationship("EduCollegeSubject", foreign_keys=[college_subject_id])
    class_obj = relationship("EduClass", foreign_keys=[class_id])
    semester = relationship("EduSemester", foreign_keys=[semester_id])
    examiner = relationship("User", foreign_keys=[conducted_by])


class EduExamResult(Base):
    __tablename__ = "edu_exam_results"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    exam_id = Column(Integer, ForeignKey("edu_exams.id"), nullable=False)
    student_id = Column(Integer, ForeignKey("edu_students.id"), nullable=False)
    marks_obtained = Column(Float, nullable=True)
    grade = Column(String(10), nullable=True)
    remarks = Column(String(200), nullable=True)
    is_absent = Column(Boolean, default=False, server_default="false")
    entered_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    entered_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    __table_args__ = (
        UniqueConstraint("exam_id", "student_id", name="uq_edu_exam_results_exam_student"),
    )

    company = relationship("Company")
    exam = relationship("EduExam", foreign_keys=[exam_id])
    student = relationship("EduStudent", foreign_keys=[student_id])
    recorder = relationship("User", foreign_keys=[entered_by])


class EduFeeRecord(Base):
    __tablename__ = "edu_fee_records"

    id = Column(Integer, primary_key=True, index=True)
    entity_code = Column(String(50), unique=True, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    student_id = Column(Integer, ForeignKey("edu_students.id"), nullable=False)
    fee_type = Column(String(50), nullable=False)  # tuition, exam_fee, library, transport, hostel, lab, other
    amount = Column(Float, nullable=False)
    due_date = Column(Date, nullable=True)
    paid_date = Column(Date, nullable=True)
    payment_method = Column(String(50), nullable=True)  # cash, bank_transfer, upi, cheque, online
    status = Column(String(50), default="pending", server_default="pending")  # pending, paid, overdue, waived
    academic_period = Column(String(50), nullable=True)
    collected_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    company = relationship("Company")
    student = relationship("EduStudent", foreign_keys=[student_id])
    collector = relationship("User", foreign_keys=[collected_by])


class EduTimetable(Base):
    __tablename__ = "edu_timetable"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("edu_classes.id"), nullable=True)
    semester_id = Column(Integer, ForeignKey("edu_semesters.id"), nullable=True)
    subject_id = Column(Integer, ForeignKey("edu_subjects.id"), nullable=True)
    college_subject_id = Column(Integer, ForeignKey("edu_college_subjects.id"), nullable=True)
    teacher_id = Column(Integer, ForeignKey("employees.id"), nullable=False)
    day_of_week = Column(String(50), nullable=False)  # monday, tuesday, wednesday, thursday, friday, saturday
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    room_number = Column(String(50), nullable=True)
    academic_year = Column(String(20), nullable=False)
    is_active = Column(Boolean, default=True, server_default="true")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    company = relationship("Company")
    class_obj = relationship("EduClass", foreign_keys=[class_id])
    semester = relationship("EduSemester", foreign_keys=[semester_id])
    subject = relationship("EduSubject", foreign_keys=[subject_id])
    college_subject = relationship("EduCollegeSubject", foreign_keys=[college_subject_id])
    teacher = relationship("Employee", foreign_keys=[teacher_id])


# ─────────────────────────────────────────────────────────────────────────────
# MODULE 11 — SaaS SUBSCRIPTION SYSTEM
# ─────────────────────────────────────────────────────────────────────────────
from sqlalchemy import UniqueConstraint
import sqlalchemy as sa

class CompanySubscription(Base):
    __tablename__ = "company_subscriptions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, server_default="1")
    plan_type = Column(String(50), nullable=False, server_default="monthly")  # "monthly", "yearly"
    status = Column(String(50), nullable=False, server_default="trial")  # "active", "expired", "cancelled", "trial"
    subscribed_modules = Column(Text, nullable=False, server_default="[]")  # JSON array as string
    billing_amount = Column(Float, nullable=False, default=0.0, server_default="0.0")
    billing_currency = Column(String(10), default="INR", server_default="INR")
    start_date = Column(Date, nullable=False, server_default=sa.text("CURRENT_DATE"))
    end_date = Column(Date, nullable=False, server_default=sa.text("CURRENT_DATE"))
    trial_end_date = Column(Date, nullable=True)
    auto_renew = Column(Boolean, default=True, server_default="true")
    payment_reference = Column(String(200), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, server_default=sa.text("CURRENT_TIMESTAMP"))
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, server_default=sa.text("CURRENT_TIMESTAMP"))

    company = relationship("Company")


class CompanyModuleStatus(Base):
    __tablename__ = "company_module_status"

    id = Column(Integer, primary_key=True, autoincrement=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, server_default="1")
    module_key = Column(String(50), nullable=False, server_default="")
    is_enabled = Column(Boolean, nullable=False, default=True, server_default="true")
    enabled_at = Column(DateTime, nullable=True)
    disabled_at = Column(DateTime, nullable=True)
    disabled_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    __table_args__ = (
        UniqueConstraint("company_id", "module_key", name="company_module_status_company_id_module_key_key"),
    )

    company = relationship("Company")
    disabled_by_user = relationship("User", foreign_keys=[disabled_by])


class SubscriptionHistory(Base):
    __tablename__ = "subscription_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, server_default="1")
    subscription_id = Column(Integer, ForeignKey("company_subscriptions.id"), nullable=True)
    event_type = Column(String(50), nullable=False, server_default="")
    module_key = Column(String(50), nullable=True)
    previous_amount = Column(Float, nullable=True)
    new_amount = Column(Float, nullable=True)
    performed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, server_default=sa.text("CURRENT_TIMESTAMP"))

    company = relationship("Company")
    subscription = relationship("CompanySubscription")
    performed_by_user = relationship("User", foreign_keys=[performed_by])


class ModuleDataSnapshot(Base):
    __tablename__ = "module_data_snapshots"

    id = Column(Integer, primary_key=True, autoincrement=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, server_default="1")
    module_key = Column(String(50), nullable=False, server_default="")
    last_active_at = Column(DateTime, nullable=True)
    record_counts = Column(Text, nullable=True)  # JSON string
    frozen_at = Column(DateTime, nullable=True)

    __table_args__ = (
        UniqueConstraint("company_id", "module_key", name="module_data_snapshots_company_id_module_key_key"),
    )

    company = relationship("Company")


class PasswordResetCode(Base):
    __tablename__ = "password_reset_codes"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, index=True, nullable=False)
    code = Column(String, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    is_verified = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)



