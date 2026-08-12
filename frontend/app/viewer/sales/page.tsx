"use client";

import { useEffect, useState } from "react";
import { salesApi } from "@/lib/salesApi";

export default function ViewerSalesPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const data = await salesApi.getOrders();
        setOrders(data);
      } catch (err) {
        console.error("Failed to load orders", err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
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
            <h1 style={{ fontSize: 28, fontWeight: 900, color: "#fff", margin: 0 }}>Sales Overview</h1>
            <span style={{ padding: "2px 8px", background: "rgba(20,184,166,0.1)", color: "#14b8a6", borderRadius: 4, fontSize: 12, fontWeight: 600 }}>View Only</span>
          </div>
          <p style={{ color: "#64748b", margin: "6px 0 0 0" }}>Read-only history of client orders</p>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 48, textAlign: "center", color: "#52525b" }}>Loading sales orders...</div>
      ) : (
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)" }}>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Order ID</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Customer</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Total Amount</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Order Status</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Payment Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: "48px", textAlign: "center", color: "#52525b" }}>No orders found.</td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontFamily: "monospace", color: "#14b8a6" }}>ORD-{o.id.toString().padStart(4, "0")}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>{o.customer?.name || `Customer #${o.customer_id}`}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>{formatCurrency(o.total_amount)}</td>
                    <td style={{ padding: "16px 24px" }}>
                      <span style={{ 
                        padding: "3px 8px", 
                        borderRadius: 12, 
                        fontSize: 10, 
                        fontWeight: 700, 
                        background: o.status === "delivered" ? "rgba(16,185,129,0.1)" : "rgba(245,158,11,0.1)",
                        color: o.status === "delivered" ? "#10b981" : "#f59e0b"
                      }}>{o.status}</span>
                    </td>
                    <td style={{ padding: "16px 24px" }}>
                      <span style={{ 
                        padding: "3px 8px", 
                        borderRadius: 12, 
                        fontSize: 10, 
                        fontWeight: 700, 
                        background: o.payment_status === "paid" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                        color: o.payment_status === "paid" ? "#10b981" : "#ef4444"
                      }}>{o.payment_status}</span>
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
