"use client";

import { useEffect, useState } from "react";
import { financeApi } from "@/lib/financeApi";
import { 
  Plus, 
  Search, 
  RefreshCw, 
  Edit3, 
  Trash2, 
  Mail, 
  Phone, 
  Building, 
  CreditCard,
  MapPin,
  CheckCircle2,
  AlertCircle
} from "lucide-react";

export default function VendorMasterPage() {
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingVendor, setEditingVendor] = useState<any | null>(null);

  // Form State
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    vendor_code: "",
    gstin: "",
    bank_name: "",
    bank_account_no: "",
    bank_ifsc: "",
    address: ""
  });

  useEffect(() => {
    loadVendors();
  }, []);

  const loadVendors = async (search?: string) => {
    setLoading(true);
    try {
      const data = await financeApi.getVendors(search);
      setVendors(data);
    } catch (error) {
      console.error("Failed to load vendors", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      loadVendors(searchQuery);
    }
  };

  const handlePullFromOdoo = async () => {
    setSyncing(true);
    try {
      const res = await financeApi.pullOdooVendors();
      alert(`Odoo sync completed! Pulled ${res.pulled} new vendors and updated ${res.updated} existing records successfully.`);
      loadVendors();
    } catch (error: any) {
      alert(error.message || "Failed to pull vendors from Odoo.");
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditingVendor(null);
    setForm({
      name: "",
      email: "",
      phone: "",
      vendor_code: "",
      gstin: "",
      bank_name: "",
      bank_account_no: "",
      bank_ifsc: "",
      address: ""
    });
    setShowModal(true);
  };

  const handleOpenEditModal = (vendor: any) => {
    setEditingVendor(vendor);
    setForm({
      name: vendor.name || "",
      email: vendor.email || "",
      phone: vendor.phone || "",
      vendor_code: vendor.vendor_code || "",
      gstin: vendor.gstin || "",
      bank_name: vendor.bank_name || "",
      bank_account_no: vendor.bank_account_no || "",
      bank_ifsc: vendor.bank_ifsc || "",
      address: vendor.address || ""
    });
    setShowModal(true);
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) {
      alert("Vendor name is required");
      return;
    }
    setSubmitting(true);
    try {
      if (editingVendor) {
        await financeApi.updateVendor(editingVendor.id, form);
        alert("Vendor master profile updated successfully!");
      } else {
        await financeApi.createVendor(form);
        alert("New Vendor created in Vendor Master successfully!");
      }
      setShowModal(false);
      loadVendors();
    } catch (error: any) {
      alert(error.response?.data?.detail || error.message || "Failed to save vendor.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteVendor = async (id: number) => {
    if (confirm("Are you sure you want to remove this vendor from the database? Linked historical records will remain, but the master record will be archived.")) {
      try {
        await financeApi.deleteVendor(id);
        alert("Vendor removed successfully.");
        loadVendors();
      } catch (error: any) {
        alert(error.message || "Failed to delete vendor.");
      }
    }
  };

  const odooCount = vendors.filter(v => v.odoo_partner_id !== null).length;
  const localCount = vendors.filter(v => v.odoo_partner_id === null).length;

  if (loading && vendors.length === 0) {
    return (
      <div style={{ height: "80vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0f1117", color: "#64748b" }}>
        <div style={{ width: 40, height: 40, border: "4px solid #6366f1", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 1s linear infinite", marginBottom: 16 }}></div>
        <div style={{ fontSize: 14 }}>Loading Vendor Master ledger...</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ padding: 40, maxWidth: 1200, margin: "0 auto", fontFamily: "Inter, sans-serif" }}>
      
      {/* Header section */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px", margin: 0 }}>Vendor Master</h1>
          <p style={{ color: "#94a3b8", marginTop: 6, fontSize: 14 }}>Centralized register of verified suppliers, tax identities, and banking details</p>
        </div>
        
        <div style={{ display: "flex", gap: 12 }}>
          <button
            onClick={handlePullFromOdoo}
            disabled={syncing}
            style={{
              padding: "10px 20px", borderRadius: 8, background: "rgba(99,102,241,0.1)",
              border: "1px solid rgba(99,102,241,0.2)", color: "#818cf8", fontSize: 13, fontWeight: 700,
              cursor: syncing ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 8,
              transition: "all 0.2s"
            }}
          >
            <RefreshCw size={16} className={syncing ? "animate-spin" : ""} /> {syncing ? "Syncing..." : "Pull from Odoo"}
          </button>
          
          <button
            onClick={handleOpenAddModal}
            style={{
              padding: "10px 20px", borderRadius: 8, background: "#6366f1",
              border: "none", color: "#fff", fontSize: 13, fontWeight: 700,
              cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
              boxShadow: "0 4px 14px rgba(99,102,241,0.3)", transition: "all 0.2s"
            }}
          >
            <Plus size={16} /> Add Vendor
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24, marginBottom: 40 }}>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Total Registers</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginTop: 12 }}>{vendors.length}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Odoo Partners</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#10b981", marginTop: 12 }}>{odooCount}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Local Suppliers</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#6366f1", marginTop: 12 }}>{localCount}</div>
        </div>
      </div>

      {/* Search Bar */}
      <div style={{ display: "flex", gap: 12, marginBottom: 32 }}>
        <div style={{ flex: 1, position: "relative" }}>
          <Search size={16} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#64748b" }} />
          <input
            type="text"
            placeholder="Search by vendor name, code, or GSTIN (Press Enter to execute)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={handleSearchKeyPress}
            style={{ width: "100%", boxSizing: "border-box", background: "#111827", border: "1px solid #1f2937", borderRadius: 8, padding: "10px 12px 10px 36px", color: "white", fontSize: 13 }}
          />
        </div>
        <button
          onClick={() => loadVendors(searchQuery)}
          style={{
            padding: "10px 20px", borderRadius: 8, background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.05)", color: "#e2e8f0", fontSize: 13, fontWeight: 600,
            cursor: "pointer"
          }}
        >
          Search
        </button>
      </div>

      {/* Vendors Table */}
      <div style={{ background: "#111827", borderRadius: 16, border: "1px solid #1f2937", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead style={{ background: "#1f2937", color: "#94a3b8", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
            <tr>
              <th style={{ padding: "16px 20px" }}>Code / ID</th>
              <th style={{ padding: "16px 20px" }}>Name</th>
              <th style={{ padding: "16px 20px" }}>Tax GSTIN</th>
              <th style={{ padding: "16px 20px" }}>Bank details</th>
              <th style={{ padding: "16px 20px" }}>Contact details</th>
              <th style={{ padding: "16px 20px" }}>Source</th>
              <th style={{ padding: "16px 20px", textAlign: "center" }}>Actions</th>
            </tr>
          </thead>
          <tbody style={{ color: "#e2e8f0", fontSize: 13 }}>
            {vendors.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: "64px 24px", textAlign: "center", color: "#52525b" }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🤝</div>
                  <div style={{ fontWeight: 600, fontSize: 15, color: "#fff", marginBottom: 6 }}>No vendors found inside local master ledger</div>
                  <button onClick={handleOpenAddModal} style={{ background: "none", border: "none", color: "#818cf8", fontWeight: 700, cursor: "pointer", fontSize: 13 }}>Register a vendor</button>
                </td>
              </tr>
            ) : (
              vendors.map((v) => {
                const isOdoo = v.odoo_partner_id !== null;
                return (
                  <tr key={v.id} style={{ borderBottom: "1px solid #1f2937" }}>
                    <td style={{ padding: "16px 20px", fontWeight: 700, color: "#818cf8", fontFamily: "monospace" }}>
                      {v.vendor_code || `VEND-${String(v.id).padStart(4, '0')}`}
                    </td>
                    <td style={{ padding: "16px 20px" }}>
                      <div style={{ fontWeight: 600, color: "#fff" }}>{v.name}</div>
                      {v.address && <div style={{ fontSize: 11, color: "#64748b", marginTop: 2, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>📍 {v.address}</div>}
                    </td>
                    <td style={{ padding: "16px 20px", fontWeight: 600, fontFamily: "monospace" }}>
                      {v.gstin || "Not provided"}
                    </td>
                    <td style={{ padding: "16px 20px" }}>
                      {v.bank_name ? (
                        <div>
                          <div style={{ fontWeight: 600 }}>{v.bank_name}</div>
                          <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>A/C: {v.bank_account_no} · IFSC: {v.bank_ifsc}</div>
                        </div>
                      ) : (
                        <span style={{ color: "#52525b" }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: "16px 20px" }}>
                      {v.email && <div style={{ display: "flex", alignItems: "center", gap: 6 }}><Mail size={12} style={{ color: "#64748b" }} /> {v.email}</div>}
                      {v.phone && <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}><Phone size={12} style={{ color: "#64748b" }} /> {v.phone}</div>}
                      {!v.email && !v.phone && <span style={{ color: "#52525b" }}>No contact info</span>}
                    </td>
                    <td style={{ padding: "16px 20px" }}>
                      <span style={{
                        padding: "3px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700,
                        color: isOdoo ? "#10b981" : "#6366f1",
                        background: isOdoo ? "rgba(16,185,129,0.1)" : "rgba(99,102,241,0.1)",
                        border: `1px solid ${isOdoo ? "rgba(16,185,129,0.2)" : "rgba(99,102,241,0.2)"}`
                      }}>
                        {isOdoo ? "Odoo Synced" : "Local Registry"}
                      </span>
                    </td>
                    <td style={{ padding: "16px 20px", textAlign: "center" }}>
                      <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                        <button
                          onClick={() => handleOpenEditModal(v)}
                          style={{
                            padding: "4px 8px", borderRadius: 6, border: "none", background: "rgba(255,255,255,0.03)",
                            color: "#a1a1aa", cursor: "pointer", display: "flex", alignItems: "center", gap: 4
                          }}
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                        {!isOdoo && (
                          <button
                            onClick={() => handleDeleteVendor(v.id)}
                            style={{
                              padding: "4px 8px", borderRadius: 6, border: "none", background: "rgba(239,68,68,0.1)",
                              color: "#f87171", cursor: "pointer", display: "flex", alignItems: "center", gap: 4
                            }}
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 24, padding: 32, width: 550, maxWidth: "95%" }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", marginBottom: 24, margin: 0 }}>
              {editingVendor ? "Edit Vendor Master Record" : "Register Supplier in Vendor Master"}
            </h2>
            
            <form onSubmit={handleSaveVendor} style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Vendor Name *</label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                    placeholder="e.g. Acme Corporation"
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Vendor Code / ID</label>
                  <input
                    type="text"
                    value={form.vendor_code}
                    disabled={!!editingVendor}
                    onChange={(e) => setForm({ ...form, vendor_code: e.target.value })}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", opacity: editingVendor ? 0.5 : 1 }}
                    placeholder="Auto-generated if blank"
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Email Address</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                    placeholder="supplier@vendor.com"
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Phone Number</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                    placeholder="+91 XXXXX XXXXX"
                  />
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>GSTIN (Tax ID)</label>
                <input
                  type="text"
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                  style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", fontFamily: "monospace" }}
                  placeholder="e.g. 29GGGGG1314R9Z8"
                />
              </div>

              <div style={{ border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 16, background: "rgba(255,255,255,0.01)" }}>
                <div style={{ fontSize: 11, color: "#818cf8", fontWeight: 700, textTransform: "uppercase", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}><CreditCard size={14} /> Settlement Banking Information</div>
                
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.8fr 1fr", gap: 12 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <label style={{ fontSize: 10, color: "#64748b" }}>Bank Name</label>
                      <input
                        type="text"
                        value={form.bank_name}
                        onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                        style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 6, padding: "8px 10px", color: "#fff", fontSize: 12 }}
                        placeholder="HDFC Bank"
                      />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <label style={{ fontSize: 10, color: "#64748b" }}>Account Number</label>
                      <input
                        type="text"
                        value={form.bank_account_no}
                        onChange={(e) => setForm({ ...form, bank_account_no: e.target.value })}
                        style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 6, padding: "8px 10px", color: "#fff", fontSize: 12, fontFamily: "monospace" }}
                        placeholder="501002XXXXXXXX"
                      />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <label style={{ fontSize: 10, color: "#64748b" }}>IFSC Code</label>
                      <input
                        type="text"
                        value={form.bank_ifsc}
                        onChange={(e) => setForm({ ...form, bank_ifsc: e.target.value })}
                        style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 6, padding: "8px 10px", color: "#fff", fontSize: 12, fontFamily: "monospace" }}
                        placeholder="HDFC0000001"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Vendor Address</label>
                <textarea
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", height: 50, resize: "none" }}
                  placeholder="Billing / Operating Headquarters..."
                />
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "none", color: "#94a3b8", fontWeight: 600, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "#6366f1", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer", opacity: submitting ? 0.6 : 1 }}
                >
                  {submitting ? "Saving Supplier..." : "Save Vendor Master Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
