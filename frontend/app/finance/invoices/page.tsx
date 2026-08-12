"use client";

import { useEffect, useState } from "react";
import { financeApi } from "@/lib/financeApi";
import { salesApi } from "@/lib/salesApi";
import { inventoryApi, Product } from "@/lib/inventoryApi";
import { 
  Plus, Search, Calendar, DollarSign, Check, X, Filter, FileText, 
  ArrowDownLeft, Info, Download, RefreshCw, ChevronDown, ChevronRight, 
  AlertCircle, ShoppingCart, ArrowRight, Eye, CheckCircle, Truck, ClipboardList
} from "lucide-react";

export default function InvoicesPage() {
  const [activeTab, setActiveTab] = useState<"invoices" | "receivables">("invoices");
  
  // Shared Setup Data
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingSetup, setLoadingSetup] = useState(true);

  // Invoices (Sales Orders) Tab State
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("");
  const [invoicePaymentStatusFilter, setInvoicePaymentStatusFilter] = useState("");
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<number | null>(null);
  const [syncingOdoo, setSyncingOdoo] = useState(false);

  // Receivables Tab State
  const [receivables, setReceivables] = useState<any[]>([]);
  const [receivablesSummary, setReceivablesSummary] = useState({
    outstanding: 0,
    overdue: 0,
    collected_this_month: 0
  });
  const [receivablesLoading, setReceivablesLoading] = useState(true);
  const [receivablesStatusFilter, setReceivablesStatusFilter] = useState("");

  // Create Direct Customer Invoice Modal State
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState<{
    customer_id: number | "";
    items: { product_id: number; quantity: number }[];
    payment_method: "cash" | "upi" | "invoice";
  }>({
    customer_id: "",
    items: [{ product_id: 0, quantity: 1 }],
    payment_method: "invoice"
  });

  // Invoice Payment Modal State
  const [showInvoicePaymentModal, setShowInvoicePaymentModal] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<any | null>(null);
  const [invoicePaymentForm, setInvoicePaymentForm] = useState({
    payment_method: "bank_transfer",
    notes: ""
  });

  // Record Payment Modal State (Receivables Tab)
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedReceivable, setSelectedReceivable] = useState<any | null>(null);
  const [paymentForm, setPaymentForm] = useState({
    amount_received: 0,
    payment_date: new Date().toISOString().split("T")[0],
    payment_method: "bank_transfer",
    notes: ""
  });

  // Add Receivable Modal State (Receivables Tab)
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    customer_name: "",
    invoice_amount: 0,
    due_date: new Date().toISOString().split("T")[0],
    invoice_id: "",
    notes: ""
  });

  useEffect(() => {
    loadSetupData();
  }, []);

  useEffect(() => {
    if (activeTab === "invoices") {
      loadInvoices();
    } else {
      loadReceivables();
    }
  }, [activeTab, invoiceStatusFilter, invoicePaymentStatusFilter, receivablesStatusFilter]);

  const loadSetupData = async () => {
    try {
      const [custData, prodData] = await Promise.all([
        salesApi.getCustomers().catch(() => []),
        inventoryApi.getProducts().catch(() => [])
      ]);
      setCustomers(custData);
      setProducts(prodData);
    } catch (error) {
      console.error("Failed to load customer/product directory metadata", error);
    } finally {
      setLoadingSetup(false);
    }
  };

  const loadInvoices = async () => {
    setInvoicesLoading(true);
    try {
      const data = await salesApi.getOrders();
      setInvoices(data);
    } catch (error) {
      console.error("Failed to load customer invoices", error);
    } finally {
      setInvoicesLoading(false);
    }
  };

  const loadReceivables = async () => {
    setReceivablesLoading(true);
    try {
      const res = await financeApi.getReceivables({ status: receivablesStatusFilter });
      setReceivables(res.receivables);
      setReceivablesSummary(res.summary);
    } catch (error) {
      console.error("Failed to load receivables", error);
    } finally {
      setReceivablesLoading(false);
    }
  };

  // Sync to Odoo Action
  const handleSyncOdoo = async () => {
    setSyncingOdoo(true);
    try {
      const res = await financeApi.syncInvoicesToOdoo();
      alert(res.message || "Customer Invoices successfully synced to Odoo ledger.");
      loadInvoices();
    } catch (error: any) {
      alert(error.message || "Odoo sync failed.");
    } finally {
      setSyncingOdoo(false);
    }
  };

  // Download Invoice PDF
  const handleDownloadInvoice = async (orderId: number) => {
    try {
      const blob = await salesApi.downloadInvoice(orderId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice_${orderId.toString().padStart(5, '0')}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      alert("Failed to download invoice PDF. Make sure server is active.");
    }
  };

  // Create direct invoice
  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceForm.customer_id) {
      alert("Please select a customer relationship");
      return;
    }
    if (invoiceForm.items.length === 0 || invoiceForm.items.some(i => i.product_id === 0 || i.quantity <= 0)) {
      alert("Cart items configured incorrectly");
      return;
    }

    // Live Stock validation
    for (const item of invoiceForm.items) {
      const prod = products.find(p => p.id === item.product_id);
      if (prod && item.quantity > prod.stock_quantity) {
        alert(`Insufficient stock for ${prod.name}. Live Available: ${prod.stock_quantity}`);
        return;
      }
    }

    try {
      const isPaid = invoiceForm.payment_method !== "invoice";
      const paymentStatus = isPaid ? "paid" : "unpaid";
      const orderStatus = isPaid ? "confirmed" : "pending";

      const order = await salesApi.createOrder({
        customer_id: Number(invoiceForm.customer_id),
        items: invoiceForm.items,
        status: orderStatus,
        payment_status: paymentStatus
      });

      // Automatically create matching Receivable Entry
      try {
        const customerName = customers.find(c => c.id === Number(invoiceForm.customer_id))?.name || "Direct Customer";
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 30); // 30-day default credit term

        await financeApi.createReceivable({
          customer_name: customerName,
          invoice_amount: order.total_amount / 100,
          due_date: dueDate.toISOString().split("T")[0],
          invoice_id: order.id,
          notes: `Auto-generated from Invoicing workspace. Payment Method: ${invoiceForm.payment_method.toUpperCase()}`,
          amount_received: isPaid ? order.total_amount / 100 : 0.0,
          payment_date: isPaid ? new Date().toISOString().split("T")[0] : null,
          payment_method: isPaid ? invoiceForm.payment_method : null,
          status: paymentStatus
        });
      } catch (err) {
        console.error("Auto receivable tracking register failed", err);
      }

      setShowInvoiceModal(false);
      loadInvoices();
      alert("Customer Invoice generated successfully & linked to Receivables ledger.");
    } catch (error: any) {
      alert(error.response?.data?.detail || "Failed to create invoice.");
    }
  };

  // Update order logistics status
  const handleUpdateStatus = async (orderId: number, nextStatus: string) => {
    try {
      await salesApi.updateOrderStatus(orderId, nextStatus);
      loadInvoices();
    } catch (error: any) {
      alert(error.message || "Logistics advancement check failed.");
    }
  };

  // Record manual invoice payment
  const handleRecordInvoicePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceForPayment) return;
    try {
      await salesApi.updateOrderPaymentStatus(
        selectedInvoiceForPayment.id, 
        "paid", 
        `Paid via: ${invoicePaymentForm.payment_method.toUpperCase()}. Notes: ${invoicePaymentForm.notes}`
      );

      // Create a paid receivable entry automatically if needed to match payment records
      try {
        const customerName = customers.find(c => c.id === selectedInvoiceForPayment.customer_id)?.name || "Direct Customer";
        await financeApi.createReceivable({
          customer_name: customerName,
          invoice_amount: selectedInvoiceForPayment.total_amount / 100,
          due_date: new Date().toISOString().split("T")[0],
          invoice_id: selectedInvoiceForPayment.id,
          notes: `Invoice payment confirmation. Note: ${invoicePaymentForm.notes || "None"}`,
          amount_received: selectedInvoiceForPayment.total_amount / 100,
          payment_date: new Date().toISOString().split("T")[0],
          payment_method: invoicePaymentForm.payment_method,
          status: "paid"
        });
      } catch (err) {
        console.error("Ledger balance update warning:", err);
      }

      setShowInvoicePaymentModal(false);
      loadInvoices();
      alert("Payment captured. Receivable entry successfully logged.");
    } catch (error: any) {
      alert(error.message || "Failed to update financial status.");
    }
  };

  // Direct Receivables Tab Actions
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReceivable) return;
    try {
      await financeApi.recordReceivablePayment(selectedReceivable.id, paymentForm);
      
      // Sync payment state to matching sales order if linked
      if (selectedReceivable.invoice_id) {
        try {
          await salesApi.updateOrderPaymentStatus(selectedReceivable.invoice_id, "paid", `Linked from Receivables payment record. Notes: ${paymentForm.notes}`);
        } catch (err) {
          console.error("Order payment sync failed", err);
        }
      }

      setShowPaymentModal(false);
      loadReceivables();
    } catch (error: any) {
      alert(error.message || "Failed to record payment");
    }
  };

  const handleAddReceivable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addForm.invoice_amount <= 0) {
      alert("Invoice amount must be greater than zero");
      return;
    }
    const payload = {
      ...addForm,
      invoice_id: addForm.invoice_id ? parseInt(addForm.invoice_id) : null
    };
    try {
      await financeApi.createReceivable(payload);
      setShowAddModal(false);
      loadReceivables();
    } catch (error: any) {
      alert(error.message || "Failed to record receivable invoice");
    }
  };

  // Add Item to creation cart
  const addCartItem = () => {
    setInvoiceForm({
      ...invoiceForm,
      items: [...invoiceForm.items, { product_id: 0, quantity: 1 }]
    });
  };

  // Remove Item from creation cart
  const removeCartItem = (index: number) => {
    setInvoiceForm({
      ...invoiceForm,
      items: invoiceForm.items.filter((_, i) => i !== index)
    });
  };

  // Update Item in creation cart
  const updateCartItem = (index: number, field: string, value: any) => {
    const updated = [...invoiceForm.items];
    updated[index] = { ...updated[index], [field]: parseInt(value) || 0 };
    setInvoiceForm({ ...invoiceForm, items: updated });
  };

  // Calculate Subtotal for Invoice Modal Cart
  const calculateCartSubtotal = () => {
    return invoiceForm.items.reduce((sum, item) => {
      const prod = products.find(p => p.id === item.product_id);
      return sum + (prod ? prod.price * item.quantity : 0);
    }, 0) / 100;
  };

  // Workflow guidance helper
  const getNextTaskDescription = (status: string, paymentStatus: string) => {
    const s = status.toLowerCase();
    const p = paymentStatus.toLowerCase();
    if (s === "pending") {
      return "Confirm this customer order/invoice to finalize billing. This will automatically deduct matching stock from inventory levels.";
    }
    if (s === "confirmed") {
      return "Billing is finalized. Dispatch the warehouse team to prepare, pick, and pack products for carrier shipment.";
    }
    if (s === "processing") {
      return "Pack slips are generated. Deliver package goods to carrier and mark status as 'Shipped' to initialize shipping tracking.";
    }
    if (s === "shipped") {
      return "Invoice items are in transit. Coordinate delivery with carrier and mark as 'Delivered' upon client signature verification.";
    }
    if (s === "delivered" && p !== "paid") {
      return "Order items delivered. Follow up with client regarding unpaid billing. Record cash/bank transfer collections to close invoice.";
    }
    if (s === "delivered" && p === "paid") {
      return "Invoice fully closed. Sync closed transaction entries to Odoo ledger database for tax reporting.";
    }
    if (s === "cancelled") {
      return "Invoice voided. Allocated product stocks have been fully restored to inventory control pools.";
    }
    return "Process order or record payments to continue workflow cycles.";
  };

  const getDependentTasks = (status: string, paymentStatus: string) => {
    const s = status.toLowerCase();
    const p = paymentStatus.toLowerCase();
    const tasks: string[] = [];

    if (s === "pending") {
      tasks.push("Inventory Stock Allocation (Deducts stock on confirmation)");
      tasks.push("Sales Analytics (Forecasts projected YTD contract revenue)");
    } else if (s === "confirmed" || s === "processing") {
      tasks.push("Warehouse Logistics (Generates pick slips & logistics tracking)");
      tasks.push("Receivables Tracking (Linked to client receivables account)");
    } else if (s === "shipped") {
      tasks.push("Fulfillment Timeline SLA tracking");
    }

    if (p !== "paid") {
      tasks.push("Receivables Ledger (Creates a tracking ledger entry)");
      tasks.push("Outstanding Liability metrics");
    } else {
      tasks.push("Collections Report (Updates monthly cash flow statistics)");
      tasks.push("Odoo ERP synchronization logs");
    }

    return tasks;
  };

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString("en-IN", { style: "currency", currency: "INR" });
  };

  // Client-Side Invoice Calculations for Tab Metrics
  const filteredInvoices = invoices.filter(inv => {
    if (invoiceStatusFilter && inv.status !== invoiceStatusFilter) return false;
    if (invoicePaymentStatusFilter && inv.payment_status !== invoicePaymentStatusFilter) return false;
    return true;
  });

  const totalInvoicedAmt = invoices.filter(i => i.status !== "cancelled").reduce((acc, curr) => acc + curr.total_amount, 0) / 100;
  const totalInvoicedPaid = invoices.filter(i => i.payment_status === "paid").reduce((acc, curr) => acc + curr.total_amount, 0) / 100;
  const totalInvoicedUnpaid = invoices.filter(i => i.status !== "cancelled" && i.payment_status !== "paid").reduce((acc, curr) => acc + curr.total_amount, 0) / 100;

  return (
    <div style={{ padding: 40, maxWidth: 1200, margin: "0 auto", fontFamily: "Inter, sans-serif" }}>
      
      {/* Page Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px", margin: 0 }}>Invoice & Receivables</h1>
          <p style={{ color: "#94a3b8", marginTop: 6, fontSize: 14 }}>Create customer invoices and track receivables payments</p>
        </div>
        
        <div style={{ display: "flex", gap: 12 }}>
          {activeTab === "invoices" && (
            <>
              <button
                onClick={handleSyncOdoo}
                disabled={syncingOdoo}
                style={{
                  padding: "10px 20px", borderRadius: 8, background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)", color: "#fff", fontSize: 13, fontWeight: 700,
                  cursor: "pointer", display: "flex", alignItems: "center", gap: 8, transition: "all 0.2s"
                }}
              >
                <RefreshCw size={14} className={syncingOdoo ? "animate-spin" : ""} />
                {syncingOdoo ? "Syncing..." : "Sync with Odoo"}
              </button>
              <button
                onClick={() => {
                  setInvoiceForm({
                    customer_id: "",
                    items: [{ product_id: 0, quantity: 1 }],
                    payment_method: "invoice"
                  });
                  setShowInvoiceModal(true);
                }}
                style={{
                  padding: "10px 20px", borderRadius: 8, background: "#6366f1",
                  border: "none", color: "#fff", fontSize: 13, fontWeight: 700,
                  cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
                  boxShadow: "0 4px 14px rgba(99,102,241,0.3)", transition: "all 0.2s"
                }}
              >
                <Plus size={16} /> Create Invoice
              </button>
            </>
          )}

          {activeTab === "receivables" && (
            <button
              onClick={() => {
                setAddForm({
                  customer_name: "",
                  invoice_amount: 0,
                  due_date: new Date().toISOString().split("T")[0],
                  invoice_id: "",
                  notes: ""
                });
                setShowAddModal(true);
              }}
              style={{
                padding: "10px 20px", borderRadius: 8, background: "#6366f1",
                border: "none", color: "#fff", fontSize: 13, fontWeight: 700,
                cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
                boxShadow: "0 4px 14px rgba(99,102,241,0.3)", transition: "all 0.2s"
              }}
            >
              <Plus size={16} /> Add Receivable
            </button>
          )}
        </div>
      </div>

      {/* Tab Selectors */}
      <div style={{ display: "flex", gap: 12, borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 16, marginBottom: 32 }}>
        <button
          onClick={() => setActiveTab("invoices")}
          style={{
            padding: "8px 16px", borderRadius: 8, border: "none",
            background: activeTab === "invoices" ? "rgba(99,102,241,0.15)" : "transparent",
            color: activeTab === "invoices" ? "#818cf8" : "#94a3b8",
            fontWeight: activeTab === "invoices" ? 700 : 500,
            fontSize: 14, cursor: "pointer", transition: "all 0.15s"
          }}
        >
          Customer Invoices
        </button>
        <button
          onClick={() => setActiveTab("receivables")}
          style={{
            padding: "8px 16px", borderRadius: 8, border: "none",
            background: activeTab === "receivables" ? "rgba(99,102,241,0.15)" : "transparent",
            color: activeTab === "receivables" ? "#818cf8" : "#94a3b8",
            fontWeight: activeTab === "receivables" ? 700 : 500,
            fontSize: 14, cursor: "pointer", transition: "all 0.15s"
          }}
        >
          Receivables Tracking
        </button>
      </div>

      {/* Tab 1 Content - Customer Invoices */}
      {activeTab === "invoices" && (
        <div>
          {/* Summary Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24, marginBottom: 40 }}>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Total Invoiced</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginTop: 12 }}>{formatCurrency(totalInvoicedAmt)}</div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Fully Paid Collections</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#10b981", marginTop: 12 }}>{formatCurrency(totalInvoicedPaid)}</div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Pending Collections</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fb7185", marginTop: 12 }}>{formatCurrency(totalInvoicedUnpaid)}</div>
            </div>
          </div>

          {/* Filters Bar */}
          <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ fontSize: 13, color: "#64748b", fontWeight: 700, textTransform: "uppercase", marginRight: 8 }}>Logistics Status:</div>
            {["", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].map((st) => (
              <button
                key={st}
                onClick={() => setInvoiceStatusFilter(st)}
                style={{
                  padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.05)", fontSize: 12, cursor: "pointer",
                  background: invoiceStatusFilter === st ? "rgba(99,102,241,0.15)" : "#0f172a",
                  color: invoiceStatusFilter === st ? "#818cf8" : "#94a3b8",
                  textTransform: "capitalize", fontWeight: invoiceStatusFilter === st ? 700 : 500
                }}
              >
                {st || "All Statuses"}
              </button>
            ))}
            
            <div style={{ width: "100%", height: 1, margin: "8px 0" }} />
            
            <div style={{ fontSize: 13, color: "#64748b", fontWeight: 700, textTransform: "uppercase", marginRight: 8 }}>Payment State:</div>
            {["", "unpaid", "partial", "paid", "refunded"].map((pay) => (
              <button
                key={pay}
                onClick={() => setInvoicePaymentStatusFilter(pay)}
                style={{
                  padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.05)", fontSize: 12, cursor: "pointer",
                  background: invoicePaymentStatusFilter === pay ? "rgba(99,102,241,0.15)" : "#0f172a",
                  color: invoicePaymentStatusFilter === pay ? "#818cf8" : "#94a3b8",
                  textTransform: "capitalize", fontWeight: invoicePaymentStatusFilter === pay ? 700 : 500
                }}
              >
                {pay || "All Payments"}
              </button>
            ))}
          </div>

          {/* Table */}
          <div style={{ background: "#111827", borderRadius: 16, border: "1px solid #1f2937", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead style={{ background: "#1f2937", color: "#94a3b8", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                <tr>
                  <th style={{ width: 40 }}></th>
                  <th style={{ padding: "16px 20px" }}>Invoice ID</th>
                  <th style={{ padding: "16px 20px" }}>Customer</th>
                  <th style={{ padding: "16px 20px" }}>Created Date</th>
                  <th style={{ padding: "16px 20px" }}>Grand Total</th>
                  <th style={{ padding: "16px 20px" }}>Order Status</th>
                  <th style={{ padding: "16px 20px" }}>Payment Status</th>
                  <th style={{ padding: "16px 20px", textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody style={{ color: "#e2e8f0", fontSize: 14 }}>
                {invoicesLoading ? (
                  <tr>
                    <td colSpan={8} style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
                      Loading invoices list...
                    </td>
                  </tr>
                ) : filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
                      No matching customer invoices found
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => {
                    const isExpanded = expandedInvoiceId === inv.id;
                    const cust = customers.find(c => c.id === inv.customer_id);
                    
                    let ordColor = "#94a3b8";
                    let ordBg = "rgba(148,163,184,0.1)";
                    if (inv.status === "delivered" || inv.status === "confirmed") {
                      ordColor = "#10b981";
                      ordBg = "rgba(16,185,129,0.1)";
                    } else if (inv.status === "processing" || inv.status === "shipped") {
                      ordColor = "#f59e0b";
                      ordBg = "rgba(245,158,11,0.1)";
                    } else if (inv.status === "cancelled") {
                      ordColor = "#ef4444";
                      ordBg = "rgba(239,68,68,0.1)";
                    }

                    let payColor = "#94a3b8";
                    let payBg = "rgba(148,163,184,0.1)";
                    if (inv.payment_status === "paid") {
                      payColor = "#10b981";
                      payBg = "rgba(16,185,129,0.1)";
                    } else if (inv.payment_status === "partial") {
                      payColor = "#f59e0b";
                      payBg = "rgba(245,158,11,0.1)";
                    } else if (inv.payment_status === "unpaid") {
                      payColor = "#ef4444";
                      payBg = "rgba(239,68,68,0.1)";
                    }

                    return (
                      <>
                        <tr
                          key={inv.id}
                          style={{
                            borderBottom: "1px solid #1f2937",
                            background: isExpanded ? "rgba(255, 255, 255, 0.01)" : "transparent",
                            cursor: "pointer"
                          }}
                          onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                        >
                          <td style={{ padding: "16px 8px 16px 16px", textAlign: "center" }}>
                            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          </td>
                          <td style={{ padding: "16px 20px", fontWeight: 700, color: "#fff" }}>#INC-{inv.id.toString().padStart(5, '0')}</td>
                          <td style={{ padding: "16px 20px" }}>{cust?.name || `Customer #${inv.customer_id}`}</td>
                          <td style={{ padding: "16px 20px" }}>{new Date(inv.created_at).toLocaleDateString()}</td>
                          <td style={{ padding: "16px 20px", fontWeight: 700, color: "#818cf8" }}>{formatCurrency(inv.total_amount / 100)}</td>
                          <td style={{ padding: "16px 20px" }}>
                            <span style={{ padding: "4px 8px", borderRadius: 20, color: ordColor, background: ordBg, fontSize: 11, fontWeight: 700, textTransform: "capitalize" }}>
                              {inv.status}
                            </span>
                          </td>
                          <td style={{ padding: "16px 20px" }}>
                            <span style={{ padding: "4px 8px", borderRadius: 20, color: payColor, background: payBg, fontSize: 11, fontWeight: 700, textTransform: "capitalize" }}>
                              {inv.payment_status}
                            </span>
                          </td>
                          <td style={{ padding: "16px 20px", textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                              <button
                                onClick={() => handleDownloadInvoice(inv.id)}
                                style={{
                                  padding: "6px", borderRadius: 6, border: "1px solid #334155",
                                  background: "#0f172a", color: "#cbd5e1", display: "flex", alignItems: "center"
                                }}
                                title="Download Invoice PDF"
                              >
                                <Download size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr style={{ background: "rgba(255, 255, 255, 0.015)" }}>
                            <td></td>
                            <td colSpan={7} style={{ padding: "24px 32px 32px 16px", borderBottom: "1px solid #1f2937" }}>
                              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 32 }}>
                                
                                {/* Dynamic Workflow Action Details */}
                                <div style={{ background: "rgba(99, 102, 241, 0.03)", border: "1px solid rgba(99, 102, 241, 0.1)", borderRadius: 16, padding: 24 }}>
                                  <h4 style={{ margin: "0 0 16px", color: "#818cf8", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                                    <Info size={16} /> Workflow Status & Downstream Dependents
                                  </h4>
                                  
                                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                    <div>
                                      <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Recommended Next Task</div>
                                      <div style={{ fontSize: 13, color: "#cbd5e1", marginTop: 6, fontWeight: 500, lineHeight: 1.5 }}>
                                        {getNextTaskDescription(inv.status, inv.payment_status)}
                                      </div>
                                    </div>

                                    <div>
                                      <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Downstream Impacts / Dependent Tasks</div>
                                      <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: "#94a3b8", fontSize: 12, lineHeight: 1.6 }}>
                                        {getDependentTasks(inv.status, inv.payment_status).map((t: string, i: number) => (
                                          <li key={i}>{t}</li>
                                        ))}
                                      </ul>
                                    </div>

                                    {/* Action Buttons in Workflow Panel */}
                                    <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
                                      {inv.status === "pending" && (
                                        <button
                                          onClick={() => handleUpdateStatus(inv.id, "confirmed")}
                                          style={{ padding: "8px 14px", borderRadius: 8, background: "#6366f1", border: "none", color: "white", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                                        >
                                          Confirm Invoice & Deduct Stock
                                        </button>
                                      )}
                                      {inv.status === "confirmed" && (
                                        <button
                                          onClick={() => handleUpdateStatus(inv.id, "processing")}
                                          style={{ padding: "8px 14px", borderRadius: 8, background: "#8b5cf6", border: "none", color: "white", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                                        >
                                          Start Packaging
                                        </button>
                                      )}
                                      {inv.status === "processing" && (
                                        <button
                                          onClick={() => handleUpdateStatus(inv.id, "shipped")}
                                          style={{ padding: "8px 14px", borderRadius: 8, background: "#ec4899", border: "none", color: "white", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                                        >
                                          Dispatch Cargo
                                        </button>
                                      )}
                                      {inv.status === "shipped" && (
                                        <button
                                          onClick={() => handleUpdateStatus(inv.id, "delivered")}
                                          style={{ padding: "8px 14px", borderRadius: 8, background: "#10b981", border: "none", color: "white", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                                        >
                                          Confirm Delivery Receipt
                                        </button>
                                      )}
                                      
                                      {inv.payment_status !== "paid" && (
                                        <button
                                          onClick={() => {
                                            setSelectedInvoiceForPayment(inv);
                                            setInvoicePaymentForm({ payment_method: "bank_transfer", notes: "" });
                                            setShowInvoicePaymentModal(true);
                                          }}
                                          style={{ padding: "8px 14px", borderRadius: 8, background: "rgba(16,185,129,0.15)", border: "1px solid rgba(16,185,129,0.3)", color: "#34d399", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                                        >
                                          Record Client Payment
                                        </button>
                                      )}

                                      {inv.status !== "cancelled" && inv.status !== "delivered" && (
                                        <button
                                          onClick={() => handleUpdateStatus(inv.id, "cancelled")}
                                          style={{ padding: "8px 14px", borderRadius: 8, background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", color: "#f87171", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                                        >
                                          Void Invoice
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Cart Details Card */}
                                <div>
                                  <h4 style={{ margin: "0 0 16px", color: "#cbd5e1", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                                    <ShoppingCart size={16} /> Cart Items Details
                                  </h4>
                                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                    {inv.items?.map((item: any, i: number) => {
                                      const product = products.find(p => p.id === item.product_id);
                                      return (
                                        <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "rgba(255, 255, 255, 0.02)", borderRadius: 10, border: "1px solid rgba(255, 255, 255, 0.04)" }}>
                                          <div>
                                            <div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>
                                              {product?.name || `Product #${item.product_id}`}
                                            </div>
                                            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                                              SKU: {product?.sku || "N/A"} • Qty: {item.quantity}
                                            </div>
                                          </div>
                                          <div style={{ fontSize: 13, fontWeight: 700, color: "#818cf8" }}>
                                            {formatCurrency((item.unit_price * item.quantity) / 100)}
                                          </div>
                                        </div>
                                      );
                                    })}
                                    <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px", borderTop: "1px solid rgba(255,255,255,0.05)", marginTop: 6 }}>
                                      <span style={{ fontSize: 13, color: "#94a3b8", fontWeight: 700 }}>Invoice Subtotal</span>
                                      <span style={{ fontSize: 15, color: "#fff", fontWeight: 800 }}>{formatCurrency(inv.total_amount / 100)}</span>
                                    </div>
                                  </div>
                                </div>

                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2 Content - Receivables */}
      {activeTab === "receivables" && (
        <div>
          {/* Summary Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24, marginBottom: 40 }}>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Outstanding Amount</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginTop: 12 }}>{formatCurrency(receivablesSummary.outstanding)}</div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Overdue Amount</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#fb7185", marginTop: 12 }}>{formatCurrency(receivablesSummary.overdue)}</div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Collected This Month</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#10b981", marginTop: 12 }}>{formatCurrency(receivablesSummary.collected_this_month)}</div>
            </div>
          </div>

          {/* Filters */}
          <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
            {["", "unpaid", "partial", "paid", "overdue"].map((st) => (
              <button
                key={st}
                onClick={() => setReceivablesStatusFilter(st)}
                style={{
                  padding: "8px 16px", borderRadius: 8, border: "1px solid #334155", fontSize: 13, cursor: "pointer",
                  background: receivablesStatusFilter === st ? "rgba(99,102,241,0.15)" : "#0f172a",
                  color: receivablesStatusFilter === st ? "#818cf8" : "#94a3b8",
                  textTransform: "capitalize", fontWeight: receivablesStatusFilter === st ? 700 : 500
                }}
              >
                {st || "All"}
              </button>
            ))}
          </div>

          {/* Table */}
          <div style={{ background: "#111827", borderRadius: 16, border: "1px solid #1f2937", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead style={{ background: "#1f2937", color: "#94a3b8", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                <tr>
                  <th style={{ padding: "16px 20px" }}>Customer</th>
                  <th style={{ padding: "16px 20px" }}>Invoice #</th>
                  <th style={{ padding: "16px 20px" }}>Invoice Amount</th>
                  <th style={{ padding: "16px 20px" }}>Received</th>
                  <th style={{ padding: "16px 20px" }}>Balance</th>
                  <th style={{ padding: "16px 20px" }}>Due Date</th>
                  <th style={{ padding: "16px 20px" }}>Method</th>
                  <th style={{ padding: "16px 20px" }}>Status</th>
                  <th style={{ padding: "16px 20px", textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody style={{ color: "#e2e8f0", fontSize: 14 }}>
                {receivablesLoading ? (
                  <tr>
                    <td colSpan={9} style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
                      Loading receivables tracking list...
                    </td>
                  </tr>
                ) : receivables.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: "48px 24px", textAlign: "center", color: "#64748b" }}>
                      No receivables tracked yet
                    </td>
                  </tr>
                ) : (
                  receivables.map((r) => {
                    const balance = r.invoice_amount - r.amount_received;
                    const isOverdue = r.status === "overdue";
                    
                    let statusColor = "#94a3b8";
                    let statusBg = "rgba(148,163,184,0.15)";
                    if (r.status === "paid") {
                      statusColor = "#10b981";
                      statusBg = "rgba(16,185,129,0.15)";
                    } else if (r.status === "partial") {
                      statusColor = "#f59e0b";
                      statusBg = "rgba(245,158,11,0.15)";
                    } else if (r.status === "unpaid") {
                      statusColor = "#a8a29e";
                      statusBg = "rgba(168,162,158,0.15)";
                    } else if (r.status === "overdue") {
                      statusColor = "#f87171";
                      statusBg = "rgba(239,68,68,0.15)";
                    }

                    return (
                      <tr
                        key={r.id}
                        style={{
                          borderBottom: "1px solid #1f2937",
                          background: isOverdue ? "rgba(239, 68, 68, 0.03)" : "transparent"
                        }}
                      >
                        <td style={{ padding: "16px 20px", fontWeight: 600, color: "#fff" }}>{r.customer_name}</td>
                        <td style={{ padding: "16px 20px" }}>{r.invoice_id ? `#INC-${r.invoice_id.toString().padStart(5, '0')}` : "Manual Entry"}</td>
                        <td style={{ padding: "16px 20px" }}>{formatCurrency(r.invoice_amount)}</td>
                        <td style={{ padding: "16px 20px", color: "#10b981" }}>{formatCurrency(r.amount_received)}</td>
                        <td style={{ padding: "16px 20px", color: balance > 0 ? "#f87171" : "#e2e8f0", fontWeight: balance > 0 ? 600 : 400 }}>
                          {formatCurrency(balance)}
                        </td>
                        <td style={{ padding: "16px 20px", color: isOverdue ? "#f87171" : "#e2e8f0", fontWeight: isOverdue ? 700 : 400 }}>
                          {r.due_date ? new Date(r.due_date).toLocaleDateString() : "—"}
                        </td>
                        <td style={{ padding: "16px 20px", textTransform: "capitalize" }}>
                          {r.payment_method ? r.payment_method.replace("_", " ") : "—"}
                        </td>
                        <td style={{ padding: "16px 20px" }}>
                          <span style={{ padding: "4px 8px", borderRadius: 20, color: statusColor, background: statusBg, fontSize: 11, fontWeight: 700, textTransform: "capitalize" }}>
                            {r.status}
                          </span>
                        </td>
                        <td style={{ padding: "16px 20px", textAlign: "center" }}>
                          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                            {r.status !== "paid" && (
                              <button
                                onClick={() => {
                                  setSelectedReceivable(r);
                                  setPaymentForm({
                                    amount_received: r.invoice_amount,
                                    payment_date: new Date().toISOString().split("T")[0],
                                    payment_method: "bank_transfer",
                                    notes: ""
                                  });
                                  setShowPaymentModal(true);
                                }}
                                style={{
                                  padding: "6px 12px", borderRadius: 6, border: "none", background: "#6366f1",
                                  color: "white", fontSize: 11, fontWeight: 700, cursor: "pointer"
                                }}
                              >
                                Record Payment
                              </button>
                            )}
                            
                            {r.invoice_id && (
                              <button
                                onClick={() => handleDownloadInvoice(r.invoice_id)}
                                style={{
                                  padding: "6px 10px", borderRadius: 6, border: "1px solid #334155",
                                  background: "#0f172a", color: "#cbd5e1", fontSize: 11, fontWeight: 600, cursor: "pointer"
                                }}
                              >
                                View Invoice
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
        </div>
      )}

      {/* Invoice Creation Modal */}
      {showInvoiceModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 24, padding: 32, width: 600, maxHeight: "90vh", overflowY: "auto", boxSizing: "border-box" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h3 style={{ fontSize: 20, fontWeight: 800, color: "#fff", margin: 0 }}>Create Customer Invoice</h3>
              <button onClick={() => setShowInvoiceModal(false)} style={{ background: "none", border: "none", color: "#71717a", cursor: "pointer" }}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleCreateInvoice} style={{ display: "grid", gap: 20 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Customer *</label>
                <select
                  required
                  value={invoiceForm.customer_id}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, customer_id: e.target.value ? Number(e.target.value) : "" })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                >
                  <option value="">-- Choose Customer --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.email || "No email"})</option>
                  ))}
                </select>
              </div>

              {/* Items Cart */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12, border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: 16, background: "rgba(0,0,0,0.1)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>Cart Line Items</span>
                  <button
                    type="button"
                    onClick={addCartItem}
                    style={{ padding: "4px 10px", borderRadius: 6, background: "#6366f1", border: "none", color: "white", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                  >
                    + Add Item
                  </button>
                </div>

                {invoiceForm.items.map((item, idx) => {
                  const selectedProd = products.find(p => p.id === item.product_id);
                  const isStockExceeded = selectedProd && item.quantity > selectedProd.stock_quantity;
                  
                  return (
                    <div key={idx} style={{ display: "grid", gridTemplateColumns: "2.5fr 1fr 40px", gap: 12, alignItems: "center", background: "#0f172a", padding: 12, borderRadius: 10 }}>
                      <div>
                        <select
                          required
                          value={item.product_id}
                          onChange={(e) => updateCartItem(idx, "product_id", e.target.value)}
                          style={{ width: "100%", background: "#111827", border: "1px solid #334155", borderRadius: 6, padding: "8px", color: "#fff", fontSize: 12 }}
                        >
                          <option value="0">Select Product</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.name} (Qty: {p.stock_quantity})</option>
                          ))}
                        </select>
                        {selectedProd && (
                          <div style={{ fontSize: 10, color: isStockExceeded ? "#ef4444" : "#10b981", marginTop: 4, fontWeight: 600 }}>
                            {isStockExceeded ? `⚠️ Max stock exceeded! Limit: ${selectedProd.stock_quantity}` : `✓ In Stock: ${selectedProd.stock_quantity}`}
                            <span style={{ color: "#818cf8", marginLeft: 8 }}>Rate: {formatCurrency(selectedProd.price / 100)}</span>
                          </div>
                        )}
                      </div>
                      
                      <input
                        required
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateCartItem(idx, "quantity", e.target.value)}
                        style={{ width: "100%", background: "#111827", border: isStockExceeded ? "1px solid #ef4444" : "1px solid #334155", borderRadius: 6, padding: "8px", color: "#fff", fontSize: 12, boxSizing: "border-box" }}
                      />
                      
                      <button
                        type="button"
                        onClick={() => removeCartItem(idx)}
                        disabled={invoiceForm.items.length <= 1}
                        style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", color: "#f87171", borderRadius: 6, height: 32, cursor: "pointer", opacity: invoiceForm.items.length <= 1 ? 0.3 : 1 }}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Payment selector */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Payment Term *</label>
                <select
                  value={invoiceForm.payment_method}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, payment_method: e.target.value as any })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                >
                  <option value="invoice">Pay Later (30 Days Credit Term)</option>
                  <option value="cash">Prepaid (Physical Cash)</option>
                  <option value="upi">Prepaid (UPI / QR Code Scan)</option>
                </select>
              </div>

              {/* Total display */}
              <div style={{ borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 14, color: "#94a3b8", fontWeight: 700 }}>Projected Invoice Total</span>
                <span style={{ fontSize: 20, color: "#818cf8", fontWeight: 900 }}>{formatCurrency(calculateCartSubtotal())}</span>
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(false)}
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "none", color: "#94a3b8", fontWeight: 600, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "#6366f1", border: "none", color: "white", fontWeight: 700, cursor: "pointer" }}
                >
                  Create & Print Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Payment Modal */}
      {showInvoicePaymentModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 24, padding: 32, width: 400 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#fff", margin: 0 }}>Record Client Payment</h3>
              <button onClick={() => setShowInvoicePaymentModal(false)} style={{ background: "none", border: "none", color: "#71717a", cursor: "pointer" }}><X size={18} /></button>
            </div>
            
            <form onSubmit={handleRecordInvoicePayment} style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Payment Method *</label>
                <select
                  value={invoicePaymentForm.payment_method}
                  onChange={(e) => setInvoicePaymentForm({ ...invoicePaymentForm, payment_method: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                >
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Notes / Remarks</label>
                <textarea
                  value={invoicePaymentForm.notes}
                  onChange={(e) => setInvoicePaymentForm({ ...invoicePaymentForm, notes: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", height: 60, resize: "none" }}
                  placeholder="e.g. Transaction Ref #TXN98492"
                />
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setShowInvoicePaymentModal(false)}
                  style={{ flex: 1, padding: "10px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "none", color: "#94a3b8", fontWeight: 600, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, padding: "10px", borderRadius: 8, background: "#10b981", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer" }}
                >
                  Confirm Payout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal (Receivables Tab) */}
      {showPaymentModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 24, padding: 32, width: 440 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#fff", margin: 0 }}>Record Client Payment</h3>
              <button onClick={() => setShowPaymentModal(false)} style={{ background: "none", border: "none", color: "#71717a", cursor: "pointer" }}><X size={18} /></button>
            </div>
            
            <form onSubmit={handleRecordPayment} style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Amount Received (INR) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={paymentForm.amount_received}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount_received: parseFloat(e.target.value) || 0 })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Payment Date *</label>
                <input
                  required
                  type="date"
                  value={paymentForm.payment_date}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", colorScheme: "dark" }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Payment Method *</label>
                <select
                  value={paymentForm.payment_method}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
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
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", height: 60, resize: "none" }}
                />
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "none", color: "#94a3b8", fontWeight: 600, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "#6366f1", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer" }}
                >
                  Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Receivable Modal (Receivables Tab) */}
      {showAddModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 24, padding: 32, width: 440 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#fff", margin: 0 }}>Track Client Invoice</h3>
              <button onClick={() => setShowAddModal(false)} style={{ background: "none", border: "none", color: "#71717a", cursor: "pointer" }}><X size={18} /></button>
            </div>
            
            <form onSubmit={handleAddReceivable} style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Customer Name *</label>
                <input
                  required
                  type="text"
                  value={addForm.customer_name}
                  onChange={(e) => setAddForm({ ...addForm, customer_name: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                  placeholder="e.g. Acme Corporation"
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Invoice Amount (INR) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={addForm.invoice_amount}
                  onChange={(e) => setAddForm({ ...addForm, invoice_amount: parseFloat(e.target.value) || 0 })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Due Date *</label>
                <input
                  required
                  type="date"
                  value={addForm.due_date}
                  onChange={(e) => setAddForm({ ...addForm, due_date: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", colorScheme: "dark" }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Invoice ID / Order ID (Optional)</label>
                <input
                  type="number"
                  value={addForm.invoice_id}
                  onChange={(e) => setAddForm({ ...addForm, invoice_id: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                  placeholder="Link to order ID..."
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Notes</label>
                <textarea
                  value={addForm.notes}
                  onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", height: 60, resize: "none" }}
                />
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "none", color: "#94a3b8", fontWeight: 600, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "#6366f1", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer" }}
                >
                  Track Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
