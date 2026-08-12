"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  getAttendance,
  getEmployees,
  getDepartments,
  Attendance,
  Employee,
  Department,
} from "@/lib/hrApi";
import Navbar from "@/components/Navbar";

const STATUS_COLORS: Record<string, { bg: string; text: string; glow: string }> = {
  Present:  { bg: "rgba(34,197,94,0.1)",  text: "#4ade80", glow: "rgba(34,197,94,0.3)" },
  Absent:   { bg: "rgba(239,68,68,0.1)",  text: "#f87171", glow: "rgba(239,68,68,0.3)" },
  "Half-Day": { bg: "rgba(234,179,8,0.1)",  text: "#facc15", glow: "rgba(234,179,8,0.3)" },
  Late:     { bg: "rgba(249,115,22,0.1)", text: "#fb923c", glow: "rgba(249,115,22,0.3)" },
};

const fmt = (dt?: string) => dt ? new Date(dt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }) : "—";
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function AttendancePage() {
  const [records, setRecords] = useState<Attendance[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [maxDate, setMaxDate] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [atts, emps, depts] = await Promise.all([
        getAttendance(),
        getEmployees(),
        getDepartments(),
      ]);
      setRecords(atts);
      setEmployees(emps);
      setDepartments(depts);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    setMaxDate(new Date().toLocaleDateString('sv-SE'));
    load();
  }, [load]);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      if (selectedDate && r.date !== selectedDate) return false;
      if (selectedDept === "all") return true;
      const emp = employees.find(e => e.id === r.employee_id);
      return emp?.department?.id === Number(selectedDept);
    });
  }, [records, employees, selectedDept, selectedDate]);

  const stats = useMemo(() => {
    return {
      total: filteredRecords.length,
      present: filteredRecords.filter(r => r.status === "Present").length,
      late: filteredRecords.filter(r => r.status === "Late").length,
      absent: filteredRecords.filter(r => r.status === "Absent").length,
    };
  }, [filteredRecords]);

  // Chart Data: Attendance over last 7 days
  const chartData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const count = records.filter(r => r.date === dateStr && r.status === "Present").length;
      days.push({ label: d.toLocaleDateString("en-US", { weekday: "short" }), value: count });
    }
    return days;
  }, [records]);

  return (
    <div style={{ background: "#050505", minHeight: "100vh", color: "#e2e8f0", fontFamily: "Outfit, sans-serif" }}>
      <Navbar name="Admin" />
      
      <div style={{ padding: "40px 60px" }}>
        {/* Header Section */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
          <div>
            <h1 style={{ fontSize: 32, fontWeight: 900, background: "linear-gradient(to right, #fff, #94a3b8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: "-1px" }}>Attendance Intelligence</h1>
            <p style={{ color: "#52525b", marginTop: 4, fontSize: 14 }}>Real-time workforce monitoring and analytics</p>
          </div>
          <div style={{ display: "flex", gap: 16 }}>
            <input 
              type="date" 
              value={selectedDate} 
              max={maxDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "10px 20px", color: "#fff", fontSize: 14, outline: "none", cursor: "pointer", colorScheme: "dark" }}
            />
            <select 
              value={selectedDept} 
              onChange={(e) => setSelectedDept(e.target.value)}
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "10px 20px", color: "#fff", fontSize: 14, outline: "none", cursor: "pointer", colorScheme: "dark" }}
            >
              <option value="all" style={{ background: "#050505", color: "#fff" }}>All Departments</option>
              {departments.map(d => <option key={d.id} value={d.id} style={{ background: "#050505", color: "#fff" }}>{d.name}</option>)}
            </select>
          </div>
        </div>

        {/* Stats Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 24, marginBottom: 40 }}>
          <StatCard label="Total Checked In" value={stats.total.toString()} icon="👥" color="#6366f1" />
          <StatCard label="Present" value={stats.present.toString()} icon="✅" color="#22c55e" />
          <StatCard label="Late Arrivals" value={stats.late.toString()} icon="⏰" color="#f59e0b" />
          <StatCard label="Absent" value={stats.absent.toString()} icon="❌" color="#ef4444" />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 24, marginBottom: 40 }}>
          {/* Main Table */}
          <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 24, padding: "32px", backdropFilter: "blur(20px)" }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 24, color: "#fff" }}>
              Attendance Log — {selectedDate ? fmtDate(selectedDate) : "Recent"}
            </h3>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ textAlign: "left", color: "#3f3f46", fontSize: 12, textTransform: "uppercase", letterSpacing: "1px" }}>
                  <th style={{ padding: "0 0 16px 0" }}>Employee</th>
                  <th style={{ padding: "0 0 16px 0" }}>Check In</th>
                  <th style={{ padding: "0 0 16px 0" }}>Check Out</th>
                  <th style={{ padding: "0 0 16px 0" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: "48px 0", textAlign: "center", color: "#52525b", fontSize: 14 }}>
                      No attendance records logged for this date.
                    </td>
                  </tr>
                ) : filteredRecords.map((r) => {
                  const c = STATUS_COLORS[r.status] || STATUS_COLORS.Present;
                  const emp = employees.find(e => e.id === r.employee_id);
                  return (
                    <tr key={r.id} style={{ borderTop: "1px solid rgba(255,255,255,0.03)", cursor: "pointer" }} onClick={() => setSelectedEmployee(emp || null)}>
                      <td style={{ padding: "16px 0" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ width: 32, height: 32, borderRadius: 10, background: "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>{emp?.name?.charAt(0)}</div>
                          <div>
                            <div style={{ fontWeight: 600, color: "#fff", fontSize: 14 }}>{emp?.name}</div>
                            <div style={{ fontSize: 11, color: "#52525b" }}>{emp?.department?.name}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "16px 0", fontSize: 14, color: "#a1a1aa" }}>{fmt(r.check_in)}</td>
                      <td style={{ padding: "16px 0", fontSize: 14, color: "#a1a1aa" }}>{fmt(r.check_out)}</td>
                      <td style={{ padding: "16px 0" }}>
                        <span style={{ padding: "4px 12px", borderRadius: 8, fontSize: 11, fontWeight: 800, background: c.bg, color: c.text, boxShadow: `0 0 10px ${c.glow}` }}>{r.status}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Graphical Interface */}
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 24, padding: "32px" }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 24, color: "#fff" }}>7-Day Trend</h3>
              <div style={{ height: 160, display: "flex", alignItems: "flex-end", gap: 16, padding: "0 8px" }}>
                {chartData.map((d, i) => (
                  <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                    <div style={{ width: "100%", background: "linear-gradient(to top, #2563eb, #6366f1)", height: `${(d.value / Math.max(...chartData.map(x => x.value || 1))) * 100}%`, borderRadius: "6px 6px 0 0", minHeight: 4, transition: "height 1s ease-out" }} />
                    <span style={{ fontSize: 10, color: "#52525b", fontWeight: 700 }}>{d.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Individual Analysis Placeholder */}
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 24, padding: "32px", flex: 1 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 24, color: "#fff" }}>Individual Analysis</h3>
              {selectedEmployee ? (
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 24 }}>
                    <div style={{ width: 48, height: 48, borderRadius: 16, background: "linear-gradient(to tr, #2563eb, #6366f1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>{selectedEmployee.name?.charAt(0)}</div>
                    <div>
                      <div style={{ fontWeight: 800, color: "#fff" }}>{selectedEmployee.name}</div>
                      <div style={{ fontSize: 12, color: "#52525b" }}>{selectedEmployee.designation}</div>
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div style={{ background: "rgba(255,255,255,0.03)", padding: 16, borderRadius: 16 }}>
                      <div style={{ fontSize: 10, color: "#52525b", fontWeight: 800, textTransform: "uppercase" }}>Monthly Avg</div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: "#fff", marginTop: 4 }}>94%</div>
                    </div>
                    <div style={{ background: "rgba(255,255,255,0.03)", padding: 16, borderRadius: 16 }}>
                      <div style={{ fontSize: 10, color: "#52525b", fontWeight: 800, textTransform: "uppercase" }}>Late Marks</div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: "#f59e0b", marginTop: 4 }}>2</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#3f3f46", fontSize: 14, textAlign: "center" }}>
                  Select an employee from the table to view detailed analysis
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: string; icon: string; color: string }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 24, padding: "28px", display: "flex", alignItems: "center", gap: 20 }}>
      <div style={{ width: 56, height: 56, borderRadius: 20, background: `${color}10`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>{icon}</div>
      <div>
        <div style={{ fontSize: 24, fontWeight: 900, color: "#fff" }}>{value}</div>
        <div style={{ fontSize: 12, color: "#52525b", fontWeight: 700, marginTop: 2 }}>{label}</div>
      </div>
    </div>
  );
}
