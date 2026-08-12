"use client";

import { useEffect, useState } from "react";
import { financeApi } from "@/lib/financeApi";
import { Plus, Search, Calendar, CreditCard, Check, X, Filter, AlertCircle, RefreshCw } from "lucide-react";

export default function VendorPaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    total_paid: 0,
    total_pending: 0,
    vendor_count: 0,
    payment_count: 0
  });
  
  const [loading, setLoading] = useState(true);
  const [odooConnected, setOdooConnected] = useState(false);
  
  // Filters State
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Add Payment Modal State
  const [showModal, setShowModal] = useState(false);
  const [vendors, setVendors] = useState<any[]>([]);
  const [selectedVendorInfo, setSelectedVendorInfo] = useState<any | null>(null);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  
  // Modal filter and search states
  const [modalVendorType, setModalVendorType] = useState<"all" | "odoo" | "local">("all");
  const [modalVendorSearch, setModalVendorSearch] = useState("");

  const [form, setForm] = useState({
    vendor_id: null as null | number,
    vendor_name: "",
    vendor_contact: "",
    vendor_email: "",
    payment_reference: "",
    amount: 0,
    currency: "INR",
    payment_date: new Date().toISOString().split("T")[0],
    payment_method: "bank_transfer",
    category: "Office",
    notes: ""
  });

  const loadVendorsList = async () => {
    try {
      const data = await financeApi.getVendors();
      setVendors(data);
    } catch (e) {
      console.error("Failed to load vendors list", e);
    }
  };

  useEffect(() => {
    checkOdooConnection();
    loadPayments();
    loadVendorsList();
  }, [statusFilter, categoryFilter, startDate, endDate]);

  const checkOdooConnection = async () => {
    try {
      const statusRes = await financeApi.getOdooSyncStatus();
      setOdooConnected(statusRes.odoo_connected);
    } catch (e) {
      setOdooConnected(false);
    }
  };

  const loadPayments = async () => {
    setLoading(true);
    try {
      const res = await financeApi.getVendorPayments({
        status: statusFilter,
        category: categoryFilter,
        start_date: startDate,
        end_date: endDate,
        search: searchQuery
      });
      setPayments(res.payments);
      setSummary(res.summary);
    } catch (error) {
      console.error("Failed to load vendor payments", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      loadPayments();
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.amount <= 0) {
      alert("Amount must be greater than zero");
      return;
    }
    try {
      await financeApi.createVendorPayment(form);
      setShowModal(false);
      loadPayments();
    } catch (error: any) {
      alert(error.message || "Failed to log vendor payment");
    }
  };

  const handleUpdateStatus = async (id: number, status: string) => {
    try {
      await financeApi.updateVendorPayment(id, { status });
      loadPayments();
    } catch (error: any) {
      alert(error.message || "Failed to update status");
    }
  };

  // Autocomplete Lookup
  const handleVendorNameChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setForm({ ...form, vendor_name: val });
    
    if (odooConnected && val.length >= 2) {
      try {
        const results = await financeApi.searchOdooVendors(val);
        setSuggestions(results);
        setShowSuggestions(results.length > 0);
      } catch (error) {
        setSuggestions([]);
      }
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSelectSuggestion = (vendor: any) => {
    setForm({
      ...form,
      vendor_name: vendor.name,
      vendor_contact: vendor.phone || "",
      vendor_email: vendor.email || ""
    });
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString("en-IN", { style: "currency", currency: "INR" });
  };

  const filteredModalVendors = vendors.filter(v => {
    if (modalVendorType === "odoo" && v.odoo_partner_id === null) return false;
    if (modalVendorType === "local" && v.odoo_partner_id !== null) return false;
    if (modalVendorSearch.trim()) {
      const q = modalVendorSearch.toLowerCase();
      return (
        v.name?.toLowerCase().includes(q) ||
        v.vendor_code?.toLowerCase().includes(q) ||
        (v.gstin && v.gstin.toLowerCase().includes(q))
      );
    }
    return true;
  });

  if (loading && payments.length === 0) {
    return (
      <div style={{ height: "80vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0f1117", color: "#64748b" }}>
        <div style={{ width: 40, height: 40, border: "4px solid #6366f1", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 1s linear infinite", marginBottom: 16 }}></div>
        <div style={{ fontSize: 14 }}>Loading Vendor Payments...</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ padding: 40, maxWidth: 1200, margin: "0 auto", fontFamily: "Inter, sans-serif" }}>
      
      {/* Page Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px", margin: 0 }}>Vendor Payments</h1>
          <p style={{ color: "#94a3b8", marginTop: 6, fontSize: 14 }}>Record and track all outgoing vendor payments and sync with Odoo ledger</p>
        </div>
        
        <button
          onClick={() => {
            setForm({
              vendor_id: null,
              vendor_name: "",
              vendor_contact: "",
              vendor_email: "",
              payment_reference: "",
              amount: 0,
              currency: "INR",
              payment_date: new Date().toISOString().split("T")[0],
              payment_method: "bank_transfer",
              category: "Office",
              notes: ""
            });
            setSelectedVendorInfo(null);
            setModalVendorType("all");
            setModalVendorSearch("");
            setShowModal(true);
          }}
          style={{
            padding: "10px 20px", borderRadius: 8, background: "#6366f1",
            border: "none", color: "#fff", fontSize: 13, fontWeight: 700,
            cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
            boxShadow: "0 4px 14px rgba(99,102,241,0.3)", transition: "all 0.2s"
          }}
        >
          <Plus size={16} /> Add Payment
        </button>
      </div>

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24, marginBottom: 40 }}>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Total Paid This Month</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#10b981", marginTop: 12 }}>{formatCurrency(summary.total_paid)}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Total Pending</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#fb7185", marginTop: 12 }}>{formatCurrency(summary.total_pending)}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Active Vendors</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#818cf8", marginTop: 12 }}>{summary.vendor_count}</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 32, background: "#111827", padding: 16, borderRadius: 16, border: "1px solid #1f2937" }}>
        
        {/* Search */}
        <div style={{ flex: 1, minWidth: 200, position: "relative" }}>
          <Search size={16} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#64748b" }} />
          <input
            type="text"
            placeholder="Search by vendor name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={handleSearchKeyPress}
            style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px 8px 36px", color: "white", fontSize: 13 }}
          />
        </div>

        {/* Status */}
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ background: "#0f172a", color: "white", border: "1px solid #334155", padding: "8px 12px", borderRadius: 8, fontSize: 13 }}>
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
        </select>

        {/* Category */}
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={{ background: "#0f172a", color: "white", border: "1px solid #334155", padding: "8px 12px", borderRadius: 8, fontSize: 13 }}>
          <option value="">All Categories</option>
          <option value="Office">Office</option>
          <option value="Travel">Travel</option>
          <option value="Marketing">Marketing</option>
          <option value="Supply">Supply</option>
          <option value="Other">Other</option>
        </select>

        {/* Dates */}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ background: "#0f172a", color: "white", border: "1px solid #334155", padding: "8px 12px", borderRadius: 8, fontSize: 13, colorScheme: "dark" }} />
          <span style={{ color: "#64748b" }}>to</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ background: "#0f172a", color: "white", border: "1px solid #334155", padding: "8px 12px", borderRadius: 8, fontSize: 13, colorScheme: "dark" }} />
        </div>

        <button
          onClick={loadPayments}
          style={{
            padding: "8px 16px", borderRadius: 8, background: "rgba(99,102,241,0.15)",
            border: "1px solid rgba(99,102,241,0.2)", color: "#818cf8", fontSize: 13,
            fontWeight: 700, cursor: "pointer"
          }}
        >
          Apply Filters
        </button>
      </div>

      {/* Vendor Payments Table */}
      <div style={{ background: "#111827", borderRadius: 16, border: "1px solid #1f2937", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead style={{ background: "#1f2937", color: "#94a3b8", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
            <tr>
              <th style={{ padding: "16px 20px" }}>Vendor</th>
              <th style={{ padding: "16px 20px" }}>Reference</th>
              <th style={{ padding: "16px 20px" }}>Amount</th>
              <th style={{ padding: "16px 20px" }}>Category</th>
              <th style={{ padding: "16px 20px" }}>Method</th>
              <th style={{ padding: "16px 20px" }}>Date</th>
              <th style={{ padding: "16px 20px" }}>Status</th>
              <th style={{ padding: "16px 20px", textAlign: "center" }}>Actions</th>
            </tr>
          </thead>
          <tbody style={{ color: "#e2e8f0", fontSize: 14 }}>
            {payments.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ padding: "64px 24px", textAlign: "center", color: "#52525b" }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>💳</div>
                  <div style={{ fontWeight: 600, fontSize: 15, color: "#fff", marginBottom: 6 }}>No vendor payments recorded yet</div>
                  <button onClick={() => setShowModal(true)} style={{ background: "none", border: "none", color: "#818cf8", fontWeight: 700, cursor: "pointer", fontSize: 13 }}>Record a payment</button>
                </td>
              </tr>
            ) : (
              payments.map((p) => {
                let badgeColor = "#94a3b8";
                let badgeBg = "rgba(148,163,184,0.15)";
                if (p.status === "completed") {
                  badgeColor = "#10b981";
                  badgeBg = "rgba(16,185,129,0.15)";
                } else if (p.status === "pending") {
                  badgeColor = "#f59e0b";
                  badgeBg = "rgba(245,158,11,0.15)";
                } else if (p.status === "failed") {
                  badgeColor = "#ef4444";
                  badgeBg = "rgba(239,68,68,0.15)";
                }
                
                return (
                  <tr key={p.id} style={{ borderBottom: "1px solid #1f2937" }}>
                    <td style={{ padding: "16px 20px" }}>
                      <div style={{ fontWeight: 600, color: "#fff" }}>{p.vendor_name}</div>
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{p.vendor_email || "No email."}</div>
                    </td>
                    <td style={{ padding: "16px 20px" }}>{p.payment_reference || "—"}</td>
                    <td style={{ padding: "16px 20px", fontWeight: 700 }}>{formatCurrency(p.amount)}</td>
                    <td style={{ padding: "16px 20px" }}>{p.category}</td>
                    <td style={{ padding: "16px 20px", textTransform: "capitalize" }}>{p.payment_method.replace("_", " ")}</td>
                    <td style={{ padding: "16px 20px" }}>{new Date(p.payment_date).toLocaleDateString()}</td>
                    <td style={{ padding: "16px 20px" }}>
                      <span style={{ padding: "4px 8px", borderRadius: 20, color: badgeColor, background: badgeBg, fontSize: 11, fontWeight: 700 }}>
                        {p.status}
                      </span>
                    </td>
                    <td style={{ padding: "16px 20px", textAlign: "center" }}>
                      {p.status === "pending" ? (
                        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                          <button
                            onClick={() => handleUpdateStatus(p.id, "completed")}
                            style={{
                              padding: "4px 8px", borderRadius: 6, border: "none", background: "rgba(16,185,129,0.2)",
                              color: "#10b981", fontSize: 11, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 4
                            }}
                          >
                            <Check size={12} /> Done
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(p.id, "cancelled")}
                            style={{
                              padding: "4px 8px", borderRadius: 6, border: "none", background: "rgba(239,68,68,0.2)",
                              color: "#f87171", fontSize: 11, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 4
                            }}
                          >
                            <X size={12} /> Cancel
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: "#52525b", fontSize: 12 }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add Payment Modal */}
      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 24, padding: 32, width: 500, maxWidth: "95%" }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", marginBottom: 24, margin: 0 }}>Record Vendor Payment</h2>
            
            <form onSubmit={handleSavePayment} style={{ display: "grid", gap: 16 }}>
              {/* Vendor Type Filter and Search */}
              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.8fr", gap: 12 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Vendor Origin</label>
                  <select
                    value={modalVendorType}
                    onChange={(e) => {
                      setModalVendorType(e.target.value as any);
                      // Reset selected vendor to prevent type mismatches
                      setForm({ ...form, vendor_id: null, vendor_name: "", vendor_contact: "", vendor_email: "" });
                      setSelectedVendorInfo(null);
                    }}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", outline: "none" }}
                  >
                    <option value="all">All Vendors</option>
                    <option value="odoo">Odoo Synced</option>
                    <option value="local">Local Registry</option>
                  </select>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Search Vendor</label>
                  <input
                    type="text"
                    placeholder="Type name, code or GSTIN..."
                    value={modalVendorSearch}
                    onChange={(e) => setModalVendorSearch(e.target.value)}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", outline: "none" }}
                  />
                </div>
              </div>

              {/* Vendor Master Selection */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Vendor Master Selection *</label>
                <select
                  required
                  value={form.vendor_id || ""}
                  onChange={(e) => {
                    const vId = e.target.value;
                    if (vId) {
                      const selected = filteredModalVendors.find(v => v.id === parseInt(vId));
                      if (selected) {
                        setForm({
                          ...form,
                          vendor_id: selected.id,
                          vendor_name: selected.name,
                          vendor_contact: selected.phone || "",
                          vendor_email: selected.email || ""
                        });
                        setSelectedVendorInfo(selected);
                      }
                    } else {
                      setForm({
                        ...form,
                        vendor_id: null,
                        vendor_name: "",
                        vendor_contact: "",
                        vendor_email: ""
                      });
                      setSelectedVendorInfo(null);
                    }
                  }}
                  style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", outline: "none" }}
                >
                  <option value="">
                    {filteredModalVendors.length === 0 ? "-- No matching vendors --" : `-- Select Vendor (${filteredModalVendors.length} found) --`}
                  </option>
                  {filteredModalVendors.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.vendor_code || `VEND-${v.id}`}) [{v.odoo_partner_id !== null ? "Odoo" : "Local"}]
                    </option>
                  ))}
                </select>
              </div>

              {/* Vendor Details Preview Panel */}
              {selectedVendorInfo && (
                <div style={{ 
                  background: "rgba(99,102,241,0.04)", 
                  border: "1px solid rgba(99,102,241,0.15)", 
                  borderRadius: 16, 
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8
                }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#818cf8", textTransform: "uppercase", letterSpacing: "0.5px" }}>Verified Vendor Master Data</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 16px", fontSize: 12, color: "#e2e8f0" }}>
                    <div>
                      <span style={{ color: "#64748b" }}>Code:</span> <span style={{ color: "#fff", fontWeight: 600 }}>{selectedVendorInfo.vendor_code}</span>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>GSTIN:</span> <span style={{ color: "#fff", fontWeight: 600, fontFamily: "monospace" }}>{selectedVendorInfo.gstin || "N/A"}</span>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Email:</span> <span style={{ color: "#fff" }}>{selectedVendorInfo.email || "N/A"}</span>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Phone:</span> <span style={{ color: "#fff" }}>{selectedVendorInfo.phone || "N/A"}</span>
                    </div>
                    <div style={{ gridColumn: "span 2" }}>
                      <span style={{ color: "#64748b" }}>Bank:</span> <span style={{ color: "#fff", fontWeight: 600 }}>{selectedVendorInfo.bank_name || "N/A"}</span>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>Account No:</span> <span style={{ color: "#fff", fontFamily: "monospace" }}>{selectedVendorInfo.bank_account_no || "N/A"}</span>
                    </div>
                    <div>
                      <span style={{ color: "#64748b" }}>IFSC Code:</span> <span style={{ color: "#fff", fontFamily: "monospace" }}>{selectedVendorInfo.bank_ifsc || "N/A"}</span>
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Reference Number</label>
                  <input
                    type="text"
                    value={form.payment_reference}
                    onChange={(e) => setForm({ ...form, payment_reference: e.target.value })}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                    placeholder="e.g. INV-1002"
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                  >
                    <option value="Office">Office</option>
                    <option value="Travel">Travel</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Supply">Supply</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Amount (INR) *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Date *</label>
                  <input
                    required
                    type="date"
                    value={form.payment_date}
                    onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", colorScheme: "dark" }}
                  />
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Payment Method *</label>
                <select
                  value={form.payment_method}
                  onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                  style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                >
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Notes</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  style={{ width: "100%", boxSizing: "border-box", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", height: 60, resize: "none" }}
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
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "#6366f1", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer" }}
                >
                  Log Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
