"use client";

import { useEffect, useState } from "react";
import { inventoryApi, Product } from "@/lib/inventoryApi";

export default function ViewerInventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const data = await inventoryApi.getProducts();
        setProducts(data);
      } catch (err) {
        console.error("Failed to load inventory products", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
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
            <h1 style={{ fontSize: 28, fontWeight: 900, color: "#fff", margin: 0 }}>Inventory Overview</h1>
            <span style={{ padding: "2px 8px", background: "rgba(20,184,166,0.1)", color: "#14b8a6", borderRadius: 4, fontSize: 12, fontWeight: 600 }}>View Only</span>
          </div>
          <p style={{ color: "#64748b", margin: "6px 0 0 0" }}>Stock catalog and quantity tracking</p>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 48, textAlign: "center", color: "#52525b" }}>Loading stock inventory...</div>
      ) : (
        <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 24, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)" }}>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>SKU</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Product Name</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Price</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b" }}>Category</th>
                <th style={{ padding: "16px 24px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", color: "#52525b", textAlign: "right" }}>Stock Level</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: "48px", textAlign: "center", color: "#52525b" }}>No products found.</td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontFamily: "monospace", color: "#14b8a6" }}>{p.sku}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: "#fff" }}>
                      {p.name}
                      <div style={{ fontSize: 11, color: "#52525b", marginTop: 2 }}>{p.description || "No description"}</div>
                    </td>
                    <td style={{ padding: "16px 24px", fontSize: 13, color: "#e4e4e7" }}>{formatCurrency(p.price)}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, color: "#71717a" }}>{p.category || "General"}</td>
                    <td style={{ padding: "16px 24px", fontSize: 13, fontWeight: 700, color: p.stock_quantity <= 10 ? "#f87171" : "#fff", textAlign: "right" }}>
                      {p.stock_quantity} units
                      {p.stock_quantity <= 10 && <span style={{ display: "block", fontSize: 10, color: "#f87171", fontWeight: 500 }}>Low Stock Alert</span>}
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
