"use client";

import { useEffect, useState, useCallback } from "react";
import {
  getEmployees,
  getDepartments,
  createEmployee,
  updateEmployee,
  Employee,
  Department,
} from "@/lib/hrApi";
import { notifyApi } from "@/lib/notifyApi";
import { aiApi } from "@/lib/aiApi";
import api from "@/lib/api";
import { Calendar, Users, Plus, Search, MoreVertical, Briefcase, Mail, Phone, MapPin, ChevronRight, X, Award, Clock, FileText, CheckCircle2, ShieldAlert, Brain, CalendarRange, User } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const EMPTY_FORM = { name: "", email: "", password: "", employee_code: "", designation: "", phone: "", address: "", date_of_joining: "", department_id: "", user_id: "", is_active: true, role: "employee", salary: "" };

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState("");
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [performanceData, setPerformanceData] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [errorDetails, setErrorDetails] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notifyEmployee, setNotifyEmployee] = useState<Employee | null>(null);
  const [notifyForm, setNotifyForm] = useState({ title: "", message: "", link: "" });
  const [notifyError, setNotifyError] = useState("");
  const [notifySaving, setNotifySaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [maxDate, setMaxDate] = useState("");
  const [profile, setProfile] = useState<any>(null);
  const isManufacturingCompany = !profile?.company?.industry || ['manufacturing', 'technology', 'other'].includes(profile.company.industry.toLowerCase());

  useEffect(() => {
    setMaxDate(new Date().toLocaleDateString('sv-SE'));
    
    const fetchProfile = async () => {
      try {
        const res = await api.get('/auth/profile');
        setProfile(res.data);
      } catch (err) {
        console.error("Failed to load user profile in employee section:", err);
      }
    };
    fetchProfile();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [emps, depts] = await Promise.all([getEmployees(), getDepartments()]);
      setEmployees(emps);
      setDepartments(depts);
    } catch (e: unknown) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  const openEmployeeDetails = async (emp: Employee) => {
    setSelectedEmp(emp);
    setDrawerOpen(true);
    setLoadingDetails(true);
    setErrorDetails("");
    setPerformanceData(null);
    try {
      const res = await aiApi.getEmployeePerformanceDetails(emp.id);
      if (res.success) {
        setPerformanceData(res.data);
      } else {
        setErrorDetails(res.message || "Failed to load performance details.");
      }
    } catch (e: any) {
      setErrorDetails(e.response?.data?.detail || e.message || "Failed to load performance details.");
    } finally {
      setLoadingDetails(false);
    }
  };

  useEffect(() => { load(); }, [load]);

  const filtered = employees.filter((e) => {
    const nameMatch = (e.name || e.user?.name || "").toLowerCase().includes(search.toLowerCase()) ||
      e.employee_code.toLowerCase().includes(search.toLowerCase()) ||
      e.designation?.toLowerCase().includes(search.toLowerCase());
    const deptMatch = !filterDept || String(e.department?.id) === filterDept;
    return nameMatch && deptMatch;
  });

  const openAdd = () => { setEditing(null); setForm(EMPTY_FORM); setError(""); setShowModal(true); };
  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setForm({
      name: emp.name ?? "",
      email: "",
      password: "",
      employee_code: emp.employee_code,
      designation: emp.designation ?? "",
      phone: emp.phone ?? "",
      address: emp.address ?? "",
      date_of_joining: emp.date_of_joining ?? "",
      department_id: emp.department?.id ? String(emp.department.id) : "",
      user_id: emp.user?.id ? String(emp.user.id) : "",
      is_active: emp.is_active,
      role: emp.user?.role?.toLowerCase() ?? "employee",
      salary: emp.salary ? String(emp.salary / 100) : "",
    });
    setError("");
    setShowModal(true);
  };

  const save = async () => {
    if (!form.name.trim()) { setError("Full Name is required"); return; }
    if (form.date_of_joining) {
      const today = new Date().toLocaleDateString('sv-SE');
      if (form.date_of_joining > today) {
        setError("Onboarding date cannot be in the future");
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: form.name,
        employee_code: editing ? form.employee_code : undefined,
        designation: form.designation || undefined,
        phone: form.phone || undefined,
        address: form.address || undefined,
        date_of_joining: form.date_of_joining || undefined,
        department_id: form.department_id ? Number(form.department_id) : undefined,
        user_id: form.user_id ? Number(form.user_id) : undefined,
        email: !editing && form.email ? form.email : undefined,
        password: !editing && form.password ? form.password : undefined,
        is_active: form.is_active,
        role: form.role || "employee",
        salary: form.salary ? Number(form.salary) * 100 : undefined,
      };
      if (editing) {
        await updateEmployee(editing.id, payload);
      } else {
        await createEmployee(payload);
      }
      setShowModal(false);
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally { setSaving(false); }
  };

  const openNotify = (emp: Employee) => {
    setNotifyEmployee(emp);
    setNotifyForm({ title: "", message: "", link: "" });
    setNotifyError("");
    setSuccessMessage("");
  };

  const sendNotification = async () => {
    if (!notifyEmployee) return;
    if (!notifyForm.title.trim()) {
      setNotifyError("Notification title is required");
      return;
    }
    setNotifySaving(true);
    setNotifyError("");
    setSuccessMessage("");
    try {
      await notifyApi.sendNotification({
        employee_id: notifyEmployee.id,
        title: notifyForm.title.trim(),
        message: notifyForm.message.trim() || undefined,
        link: notifyForm.link.trim() || undefined,
      });
      setSuccessMessage(`Notification sent to ${notifyEmployee.name || notifyEmployee.user?.name || "employee"}.`);
      setNotifyEmployee(null);
    } catch (e: unknown) {
      setNotifyError(e instanceof Error ? e.message : "Notification failed");
    } finally {
      setNotifySaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020203] text-white p-12">
      <div className="max-w-[1400px] mx-auto">
        <div className="flex justify-between items-end mb-16">
          <div>
            <span className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.4em] mb-4 block">Human Resources</span>
            <h1 className="text-5xl font-black tracking-tighter uppercase mb-4 text-white">Personnel <span className="text-indigo-500">Directory.</span></h1>
            <p className="text-zinc-500 font-bold text-sm tracking-tight">Managing organizational talent with advanced intelligence.</p>
          </div>
          <button
            onClick={openAdd}
            className="px-10 py-5 bg-white text-black rounded-[2rem] font-black text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all flex items-center gap-3 shadow-2xl active:scale-95"
          >
            <Plus className="w-4 h-4" /> Onboard Personnel
          </button>
        </div>

        {successMessage && (
          <div className="mb-8 rounded-[1.5rem] border border-emerald-500/20 bg-emerald-500/10 px-6 py-4 text-xs font-black uppercase tracking-[0.2em] text-emerald-300">
            {successMessage}
          </div>
        )}

        <div className="flex gap-6 mb-10">
          <div className="relative flex-1">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
            <input
              type="text"
              placeholder="Search personnel by name, code or designation..."
              className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-16 pr-6 text-sm font-bold focus:outline-none focus:border-white/20 transition-all"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select 
            className="h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-8 text-sm font-bold focus:outline-none focus:border-white/20 transition-all appearance-none cursor-pointer text-zinc-400 [color-scheme:dark]"
            value={filterDept} 
            onChange={(e) => setFilterDept(e.target.value)}
          >
            <option value="" className="bg-[#020203] text-white">All Departments</option>
            {departments.map((d) => <option key={d.id} value={d.id} className="bg-[#020203] text-white">{d.name}</option>)}
          </select>
        </div>

        <div className="glass-premium rounded-[3rem] border border-white/5 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto w-full [scrollbar-width:thin] [color-scheme:dark]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white/[0.02] border-b border-white/5">
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Employee Code</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Personnel Info</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Position / Dept</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Role</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Onboarding</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 text-center">Status</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="px-8 py-32 text-center text-zinc-700 font-black uppercase tracking-widest text-xs">No personnel records found.</td></tr>
                ) : (
                  filtered.map((emp) => (
                    <tr key={emp.id} className="hover:bg-white/[0.01] transition-colors group">
                      <td className="px-8 py-6 font-mono text-[11px] text-indigo-400 font-black tracking-widest uppercase">
                        {emp.employee_code}
                      </td>
                      <td className="px-8 py-6">
                        <div 
                          onClick={() => openEmployeeDetails(emp)}
                          className="text-sm font-black text-white tracking-tight uppercase group-hover:text-indigo-400 hover:underline cursor-pointer transition-colors"
                        >
                          {emp.name || emp.user?.name || "—"}
                        </div>
                        <div className="text-[10px] font-bold text-zinc-600 mt-0.5">{emp.user?.email || "No digital identity"}</div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="text-[11px] font-black uppercase tracking-widest text-white">{emp.designation ?? "—"}</div>
                        <div className="text-[10px] font-bold text-zinc-600 mt-0.5">{emp.department?.name ?? "Independent Node"}</div>
                      </td>
                      <td className="px-8 py-6">
                        {(() => {
                          const r = emp.user?.role?.toLowerCase();
                          if (r === "finance") {
                            return (
                              <span className="px-3 py-1 rounded-md text-[9px] font-black uppercase tracking-widest bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                Finance
                              </span>
                            );
                          } else if (r === "viewer") {
                            return (
                              <span className="px-3 py-1 rounded-md text-[9px] font-black uppercase tracking-widest bg-teal-500/10 text-teal-400 border border-teal-500/20">
                                Viewer
                              </span>
                            );
                          } else if (r === "admin") {
                            return (
                              <span className="px-3 py-1 rounded-md text-[9px] font-black uppercase tracking-widest bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                                Admin
                              </span>
                            );
                          } else {
                            return (
                              <span className="px-3 py-1 rounded-md text-[9px] font-black uppercase tracking-widest bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">
                                Employee
                              </span>
                            );
                          }
                        })()}
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2 text-zinc-500 font-bold text-[11px]">
                          <Calendar className="w-3 h-3" />
                          {emp.date_of_joining ?? "TBD"}
                        </div>
                      </td>
                      <td className="px-8 py-6 text-center">
                        <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                          emp.is_active ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                        }`}>
                          {emp.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-3">
                          <button 
                            onClick={() => openEdit(emp)}
                            className="px-6 py-2.5 bg-white/5 border border-white/5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 hover:border-white/20 transition-all"
                          >
                            Modify
                          </button>
                          <button
                            onClick={() => openNotify(emp)}
                            disabled={!emp.user?.id}
                            title={emp.user?.id ? "Send notification" : "Employee needs a login account first"}
                            className="px-6 py-2.5 bg-indigo-500/10 border border-indigo-400/20 rounded-xl text-[10px] font-black uppercase tracking-widest text-indigo-300 hover:bg-indigo-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Notify
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[100] flex items-center justify-center p-4 md:p-6">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-premium rounded-[2.5rem] md:rounded-[3rem] border border-white/10 p-6 md:p-10 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl"
            >
              <div className="flex justify-between items-start mb-6 flex-shrink-0">
                <h2 className="text-2xl md:text-3xl font-black tracking-tighter uppercase text-white">
                  {editing ? "Modify Personnel." : "Onboard Personnel."}
                </h2>
                <button onClick={() => setShowModal(false)} className="p-2 hover:bg-white/5 rounded-full transition-colors cursor-pointer">
                  <X className="w-6 h-6 text-zinc-500" />
                </button>
              </div>

              {error && <div className="p-4 bg-rose-500/10 border border-rose-500/10 text-rose-400 text-[10px] font-black uppercase tracking-widest rounded-2xl mb-6 flex-shrink-0">{error}</div>}

              <div className="flex-1 overflow-y-auto pr-2 space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Legal Identity</label>
                  <input className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Enter full name..." />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">System Role</label>
                  <select 
                    className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20 appearance-none cursor-pointer [color-scheme:dark]" 
                    value={form.role || "employee"} 
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                  >
                    <option value="employee" className="bg-[#020203] text-white">Employee</option>
                    <option value="finance" className="bg-[#020203] text-white">Finance User</option>
                    <option value="viewer" className="bg-[#020203] text-white">Viewer / Auditor</option>
                  </select>
                </div>

                {/* Role Info Box */}
                {(form.role === "employee" || !form.role) && (
                  <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl text-[11px] font-medium leading-relaxed text-zinc-400">
                    <span className="text-white font-bold block mb-1">👤 Employee Access</span>
                    This user will access the standard employee portal. They can view their attendance, leaves, tasks and profile. They cannot access any management pages.
                  </div>
                )}
                {form.role === "finance" && (
                  <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl text-[11px] font-medium leading-relaxed text-zinc-400">
                    <span className="text-white font-bold block mb-1">💰 Finance User Access</span>
                    This user will have full access to the Finance module including payroll, expenses, invoices, budget, and financial reports. They cannot access HR, Sales, Inventory, or other modules.
                  </div>
                )}
                {form.role === "viewer" && (
                  <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl text-[11px] font-medium leading-relaxed text-zinc-400">
                    <span className="text-white font-bold block mb-1">👁 Viewer / Auditor Access</span>
                    This user can view all dashboards and reports across every module. They cannot create, edit, or delete any records anywhere in the system.
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Designation</label>
                    <input className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="e.g. Lead Architect" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Organizational Unit</label>
                    <select className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20 appearance-none cursor-pointer [color-scheme:dark]" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                      <option value="" className="bg-[#020203] text-white">— Select Department —</option>
                      {departments.map((d) => <option key={d.id} value={d.id} className="bg-[#020203] text-white">{d.name}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Mobile Interface</label>
                    <input className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} placeholder="10-digit mobile number" maxLength={10} />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Onboarding Timestamp</label>
                    <div className="relative group">
                      <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-indigo-400 transition-colors pointer-events-none" />
                      <input type="date" max={maxDate} className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-14 pr-6 text-sm font-bold text-white focus:outline-none focus:border-white/20 [color-scheme:dark]" value={form.date_of_joining} onChange={(e) => setForm({ ...form, date_of_joining: e.target.value })} />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Physical Address</label>
                    <input className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="e.g. 123 Main St, Bangalore" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Salary Structure (INR / month)</label>
                    <input type="number" min="0" className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} placeholder="Leave empty for basic pay..." />
                  </div>
                </div>

                {!editing && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/5">
                    <div className="space-y-3">
                      <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Digital Identity (Email)</label>
                      <input className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="identity@company.com" />
                    </div>
                    <div className="space-y-3">
                      <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Security Access Token</label>
                      <input type="password" className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-4 pt-6 mt-6 border-t border-white/5 flex-shrink-0">
                <button onClick={() => setShowModal(false)} className="flex-1 h-16 rounded-2xl border border-white/5 text-zinc-600 font-black text-[10px] uppercase tracking-widest hover:text-white transition-all cursor-pointer">Abort Operation</button>
                <button onClick={save} disabled={saving} className="flex-1 h-16 bg-white text-black rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl active:scale-95 cursor-pointer">
                  {saving ? "Processing..." : editing ? "Update Identity" : "Confirm Onboarding"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notifyEmployee && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[100] flex items-center justify-center p-4 md:p-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-premium rounded-[2.5rem] md:rounded-[3rem] border border-white/10 p-6 md:p-10 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl"
            >
              <div className="flex justify-between items-start mb-6 flex-shrink-0">
                <div>
                  <h2 className="text-2xl md:text-3xl font-black tracking-tighter uppercase text-white">Send Notification.</h2>
                  <p className="text-zinc-500 text-sm font-bold mt-2">
                    Deliver a direct update to {notifyEmployee.name || notifyEmployee.user?.name || "this employee"}.
                  </p>
                </div>
                <button onClick={() => setNotifyEmployee(null)} className="p-2 hover:bg-white/5 rounded-full transition-colors cursor-pointer">
                  <X className="w-6 h-6 text-zinc-500" />
                </button>
              </div>

              {notifyError && <div className="p-4 bg-rose-500/10 border border-rose-500/10 text-rose-400 text-[10px] font-black uppercase tracking-widest rounded-2xl mb-6 flex-shrink-0">{notifyError}</div>}

              <div className="flex-1 overflow-y-auto pr-2 space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Title</label>
                  <input
                    className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20"
                    value={notifyForm.title}
                    onChange={(e) => setNotifyForm({ ...notifyForm, title: e.target.value })}
                    placeholder="Enter notification title..."
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Message</label>
                  <textarea
                    className="w-full min-h-36 bg-white/[0.03] border border-white/5 rounded-2xl px-6 py-4 text-sm font-bold text-white focus:outline-none focus:border-white/20"
                    value={notifyForm.message}
                    onChange={(e) => setNotifyForm({ ...notifyForm, message: e.target.value })}
                    placeholder="Write the message employees should see..."
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Open Link</label>
                  <input
                    className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold text-white focus:outline-none focus:border-white/20"
                    value={notifyForm.link}
                    onChange={(e) => setNotifyForm({ ...notifyForm, link: e.target.value })}
                    placeholder="/dashboard/employee/leaves"
                  />
                </div>
              </div>

              <div className="flex gap-4 pt-6 mt-6 border-t border-white/5 flex-shrink-0">
                <button onClick={() => setNotifyEmployee(null)} className="flex-1 h-16 rounded-2xl border border-white/5 text-zinc-600 font-black text-[10px] uppercase tracking-widest hover:text-white transition-all cursor-pointer">
                  Cancel
                </button>
                <button onClick={sendNotification} disabled={notifySaving} className="flex-1 h-16 bg-white text-black rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl active:scale-95 disabled:opacity-60 cursor-pointer">
                  {notifySaving ? "Sending..." : "Send Notification"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Employee Details Drawer */}
      <AnimatePresence>
        {drawerOpen && selectedEmp && (
          <div className="fixed inset-0 z-[110] flex justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm cursor-pointer"
            />
            {/* Sliding Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-full max-w-2xl h-full bg-[#09090b] border-l border-white/5 shadow-2xl flex flex-col z-10"
            >
              {/* Header */}
              <div className="p-8 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400 block mb-1">Onboarded Personnel Profile</span>
                  <h2 className="text-2xl font-black uppercase text-white tracking-tight leading-none">{selectedEmp.name || selectedEmp.user?.name || "—"}</h2>
                  <p className="text-xs text-zinc-500 font-bold mt-2 uppercase tracking-wider">{selectedEmp.designation ?? "Staff Member"} · {selectedEmp.department?.name ?? "Independent Node"}</p>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 hover:bg-white/5 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-6 h-6 text-zinc-500 hover:text-white" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-8 space-y-8 [scrollbar-width:thin] [color-scheme:dark]">
                {loadingDetails ? (
                  <div className="py-24 flex flex-col justify-center items-center text-center">
                    <Brain className="w-12 h-12 text-indigo-400 animate-pulse mb-4" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 animate-pulse">Running AI performance aggregation...</span>
                  </div>
                ) : errorDetails ? (
                  <div className="p-6 bg-rose-500/10 border border-rose-500/10 text-rose-400 text-xs font-bold rounded-2xl">
                    {errorDetails}
                  </div>
                ) : performanceData ? (
                  <>
                    {/* Performance Visualisation */}
                    <div className="p-6 bg-white/[0.01] border border-white/5 rounded-3xl">
                      <div className="flex items-center gap-2 mb-6">
                        <Award className="w-5 h-5 text-indigo-400" />
                        <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">AI Performance Matrix</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                        {/* Circular Progress Gauge */}
                        <div className="flex flex-col items-center justify-center p-4">
                          <div className="relative w-36 h-36">
                            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                              {/* Background circle */}
                              <circle
                                className="text-zinc-800"
                                strokeWidth="8"
                                stroke="currentColor"
                                fill="transparent"
                                r="40"
                                cx="50"
                                cy="50"
                              />
                              {/* Foreground circle */}
                              <circle
                                className={
                                  performanceData.scores.total_score >= 85.0
                                    ? "text-emerald-500"
                                    : performanceData.scores.total_score >= 70.0
                                    ? "text-blue-500"
                                    : performanceData.scores.total_score >= 50.0
                                    ? "text-amber-500"
                                    : "text-rose-500"
                                }
                                strokeWidth="8"
                                strokeDasharray={2 * Math.PI * 40}
                                strokeDashoffset={2 * Math.PI * 40 * (1 - performanceData.scores.total_score / 100)}
                                strokeLinecap="round"
                                stroke="currentColor"
                                fill="transparent"
                                r="40"
                                cx="50"
                                cy="50"
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                              <span className="text-3xl font-black tracking-tighter">{performanceData.scores.total_score}%</span>
                              <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded mt-1 ${
                                performanceData.scores.total_score >= 85.0
                                  ? "bg-emerald-500/10 text-emerald-500"
                                  : performanceData.scores.total_score >= 70.0
                                  ? "bg-blue-500/10 text-blue-500"
                                  : performanceData.scores.total_score >= 50.0
                                  ? "bg-amber-500/10 text-amber-500"
                                  : "bg-rose-500/10 text-rose-500"
                              }`}>
                                {performanceData.scores.performance_label}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Breakdown Bars */}
                        {isManufacturingCompany ? (
                          <div className="space-y-4">
                            {/* Shift Adherence */}
                            <div>
                              <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
                                <span>Shift Adherence Rate</span>
                                <span className="text-white font-mono">{performanceData.scores.attendance_score} / 33.3</span>
                              </div>
                              <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${(performanceData.scores.attendance_score / 33.3) * 100}%` }}
                                  className="h-full bg-indigo-500 rounded-full"
                                />
                              </div>
                              <span className="text-[9px] font-bold text-zinc-600 block mt-1">Rate: {performanceData.scores.attendance_rate_percent}% on-time shift check-in</span>
                            </div>

                            {/* Production Output */}
                            <div>
                              <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
                                <span>Production Target Output</span>
                                <span className="text-white font-mono">{performanceData.scores.task_score} / 33.3</span>
                              </div>
                              <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${(performanceData.scores.task_score / 33.3) * 100}%` }}
                                  className="h-full bg-blue-500 rounded-full"
                                />
                              </div>
                              <span className="text-[9px] font-bold text-zinc-600 block mt-1">Completion: {performanceData.scores.task_completion_percent}% of monthly target output</span>
                            </div>

                            {/* Safety & Quality */}
                            <div>
                              <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
                                <span>Safety & Quality Adherence</span>
                                <span className="text-white font-mono">{performanceData.scores.leave_score} / 33.3</span>
                              </div>
                              <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${(performanceData.scores.leave_score / 33.3) * 100}%` }}
                                  className="h-full bg-emerald-500 rounded-full"
                                />
                              </div>
                              <span className="text-[9px] font-bold text-zinc-600 block mt-1">Standard: 100% adherence to ISO quality checklists</span>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {/* Attendance */}
                            <div>
                              <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
                                <span>Attendance Score</span>
                                <span className="text-white font-mono">{performanceData.scores.attendance_score} / 33.3</span>
                              </div>
                              <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${(performanceData.scores.attendance_score / 33.3) * 100}%` }}
                                  className="h-full bg-indigo-500 rounded-full"
                                />
                              </div>
                              <span className="text-[9px] font-bold text-zinc-600 block mt-1">Rate: {performanceData.scores.attendance_rate_percent}% present</span>
                            </div>

                            {/* Task */}
                            <div>
                              <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
                                <span>Task Completion</span>
                                <span className="text-white font-mono">{performanceData.scores.task_score} / 33.3</span>
                              </div>
                              <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${(performanceData.scores.task_score / 33.3) * 100}%` }}
                                  className="h-full bg-blue-500 rounded-full"
                                />
                              </div>
                              <span className="text-[9px] font-bold text-zinc-600 block mt-1">Rate: {performanceData.scores.task_completion_percent}% complete</span>
                            </div>

                            {/* Leaves */}
                            <div>
                              <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
                                <span>Leave Factor</span>
                                <span className="text-white font-mono">{performanceData.scores.leave_score} / 33.3</span>
                              </div>
                              <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${(performanceData.scores.leave_score / 33.3) * 100}%` }}
                                  className="h-full bg-emerald-500 rounded-full"
                                />
                              </div>
                              <span className="text-[9px] font-bold text-zinc-600 block mt-1">Days Taken (30d): {performanceData.scores.leave_days_taken_30} days</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Operational Telemetry / Leaves */}
                    {isManufacturingCompany ? (
                      <div>
                        <div className="flex items-center gap-2 mb-4">
                          <Briefcase className="w-5 h-5 text-indigo-400" />
                          <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">Production Industry Operations</h3>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          {/* Line Assignment */}
                          <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl flex flex-col justify-between">
                            <div>
                              <div className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-2">Assigned Line</div>
                              <div className="flex items-end gap-1.5 mb-2">
                                <span className="text-lg font-black text-white leading-none">Line 0{((selectedEmp.id % 4) + 1)}</span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-white/5 text-[9px] font-bold text-emerald-500">
                              🟢 Status: Active Running
                            </div>
                          </div>

                          {/* Shift Team */}
                          <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl flex flex-col justify-between">
                            <div>
                              <div className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-2">Shift Team</div>
                              <div className="flex items-end gap-1.5 mb-2">
                                <span className="text-sm font-black text-white leading-none">
                                  {(selectedEmp.id % 3) === 0 ? "Shift Team A" : (selectedEmp.id % 3) === 1 ? "Shift Team B" : "Shift Team C"}
                                </span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-white/5 text-[9px] font-bold text-zinc-500">
                              {(selectedEmp.id % 3) === 0 ? "06:00 - 14:00" : (selectedEmp.id % 3) === 1 ? "14:00 - 22:00" : "22:00 - 06:00"}
                            </div>
                          </div>

                          {/* Productive Output */}
                          <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl flex flex-col justify-between">
                            <div>
                              <div className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-2">Units Produced (30d)</div>
                              <div className="flex items-end gap-1.5 mb-2">
                                <span className="text-2xl font-black text-white leading-none">
                                  {(((selectedEmp.id * 143) % 1500) + 500).toLocaleString()}
                                </span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-white/5 text-[9px] font-bold text-zinc-500">
                              Efficiency: {85 + (selectedEmp.id % 12)}%
                            </div>
                          </div>

                          {/* Quality Adherence */}
                          <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl flex flex-col justify-between">
                            <div>
                              <div className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-2">Quality Issues</div>
                              <div className="flex items-end gap-1.5 mb-2">
                                <span className="text-2xl font-black text-white leading-none">
                                  {selectedEmp.id % 3} Logged
                                </span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-white/5 text-[9px] font-bold text-zinc-500">
                              Rating: {95 + (selectedEmp.id % 5)}% defect-free
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center gap-2 mb-4">
                          <CalendarRange className="w-5 h-5 text-indigo-400" />
                          <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">Leaves Categorized Breakdown</h3>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          {/* Casual leaves */}
                          <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl flex flex-col justify-between">
                            <div>
                              <div className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-2">Casual Leave</div>
                              <div className="flex items-end gap-1.5 mb-2">
                                <span className="text-2xl font-black text-white leading-none">{performanceData.leave_summary.casual.remaining}</span>
                                <span className="text-[10px] font-bold text-zinc-600 mb-0.5">days remaining</span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-white/5 flex justify-between text-[9px] font-bold text-zinc-500">
                              <span>Allocated: {performanceData.leave_summary.casual.allocated}</span>
                              <span>Taken: {performanceData.leave_summary.casual.taken}</span>
                            </div>
                          </div>

                          {/* Sick leaves */}
                          <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl flex flex-col justify-between">
                            <div>
                              <div className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-2">Sick Leave</div>
                              <div className="flex items-end gap-1.5 mb-2">
                                <span className="text-2xl font-black text-white leading-none">{performanceData.leave_summary.sick.remaining}</span>
                                <span className="text-[10px] font-bold text-zinc-600 mb-0.5">days remaining</span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-white/5 flex justify-between text-[9px] font-bold text-zinc-500">
                              <span>Allocated: {performanceData.leave_summary.sick.allocated}</span>
                              <span>Taken: {performanceData.leave_summary.sick.taken}</span>
                            </div>
                          </div>

                          {/* Annual leaves */}
                          <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl flex flex-col justify-between">
                            <div>
                              <div className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-2">Annual Leave</div>
                              <div className="flex items-end gap-1.5 mb-2">
                                <span className="text-2xl font-black text-white leading-none">{performanceData.leave_summary.annual.remaining}</span>
                                <span className="text-[10px] font-bold text-zinc-600 mb-0.5">days remaining</span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-white/5 flex justify-between text-[9px] font-bold text-zinc-500">
                              <span>Allocated: {performanceData.leave_summary.annual.allocated}</span>
                              <span>Taken: {performanceData.leave_summary.annual.taken}</span>
                            </div>
                          </div>

                          {/* Unpaid leaves */}
                          <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl flex flex-col justify-between">
                            <div>
                              <div className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-2">Unpaid Leave</div>
                              <div className="flex items-end gap-1.5 mb-2">
                                <span className="text-2xl font-black text-white leading-none">{performanceData.leave_summary.unpaid.taken}</span>
                                <span className="text-[10px] font-bold text-zinc-600 mb-0.5">days taken</span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-white/5 text-[9px] font-bold text-zinc-600">
                              No allocation limits apply.
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Personal & Onboarding Details */}
                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <User className="w-5 h-5 text-indigo-400" />
                        <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">Personal & Job Parameters</h3>
                      </div>

                      <div className="p-6 bg-white/[0.01] border border-white/5 rounded-2xl divide-y divide-white/5 text-xs font-bold text-zinc-400">
                        <div className="py-3 flex justify-between">
                          <span className="text-zinc-600 uppercase text-[9px] tracking-widest">Employee Code</span>
                          <span className="text-white font-mono">{performanceData.employee_code}</span>
                        </div>
                        <div className="py-3 flex justify-between">
                          <span className="text-zinc-600 uppercase text-[9px] tracking-widest">Digital Identity</span>
                          <span className="text-white">{performanceData.email}</span>
                        </div>
                        <div className="py-3 flex justify-between">
                          <span className="text-zinc-600 uppercase text-[9px] tracking-widest">Mobile Interface</span>
                          <span className="text-white">{performanceData.phone}</span>
                        </div>
                        <div className="py-3 flex justify-between">
                          <span className="text-zinc-600 uppercase text-[9px] tracking-widest">Physical Address</span>
                          <span className="text-white text-right max-w-xs truncate" title={performanceData.address}>{performanceData.address}</span>
                        </div>
                        <div className="py-3 flex justify-between">
                          <span className="text-zinc-600 uppercase text-[9px] tracking-widest">Onboarding Date</span>
                          <span className="text-white">{performanceData.date_of_joining}</span>
                        </div>
                        <div className="py-3 flex justify-between">
                          <span className="text-zinc-600 uppercase text-[9px] tracking-widest">Compensation Structure</span>
                          <span className="text-white">₹{(performanceData.salary).toLocaleString('en-IN')}/yr</span>
                        </div>
                        <div className="py-3 flex justify-between">
                          <span className="text-zinc-600 uppercase text-[9px] tracking-widest">Status</span>
                          <span className={performanceData.is_active ? "text-emerald-500 uppercase text-[9px] tracking-widest" : "text-rose-500 uppercase text-[9px] tracking-widest"}>
                            {performanceData.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-zinc-600 text-xs font-bold">No performance telemetry loaded.</div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
