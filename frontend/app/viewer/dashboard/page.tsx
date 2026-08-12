"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import * as hrApi from "@/lib/hrApi";
import { financeApi } from "@/lib/financeApi";
import { salesApi } from "@/lib/salesApi";
import { inventoryApi } from "@/lib/inventoryApi";
import { projectApi } from "@/lib/projectApi";
import { manufacturingApi } from "@/lib/manufacturingApi";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

export default function ViewerDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    hr: { total: 0, active: 0 },
    finance: { payroll: 0, expenses: 0 },
    sales: { orders: 0, revenue: 0 },
    inventory: { products: 0, lowStock: 0 },
    projects: { active: 0, completed: 0 },
    manufacturing: { orders: 0, completed: 0 }
  });
  const [trendData, setTrendData] = useState<any[]>([]);

  useEffect(() => {
    const loadOverviewData = async () => {
      try {
        // Safe fetch with fallback
        const [
          employees,
          payroll,
          expenses,
          orders,
          products,
          alerts,
          projects,
          projectStats,
          mfgOrders
        ] = await Promise.all([
          hrApi.getEmployees().catch(() => []),
          financeApi.getPayroll().catch(() => []),
          financeApi.getExpenses().catch(() => []),
          salesApi.getOrders().catch(() => []),
          inventoryApi.getProducts().catch(() => []),
          inventoryApi.getAlerts().catch(() => []),
          projectApi.getProjects().catch(() => []),
          projectApi.getStats().catch(() => null),
          manufacturingApi.getProductionOrders().catch(() => [])
        ]);

        const totalEmployees = employees.length;
        const activeEmployees = employees.filter((e: any) => e.is_active).length;

        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();

        const mfgCompleted = mfgOrders.filter((o: any) => o.status === 'completed').length;

        // Sum net salary for current month
        const thisMonthPayroll = payroll.filter((p: any) => p.month === currentMonth && p.year === currentYear);
        const payrollSum = thisMonthPayroll.reduce((acc: number, p: any) => acc + p.net_salary, 0);

        // Sum expenses for current month
        const thisMonthExpenses = expenses.filter((e: any) => {
          if (!e.date) return false;
          const d = new Date(e.date);
          return d.getMonth() + 1 === currentMonth && d.getFullYear() === currentYear;
        });
        const expensesSum = thisMonthExpenses.reduce((acc: number, e: any) => acc + e.amount, 0);

        // Sales Revenue
        const revenueSum = orders.reduce((acc: number, o: any) => acc + (o.total_amount || 0), 0);

        setStats({
          hr: { total: totalEmployees, active: activeEmployees },
          finance: { payroll: payrollSum, expenses: expensesSum },
          sales: { orders: orders.length, revenue: revenueSum },
          inventory: { products: products.length, lowStock: alerts.length },
          projects: { 
            active: projects.filter((p: any) => p.status === 'Active').length,
            completed: projectStats?.completed_tasks_count || 0
          },
          manufacturing: { orders: mfgOrders.length, completed: mfgCompleted }
        });

        // Populate Mock Trend Data for headcount & revenue vs expenses
        const months = ["Dec", "Jan", "Feb", "Mar", "Apr", "May"];
        const formattedTrend = months.map((m, idx) => ({
          name: m,
          Employees: Math.max(2, totalEmployees - (5 - idx)),
          Revenue: Math.max(0, (revenueSum / 100) * (0.5 + idx * 0.1)),
          Expenses: Math.max(0, ((payrollSum + expensesSum) / 100) * (0.6 + idx * 0.05))
        }));
        setTrendData(formattedTrend);

      } catch (err) {
        console.error("Failed to load overview data", err);
      } finally {
        setLoading(false);
      }
    };
    loadOverviewData();
  }, []);

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  if (loading) {
    return (
      <div style={{ padding: 40 }}>
        <div style={{ width: 250, height: 32, background: "rgba(255,255,255,0.05)", borderRadius: 8, marginBottom: 8 }} />
        <div style={{ width: "100%", height: 40, background: "rgba(255,255,255,0.02)", borderRadius: 8, marginBottom: 32 }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={{ height: 160, background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 20 }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: 40, background: "#050505", minHeight: "100vh", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      
      {/* Page Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 32, fontWeight: 900, color: "#fff", letterSpacing: "-1px", margin: 0 }}>Company Overview</h1>
        <p style={{ color: "#71717a", fontSize: 15, margin: "6px 0 0 0", fontWeight: 400 }}>Read-only view across all departments</p>
      </div>

      {/* Persistent Disclaimer Banner */}
      <div style={{ 
        display: "flex", 
        alignItems: "center", 
        gap: 12, 
        background: "rgba(37,99,235,0.08)", 
        border: "1px solid rgba(37,99,235,0.15)", 
        borderRadius: 16, 
        padding: "12px 20px", 
        marginBottom: 40, 
        color: "#93c5fd",
        fontSize: 13,
        fontWeight: 500
      }}>
        <span>👁️</span>
        <span>You are logged in as a <strong>Viewer</strong>. You can view all data but cannot make any changes.</span>
      </div>

      {/* Department Cards Grid (6 cards, 2 rows of 3) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24, marginBottom: 48 }}>
        
        {/* HR Card */}
        <Link href="/viewer/hr" style={{ textDecoration: "none" }}>
          <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: 32, cursor: "pointer", transition: "all 0.2s" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)"; }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <span style={{ fontSize: 12, color: "#52525b", fontWeight: 900, textTransform: "uppercase", letterSpacing: "1.5px" }}>HR Department</span>
              <span style={{ fontSize: 24 }}>👥</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{stats.hr.total} Employees</div>
              <div style={{ fontSize: 13, color: "#71717a" }}>{stats.hr.active} active in system</div>
            </div>
          </div>
        </Link>

        {/* Finance Card */}
        <Link href="/viewer/finance" style={{ textDecoration: "none" }}>
          <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: 32, cursor: "pointer", transition: "all 0.2s" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)"; }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <span style={{ fontSize: 12, color: "#52525b", fontWeight: 900, textTransform: "uppercase", letterSpacing: "1.5px" }}>Finance Department</span>
              <span style={{ fontSize: 24 }}>💰</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{formatCurrency(stats.finance.payroll)}</div>
              <div style={{ fontSize: 13, color: "#71717a" }}>Expenses: {formatCurrency(stats.finance.expenses)}</div>
            </div>
          </div>
        </Link>

        {/* Sales Card */}
        <Link href="/viewer/sales" style={{ textDecoration: "none" }}>
          <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: 32, cursor: "pointer", transition: "all 0.2s" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)"; }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <span style={{ fontSize: 12, color: "#52525b", fontWeight: 900, textTransform: "uppercase", letterSpacing: "1.5px" }}>Sales & CRM</span>
              <span style={{ fontSize: 24 }}>🛒</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{formatCurrency(stats.sales.revenue)}</div>
              <div style={{ fontSize: 13, color: "#71717a" }}>{stats.sales.orders} total sales orders</div>
            </div>
          </div>
        </Link>

        {/* Inventory Card */}
        <Link href="/viewer/inventory" style={{ textDecoration: "none" }}>
          <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: 32, cursor: "pointer", transition: "all 0.2s" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)"; }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <span style={{ fontSize: 12, color: "#52525b", fontWeight: 900, textTransform: "uppercase", letterSpacing: "1.5px" }}>Inventory Control</span>
              <span style={{ fontSize: 24 }}>📦</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{stats.inventory.products} Products</div>
              <div style={{ fontSize: 13, color: stats.inventory.lowStock > 0 ? "#f87171" : "#71717a", fontWeight: stats.inventory.lowStock > 0 ? 700 : 400 }}>{stats.inventory.lowStock} low-stock alerts</div>
            </div>
          </div>
        </Link>

        {/* Projects Card */}
        <Link href="/viewer/reports" style={{ textDecoration: "none" }}>
          <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: 32, cursor: "pointer", transition: "all 0.2s" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)"; }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <span style={{ fontSize: 12, color: "#52525b", fontWeight: 900, textTransform: "uppercase", letterSpacing: "1.5px" }}>Projects & Tasks</span>
              <span style={{ fontSize: 24 }}>🚀</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{stats.projects.active} Active Projects</div>
              <div style={{ fontSize: 13, color: "#71717a" }}>{stats.projects.completed} tasks completed YTD</div>
            </div>
          </div>
        </Link>

        {/* Manufacturing Card */}
        <Link href="/viewer/reports" style={{ textDecoration: "none" }}>
          <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, padding: 32, cursor: "pointer", transition: "all 0.2s" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.01)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)"; }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <span style={{ fontSize: 12, color: "#52525b", fontWeight: 900, textTransform: "uppercase", letterSpacing: "1.5px" }}>Manufacturing</span>
              <span style={{ fontSize: 24 }}>🏭</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>{stats.manufacturing.orders} Production Orders</div>
              <div style={{ fontSize: 13, color: "#71717a" }}>{stats.manufacturing.completed} batches completed</div>
            </div>
          </div>
        </Link>

      </div>

      {/* Charts Section (2 charts) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(450px, 1fr))", gap: 32 }}>
        
        {/* Left: Company headcount trend */}
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 24, padding: 24 }}>
          <h3 style={{ fontSize: 16, fontWeight: 800, color: "#fff", marginBottom: 20, margin: 0 }}>Company Headcount Trend</h3>
          <div style={{ width: "100%", height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#52525b" style={{ fontSize: 11 }} />
                <YAxis stroke="#52525b" style={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "#09090b", borderColor: "rgba(255,255,255,0.1)", color: "#fff" }} />
                <Legend />
                <Line type="monotone" dataKey="Employees" stroke="#14b8a6" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Revenue vs Expenses */}
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 24, padding: 24 }}>
          <h3 style={{ fontSize: 16, fontWeight: 800, color: "#fff", marginBottom: 20, margin: 0 }}>Revenue vs Expenses Trend</h3>
          <div style={{ width: "100%", height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#52525b" style={{ fontSize: 11 }} />
                <YAxis stroke="#52525b" style={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "#09090b", borderColor: "rgba(255,255,255,0.1)", color: "#fff" }} />
                <Legend />
                <Line type="monotone" dataKey="Revenue" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="Expenses" stroke="#ef4444" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
}
