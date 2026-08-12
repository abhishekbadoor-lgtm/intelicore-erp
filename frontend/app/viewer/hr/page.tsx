"use client";

import { useEffect, useState } from "react";
import * as hrApi from "@/lib/hrApi";

export default function ViewerHRPage() {
  const [employees, setEmployees] = useState<hrApi.Employee[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEmps = async () => {
      try {
        const data = await hrApi.getEmployees();
        setEmployees(data);
      } catch (err) {
        console.error("Failed to load employees", err);
      } finally {
        setLoading(false);
      }
    };
    fetchEmps();
  }, []);

  return (
    <div style={{ padding: 40, background: "#050505", minHeight: "100vh", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <h1 style={{ fontSize: 28, fontWeight: 900, color: "#fff", margin: 0 }}>HR Overview</h1>
            <span style={{ padding: "2px 8px", background: "rgba(20,184,166,0.1)", color: "#14b8a6", borderRadius: 4, fontSize: 12, fontWeight: 600 }}>View Only</span>
          </div>
          <p style={{ color: "#64748b", margin: "6px 0 0 0" }}>Real-time personnel records list</p>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 48, textAlign: "center", color: "#52525b" }}>Loading HR Directory...</div>
      ) : (
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)" }}>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Code</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Name</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Designation</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Department</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: "48px", textAlign: "center", color: "#52525b" }}>No employees found.</td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontFamily: "monospace", color: "#14b8a6" }}>{emp.employee_code}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>{emp.name || emp.user?.name}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, color: "#e4e4e7" }}>{emp.designation || "—"}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, color: "#71717a" }}>{emp.department?.name || "Independent"}</td>
                    <td style={{ padding: "16px 24px" }}>
                      <span style={{ 
                        padding: "3px 8px", 
                        borderRadius: 12, 
                        fontSize: 10, 
                        fontWeight: 700, 
                        background: emp.is_active ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                        color: emp.is_active ? "#10b981" : "#ef4444"
                      }}>{emp.is_active ? "Active" : "Inactive"}</span>
                    </td>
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
