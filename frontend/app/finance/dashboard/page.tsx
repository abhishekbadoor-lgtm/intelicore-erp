"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { financeApi } from "@/lib/financeApi";
import api from "@/lib/api";
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from "recharts";
import { Banknote, Receipt, FileText, BarChart2 } from "lucide-react";

export default function FinanceDashboard() {
  const [payroll, setPayroll] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [reportsData, setReportsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("This Month");
  const [userRole, setUserRole] = useState("Finance User");

  useEffect(() => {
    const role = localStorage.getItem("role");
    if (role) {
      setUserRole(role === "Admin" ? "Company Admin" : role === "SuperAdmin" ? "Super Admin" : `${role} User`);
    }
  }, []);

  const getPeriodDates = (period: string) => {
    const today = new Date();
    let start = new Date(today.getFullYear(), today.getMonth(), 1);
    let end = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    if (period === "Last Month") {
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      end = new Date(today.getFullYear(), today.getMonth(), 0);
    } else if (period === "Last 3 Months") {
      start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    } else if (period === "Last 6 Months") {
      start = new Date(today.getFullYear(), today.getMonth() - 5, 1);
      end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    } else if (period === "This Year") {
      start = new Date(today.getFullYear(), 0, 1);
      end = new Date(today.getFullYear(), 11, 31);
    }

    const formatDate = (d: Date) => d.toISOString().split('T')[0];
    return { startDate: formatDate(start), endDate: formatDate(end) };
  };

  const [attendanceStatus, setAttendanceStatus] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchAttendance = async () => {
    try {
      const res = await api.get('/employee/dashboard-summary');
      const data = res.data;
      if (data && data.attendance_today) {
        setAttendanceStatus({
          checkedIn: true,
          checkInTime: new Date(data.attendance_today.check_in).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
          checkedOut: !!data.attendance_today.check_out,
          checkOutTime: data.attendance_today.check_out ? new Date(data.attendance_today.check_out).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }) : null,
        });
      } else {
        setAttendanceStatus({
          checkedIn: false,
          checkedOut: false,
        });
      }
    } catch (err) {
      console.error("Error loading attendance status", err);
    }
  };

  const handleCheckIn = async () => {
    setActionLoading(true);
    try {
      await api.post('/employee/check-in');
      await fetchAttendance();
    } catch (err: any) {
      console.error("Attendance Error:", err);
      const msg = err.response?.data?.detail || err.message || "Action failed";
      alert(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setActionLoading(true);
    try {
      await api.post('/employee/check-out');
      await fetchAttendance();
    } catch (err: any) {
      console.error("Attendance Error:", err);
      const msg = err.response?.data?.detail || err.message || "Check-out failed";
      alert(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setActionLoading(false);
    }
  };

  const fetchData = async (p: string) => {
    setLoading(true);
    const { startDate, endDate } = getPeriodDates(p);
    try {
      const [payRes, expRes, budRes, repRes] = await Promise.all([
        financeApi.getPayroll(startDate, endDate).catch(() => []),
        financeApi.getExpenses(startDate, endDate).catch(() => []),
        financeApi.getBudgets(startDate, endDate).catch(() => []),
        financeApi.getFinanceReports(startDate, endDate).catch(() => null)
      ]);
      setPayroll(payRes);
      setExpenses(expRes);
      setBudgets(budRes);
      setReportsData(repRes);
      await fetchAttendance();
    } catch (err) {
      console.error("Error loading dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(period);
  }, [period]);

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  // 1. Payroll stats
  const thisMonthPayroll = payroll.filter(p => p.month === currentMonth && p.year === currentYear);
  const payrollTotal = thisMonthPayroll.reduce((acc, p) => acc + p.net_salary, 0);
  const payrollCount = thisMonthPayroll.length;

  // 2. Expenses stats
  const thisMonthExpenses = expenses.filter(e => {
    if (!e.date) return false;
    const d = new Date(e.date);
    return d.getMonth() + 1 === currentMonth && d.getFullYear() === currentYear;
  });
  const expensesTotal = thisMonthExpenses.reduce((acc, e) => acc + e.amount, 0);
  const expensesCount = thisMonthExpenses.length;

  // 3. Budgets stats
  const totalBudgeted = budgets.reduce((acc, b) => acc + (b.amount || 0), 0);
  const totalSpent = budgets.reduce((acc, b) => acc + (b.spent_amount || 0), 0);
  const budgetUtilization = totalBudgeted > 0 ? (totalSpent / totalBudgeted) * 100 : 0;

  // 4. Invoices (Mocked or 0 for now as placeholder sub-page)
  const pendingInvoicesCount = 0;

  // 5. Recent Activity
  const activities: any[] = [];
  payroll.forEach(p => {
    activities.push({
      id: `payroll-${p.id}`,
      type: "Payroll",
      description: `Payroll processed for ${p.employee?.name || `Employee #${p.employee_id}`}`,
      amount: p.net_salary,
      date: p.generated_at ? new Date(p.generated_at).toLocaleDateString() : `${p.month}/${p.year}`,
      status: p.status === "Paid" ? "Completed" : "Pending",
    });
  });
  expenses.forEach(e => {
    activities.push({
      id: `expense-${e.id}`,
      type: "Expense",
      description: `${e.category}: ${e.title}`,
      amount: e.amount,
      date: e.date ? new Date(e.date).toLocaleDateString() : "—",
      status: e.status === "Approved" ? "Completed" : e.status === "Pending" ? "Pending" : "Rejected",
    });
  });
  const recentActivities = activities
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10);

  // 6. Chart Format
  const hasReports = reportsData && reportsData.months && reportsData.months.length > 0;
  
  const categoryChartData = hasReports ? reportsData.months.map((m: string, idx: number) => ({
    name: m,
    Travel: (reportsData.expenses_by_category["Travel"]?.[idx] || 0) / 100,
    Office: (reportsData.expenses_by_category["Office"]?.[idx] || 0) / 100,
    Marketing: (reportsData.expenses_by_category["Marketing"]?.[idx] || 0) / 100,
    Salary: (reportsData.expenses_by_category["Salary"]?.[idx] || 0) / 100,
    Other: (reportsData.expenses_by_category["Other"]?.[idx] || 0) / 100,
  })) : [];

  const trendChartData = hasReports ? reportsData.months.map((m: string, idx: number) => ({
    name: m,
    Payroll: (reportsData.payroll_data?.[idx] || 0) / 100,
    Expenses: (reportsData.expense_data?.[idx] || 0) / 100,
  })) : [];

  if (loading) {
    return (
      <div style={{ padding: 40 }}>
        {/* Header Skeleton */}
        <div style={{ marginBottom: 40, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ width: 250, height: 32, background: "rgba(255,255,255,0.05)", borderRadius: 8, marginBottom: 8 }} />
            <div style={{ width: 350, height: 16, background: "rgba(255,255,255,0.03)", borderRadius: 6 }} />
          </div>
          <div style={{ width: 150, height: 28, background: "rgba(255,255,255,0.04)", borderRadius: 14 }} />
        </div>

        {/* Cards Skeleton */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 24, marginBottom: 40 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ height: 140, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 20, padding: 24 }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: 40, background: "#050505", minHeight: "100vh", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      
      {/* Section 1: Page Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: "#fff", letterSpacing: "-1px", margin: 0 }}>Finance Dashboard</h1>
          <p style={{ color: "#71717a", fontSize: 15, margin: "6px 0 0 0", fontWeight: 400 }}>Manage your company's financial operations</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            style={{
              padding: "8px 12px",
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 8,
              color: "#fff",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              outline: "none"
            }}
          >
            <option value="This Month" style={{ background: "#050505", color: "#fff" }}>This Month</option>
            <option value="Last Month" style={{ background: "#050505", color: "#fff" }}>Last Month</option>
            <option value="Last 3 Months" style={{ background: "#050505", color: "#fff" }}>Last 3 Months</option>
            <option value="Last 6 Months" style={{ background: "#050505", color: "#fff" }}>Last 6 Months</option>
            <option value="This Year" style={{ background: "#050505", color: "#fff" }}>This Year</option>
          </select>
          <span style={{ fontSize: 14, color: "#71717a", fontWeight: 500 }}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
          <span style={{ padding: "6px 12px", background: "rgba(37,99,235,0.1)", color: "#3b82f6", borderRadius: 20, fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", border: "1px solid rgba(37,99,235,0.2)" }}>
            {userRole}
          </span>
        </div>
      </div>

      {/* Attendance Check-in Banner */}
      {attendanceStatus && (
        <div style={{
          background: "linear-gradient(135deg, rgba(99, 102, 241, 0.05) 0%, rgba(99, 102, 241, 0.02) 100%)",
          border: "1px solid rgba(99, 102, 241, 0.15)",
          borderRadius: 24,
          padding: "24px 32px",
          marginBottom: 32,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontSize: 24 }}>🕒</span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#fff", textTransform: "uppercase", letterSpacing: "1px" }}>Daily Attendance</div>
              <div style={{ fontSize: 13, color: "#71717a", marginTop: 4 }}>
                {attendanceStatus.checkedIn ? (
                  <>Checked in today at <strong style={{ color: "#fff" }}>{attendanceStatus.checkInTime}</strong>{attendanceStatus.checkedOut && <> · Checked out at <strong style={{ color: "#fff" }}>{attendanceStatus.checkOutTime}</strong></>}</>
                ) : (
                  "You have not checked in for today yet."
                )}
              </div>
            </div>
          </div>
          <div>
            {!attendanceStatus.checkedIn ? (
              <button
                onClick={handleCheckIn}
                disabled={actionLoading}
                style={{
                  padding: "10px 24px",
                  background: "#2563eb",
                  color: "#fff",
                  border: "none",
                  borderRadius: 14,
                  fontWeight: 800,
                  fontSize: 12,
                  textTransform: "uppercase",
                  letterSpacing: "1px",
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
                onMouseEnter={e => e.currentTarget.style.background = "#1d4ed8"}
                onMouseLeave={e => e.currentTarget.style.background = "#2563eb"}
              >
                {actionLoading ? "Checking In..." : "Check In"}
              </button>
            ) : !attendanceStatus.checkedOut ? (
              <button
                onClick={handleCheckOut}
                disabled={actionLoading}
                style={{
                  padding: "10px 24px",
                  background: "#ef4444",
                  color: "#fff",
                  border: "none",
                  borderRadius: 14,
                  fontWeight: 800,
                  fontSize: 12,
                  textTransform: "uppercase",
                  letterSpacing: "1px",
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
                onMouseEnter={e => e.currentTarget.style.background = "#dc2626"}
                onMouseLeave={e => e.currentTarget.style.background = "#ef4444"}
              >
                {actionLoading ? "Checking Out..." : "Check Out"}
              </button>
            ) : (
              <span style={{
                padding: "8px 16px",
                background: "rgba(16, 185, 129, 0.1)",
                color: "#10b981",
                border: "1px solid rgba(16, 185, 129, 0.2)",
                borderRadius: 20,
                fontSize: 11,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.5px"
              }}>
                Completed Today
              </span>
            )}
          </div>
        </div>
      )}

      {/* Section 2: Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 24, marginBottom: 40 }}>
        
        {/* Card 1: Total Payroll */}
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: "28px 24px", display: "flex", flexDirection: "column", gap: 12, borderTop: "4px solid #2563eb" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "#71717a", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>Total Payroll This Month</span>
            <span style={{ fontSize: 24 }}>💰</span>
          </div>
          <div>
            <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{formatCurrency(payrollTotal)}</div>
            <div style={{ fontSize: 12, color: "#52525b", marginTop: 4, fontWeight: 500 }}>{payrollCount} employees processed</div>
          </div>
        </div>

        {/* Card 2: Total Expenses */}
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: "28px 24px", display: "flex", flexDirection: "column", gap: 12, borderTop: "4px solid #d97706" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "#71717a", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>Total Expenses This Month</span>
            <span style={{ fontSize: 24 }}>🧾</span>
          </div>
          <div>
            <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{formatCurrency(expensesTotal)}</div>
            <div style={{ fontSize: 12, color: "#52525b", marginTop: 4, fontWeight: 500 }}>{expensesCount} expense records</div>
          </div>
        </div>

        {/* Card 3: Pending Invoices */}
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: "28px 24px", display: "flex", flexDirection: "column", gap: 12, borderTop: `4px solid ${pendingInvoicesCount > 0 ? '#d97706' : '#10b981'}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "#71717a", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>Pending Invoices</span>
            <span style={{ fontSize: 24 }}>📄</span>
          </div>
          <div>
            <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{pendingInvoicesCount}</div>
            <div style={{ fontSize: 12, color: pendingInvoicesCount > 0 ? "#f59e0b" : "#10b981", marginTop: 4, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>
              {pendingInvoicesCount > 0 ? "REQUIRES ATTENTION" : "All Clear"}
            </div>
          </div>
        </div>

        {/* Card 4: Budget Utilization */}
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: "28px 24px", display: "flex", flexDirection: "column", gap: 12, borderTop: "4px solid #10b981" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "#71717a", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>Budget Utilization</span>
            <span style={{ fontSize: 24 }}>📊</span>
          </div>
          <div>
            {budgets.length === 0 ? (
              <div>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#71717a" }}>Not Configured</div>
                <Link href="/finance/budget" style={{ fontSize: 12, color: "#818cf8", textDecoration: "none", marginTop: 6, display: "inline-block", fontWeight: 600 }}>
                  Set up Budget →
                </Link>
              </div>
            ) : (
              <>
                <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{budgetUtilization.toFixed(1)}%</div>
                {/* Progress Bar */}
                <div style={{ width: "100%", height: 6, background: "rgba(255,255,255,0.05)", borderRadius: 3, marginTop: 10, overflow: "hidden" }}>
                  <div style={{ 
                    height: "100%", 
                    width: `${Math.min(budgetUtilization, 100)}%`, 
                    background: budgetUtilization < 70 ? "#10b981" : budgetUtilization <= 90 ? "#f59e0b" : "#ef4444",
                    borderRadius: 3
                  }} />
                </div>
              </>
            )}
          </div>
        </div>

      </div>

      {/* Section 3: Quick Actions */}
      <div style={{ marginBottom: 48 }}>
        <div style={{ fontSize: 10, color: "#52525b", fontWeight: 900, letterSpacing: "2px", textTransform: "uppercase", marginBottom: 20 }}>Quick Actions</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 20 }}>
          <Link href="/finance/payroll" style={{ textDecoration: "none" }}>
            <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 20, padding: 24, textAlign: "center", cursor: "pointer", transition: "all 0.2s" }}
              onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.03)"; }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Banknote style={{ width: 28, height: 28, color: "#818cf8" }} /></div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>Generate Payroll</div>
            </div>
          </Link>
          <Link href="/finance/expenses" style={{ textDecoration: "none" }}>
            <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 20, padding: 24, textAlign: "center", cursor: "pointer", transition: "all 0.2s" }}
              onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.03)"; }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Receipt style={{ width: 28, height: 28, color: "#fb7185" }} /></div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>Add Expense</div>
            </div>
          </Link>
          <Link href="/finance/invoices" style={{ textDecoration: "none" }}>
            <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 20, padding: 24, textAlign: "center", cursor: "pointer", transition: "all 0.2s" }}
              onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.03)"; }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><FileText style={{ width: 28, height: 28, color: "#34d399" }} /></div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>Create Invoice</div>
            </div>
          </Link>
          <Link href="/finance/reports" style={{ textDecoration: "none" }}>
            <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 20, padding: 24, textAlign: "center", cursor: "pointer", transition: "all 0.2s" }}
              onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.03)"; }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><BarChart2 style={{ width: 28, height: 28, color: "#f59e0b" }} /></div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>View Reports</div>
            </div>
          </Link>
        </div>
      </div>

      {/* Section 4: Two Charts side by side */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(450px, 1fr))", gap: 32, marginBottom: 48 }}>
        
        {/* Left Chart: Category Expenses */}
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 24, padding: 24 }}>
          <h3 style={{ fontSize: 16, fontWeight: 800, color: "#fff", marginBottom: 20, margin: 0 }}>Monthly Expenses by Category</h3>
          <div style={{ width: "100%", height: 300 }}>
            {hasReports ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="#52525b" style={{ fontSize: 11 }} />
                  <YAxis stroke="#52525b" style={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "#09090b", borderColor: "rgba(255,255,255,0.1)", color: "#fff" }} />
                  <Legend />
                  <Bar dataKey="Salary" stackId="a" fill="#3b82f6" />
                  <Bar dataKey="Travel" stackId="a" fill="#10b981" />
                  <Bar dataKey="Office" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="Marketing" stackId="a" fill="#ec4899" />
                  <Bar dataKey="Other" stackId="a" fill="#6366f1" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#52525b", fontSize: 14 }}>
                No data yet
              </div>
            )}
          </div>
        </div>

        {/* Right Chart: Trend Chart */}
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 24, padding: 24 }}>
          <h3 style={{ fontSize: 16, fontWeight: 800, color: "#fff", marginBottom: 20, margin: 0 }}>Payroll vs Expenses Trend</h3>
          <div style={{ width: "100%", height: 300 }}>
            {hasReports ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="#52525b" style={{ fontSize: 11 }} />
                  <YAxis stroke="#52525b" style={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "#09090b", borderColor: "rgba(255,255,255,0.1)", color: "#fff" }} />
                  <Legend />
                  <Line type="monotone" dataKey="Payroll" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="Expenses" stroke="#d97706" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#52525b", fontSize: 14 }}>
                No data yet
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Section 5: Recent Activity Table */}
      <div>
        <h3 style={{ fontSize: 18, fontWeight: 800, color: "#fff", marginBottom: 20, margin: 0 }}>Recent Finance Activity</h3>
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)" }}>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Type</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Description</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Amount</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Date</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b", textAlign: "center" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentActivities.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: "48px", textAlign: "center", color: "#52525b", fontSize: 14 }}>
                    <div style={{ fontSize: 32, marginBottom: 12 }}>📭</div>
                    No recent activity
                  </td>
                </tr>
              ) : (
                recentActivities.map((act) => (
                  <tr key={act.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 800, color: act.type === "Payroll" ? "#3b82f6" : "#f59e0b" }}>{act.type}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, color: "#e4e4e7" }}>{act.description}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>{formatCurrency(act.amount)}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, color: "#71717a" }}>{act.date}</td>
                    <td style={{ padding: "16px 24px", textAlign: "center" }}>
                      <span style={{ 
                        padding: "4px 10px", 
                        borderRadius: 20, 
                        fontSize: 10, 
                        fontWeight: 800, 
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        background: act.status === "Completed" ? "rgba(16,185,129,0.1)" : act.status === "Pending" ? "rgba(245,158,11,0.1)" : "rgba(239,68,68,0.1)",
                        color: act.status === "Completed" ? "#10b981" : act.status === "Pending" ? "#f59e0b" : "#ef4444",
                        border: `1px solid ${act.status === "Completed" ? 'rgba(16,185,129,0.2)' : act.status === "Pending" ? 'rgba(245,158,11,0.2)' : 'rgba(239,68,68,0.2)'}`
                      }}>
                        {act.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
