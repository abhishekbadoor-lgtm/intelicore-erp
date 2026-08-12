"use client";

import { useEffect, useState, useCallback } from 'react';
import { manufacturingApi, SupplyChainItem, SupplyChainSummary } from '@/lib/manufacturingApi';

// ── Toast Notification ────────────────────────────────────────────────────────
type ToastType = 'success' | 'error' | 'warning' | 'info';
interface Toast { id: number; type: ToastType; message: string; }

function getErrorMessage(err: any, fallback: string) {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const first = detail[0];
    if (typeof first === 'string' && first.trim()) return first;
    if (first?.msg) return first.msg;
  }
  if (err?.message) return err.message;
  return fallback;
}

function ToastContainer({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  const colors: Record<ToastType, { bg: string; border: string; icon: string }> = {
    success: { bg: 'rgba(16,185,129,0.15)', border: '#10b981', icon: '✓' },
    error:   { bg: 'rgba(239,68,68,0.15)',  border: '#ef4444', icon: '✕' },
    warning: { bg: 'rgba(245,158,11,0.15)', border: '#f59e0b', icon: '⚠' },
    info:    { bg: 'rgba(99,102,241,0.15)', border: '#6366f1', icon: 'ℹ' },
  };
  return (
    <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          background: colors[t.type].bg, border: `1px solid ${colors[t.type].border}`,
          borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10,
          boxShadow: '0 8px 30px rgba(0,0,0,0.4)', minWidth: 280, maxWidth: 400,
          animation: 'slideInRight 0.3s ease',
        }}>
          <span style={{ color: colors[t.type].border, fontWeight: 800, fontSize: 16, flexShrink: 0 }}>{colors[t.type].icon}</span>
          <span style={{ color: '#e2e8f0', fontSize: 14, flex: 1 }}>{t.message}</span>
          <button onClick={() => onDismiss(t.id)} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: 16, padding: 0, lineHeight: 1 }}>×</button>
        </div>
      ))}
    </div>
  );
}

// ── Input Style Helper ────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '11px 14px', borderRadius: 8,
  background: '#0f172a', border: '1px solid #334155',
  color: 'white', fontSize: 14, boxSizing: 'border-box',
  outline: 'none', transition: 'border-color 0.2s',
};
const labelStyle: React.CSSProperties = {
  display: 'block', marginBottom: 7, fontSize: 13,
  color: '#94a3b8', fontWeight: 600, letterSpacing: '0.3px',
};

export default function SupplyChainPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<SupplyChainItem[]>([]);
  const [summary, setSummary] = useState<SupplyChainSummary>({
    total_ordered: 0,
    in_transit: 0,
    delayed: 0,
    total_value: 0,
  });

  // Filters
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<SupplyChainItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [roleMode, setRoleMode] = useState('Admin');

  useEffect(() => {
    const role = localStorage.getItem('role') || 'Employee';
    setRoleMode(role);
    setIsAdmin(role === 'Admin' || role === 'SuperAdmin');
  }, []);

  const handleRoleChange = (newRole: string) => {
    setRoleMode(newRole);
    setIsAdmin(newRole === 'Admin' || newRole === 'SuperAdmin');
  };

  // Forms
  const [newItem, setNewItem] = useState({
    supplier_name: '',
    supplier_contact: '',
    material_name: '',
    quantity_ordered: '',
    unit: 'Units',
    order_date: '',
    expected_delivery: '',
    unit_cost: '', // in standard rupees
  });

  const [itemUpdate, setItemUpdate] = useState({
    status: 'ordered',
    quantity_received: '0',
    actual_delivery: '',
  });

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);
  const addToast = useCallback((type: ToastType, message: string) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);
  const dismissToast = (id: number) => setToasts(prev => prev.filter(t => t.id !== id));

  // Fetch Data
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const summaryData = await manufacturingApi.getSupplyChainSummary();
      setSummary(summaryData);

      const itemsData = await manufacturingApi.getSupplyChainItems(statusFilter || undefined);
      setItems(itemsData);
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to fetch supply chain data.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, addToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle Create Order
  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const qty = parseInt(newItem.quantity_ordered);
      const uCost = Math.round(parseFloat(newItem.unit_cost) * 100); // convert to paise
      
      if (isNaN(qty) || qty <= 0) throw new Error('Quantity must be a positive integer.');
      if (isNaN(uCost) || uCost < 0) throw new Error('Unit cost must be positive.');
      
      const totalCost = qty * uCost;

      await manufacturingApi.createSupplyChainItem({
        supplier_name: newItem.supplier_name,
        supplier_contact: newItem.supplier_contact,
        material_name: newItem.material_name,
        quantity_ordered: qty,
        unit: newItem.unit,
        order_date: newItem.order_date,
        expected_delivery: newItem.expected_delivery,
        unit_cost: uCost,
        total_cost: totalCost,
      });

      addToast('success', `Supply order for "${newItem.material_name}" created.`);
      setShowAddModal(false);
      setNewItem({
        supplier_name: '',
        supplier_contact: '',
        material_name: '',
        quantity_ordered: '',
        unit: 'Units',
        order_date: '',
        expected_delivery: '',
        unit_cost: '',
      });
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to create supply order.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Update Status
  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSubmitting(true);
    try {
      const qtyRec = parseInt(itemUpdate.quantity_received);
      if (isNaN(qtyRec) || qtyRec < 0) throw new Error('Quantity received must be non-negative.');
      
      await manufacturingApi.updateSupplyChainItem(editingItem.id, {
        status: itemUpdate.status as any,
        quantity_received: qtyRec,
        actual_delivery: itemUpdate.actual_delivery || undefined,
      });

      addToast('success', `Supply order for "${editingItem.material_name}" updated.`);
      setEditingItem(null);
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to update supply order.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOrder = async (id: number, matName: string) => {
    if (confirm(`Are you sure you want to delete supply order for "${matName}"?`)) {
      try {
        await manufacturingApi.deleteSupplyChainItem(id);
        addToast('success', `Supply order for "${matName}" deleted.`);
        fetchData();
      } catch (err: any) {
        addToast('error', getErrorMessage(err, 'Failed to delete supply order.'));
      }
    }
  };

  // Formatting helpers
  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR'
    });
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  // Check if item delivery has passed expected date and not received
  const isDelayed = (item: SupplyChainItem) => {
    if (item.status === 'received' || item.status === 'cancelled') return false;
    if (item.status === 'delayed') return true;
    
    // Check if expected delivery is in the past
    const expected = new Date(item.expected_delivery);
    expected.setHours(23, 59, 59, 999); // end of expected day
    return expected < new Date();
  };

  return (
    <>
      <style>{`
        @keyframes slideInRight { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:translateX(0); } }
        @keyframes fadeIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        input:focus, textarea:focus, select:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .row-hover:hover { background: rgba(255,255,255,0.025) !important; }
        .delayed-row { background: rgba(239,68,68,0.04) !important; }
        .delayed-row:hover { background: rgba(239,68,68,0.06) !important; }
      `}</style>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div style={{ maxWidth: 1320, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
              Supply Chain Tracking
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Monitor materials shipments, suppliers coordination, and incoming orders.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Role View:</span>
              <select value={roleMode} onChange={e => handleRoleChange(e.target.value)} style={{ ...inputStyle, width: 180, padding: '6px 10px', fontSize: 12 }}>
                <option value="Admin">Procurement Manager (Admin)</option>
                <option value="Employee">Supply Operator (Floor)</option>
              </select>
            </div>
            {isAdmin && (
              <button
                onClick={() => setShowAddModal(true)}
                style={{ padding: '11px 22px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14, boxShadow: '0 4px 14px rgba(99,102,241,0.4)', display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add Supply Order
              </button>
            )}
          </div>
        </div>

        {/* KPI stat cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18, marginBottom: 32 }}>
          {[
            { label: 'Total Orders', value: summary.total_ordered, icon: '📦', color: '#6366f1', borderLeft: '4px solid #6366f1' },
            { label: 'In Transit', value: summary.in_transit, icon: '🚚', color: '#fbbf24', borderLeft: '4px solid #fbbf24' },
            { label: 'Delayed', value: summary.delayed, icon: '⚠️', color: '#ef4444', borderLeft: '4px solid #ef4444' },
            ...(isAdmin ? [{ label: 'Total Value', value: formatCurrency(summary.total_value), icon: '💰', color: '#10b981', borderLeft: '4px solid #10b981' }] : []),
          ].map((kpi, i) => (
            <div key={i} style={{ background: 'rgba(30,41,59,0.5)', backdropFilter: 'blur(12px)', borderRadius: 14, padding: '20px 22px', border: '1px solid rgba(255,255,255,0.05)', borderLeft: kpi.borderLeft, display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ fontSize: 22, width: 48, height: 48, borderRadius: 12, background: `${kpi.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{kpi.icon}</div>
              <div>
                <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{kpi.label}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#f8fafc', marginTop: 2 }}>{kpi.value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Filter bar */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>Active Orders</h2>
          </div>
          <div>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...inputStyle, width: 180 }}>
              <option value="">All Statuses</option>
              <option value="ordered">Ordered</option>
              <option value="in_transit">In Transit</option>
              <option value="received">Received</option>
              <option value="delayed">Delayed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Supply Chain Table */}
        {loading && items.length === 0 ? (
          <div style={{ background: 'rgba(15,23,42,0.7)', borderRadius: 14, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
            ⏳ Loading supply chain shipments...
          </div>
        ) : (
          <div style={{ background: 'rgba(15,23,42,0.7)', backdropFilter: 'blur(16px)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.04)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 1100 }}>
                <thead>
                  <tr style={{ background: 'rgba(31,41,55,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    {['Supplier', 'Material / Part', 'Qty Ordered', 'Qty Received', 'Unit Cost', 'Total Cost', 'Order Date', 'Expected Delivery', 'Status', 'Actions'].map((h) => (
                      <th key={h} style={{ padding: '15px 18px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ padding: '60px 24px', textAlign: 'center', color: '#475569' }}>
                        <div style={{ fontSize: 36, marginBottom: 12 }}>🚚</div>
                        No shipments or supply orders recorded. Click "+ Add Supply Order".
                      </td>
                    </tr>
                  ) : items.map(item => {
                    const delayed = isDelayed(item);
                    const statusColors = {
                      ordered: { text: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
                      in_transit: { text: '#fbbf24', bg: 'rgba(245,158,11,0.12)' },
                      received: { text: '#10b981', bg: 'rgba(16,185,129,0.12)' },
                      delayed: { text: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
                      cancelled: { text: '#94a3b8', bg: 'rgba(148,163,184,0.12)' },
                    };
                    const stat = statusColors[item.status] || statusColors.ordered;

                    return (
                      <tr key={item.id} className={delayed ? "delayed-row" : "row-hover"} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s' }}>
                        <td style={{ padding: '15px 18px' }}>
                          <div style={{ fontWeight: 700, color: '#f1f5f9' }}>{item.supplier_name}</div>
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{item.supplier_contact}</div>
                        </td>
                        <td style={{ padding: '15px 18px', fontWeight: 600, color: '#f1f5f9' }}>{item.material_name}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700 }}>{item.quantity_ordered} {item.unit}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700, color: item.quantity_received === item.quantity_ordered ? '#10b981' : '#cbd5e1' }}>{item.quantity_received} {item.unit}</td>
                        <td style={{ padding: '15px 18px', color: '#cbd5e1' }}>{formatCurrency(item.unit_cost)}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700, color: '#f8fafc' }}>{formatCurrency(item.total_cost)}</td>
                        <td style={{ padding: '15px 18px', color: '#94a3b8' }}>{formatDate(item.order_date)}</td>
                        <td style={{ padding: '15px 18px', fontWeight: delayed ? 700 : 'normal', color: delayed ? '#ef4444' : '#cbd5e1' }}>
                          {formatDate(item.expected_delivery)}
                          {delayed && <div style={{ fontSize: 10, color: '#f87171', marginTop: 2, fontWeight: 800 }}>⚠️ OVERDUE</div>}
                        </td>
                        <td style={{ padding: '15px 18px' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: delayed ? '#ef4444' : stat.text, background: delayed ? 'rgba(239,68,68,0.12)' : stat.bg, padding: '3px 8px', borderRadius: 20 }}>
                            {delayed ? 'DELAYED' : item.status.replace('_', ' ').toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '15px 18px', display: 'flex', gap: 6 }}>
                          <button
                            onClick={() => {
                              setEditingItem(item);
                              setItemUpdate({
                                status: item.status,
                                quantity_received: item.quantity_received.toString(),
                                actual_delivery: item.actual_delivery || '',
                              });
                            }}
                            style={{ padding: '6px 13px', borderRadius: 6, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', color: '#818cf8', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                            onMouseEnter={e => { (e.currentTarget.style.background = '#6366f1'); (e.currentTarget.style.color = 'white'); }}
                            onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(99,102,241,0.12)'); (e.currentTarget.style.color = '#818cf8'); }}
                          >
                            Update
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => handleDeleteOrder(item.id, item.material_name)}
                              style={{ padding: '6px 13px', borderRadius: 6, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                              onMouseEnter={e => { (e.currentTarget.style.background = '#ef4444'); (e.currentTarget.style.color = 'white'); }}
                              onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(239,68,68,0.12)'); (e.currentTarget.style.color = '#f87171'); }}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: ADD ORDER */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setShowAddModal(false); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 520, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Add Supply Order</h2>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22 }}>Record a new shipment order from a materials supplier.</p>
            <form onSubmit={handleCreateOrder}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Supplier Name *</label>
                  <input required value={newItem.supplier_name} onChange={e => setNewItem({ ...newItem, supplier_name: e.target.value })} placeholder="e.g. Acme Chipsets" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Supplier Contact *</label>
                  <input required value={newItem.supplier_contact} onChange={e => setNewItem({ ...newItem, supplier_contact: e.target.value })} placeholder="e.g. sales@acme.com" style={inputStyle} />
                </div>
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Material / Part Name *</label>
                <input required value={newItem.material_name} onChange={e => setNewItem({ ...newItem, material_name: e.target.value })} placeholder="e.g. Silicon Wafer Blocks 8-inch" style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Quantity Ordered *</label>
                  <input required type="number" min="1" value={newItem.quantity_ordered} onChange={e => setNewItem({ ...newItem, quantity_ordered: e.target.value })} placeholder="e.g. 1000" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Unit *</label>
                  <input required value={newItem.unit} onChange={e => setNewItem({ ...newItem, unit: e.target.value })} placeholder="e.g. Units, Blocks" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Unit Cost (₹) *</label>
                  <input required type="number" step="0.01" min="0" value={newItem.unit_cost} onChange={e => setNewItem({ ...newItem, unit_cost: e.target.value })} placeholder="e.g. 450.00" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Order Date *</label>
                  <input required type="date" value={newItem.order_date} onChange={e => setNewItem({ ...newItem, order_date: e.target.value })} style={inputStyle} />
                </div>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Expected Delivery Date *</label>
                <input required type="date" value={newItem.expected_delivery} onChange={e => setNewItem({ ...newItem, expected_delivery: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #6366f1, #4f46e5)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Creating...' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: UPDATE SHIPMENT */}
      {editingItem && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setEditingItem(null); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 480, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Update Supply Shipment</h2>
            <div style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: 8, padding: '12px 16px', marginBottom: 20 }}>
              <div style={{ fontSize: 13, color: '#64748b' }}>Material / Supplier</div>
              <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 15 }}>{editingItem.material_name}</div>
              <div style={{ fontSize: 12, color: '#818cf8', marginTop: 2 }}>Ordered: {editingItem.quantity_ordered} {editingItem.unit} from {editingItem.supplier_name}</div>
            </div>
            <form onSubmit={handleUpdateItem}>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Shipment Status *</label>
                <select required value={itemUpdate.status} onChange={e => setItemUpdate({ ...itemUpdate, status: e.target.value })} style={inputStyle}>
                  <option value="ordered">Ordered</option>
                  <option value="in_transit">In Transit</option>
                  <option value="received">Received</option>
                  <option value="delayed">Delayed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Quantity Received ({editingItem.unit}) *</label>
                <input required type="number" min="0" value={itemUpdate.quantity_received} onChange={e => setItemUpdate({ ...itemUpdate, quantity_received: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Actual Delivery Date (if received)</label>
                <input type="date" value={itemUpdate.actual_delivery} onChange={e => setItemUpdate({ ...itemUpdate, actual_delivery: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setEditingItem(null)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #10b981, #059669)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Applying...' : 'Apply Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
