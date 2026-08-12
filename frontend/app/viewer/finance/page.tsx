"use client";

import { useEffect, useState } from "react";
import { financeApi } from "@/lib/financeApi";

export default function ViewerFinancePage() {
  const [payroll, setPayroll] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFinance = async () => {
      try {
        const [payRes, expRes] = await Promise.all([
          financeApi.getPayroll().catch(() => []),
          financeApi.getExpenses().catch(() => [])
        ]);
        setPayroll(payRes);
        setExpenses(expRes);
      } catch (err) {
        console.error("Failed to load finance overview", err);
      } finally {
        setLoading(false);
      }
    };
    fetchFinance();
  }, []);

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  return (
    <div style={{ padding: 40, background: "#050505", minHeight: "100vh", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <h1 style={{ fontSize: 28, fontWeight: 900, color: "#fff", margin: 0 }}>Finance Overview</h1>
            <span style={{ padding: "2px 8px", background: "rgba(20,184,166,0.1)", color: "#14b8a6", borderRadius: 4, fontSize: 12, fontWeight: 600 }}>View Only</span>
          </div>
          <p style={{ color: "#64748b", margin: "6px 0 0 0" }}>Financial outflow records and payroll metrics</p>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 48, textAlign: "center", color: "#52525b" }}>Loading financial data...</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          
          {/* Payroll Section */}
          <div>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#fff", marginBottom: 20, margin: 0 }}>Processed Payroll Records</h3>
            <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)" }}>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Employee</th>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Period</th>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Base Salary</th>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Net Salary</th>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payroll.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ padding: "48px", textAlign: "center", color: "#52525b" }}>No payroll records found.</td>
                    </tr>
                  ) : (
                    payroll.map((pay) => (
                      <tr key={pay.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                        <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>
                          {pay.employee?.user?.name || `Employee #${pay.employee_id}`}
                          <div style={{ fontSize: 11, color: "#52525b", marginTop: 2 }}>{pay.employee?.employee_code}</div>
                        </td>
                        <td style={{ padding: "16px 24px", fontSize: 13, color: "#e4e4e7" }}>{pay.month}/{pay.year}</td>
                        <td style={{ padding: "16px 24px", fontSize: 13, color: "#71717a" }}>{formatCurrency(pay.base_salary)}</td>
                        <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#14b8a6" }}>{formatCurrency(pay.net_salary)}</td>
                        <td style={{ padding: "16px 24px" }}>
                          <span style={{ 
                            padding: "3px 8px", 
                            borderRadius: 12, 
                            fontSize: 10, 
                            fontWeight: 700, 
                            background: "rgba(16,185,129,0.1)",
                            color: "#10b981"
                          }}>{pay.status}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Expenses Section */}
          <div>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#fff", marginBottom: 20, margin: 0 }}>Company Expenses</h3>
            <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)" }}>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Title</th>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Category</th>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Amount</th>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Date</th>
                    <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ padding: "48px", textAlign: "center", color: "#52525b" }}>No expense records found.</td>
                    </tr>
                  ) : (
                    expenses.map((exp) => (
                      <tr key={exp.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                        <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>{exp.title}</td>
                        <td style={{ padding: "16px 24px", fontSize: 13, color: "#e4e4e7" }}>{exp.category}</td>
                        <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>{formatCurrency(exp.amount)}</td>
                        <td style={{ padding: "16px 24px", fontSize: 13, color: "#71717a" }}>{exp.date}</td>
                        <td style={{ padding: "16px 24px" }}>
                          <span style={{ 
                            padding: "3px 8px", 
                            borderRadius: 12, 
                            fontSize: 10, 
                            fontWeight: 700, 
                            background: exp.status === "Approved" ? "rgba(16,185,129,0.1)" : exp.status === "Pending" ? "rgba(245,158,11,0.1)" : "rgba(239,68,68,0.1)",
                            color: exp.status === "Approved" ? "#10b981" : exp.status === "Pending" ? "#f59e0b" : "#ef4444"
                          }}>{exp.status}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
