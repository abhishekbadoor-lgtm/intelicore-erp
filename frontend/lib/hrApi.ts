// Shared HR API client — wraps all /api/hr/* calls with the stored JWT token

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

function getHeaders() {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: getHeaders(),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(err.detail ?? "Request failed");
  }
  // 204 No Content — return null
  if (res.status === 204) return null as T;
  return res.json();
}

// ── Departments ────────────────────────────────────────────────────────────────
export const getDepartments = () => request<Department[]>("GET", "/api/hr/departments");
export const createDepartment = (data: Partial<Department>) =>
  request<Department>("POST", "/api/hr/departments", data);
export const updateDepartment = (id: number, data: Partial<Department>) =>
  request<Department>("PUT", `/api/hr/departments/${id}`, data);
export const deleteDepartment = (id: number) =>
  request<null>("DELETE", `/api/hr/departments/${id}`);

// ── Employees ─────────────────────────────────────────────────────────────────
export const getEmployees = (params?: Record<string, string | number | boolean>) => {
  const qs = params
    ? "?" + new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString()
    : "";
  return request<Employee[]>("GET", `/api/hr/employees${qs}`);
};
export const getEmployee = (id: number) =>
  request<Employee>("GET", `/api/hr/employees/${id}`);
export const createEmployee = (data: Partial<Employee>) =>
  request<Employee>("POST", "/api/hr/employees", data);
export const updateEmployee = (id: number, data: Partial<Employee>) =>
  request<Employee>("PUT", `/api/hr/employees/${id}`, data);

// ── Attendance ────────────────────────────────────────────────────────────────
export const getAttendance = (employeeId?: number) => {
  const qs = employeeId ? `?employee_id=${employeeId}` : "";
  return request<Attendance[]>("GET", `/api/hr/attendance${qs}`);
};
export const logAttendance = (data: Partial<Attendance>) =>
  request<Attendance>("POST", "/api/hr/attendance", data);
export const updateAttendance = (id: number, data: Partial<Attendance>) =>
  request<Attendance>("PUT", `/api/hr/attendance/${id}`, data);

// ── Leaves ────────────────────────────────────────────────────────────────────
export const getLeaves = (params?: { employee_id?: number; status?: string }) => {
  const qs = params
    ? "?" + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString()
    : "";
  return request<LeaveRequest[]>("GET", `/api/hr/leaves${qs}`);
};
export const applyLeave = (data: Partial<LeaveRequest>) =>
  request<LeaveRequest>("POST", "/api/hr/leaves", data);
export const reviewLeave = (id: number, status: "Approved" | "Rejected") =>
  request<LeaveRequest>("PUT", `/api/hr/leaves/${id}`, { status });

// ── Recruitment ───────────────────────────────────────────────────────────────
export const getJobs = () => request<Job[]>("GET", "/api/hr/recruitment/jobs");
export const getApplicants = (jobId?: number) => {
  const qs = jobId ? `?job_id=${jobId}` : "";
  return request<Applicant[]>("GET", `/api/hr/recruitment/applicants${qs}`);
};
export const createApplicant = (data: Partial<Applicant>) =>
  request<{ id: number; message: string }>("POST", "/api/hr/recruitment/applicants", data);

// ── Types ─────────────────────────────────────────────────────────────────────
export interface Department {
  id: number;
  name: string;
  description?: string;
}

export interface Employee {
  id: number;
  name?: string;
  employee_code: string;
  designation?: string;
  phone?: string;
  address?: string;
  date_of_joining?: string;
  is_active: boolean;
  department?: Department;
  user?: { id: number; name: string; email: string; role: string };
  role?: string;
  salary?: number;
}

export interface Attendance {
  id: number;
  employee_id: number;
  date: string;
  check_in?: string;
  check_out?: string;
  status: string;
  employee?: Employee;
}

export interface LeaveRequest {
  id: number;
  employee_id: number;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason?: string;
  status: string;
  applied_on: string;
  reviewed_by?: number;
}

export interface Job {
  id: number;
  name: string;
  department_id?: [number, string] | false;
  no_of_recruitment?: number;
  state?: string;
}

export interface Applicant {
  id: number;
  name: string;
  partner_name?: string | false;
  email_from?: string | false;
  job_id?: [number, string] | false;
  stage_id?: [number, string] | false;
}

// ── HR settings ───────────────────────────────────────────────────────────────
export interface CompanyHRSettings {
  leave_days_casual: number;
  leave_days_sick: number;
  leave_days_annual: number;
  working_hours_required: number;
  basic_pay?: number;
}

export const getHRSettings = () => request<CompanyHRSettings>("GET", "/api/hr/settings");
export const updateHRSettings = (data: CompanyHRSettings) =>
  request<CompanyHRSettings>("PUT", "/api/hr/settings", data);

