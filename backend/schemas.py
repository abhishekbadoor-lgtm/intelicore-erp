from typing import Optional, List

from pydantic import BaseModel, EmailStr, model_validator
import datetime


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "Employee"
    company_id: Optional[int] = None


class UserLogin(BaseModel):
    email: Optional[str] = None
    username: Optional[str] = None
    password: str

    @model_validator(mode="after")
    def validate_identifier(self):
        self.email = self.email.strip() if isinstance(self.email, str) else self.email
        self.username = self.username.strip() if isinstance(self.username, str) else self.username

        if not self.email and not self.username:
            raise ValueError("Either email or username is required")
        return self


class CompanyCreate(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    industry: Optional[str] = None
    company_size: Optional[str] = None
    timezone: Optional[str] = "Asia/Kolkata"


class CompanyResponse(BaseModel):
    id: int
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    industry: Optional[str] = None
    company_size: Optional[str] = None
    timezone: str
    is_active: bool
    is_approved: bool
    onboarding_completed: bool
    enabled_modules: Optional[List[str]] = []
    subscription_plan: Optional[str] = "Free"
    subscription_status: Optional[str] = "Active"
    subscription_end_date: Optional[datetime.datetime] = None
    created_at: datetime.datetime

    leave_days_casual: Optional[int] = 10
    leave_days_sick: Optional[int] = 10
    leave_days_annual: Optional[int] = 15
    working_hours_required: Optional[int] = 8
    basic_pay: Optional[int] = 3000000

    class Config:
        from_attributes = True


class CompanyHRSettings(BaseModel):
    leave_days_casual: int
    leave_days_sick: int
    leave_days_annual: int
    working_hours_required: int
    basic_pay: Optional[int] = 3000000


class PermissionResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


class RoleResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    permissions: List[PermissionResponse] = []

    class Config:
        from_attributes = True


class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: str
    role_id: Optional[int] = None
    company_id: Optional[int] = None
    role_obj: Optional[RoleResponse] = None
    company: Optional[CompanyResponse] = None

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    company_id: Optional[int] = None
    full_name: Optional[str] = None
    user_id: Optional[int] = None


class CompanyRegistrationRequest(BaseModel):
    company: CompanyCreate
    admin_user: UserCreate


class ForgotPasswordRequest(BaseModel):
    email: str


class VerifyCodeRequest(BaseModel):
    email: str
    code: str


class PasswordReset(BaseModel):
    token: str
    new_password: str


# ── Department Schemas ───────────────────────────────────────────────────────

class DepartmentCreate(BaseModel):
    name: str
    description: Optional[str] = None


class DepartmentUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class DepartmentResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    odoo_id: Optional[int] = None

    class Config:
        from_attributes = True


# ── Employee Schemas ─────────────────────────────────────────────────────────

class EmployeeCreate(BaseModel):
    user_id: Optional[int] = None
    department_id: Optional[int] = None
    name: str
    email: Optional[str] = None
    password: Optional[str] = None
    employee_code: Optional[str] = None
    designation: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    date_of_joining: Optional[datetime.date] = None
    is_active: bool = True
    role: Optional[str] = "employee"
    salary: Optional[int] = None


class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    department_id: Optional[int] = None
    designation: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    date_of_joining: Optional[datetime.date] = None
    is_active: Optional[bool] = None
    role: Optional[str] = None
    salary: Optional[int] = None


class EmployeeResponse(BaseModel):
    id: int
    name: str
    employee_code: str
    designation: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    date_of_joining: Optional[datetime.date] = None
    is_active: bool
    odoo_id: Optional[int] = None
    profile_picture: Optional[str] = None
    department: Optional[DepartmentResponse] = None
    user: Optional[UserResponse] = None
    company: Optional[CompanyResponse] = None
    salary: Optional[int] = None

    class Config:
        from_attributes = True





# ── Attendance Schemas ───────────────────────────────────────────────────────

class AttendanceCreate(BaseModel):
    employee_id: int
    date: datetime.date
    check_in: Optional[datetime.datetime] = None
    check_out: Optional[datetime.datetime] = None
    status: str = "Present"  # Present, Absent, Half-Day, Late


class AttendanceUpdate(BaseModel):
    check_in: Optional[datetime.datetime] = None
    check_out: Optional[datetime.datetime] = None
    status: Optional[str] = None


class AttendanceResponse(BaseModel):
    id: int
    employee_id: int
    date: datetime.date
    check_in: Optional[datetime.datetime] = None
    check_out: Optional[datetime.datetime] = None
    status: str
    odoo_id: Optional[int] = None

    class Config:
        from_attributes = True


# ── Leave Schemas ────────────────────────────────────────────────────────────

class LeaveCreate(BaseModel):
    employee_id: Optional[int] = None
    leave_type: str  # Casual, Sick, Annual, Unpaid
    start_date: datetime.date
    end_date: datetime.date
    reason: Optional[str] = None


class LeaveReview(BaseModel):
    status: str  # Approved or Rejected


class LeaveResponse(BaseModel):
    id: int
    employee_id: int
    leave_type: str
    start_date: datetime.date
    end_date: datetime.date
    reason: Optional[str] = None
    status: str
    applied_on: datetime.datetime
    reviewed_by: Optional[int] = None

    odoo_id: Optional[int] = None
    class Config:
        from_attributes = True


# ── Recruitment Schemas ──────────────────────────────────────────────────────

class JobPositionCreate(BaseModel):
    name: str
    department_id: Optional[int] = None
    no_of_recruitment: int = 0
    state: str = "recruit"

class JobPositionResponse(BaseModel):
    id: int
    name: str
    department_id: Optional[int] = None
    no_of_recruitment: int
    state: str
    odoo_id: Optional[int] = None
    department: Optional[DepartmentResponse] = None

    class Config:
        from_attributes = True

class ApplicantCreate(BaseModel):
    job_id: Optional[int] = None
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    stage: str = "New"

class ApplicantResponse(BaseModel):
    id: int
    job_id: Optional[int] = None
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    stage: str
    odoo_id: Optional[int] = None
    job: Optional[JobPositionResponse] = None

    class Config:
        from_attributes = True

# ── Project & Task Schemas ──────────────────────────────────────────────────

class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    deadline: Optional[datetime.date] = None
    priority: Optional[str] = "medium"
    manager_id: Optional[int] = None
    progress_percent: Optional[int] = 0
    department_id: Optional[int] = None
    tags: Optional[str] = ""
    status: Optional[str] = "Active"

    @model_validator(mode="after")
    def validate_deadline(self) -> 'ProjectCreate':
        if self.deadline and self.deadline < datetime.date.today():
            raise ValueError("Deadline cannot be in the past")
        return self

class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    deadline: Optional[datetime.date] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    manager_id: Optional[int] = None
    progress_percent: Optional[int] = None
    department_id: Optional[int] = None
    tags: Optional[str] = None

class ProjectResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    deadline: Optional[datetime.date] = None
    status: str
    created_by: Optional[int] = None
    created_at: datetime.datetime
    priority: Optional[str] = "medium"
    manager_id: Optional[int] = None
    progress_percent: Optional[int] = 0
    department_id: Optional[int] = None
    tags: Optional[str] = ""
    
    # Computed fields
    task_count: Optional[int] = 0
    completed_task_count: Optional[int] = 0
    manager_name: Optional[str] = None
    member_count: Optional[int] = 0
    
    manager: Optional[EmployeeResponse] = None
    department: Optional[DepartmentResponse] = None

    class Config:
        from_attributes = True

class TaskCreate(BaseModel):
    project_id: int
    title: str
    description: Optional[str] = None
    assigned_to: int
    priority: str = "Medium"
    status: str = "To Do"
    due_date: datetime.date
    estimated_hours: Optional[float] = None
    actual_hours: Optional[float] = None
    completion_note: Optional[str] = None
    order_index: Optional[int] = 0

    @model_validator(mode="after")
    def validate_due_date(self) -> 'TaskCreate':
        if self.due_date and self.due_date < datetime.date.today():
            raise ValueError("Due date cannot be in the past")
        return self

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    assigned_to: Optional[int] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    due_date: Optional[datetime.date] = None
    estimated_hours: Optional[float] = None
    actual_hours: Optional[float] = None
    completion_note: Optional[str] = None
    order_index: Optional[int] = None

class TaskResponse(BaseModel):
    id: int
    project_id: int
    title: str
    description: Optional[str] = None
    assigned_to: Optional[int] = None
    priority: str
    status: str
    due_date: Optional[datetime.date] = None
    created_at: datetime.datetime
    updated_at: datetime.datetime
    assignee: Optional[EmployeeResponse] = None
    estimated_hours: Optional[float] = None
    actual_hours: Optional[float] = None
    completion_note: Optional[str] = None
    order_index: Optional[int] = 0
    
    # Computed fields
    days_until_due: Optional[int] = None
    is_overdue: Optional[bool] = False

    class Config:
        from_attributes = True

class TaskHRReport(BaseModel):
    content: str
    status: Optional[str] = None
    actual_hours: Optional[float] = None
    completion_note: Optional[str] = None

class TaskHODEnquiry(BaseModel):
    content: str

# ── Payroll & Finance Schemas ────────────────────────────────────────────────

class ExpenseCreate(BaseModel):
    title: str
    amount: int  # in paise
    category: str
    description: Optional[str] = None
    date: datetime.date

class ExpenseResponse(BaseModel):
    id: int
    title: str
    amount: int
    category: str
    description: Optional[str] = None
    date: datetime.date
    submitted_by: Optional[int] = None
    status: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class ExpenseStatusUpdate(BaseModel):
    status: str


class PayrollGenerate(BaseModel):
    month: int
    year: int

class PayrollRecordResponse(BaseModel):
    id: int
    employee_id: int
    month: int
    year: int
    base_salary: int
    days_present: int
    days_absent: int
    total_days: int
    deductions: int
    bonuses: int
    net_salary: int
    status: str
    generated_at: datetime.datetime
    employee: Optional[EmployeeResponse] = None

    class Config:
        from_attributes = True


# ── Budget Schemas ───────────────────────────────────────────────────────────

class BudgetCreate(BaseModel):
    category: str
    amount: int  # in paise
    period: str  # e.g., "YYYY-MM" or "MM/YYYY"
    department_id: Optional[int] = None


class BudgetUpdate(BaseModel):
    category: Optional[str] = None
    amount: Optional[int] = None
    period: Optional[str] = None
    department_id: Optional[int] = None


class BudgetResponse(BaseModel):
    id: int
    company_id: int
    department_id: Optional[int] = None
    category: str
    amount: int
    period: str
    spent_amount: int
    department: Optional[DepartmentResponse] = None

    class Config:
        from_attributes = True


class BudgetComparison(BaseModel):
    category: str
    period: str
    budgeted_amount: int
    actual_spent: int
    percentage: float
    department_name: Optional[str] = None


# ── Inventory Schemas ────────────────────────────────────────────────────────

class ProductCreate(BaseModel):
    sku: str = ""
    name: str
    description: Optional[str] = None
    price: int  # in paise
    stock_quantity: int = 0
    category: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[int] = None
    stock_quantity: Optional[int] = None
    category: Optional[str] = None

class ProductResponse(BaseModel):
    id: int
    sku: str
    name: str
    description: Optional[str] = None
    price: int
    stock_quantity: int
    category: Optional[str] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class StockAdjustment(BaseModel):
    quantity: int  # can be positive (add) or negative (deduct)
    reason: Optional[str] = None

class StockMovementResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    type: str
    reason: Optional[str] = None
    date: datetime.datetime
    product: Optional[ProductResponse] = None

    class Config:
        from_attributes = True

# ── Sales Schemas ────────────────────────────────────────────────────────────

class CustomerCreate(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None

class CustomerResponse(BaseModel):
    id: int
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None

    class Config:
        from_attributes = True

class OrderItemCreate(BaseModel):
    product_id: int
    quantity: int

class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    unit_price: int
    product: Optional[ProductResponse] = None

    class Config:
        from_attributes = True

class OrderCreate(BaseModel):
    customer_id: int
    items: List[OrderItemCreate]
    status: Optional[str] = "pending"
    payment_status: Optional[str] = "unpaid"


class OrderStatusUpdate(BaseModel):
    status: str
    remarks: Optional[str] = None


class OrderPaymentStatusUpdate(BaseModel):
    payment_status: str
    remarks: Optional[str] = None


class OrderStatusHistoryResponse(BaseModel):
    id: int
    company_id: int
    order_id: int
    old_status: Optional[str] = None
    new_status: str
    changed_by: Optional[int] = None
    changed_at: datetime.datetime
    remarks: Optional[str] = None
    user: Optional[UserResponse] = None

    class Config:
        from_attributes = True


class OrderResponse(BaseModel):
    id: int
    customer_id: int
    total_amount: int
    status: str
    payment_status: str
    created_at: datetime.datetime
    customer: Optional[CustomerResponse] = None
    items: List[OrderItemResponse] = []
    status_history: List[OrderStatusHistoryResponse] = []

    class Config:
        from_attributes = True

# ── Document Schemas ─────────────────────────────────────────────────────────

class DocumentResponse(BaseModel):
    id: int
    name: str
    file_path: str
    file_type: Optional[str] = None
    size: Optional[int] = None
    category: Optional[str] = None
    uploaded_by: Optional[int] = None
    department_id: Optional[int] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True


class DocumentVersionResponse(BaseModel):
    id: int
    document_id: int
    version_number: int
    file_path: str
    file_size: int
    uploaded_by: int
    uploaded_at: datetime.datetime
    change_note: Optional[str] = None
    uploader: Optional[UserResponse] = None

    class Config:
        from_attributes = True

# ── Communication Schemas ────────────────────────────────────────────────────

class AnnouncementCreate(BaseModel):
    title: str
    content: str
    priority: str = "Medium"

class AnnouncementResponse(BaseModel):
    id: int
    title: str
    content: str
    priority: str
    created_by: int
    created_at: datetime.datetime
    expires_at: datetime.datetime
    creator: Optional[UserResponse] = None

    class Config:
        from_attributes = True

class MessageCreate(BaseModel):
    recipient_id: int
    content: str

class MessageResponse(BaseModel):
    id: int
    sender_id: int
    recipient_id: int
    content: str
    is_read: bool
    created_at: datetime.datetime
    sender: Optional[UserResponse] = None
    recipient: Optional[UserResponse] = None

    class Config:
        from_attributes = True

# ── Notification Schemas ─────────────────────────────────────────────────────

class NotificationResponse(BaseModel):
    id: int
    company_id: int
    user_id: int
    title: str
    message: Optional[str] = None
    link: Optional[str] = None
    is_read: bool
    created_at: datetime.datetime

    class Config:
        from_attributes = True


class NotificationCreate(BaseModel):
    title: str
    message: Optional[str] = None
    link: Optional[str] = None
    user_id: Optional[int] = None
    employee_id: Optional[int] = None
    employee_ids: List[int] = []


class NotificationSendResult(BaseModel):
    message: str
    notifications: List[NotificationResponse]

class CompanyStatusUpdate(BaseModel):
    is_active: bool

class CompanyModulesUpdate(BaseModel):
    enabled_modules: List[str]

class CompanySubscriptionUpdate(BaseModel):
    subscription_plan: str
    subscription_status: str
    subscription_end_date: Optional[datetime.datetime] = None


class EmployeePortalSummary(BaseModel):
    attendance_today: Optional[AttendanceResponse] = None
    leave_balance: int = 24
    casual_balance: int = 10
    sick_balance: int = 10
    annual_balance: int = 15
    automatic_cuts: int = 0
    total_deficit_hours: float = 0.0
    working_hours_required: float = 8.0
    upcoming_tasks: int = 0
    notifications_count: int = 0
    recent_announcements: List[AnnouncementResponse] = []
    total_sales_today: Optional[int] = 0
    active_orders_count: Optional[int] = 0
    recent_orders: Optional[List[OrderResponse]] = []


class EmployeeProfileUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    profile_picture: Optional[str] = None


class EmployeePasswordChange(BaseModel):
    current_password: str
    new_password: str


class ChatRoomCreate(BaseModel):
    room_type: str  # "direct" or "channel"
    recipient_id: Optional[int] = None
    name: Optional[str] = None
    department_id: Optional[int] = None


class ChatRoomResponse(BaseModel):
    id: int
    room_type: str
    name: str
    department_id: Optional[int] = None
    created_at: datetime.datetime
    unread_count: int = 0
    other_user: Optional[UserResponse] = None

    class Config:
        from_attributes = True


class ChatMessageResponse(BaseModel):
    id: int
    room_id: int
    sender_id: int
    sender_name: str
    content: str
    sent_at: datetime.datetime
    is_read: bool

    class Config:
        from_attributes = True


# ── Manufacturing Schemas ──────────────────────────────────────────────────

class ProductionOrderCreate(BaseModel):
    product_name: str
    quantity_planned: int
    unit: str
    production_line: str
    assigned_team: str
    start_date: datetime.date
    end_date: datetime.date
    priority: str = "medium"  # low / medium / high / critical
    notes: Optional[str] = None
    # Add new fields
    product_id: Optional[int] = None
    line_id: Optional[int] = None
    planned_qty: Optional[int] = None
    produced_qty: Optional[int] = 0
    target_end_date: Optional[datetime.date] = None

class ProductionOrderUpdate(BaseModel):
    status: Optional[str] = None  # planned / in_progress / completed / on_hold / cancelled
    quantity_produced: Optional[int] = None
    production_line: Optional[str] = None
    assigned_team: Optional[str] = None
    priority: Optional[str] = None
    notes: Optional[str] = None
    # Add new fields
    product_id: Optional[int] = None
    line_id: Optional[int] = None
    planned_qty: Optional[int] = None
    produced_qty: Optional[int] = None
    progress_percent: Optional[float] = None
    target_end_date: Optional[datetime.date] = None
    actual_end_date: Optional[datetime.date] = None

class ProductionOrderResponse(BaseModel):
    id: int
    company_id: int
    order_number: str
    product_name: str
    quantity_planned: int
    quantity_produced: int
    unit: str
    production_line: str
    assigned_team: str
    start_date: datetime.date
    end_date: datetime.date
    status: str
    priority: str
    notes: Optional[str] = None
    created_at: datetime.datetime
    updated_at: datetime.datetime
    # Add new fields
    product_id: Optional[int] = None
    line_id: Optional[int] = None
    planned_qty: Optional[int] = None
    produced_qty: Optional[int] = None
    progress_percent: Optional[float] = None
    target_end_date: Optional[datetime.date] = None
    actual_end_date: Optional[datetime.date] = None
    product: Optional[ProductResponse] = None

    class Config:
        from_attributes = True


class ProductionLineCreate(BaseModel):
    name: str
    description: Optional[str] = None
    capacity_per_day: int
    current_output: int = 0
    efficiency_percent: float = 0.0
    # Add new fields
    capacity: Optional[int] = None
    shift_team: Optional[str] = None
    status: Optional[str] = "idle"

class ProductionLineUpdate(BaseModel):
    status: Optional[str] = None  # active / idle / maintenance / offline
    current_output: Optional[int] = None
    efficiency_percent: Optional[float] = None
    last_maintenance_date: Optional[datetime.date] = None
    # Add new fields
    capacity: Optional[int] = None
    current_order_id: Optional[int] = None
    shift_team: Optional[str] = None

class ProductionLineResponse(BaseModel):
    id: int
    company_id: int
    name: str
    description: Optional[str] = None
    status: str
    capacity_per_day: int
    current_output: int
    efficiency_percent: float
    last_maintenance_date: Optional[datetime.date] = None
    # Add new fields
    capacity: Optional[int] = None
    current_order_id: Optional[int] = None
    shift_team: Optional[str] = None
    created_at: Optional[datetime.datetime] = None
    updated_at: Optional[datetime.datetime] = None

    class Config:
        from_attributes = True


class SupplyChainItemCreate(BaseModel):
    supplier_name: str
    supplier_contact: str
    material_name: str
    quantity_ordered: int
    unit: str
    order_date: datetime.date
    expected_delivery: datetime.date
    unit_cost: int  # in paise
    total_cost: int  # in paise

class SupplyChainItemUpdate(BaseModel):
    status: Optional[str] = None  # ordered / in_transit / received / delayed / cancelled
    quantity_received: Optional[int] = None
    actual_delivery: Optional[datetime.date] = None

class SupplyChainItemResponse(BaseModel):
    id: int
    company_id: int
    supplier_name: str
    supplier_contact: str
    material_name: str
    quantity_ordered: int
    quantity_received: int
    unit: str
    order_date: datetime.date
    expected_delivery: datetime.date
    actual_delivery: Optional[datetime.date] = None
    status: str
    unit_cost: int
    total_cost: int

    class Config:
        from_attributes = True


class WarehouseLocationCreate(BaseModel):
    zone: str
    aisle: str
    rack: str
    bin: str
    product_name: str
    sku: str
    quantity: int
    min_quantity: int
    max_capacity: int

class WarehouseLocationUpdate(BaseModel):
    quantity: Optional[int] = None
    zone: Optional[str] = None
    aisle: Optional[str] = None
    rack: Optional[str] = None
    bin: Optional[str] = None
    product_name: Optional[str] = None
    sku: Optional[str] = None
    min_quantity: Optional[int] = None
    max_capacity: Optional[int] = None

class WarehouseLocationResponse(BaseModel):
    id: int
    company_id: int
    zone: str
    aisle: str
    rack: str
    bin: str
    product_name: str
    sku: str
    quantity: int
    min_quantity: int
    max_capacity: int
    last_updated: datetime.datetime

    class Config:
        from_attributes = True


class ProcurementRequestCreate(BaseModel):
    item_name: str
    quantity: int
    unit: str
    estimated_cost: int  # in paise
    vendor_name: str
    reason: str
    priority: str = "medium"  # low / medium / high / urgent

class ProcurementRequestStatusUpdate(BaseModel):
    status: str  # draft / submitted / approved / rejected / ordered / received

class ProcurementRequestResponse(BaseModel):
    id: int
    company_id: int
    requested_by: int
    item_name: str
    quantity: int
    unit: str
    estimated_cost: int
    vendor_name: str
    reason: str
    priority: str
    status: str
    approved_by: Optional[int] = None
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True


class QualityCheckCreate(BaseModel):
    production_order_id: Optional[int] = None
    product_name: str
    batch_number: str
    check_date: datetime.date
    total_units_checked: int
    units_passed: int
    units_failed: int
    defect_type: Optional[str] = None
    result: str  # passed / failed / partial
    remarks: Optional[str] = None

class QualityCheckResponse(BaseModel):
    id: int
    company_id: int
    production_order_id: Optional[int] = None
    product_name: str
    batch_number: str
    checked_by: int
    check_date: datetime.date
    total_units_checked: int
    units_passed: int
    units_failed: int
    defect_type: Optional[str] = None
    result: str
    remarks: Optional[str] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True
