"use client";

import { useEffect, useState } from "react";
import { financeApi } from "@/lib/financeApi";

export default function ViewerReportsPage() {
  const [reportsData, setReportsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const data = await financeApi.getFinanceReports();
        setReportsData(data);
      } catch (err) {
        console.error("Failed to load reports summary", err);
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, []);

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  const hasData = reportsData && reportsData.summary_table && reportsData.summary_table.length > 0;

  return (
    <div style={{ padding: 40, background: "#050505", minHeight: "100vh", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <h1 style={{ fontSize: 28, fontWeight: 900, color: "#fff", margin: 0 }}>All Reports</h1>
            <span style={{ padding: "2px 8px", background: "rgba(20,184,166,0.1)", color: "#14b8a6", borderRadius: 4, fontSize: 12, fontWeight: 600 }}>View Only</span>
          </div>
          <p style={{ color: "#64748b", margin: "6px 0 0 0" }}>Consolidated reports analytics</p>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 48, textAlign: "center", color: "#52525b" }}>Loading reports analysis...</div>
      ) : (
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)" }}>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Month</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Payroll Outflow</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Expenses Outflow</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b", textAlign: "right" }}>Net Capital Flow</th>
              </tr>
            </thead>
            <tbody>
              {!hasData ? (
                <tr>
                  <td colSpan={4} style={{ padding: "48px", textAlign: "center", color: "#52525b" }}>No report logs recorded yet.</td>
                </tr>
              ) : (
                reportsData.summary_table.map((row: any, i: number) => (
                  <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>{row.month}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, color: "#e4e4e7" }}>{formatCurrency(row.payroll)}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, color: "#e4e4e7" }}>{formatCurrency(row.expenses)}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 800, color: row.net >= 0 ? "#10b981" : "#ef4444", textAlign: "right" }}>{formatCurrency(row.net)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}
