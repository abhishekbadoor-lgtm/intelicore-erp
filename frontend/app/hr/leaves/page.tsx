"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  getLeaves,
  applyLeave,
  reviewLeave,
  getEmployees,
  getHRSettings,
  updateHRSettings,
  getDepartments,
  LeaveRequest,
  Employee,
  Department,
} from "@/lib/hrApi";
import { Calendar, List, CalendarDays, ChevronLeft, ChevronRight, Check, X, Search, Info, Settings } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Pending:  { bg: "rgba(234,179,8,0.1)",  text: "#facc15", border: "rgba(234,179,8,0.2)" },
  Approved: { bg: "rgba(34,197,94,0.1)",  text: "#4ade80", border: "rgba(34,197,94,0.2)" },
  Rejected: { bg: "rgba(239,68,68,0.1)",  text: "#f87171", border: "rgba(239,68,68,0.2)" },
};

const LEAVE_TYPES = ["Casual", "Sick", "Annual", "Unpaid"];

const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const dayCount = (s: string, e: string) => Math.max(1, Math.ceil((new Date(e).getTime() - new Date(s).getTime()) / 86400000) + 1);

const EMPTY_FORM = { employee_id: "", leave_type: "Casual", start_date: "", end_date: "", reason: "" };

export default function LeavesPage() {
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedModalDept, setSelectedModalDept] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterEmp, setFilterEmp] = useState("");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Policy Settings States
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    leave_days_casual: 10,
    leave_days_sick: 10,
    leave_days_annual: 15,
    working_hours_required: 8,
    basic_pay: 30000,
  });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (filterEmp) params.employee_id = filterEmp;
      if (filterStatus) params.status = filterStatus;
      const [leavesData, emps, depts, settingsData] = await Promise.all([
        getLeaves(params as { employee_id?: number; status?: string }),
        getEmployees(),
        getDepartments(),
        getHRSettings().catch(() => null),
      ]);
      setLeaves(leavesData);
      setEmployees(emps);
      setDepartments(depts);
      if (settingsData) {
        setPolicyForm({
          leave_days_casual: settingsData.leave_days_casual,
          leave_days_sick: settingsData.leave_days_sick,
          leave_days_annual: settingsData.leave_days_annual,
          working_hours_required: settingsData.working_hours_required,
          basic_pay: settingsData.basic_pay ? settingsData.basic_pay / 100 : 30000,
        });
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [filterEmp, filterStatus]);

  useEffect(() => { load(); }, [load]);

  const handleModalDeptChange = (deptId: string) => {
    setSelectedModalDept(deptId);
    setForm(f => ({ ...f, employee_id: "" }));
  };

  const modalFilteredEmployees = useMemo(() => {
    if (!selectedModalDept) return employees;
    return employees.filter(e => e.department?.id === Number(selectedModalDept));
  }, [employees, selectedModalDept]);

  const empName = (id: number) => employees.find((e) => e.id === id)?.user?.name ?? `Emp #${id}`;

  const handleReview = async (leave: LeaveRequest, status: "Approved" | "Rejected") => {
    try {
      await reviewLeave(leave.id, status);
      load();
    } catch (e: unknown) { alert(e instanceof Error ? e.message : "Action failed"); }
  };

  const saveSettings = async () => {
    setSettingsSaving(true);
    setSettingsError("");
    try {
      await updateHRSettings({
        ...policyForm,
        basic_pay: policyForm.basic_pay * 100,
      });
      setShowSettingsModal(false);
      load();
    } catch (e: unknown) {
      setSettingsError(e instanceof Error ? e.message : "Failed to save settings");
    } finally {
      setSettingsSaving(false);
    }
  };

  const save = async () => {
    if (!form.employee_id) { setError("Select an employee"); return; }
    if (!form.start_date || !form.end_date) { setError("Both dates are required"); return; }
    if (form.end_date < form.start_date) { setError("End date must be after start date"); return; }
    setSaving(true); setError("");
    try {
      await applyLeave({
        employee_id: Number(form.employee_id),
        leave_type: form.leave_type,
        start_date: form.start_date,
        end_date: form.end_date,
        reason: form.reason || undefined,
      });
      setShowModal(false); load();
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Submit failed"); }
    finally { setSaving(false); }
  };

  // Calendar Logic
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(new Date(year, month, i));
    return days;
  }, [currentMonth]);

  const getDayLeaves = (date: Date | null) => {
    if (!date) return [];
    const dStr = date.toISOString().split('T')[0];
    return leaves.filter(l => dStr >= l.start_date && dStr <= l.end_date);
  };

  const pendingCount = leaves.filter((l) => l.status === "Pending").length;
  const approvedCount = leaves.filter((l) => l.status === "Approved").length;
  const rejectedCount = leaves.filter((l) => l.status === "Rejected").length;

  return (
    <div className="p-8 min-h-screen bg-[#020203] text-white">
      <div className="flex justify-between items-center mb-10">
        <div>
          <h1 className="text-3xl font-black tracking-tighter uppercase">Leave Management</h1>
          <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] mt-1">
            {leaves.length} Total Requests // {pendingCount} Pending Review
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="bg-white/5 p-1 rounded-2xl border border-white/5 flex">
            <button 
              onClick={() => setViewMode('table')}
              className={`p-2.5 rounded-xl transition-all ${viewMode === 'table' ? 'bg-white text-black shadow-lg' : 'text-zinc-500 hover:text-white'}`}
            >
              <List className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setViewMode('calendar')}
              className={`p-2.5 rounded-xl transition-all ${viewMode === 'calendar' ? 'bg-white text-black shadow-lg' : 'text-zinc-500 hover:text-white'}`}
            >
              <CalendarDays className="w-5 h-5" />
            </button>
          </div>
          <button 
            onClick={() => { setSettingsError(""); setShowSettingsModal(true); }}
            className="p-3.5 bg-white/5 text-zinc-400 rounded-2xl border border-white/5 hover:text-white hover:bg-white/10 transition-all shadow-xl active:scale-95"
            title="Configure Policies"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button 
            className="px-8 py-3.5 bg-white text-black rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl active:scale-95"
            onClick={() => { setForm(EMPTY_FORM); setSelectedModalDept(""); setError(""); setShowModal(true); }}
          >
            + Create Request
          </button>
        </div>
      </div>

      <div className="flex gap-4 mb-8">
        {[["Pending", pendingCount, "#facc15"], ["Approved", approvedCount, "#4ade80"], ["Rejected", rejectedCount, "#f87171"]].map(([label, count, color]) => (
          <div key={label as string} className="glass-premium flex-1 p-6 rounded-[2rem] border border-white/5">
            <div className="text-3xl font-black tracking-tighter" style={{ color: color as string }}>{count}</div>
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-600 mt-1">{label}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-4 mb-6">
        <select className="bg-white/5 border border-white/5 rounded-xl px-4 py-2.5 text-xs font-bold text-zinc-400 focus:outline-none focus:border-white/10" value={filterEmp} onChange={(e) => setFilterEmp(e.target.value)}>
          <option value="">All Employees</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.user?.name ?? e.employee_code}</option>)}
        </select>
        <select className="bg-white/5 border border-white/5 rounded-xl px-4 py-2.5 text-xs font-bold text-zinc-400 focus:outline-none focus:border-white/10" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="">All Status</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      <AnimatePresence mode="wait">
        {viewMode === 'table' ? (
          <motion.div 
            key="table"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass-premium rounded-[2.5rem] border border-white/5 overflow-hidden shadow-2xl"
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-white/[0.02] border-b border-white/5">
                  {["Employee", "Type", "Period", "Days", "Reason", "Status", "Actions"].map((h) => (
                    <th key={h} className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {leaves.length === 0 ? (
                  <tr><td colSpan={7} className="px-6 py-20 text-center text-zinc-600 font-black uppercase tracking-widest text-[9px]">Zero leave records detected.</td></tr>
                ) : (
                  leaves.map((leave) => {
                    const c = STATUS_COLORS[leave.status] ?? { bg: "rgba(255,255,255,0.05)", text: "#fff", border: "rgba(255,255,255,0.1)" };
                    const days = dayCount(leave.start_date, leave.end_date);
                    return (
                      <tr key={leave.id} className="hover:bg-white/[0.01] transition-colors group">
                        <td className="px-6 py-5 font-bold text-white tracking-tight">{empName(leave.employee_id)}</td>
                        <td className="px-6 py-5">
                          <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 rounded-md text-[9px] font-black uppercase tracking-widest border border-indigo-500/10">
                            {leave.leave_type}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-zinc-400 font-medium">
                          {fmtDate(leave.start_date)} <span className="text-zinc-700 mx-1">→</span> {fmtDate(leave.end_date)}
                        </td>
                        <td className="px-6 py-5 text-zinc-500 font-black">{days}D</td>
                        <td className="px-6 py-5 text-zinc-600 font-bold max-w-[150px] truncate uppercase tracking-tighter">{leave.reason ?? "—"}</td>
                        <td className="px-6 py-5">
                          <span className="px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border" style={{ background: c.bg, color: c.text, borderColor: c.border }}>
                            {leave.status}
                          </span>
                        </td>
                        <td className="px-6 py-5">
                          {leave.status === "Pending" ? (
                            <div className="flex gap-2">
                              <button onClick={() => handleReview(leave, "Approved")} className="p-2 bg-emerald-500/10 text-emerald-500 rounded-lg hover:bg-emerald-500/20 border border-emerald-500/10 transition-all"><Check className="w-4 h-4" /></button>
                              <button onClick={() => handleReview(leave, "Rejected")} className="p-2 bg-rose-500/10 text-rose-500 rounded-lg hover:bg-rose-500/20 border border-rose-500/10 transition-all"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <Info className="w-4 h-4 text-zinc-800" />
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </motion.div>
        ) : (
          <motion.div 
            key="calendar"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="flex items-center justify-between glass-premium p-6 rounded-[2rem] border border-white/5">
              <h2 className="text-xl font-black tracking-tighter uppercase">
                {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
              </h2>
              <div className="flex gap-2">
                <button 
                  onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))}
                  className="p-3 bg-white/5 rounded-xl hover:bg-white/10 transition-all border border-white/5"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))}
                  className="p-3 bg-white/5 rounded-xl hover:bg-white/10 transition-all border border-white/5"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-7 gap-3">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="text-center py-4 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-600">{day}</div>
              ))}
              {calendarDays.map((date, i) => {
                const dayLeaves = getDayLeaves(date);
                return (
                  <div 
                    key={i} 
                    className={`min-h-[140px] p-4 glass-premium rounded-3xl border border-white/5 flex flex-col gap-2 transition-all hover:border-white/20 ${!date ? 'opacity-0' : ''}`}
                  >
                    {date && (
                      <>
                        <span className="text-xs font-black text-zinc-600">{date.getDate()}</span>
                        <div className="flex flex-col gap-1.5 overflow-hidden">
                          {dayLeaves.map(l => (
                            <div 
                              key={l.id} 
                              className="text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md border truncate bg-indigo-500/10 text-indigo-400 border-indigo-500/10"
                              title={`${empName(l.employee_id)} - ${l.leave_type}`}
                            >
                              {empName(l.employee_id).split(' ')[0]}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-premium rounded-[3rem] border border-white/10 p-10 max-w-lg w-full"
            >
              <h2 className="text-3xl font-black tracking-tighter uppercase mb-8 text-white">Apply Leave</h2>
              {error && <div className="p-4 bg-rose-500/10 border border-rose-500/10 text-rose-400 text-[10px] font-black uppercase tracking-widest rounded-2xl mb-6">{error}</div>}

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Target Department</label>
                  <select className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-xs font-bold text-white focus:outline-none focus:border-white/20" value={selectedModalDept} onChange={(e) => handleModalDeptChange(e.target.value)}>
                    <option value="">— Select Department —</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Target Personnel</label>
                  <select className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-xs font-bold text-white focus:outline-none focus:border-white/20" value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
                    <option value="">— Select Employee —</option>
                    {modalFilteredEmployees.map((e) => <option key={e.id} value={e.id}>{e.user?.name ?? e.employee_code}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Protocol Type</label>
                    <select className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-xs font-bold text-white focus:outline-none focus:border-white/20" value={form.leave_type} onChange={(e) => setForm({ ...form, leave_type: e.target.value })}>
                      {LEAVE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Start Date</label>
                    <div className="relative group">
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 pointer-events-none" />
                      <input type="date" className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 text-xs font-bold text-white focus:outline-none focus:border-white/20 [color-scheme:dark]" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">End Date</label>
                    <div className="relative group">
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 pointer-events-none" />
                      <input type="date" className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 text-xs font-bold text-white focus:outline-none focus:border-white/20 [color-scheme:dark]" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Justification</label>
                  <textarea className="w-full h-24 bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-xs font-bold text-white focus:outline-none focus:border-white/20 resize-none" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Reasoning..." />
                </div>

                <div className="flex gap-4 pt-4">
                  <button onClick={() => setShowModal(false)} className="flex-1 h-14 rounded-2xl border border-white/5 text-zinc-600 font-black text-[10px] uppercase tracking-widest hover:text-white transition-all">Abort</button>
                  <button onClick={save} disabled={saving} className="flex-1 h-14 bg-white text-black rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl">{saving ? "Deploying..." : "Submit Request"}</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSettingsModal && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-premium rounded-[3rem] border border-white/10 p-10 max-w-lg w-full"
            >
              <h2 className="text-3xl font-black tracking-tighter uppercase mb-8 text-white">Policy Settings</h2>
              {settingsError && (
                <div className="p-4 bg-rose-500/10 border border-rose-500/10 text-rose-400 text-[10px] font-black uppercase tracking-widest rounded-2xl mb-6">
                  {settingsError}
                </div>
              )}

              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Casual Leave Days</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-xs font-bold text-white focus:outline-none focus:border-white/20" 
                      value={policyForm.leave_days_casual} 
                      onChange={(e) => setPolicyForm({ ...policyForm, leave_days_casual: Number(e.target.value) })} 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Sick Leave Days</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-xs font-bold text-white focus:outline-none focus:border-white/20" 
                      value={policyForm.leave_days_sick} 
                      onChange={(e) => setPolicyForm({ ...policyForm, leave_days_sick: Number(e.target.value) })} 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Annual Leave Days</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-xs font-bold text-white focus:outline-none focus:border-white/20" 
                      value={policyForm.leave_days_annual} 
                      onChange={(e) => setPolicyForm({ ...policyForm, leave_days_annual: Number(e.target.value) })} 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Req. Working Hours</label>
                    <input 
                      type="number" 
                      min="1"
                      max="24"
                      className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-xs font-bold text-white focus:outline-none focus:border-white/20" 
                      value={policyForm.working_hours_required} 
                      onChange={(e) => setPolicyForm({ ...policyForm, working_hours_required: Number(e.target.value) })} 
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Default Company Basic Salary Pay (INR / month)</label>
                  <input 
                    type="number" 
                    min="0"
                    className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-xs font-bold text-white focus:outline-none focus:border-white/20" 
                    value={policyForm.basic_pay} 
                    onChange={(e) => setPolicyForm({ ...policyForm, basic_pay: Number(e.target.value) })} 
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <button onClick={() => setShowSettingsModal(false)} className="flex-1 h-14 rounded-2xl border border-white/5 text-zinc-600 font-black text-[10px] uppercase tracking-widest hover:text-white transition-all">Abort</button>
                  <button onClick={saveSettings} disabled={settingsSaving} className="flex-1 h-14 bg-white text-black rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl">{settingsSaving ? "Saving..." : "Save Policies"}</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
