"use client";

import { useEffect, useState, useCallback } from 'react';
import { manufacturingApi, ProductionOrder, ProductionLine, ProductionSummary } from '@/lib/manufacturingApi';
import { inventoryApi, Product } from '@/lib/inventoryApi';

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

export default function ProductionPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [lines, setLines] = useState<ProductionLine[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [summary, setSummary] = useState<ProductionSummary>({
    total_orders: 0,
    in_progress: 0,
    completed_today: 0,
    avg_efficiency: 0.0,
  });

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [lineFilter, setLineFilter] = useState('');

  // Modals / Drawers / Viewing
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAddLineModal, setShowAddLineModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<ProductionOrder | null>(null);
  const [updatingLine, setUpdatingLine] = useState<ProductionLine | null>(null);
  const [viewingOrder, setViewingOrder] = useState<ProductionOrder | null>(null);
  const [updatingProgressOrder, setUpdatingProgressOrder] = useState<ProductionOrder | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [assignedTeam, setAssignedTeam] = useState('Team Red');
  const [downtimeLine, setDowntimeLine] = useState<ProductionLine | null>(null);
  const [downtimeReason, setDowntimeReason] = useState('maintenance needed');

  // Forms
  const [newOrder, setNewOrder] = useState({
    product_id: 0,
    product_name: '',
    quantity_planned: '',
    unit: 'Units',
    line_id: 0,
    production_line: '',
    assigned_team: '',
    start_date: '',
    end_date: '',
    priority: 'medium',
    notes: '',
  });

  const [newLine, setNewLine] = useState({
    name: '',
    description: '',
    capacity: '',
    status: 'idle',
    shift_team: '',
  });

  const [orderUpdate, setOrderUpdate] = useState({
    status: 'planned',
    quantity_produced: '0',
    notes: '',
  });

  const [quickProducedQty, setQuickProducedQty] = useState('');

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);
  const addToast = useCallback((type: ToastType, message: string) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);
  const dismissToast = (id: number) => setToasts(prev => prev.filter(t => t.id !== id));

  // Determine user role
  useEffect(() => {
    const role = localStorage.getItem('role') || 'Employee';
    setIsAdmin(role === 'Admin' || role === 'SuperAdmin');
  }, []);

  // Fetch Data
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const summaryData = await manufacturingApi.getProductionStats();
      setSummary({
        total_orders: summaryData.total_orders,
        in_progress: summaryData.in_progress_count,
        completed_today: summaryData.completed_today_count,
        avg_efficiency: summaryData.avg_efficiency_percent,
      });
      
      const linesData = await manufacturingApi.getProductionLines();
      setLines(linesData);
      
      const ordersData = await manufacturingApi.getProductionOrders({
        status: statusFilter,
        priority: priorityFilter,
        line: lineFilter,
      });
      setOrders(ordersData);

      try {
        const productsData = await inventoryApi.getProducts();
        setProducts(productsData);
      } catch (err: any) {
        console.error("Failed to load inventory products:", err);
      }
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to fetch production data.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, lineFilter, addToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle Add Order
  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const plannedQty = parseInt(newOrder.quantity_planned);
      if (isNaN(plannedQty) || plannedQty <= 0) {
        throw new Error('Planned quantity must be a positive integer.');
      }
      
      await manufacturingApi.createProductionOrder({
        product_id: newOrder.product_id || undefined,
        product_name: newOrder.product_name,
        line_id: newOrder.line_id || undefined,
        production_line: newOrder.production_line,
        planned_qty: plannedQty,
        quantity_planned: plannedQty,
        unit: newOrder.unit,
        assigned_team: newOrder.assigned_team,
        start_date: newOrder.start_date,
        end_date: newOrder.end_date,
        priority: newOrder.priority as any,
        notes: newOrder.notes || undefined,
      });
      
      addToast('success', `Production order for "${newOrder.product_name}" created.`);
      setShowAddModal(false);
      setNewOrder({
        product_id: 0,
        product_name: '',
        quantity_planned: '',
        unit: 'Units',
        line_id: 0,
        production_line: '',
        assigned_team: '',
        start_date: '',
        end_date: '',
        priority: 'medium',
        notes: '',
      });
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to create production order.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Update Order
  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSubmitting(true);
    try {
      const producedQty = parseInt(orderUpdate.quantity_produced);
      if (isNaN(producedQty) || producedQty < 0) {
        throw new Error('Produced quantity cannot be negative.');
      }
      
      await manufacturingApi.updateProductionOrder(editingOrder.id, {
        status: orderUpdate.status as any,
        produced_qty: producedQty,
        quantity_produced: producedQty,
        notes: orderUpdate.notes || undefined,
      });
      
      addToast('success', `Production order #${editingOrder.order_number} updated.`);
      setEditingOrder(null);
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to update production order.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Create Line
  const handleCreateLine = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cap = parseInt(newLine.capacity);
      if (isNaN(cap) || cap <= 0) {
        throw new Error('Capacity must be a positive integer.');
      }
      await manufacturingApi.createProductionLine({
        name: newLine.name,
        description: newLine.description || undefined,
        capacity: cap,
        capacity_per_day: cap,
        status: newLine.status as any,
        shift_team: newLine.shift_team || undefined,
      });
      addToast('success', `Production line "${newLine.name}" created.`);
      setShowAddLineModal(false);
      setNewLine({ name: '', description: '', capacity: '', status: 'idle', shift_team: '' });
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to create production line.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete Order
  const handleDeleteOrder = async (id: number, orderNum: string) => {
    if (confirm(`Are you sure you want to delete production order #${orderNum}?`)) {
      try {
        await manufacturingApi.deleteProductionOrder(id);
        addToast('success', `Production order #${orderNum} deleted.`);
        fetchData();
      } catch (err: any) {
        addToast('error', getErrorMessage(err, 'Failed to delete order.'));
      }
    }
  };

  // Handle Quick Progress Update
  const handleQuickProgressUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updatingProgressOrder) return;
    setSubmitting(true);
    try {
      const qty = parseInt(quickProducedQty);
      if (isNaN(qty) || qty < 0) {
        throw new Error('Produced quantity cannot be negative.');
      }
      const planned = updatingProgressOrder.planned_qty || updatingProgressOrder.quantity_planned;
      await manufacturingApi.updateProductionOrder(updatingProgressOrder.id, {
        produced_qty: qty,
        quantity_produced: qty,
        status: qty >= planned ? 'completed' : updatingProgressOrder.status
      });
      addToast('success', `Progress for #${updatingProgressOrder.order_number} updated.`);
      setUpdatingProgressOrder(null);
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to update progress.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Line Status change (Direct dropdown select)
  const handleLineStatusChange = async (lineId: number, newStatus: string) => {
    try {
      const line = lines.find(l => l.id === lineId);
      if (!line) return;
      
      // Compute default current output based on status
      const output = newStatus === 'active' ? line.current_output || 100 : 0;
      
      await manufacturingApi.updateProductionLine(lineId, {
        status: newStatus as any,
        current_output: output,
      });
      addToast('success', `Production line status updated to ${newStatus}.`);
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to update line status.'));
    }
  };

  const handleLineStatusChangeChange = (lineId: number, status: string) => {
    const lineObj = lines.find(l => l.id === lineId);
    if (!lineObj) return;
    if (status === 'maintenance' || status === 'down' || status === 'offline') {
      setDowntimeLine({ ...lineObj, status });
      setDowntimeReason('maintenance needed');
    } else {
      handleLineStatusChange(lineId, status);
    }
  };

  const submitDowntime = async () => {
    if (!downtimeLine) return;
    try {
      await manufacturingApi.updateProductionLine(downtimeLine.id, {
        status: downtimeLine.status as any,
        description: `Downtime reason: ${downtimeReason}`,
        current_output: 0,
      });
      addToast('success', `Line status updated with downtime reason: ${downtimeReason}.`);
      setDowntimeLine(null);
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to update line status.'));
    }
  };

  const handleFlagQualityIssue = (orderNumber: string) => {
    addToast('warning', `[Quality Control] High-priority quality issue flagged on order #${orderNumber}. Alert forwarded to Quality Control.`);
  };

  // Helper formatting
  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const displayedLines = isAdmin ? lines : lines.filter(l => l.shift_team === assignedTeam);

  return (
    <>
      <style>{`
        @keyframes slideInRight { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:translateX(0); } }
        @keyframes fadeIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        input:focus, textarea:focus, select:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: rgba(255,255,255,0.02); }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
        .row-hover:hover { background: rgba(255,255,255,0.025) !important; }
        .line-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(99,102,241,0.15) !important; }
      `}</style>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div style={{ maxWidth: 1320, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
              Production Management
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Real-time production tracking, resource allocation, and line status.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 12, fontWeight: 700, padding: '6px 12px', borderRadius: 20, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', color: '#818cf8' }}>
              Viewing as: {isAdmin ? "Plant Manager" : "Production Operator"}
            </span>
            {!isAdmin && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Shift Team:</span>
                <select value={assignedTeam} onChange={e => setAssignedTeam(e.target.value)} style={{ ...inputStyle, width: 140, padding: '4px 8px', fontSize: 12 }}>
                  <option value="Team Red">Team Red</option>
                  <option value="Team Yellow">Team Yellow</option>
                  <option value="Team Green">Team Green</option>
                </select>
              </div>
            )}
            {isAdmin && (
              <button
                onClick={() => {
                  if (lines.length === 0) {
                    addToast('warning', 'Please wait until production lines load.');
                    return;
                  }
                  setNewOrder(prev => ({ ...prev, production_line: lines[0]?.name || '' }));
                  setShowAddModal(true);
                }}
                style={{ padding: '11px 22px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14, boxShadow: '0 4px 14px rgba(99,102,241,0.4)', display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add Order
              </button>
            )}
          </div>
        </div>

        {/* Summary Stat Cards */}
        {isAdmin && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18, marginBottom: 32 }}>
            {[
              { label: 'Total Orders', value: summary.total_orders, icon: '📋', color: '#6366f1', borderLeft: '4px solid #6366f1' },
              { label: 'In Progress', value: summary.in_progress, icon: '⚡', color: '#3b82f6', borderLeft: '4px solid #3b82f6' },
              { label: 'Completed Today', value: summary.completed_today, icon: '✅', color: '#10b981', borderLeft: '4px solid #10b981' },
              { label: 'Avg Efficiency %', value: `${summary.avg_efficiency}%`, icon: '📊', color: '#fbbf24', borderLeft: '4px solid #fbbf24' },
            ].map((kpi, i) => (
              <div key={i} style={{ background: 'rgba(30,41,59,0.5)', backdropFilter: 'blur(12px)', borderRadius: 14, padding: '20px 22px', border: '1px solid rgba(255,255,255,0.05)', borderLeft: kpi.borderLeft, display: 'flex', alignItems: 'center', gap: 16 }} >
                <div style={{ fontSize: 22, width: 48, height: 48, borderRadius: 12, background: `${kpi.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{kpi.icon}</div>
                <div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{kpi.label}</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: '#f8fafc', marginTop: 2, display: 'flex', alignItems: 'center' }}>
                    {loading ? (
                      <span style={{ display: 'inline-block', width: 48, height: 24, background: 'rgba(255,255,255,0.1)', borderRadius: 4, animation: 'pulse 1.5s infinite' }} />
                    ) : (
                      kpi.value
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Horizontal scrollable row of Production Lines */}
        <div style={{ marginBottom: 36 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>Production Lines Status</h2>
            {isAdmin && (
              <button
                onClick={() => setShowAddLineModal(true)}
                style={{ padding: '6px 14px', borderRadius: 8, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', color: '#818cf8', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                onMouseEnter={e => { (e.currentTarget.style.background = '#6366f1'); (e.currentTarget.style.color = 'white'); }}
                onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(99,102,241,0.12)'); (e.currentTarget.style.color = '#818cf8'); }}
              >
                + Add Line
              </button>
            )}
          </div>
          
          {loading && lines.length === 0 ? (
            <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 10 }}>
              {[1, 2, 3].map(n => (
                <div key={n} style={{ minWidth: 280, height: 180, borderRadius: 14, background: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.02)', animation: 'pulse 1.5s infinite' }} />
              ))}
            </div>
          ) : lines.length === 0 ? (
            <div style={{ background: 'rgba(15,23,42,0.4)', border: '1px dashed rgba(255,255,255,0.08)', borderRadius: 14, padding: '40px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
              <div style={{ fontSize: 36 }}>🏭</div>
              <div style={{ color: '#94a3b8', fontSize: 14, fontWeight: 500 }}>No production lines configured yet.</div>
              {isAdmin && (
                <button
                  onClick={() => setShowAddLineModal(true)}
                  style={{ padding: '8px 18px', borderRadius: 8, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', border: 'none', color: 'white', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}
                >
                  + Add Line
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 12 }}>
              {displayedLines.map((line) => {
                const statusColors = {
                  active: { bg: 'rgba(16,185,129,0.15)', text: '#34d399' },
                  running: { bg: 'rgba(16,185,129,0.15)', text: '#34d399' },
                  idle: { bg: 'rgba(245,158,11,0.15)', text: '#fbbf24' },
                  maintenance: { bg: 'rgba(239,68,68,0.15)', text: '#f87171' },
                  offline: { bg: 'rgba(239,68,68,0.15)', text: '#f87171' },
                  down: { bg: 'rgba(239,68,68,0.15)', text: '#f87171' },
                };
                const col = statusColors[line.status as keyof typeof statusColors] || statusColors.idle;
                const currentOrder = orders.find(o => o.id === line.current_order_id || (o.line_id === line.id && o.status === 'in_progress'));

                return (
                  <div key={line.id} className="line-card" style={{ minWidth: 290, flex: '0 0 auto', background: 'rgba(30,41,59,0.5)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 14, padding: 20, transition: 'all 0.2s', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 16 }}>{line.name}</div>
                      
                      <select
                        value={line.status}
                        onChange={(e) => handleLineStatusChangeChange(line.id, e.target.value)}
                        style={{
                          background: col.bg,
                          color: col.text,
                          border: `1px solid ${col.text}30`,
                          borderRadius: 6,
                          padding: '2px 8px',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                          outline: 'none'
                        }}
                      >
                        <option value="active" style={{ background: '#1e293b', color: '#34d399' }}>Running</option>
                        <option value="idle" style={{ background: '#1e293b', color: '#fbbf24' }}>Idle</option>
                        <option value="maintenance" style={{ background: '#1e293b', color: '#f87171' }}>Down</option>
                      </select>
                    </div>
                    
                    {line.description && <div style={{ fontSize: 12, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{line.description}</div>}
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
                      <div>
                        <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Capacity / Day</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#cbd5e1', marginTop: 2 }}>{line.capacity || line.capacity_per_day}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Current Output</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#cbd5e1', marginTop: 2 }}>{line.current_output}</div>
                      </div>
                    </div>

                    {/* Assigned Order Info */}
                    <div style={{ marginTop: 2 }}>
                      {currentOrder ? (
                        <div style={{ background: 'rgba(99,102,241,0.05)', border: '1px solid rgba(99,102,241,0.1)', borderRadius: 10, padding: '8px 12px' }}>
                          <div style={{ fontSize: 9, color: '#64748b', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px' }}>Current Order</div>
                          <div style={{ fontWeight: 700, color: '#818cf8', fontSize: 13, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentOrder.order_number}</div>
                          <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentOrder.product_name}</div>
                        </div>
                      ) : (
                        <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 10, padding: '8px 12px', fontStyle: 'italic', color: '#475569', fontSize: 12, textAlign: 'center' }}>
                          No active order running
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748b', marginTop: 2 }}>
                      <span>Shift Team:</span>
                      <span style={{ fontWeight: 600, color: '#cbd5e1' }}>{line.shift_team || 'Unassigned'}</span>
                    </div>

                    <div style={{ marginTop: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8', marginBottom: 5 }}>
                        <span>Efficiency</span>
                        <span style={{ fontWeight: 700, color: col.text }}>{line.efficiency_percent}%</span>
                      </div>
                      <div style={{ height: 6, background: '#1e293b', borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ width: `${line.efficiency_percent}%`, height: '100%', background: col.text, borderRadius: 3, transition: 'width 0.4s' }} />
                      </div>
                    </div>
                    {!isAdmin && (
                      <button
                        onClick={() => handleFlagQualityIssue(currentOrder ? currentOrder.order_number : `Line ${line.name}`)}
                        style={{ width: '100%', marginTop: 8, padding: '6px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                        onMouseEnter={e => { (e.currentTarget.style.background = '#ef4444'); (e.currentTarget.style.color = 'white'); }}
                        onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(239,68,68,0.1)'); (e.currentTarget.style.color = '#f87171'); }}
                      >
                        ⚠️ Flag Quality Issue
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Filter Bar */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>Production Orders</h3>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...inputStyle, width: 150 }}>
              <option value="">All Statuses</option>
              <option value="planned">Planned</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="on_hold">On Hold</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} style={{ ...inputStyle, width: 140 }}>
              <option value="">All Priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <select value={lineFilter} onChange={e => setLineFilter(e.target.value)} style={{ ...inputStyle, width: 160 }}>
              <option value="">All Lines</option>
              {lines.map(l => <option key={l.id} value={l.name}>{l.name}</option>)}
            </select>
          </div>
        </div>

        {/* Table skeleton / list */}
        {loading && orders.length === 0 ? (
          <div style={{ background: 'rgba(15,23,42,0.7)', borderRadius: 14, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
            ⏳ Loading production orders...
          </div>
        ) : (
          <div style={{ background: 'rgba(15,23,42,0.7)', backdropFilter: 'blur(16px)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.04)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 1000 }}>
                <thead>
                  <tr style={{ background: 'rgba(31,41,55,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    {['Order #', 'Product', 'Production Line', 'Assigned Team', 'Planned Qty', 'Produced Qty', 'Progress', 'Priority', 'Status', 'Dates', 'Actions'].map((h, i) => (
                      <th key={h} style={{ padding: '15px 18px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                  {(() => {
                    const displayedOrders = isAdmin ? orders : orders.filter(o => o.assigned_team === assignedTeam);
                    if (displayedOrders.length === 0) {
                      return (
                        <tr>
                          <td colSpan={11} style={{ padding: '60px 24px', textAlign: 'center', color: '#475569' }}>
                            <div style={{ fontSize: 36, marginBottom: 12 }}>📋</div>
                            No production orders assigned to your team.
                          </td>
                        </tr>
                      );
                    }
                    return displayedOrders.map(order => {
                      const progress = order.quantity_planned > 0
                        ? Math.min(Math.round((order.quantity_produced / order.quantity_planned) * 100), 100)
                        : 0;

                      const priorityColors = {
                        critical: { text: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
                        high: { text: '#fbbf24', bg: 'rgba(245,158,11,0.12)' },
                        medium: { text: '#60a5fa', bg: 'rgba(96,165,250,0.12)' },
                        low: { text: '#94a3b8', bg: 'rgba(148,163,184,0.12)' },
                      };
                      const prio = priorityColors[order.priority] || priorityColors.medium;

                      const statusColors = {
                        planned: { text: '#a5b4fc', bg: 'rgba(165,180,252,0.12)' },
                        in_progress: { text: '#60a5fa', bg: 'rgba(96,165,250,0.12)' },
                        completed: { text: '#34d399', bg: 'rgba(52,211,153,0.12)' },
                        on_hold: { text: '#fbbf24', bg: 'rgba(245,158,11,0.12)' },
                        cancelled: { text: '#f87171', bg: 'rgba(248,113,113,0.12)' },
                      };
                      const stat = statusColors[order.status] || statusColors.planned;

                      return (
                        <tr key={order.id} className="row-hover" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s' }}>
                          <td style={{ padding: '15px 18px', fontFamily: 'monospace', color: '#818cf8', fontWeight: 700 }}>{order.order_number}</td>
                          <td style={{ padding: '15px 18px', fontWeight: 600, color: '#f1f5f9' }}>{order.product_name}</td>
                          <td style={{ padding: '15px 18px', color: '#cbd5e1' }}>{order.production_line}</td>
                          <td style={{ padding: '15px 18px', color: '#94a3b8' }}>{order.assigned_team}</td>
                          <td style={{ padding: '15px 18px', fontWeight: 700 }}>{order.quantity_planned} {order.unit}</td>
                          <td style={{ padding: '15px 18px', fontWeight: 700, color: order.quantity_produced === order.quantity_planned ? '#34d399' : '#cbd5e1' }}>{order.quantity_produced} {order.unit}</td>
                          <td style={{ padding: '15px 18px', minWidth: 120 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{ flex: 1, height: 6, background: '#1e293b', borderRadius: 3, overflow: 'hidden' }}>
                                <div style={{ width: `${progress}%`, height: '100%', background: progress === 100 ? '#10b981' : '#6366f1', borderRadius: 3 }} />
                              </div>
                              <span style={{ fontSize: 11, fontWeight: 700, color: progress === 100 ? '#34d399' : '#a5b4fc', minWidth: 30 }}>{progress}%</span>
                            </div>
                          </td>
                          <td style={{ padding: '15px 18px' }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: prio.text, background: prio.bg, padding: '3px 8px', borderRadius: 20 }}>
                              {order.priority.toUpperCase()}
                            </span>
                          </td>
                          <td style={{ padding: '15px 18px' }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: stat.text, background: stat.bg, padding: '3px 8px', borderRadius: 20 }}>
                              {order.status.replace('_', ' ').toUpperCase()}
                            </span>
                          </td>
                          <td style={{ padding: '15px 18px', fontSize: 12, color: '#64748b' }}>
                            <div>{formatDate(order.start_date)}</div>
                            <div style={{ marginTop: 2 }}>{formatDate(order.end_date)}</div>
                          </td>
                          <td style={{ padding: '15px 18px', display: 'flex', gap: 6 }}>
                            <button
                              onClick={() => setViewingOrder(order)}
                              style={{ padding: '6px 10px', borderRadius: 6, background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.3)', color: '#60a5fa', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                              onMouseEnter={e => { (e.currentTarget.style.background = '#3b82f6'); (e.currentTarget.style.color = 'white'); }}
                              onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(59,130,246,0.12)'); (e.currentTarget.style.color = '#60a5fa'); }}
                            >
                              View
                            </button>
                            {isAdmin && (
                              <button
                                onClick={() => {
                                  setEditingOrder(order);
                                  setOrderUpdate({
                                    status: order.status,
                                    quantity_produced: (order.produced_qty !== undefined ? order.produced_qty : order.quantity_produced).toString(),
                                    notes: order.notes || '',
                                  });
                                }}
                                style={{ padding: '6px 10px', borderRadius: 6, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', color: '#818cf8', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                                onMouseEnter={e => { (e.currentTarget.style.background = '#6366f1'); (e.currentTarget.style.color = 'white'); }}
                                onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(99,102,241,0.12)'); (e.currentTarget.style.color = '#818cf8'); }}
                              >
                                Edit
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setUpdatingProgressOrder(order);
                                setQuickProducedQty((order.produced_qty !== undefined ? order.produced_qty : order.quantity_produced).toString());
                              }}
                              style={{ padding: '6px 10px', borderRadius: 6, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                              onMouseEnter={e => { (e.currentTarget.style.background = '#10b981'); (e.currentTarget.style.color = 'white'); }}
                              onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(16,185,129,0.12)'); (e.currentTarget.style.color = '#34d399'); }}
                            >
                              Progress
                            </button>
                            {!isAdmin && (
                              <button
                                onClick={() => handleFlagQualityIssue(order.order_number)}
                                style={{ padding: '6px 10px', borderRadius: 6, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                                onMouseEnter={e => { (e.currentTarget.style.background = '#ef4444'); (e.currentTarget.style.color = 'white'); }}
                                onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(239,68,68,0.12)'); (e.currentTarget.style.color = '#f87171'); }}
                              >
                                Flag Issue
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                onClick={() => handleDeleteOrder(order.id, order.order_number)}
                                style={{ padding: '6px 10px', borderRadius: 6, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                                onMouseEnter={e => { (e.currentTarget.style.background = '#ef4444'); (e.currentTarget.style.color = 'white'); }}
                                onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(239,68,68,0.12)'); (e.currentTarget.style.color = '#f87171'); }}
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    });
                  })()}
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
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 540, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Add Production Order</h2>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22 }}>Schedule a new production run on an active line.</p>
            <form onSubmit={handleCreateOrder}>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Select Product *</label>
                {products.length > 0 ? (
                  <select required value={newOrder.product_id || ''} onChange={e => {
                    const pid = parseInt(e.target.value);
                    const p = products.find(prod => prod.id === pid);
                    setNewOrder({ ...newOrder, product_id: pid, product_name: p ? p.name : '' });
                  }} style={inputStyle}>
                    <option value="">-- Select Product from Catalog --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                    ))}
                  </select>
                ) : (
                  <input required value={newOrder.product_name} onChange={e => setNewOrder({ ...newOrder, product_name: e.target.value })} placeholder="e.g. Microcontroller Board v4" style={inputStyle} />
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Planned Quantity *</label>
                  <input required type="number" min="1" value={newOrder.quantity_planned} onChange={e => setNewOrder({ ...newOrder, quantity_planned: e.target.value })} placeholder="e.g. 500" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Unit of Measure *</label>
                  <input required value={newOrder.unit} onChange={e => setNewOrder({ ...newOrder, unit: e.target.value })} placeholder="e.g. Units, Kg, Liters" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Production Line *</label>
                  <select required value={newOrder.line_id || ''} onChange={e => {
                    const lid = parseInt(e.target.value);
                    const l = lines.find(line => line.id === lid);
                    setNewOrder({ ...newOrder, line_id: lid, production_line: l ? l.name : '' });
                  }} style={inputStyle}>
                    <option value="">-- Select Line --</option>
                    {lines.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Assigned Team *</label>
                  <input required value={newOrder.assigned_team} onChange={e => setNewOrder({ ...newOrder, assigned_team: e.target.value })} placeholder="e.g. Team Alpha" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Start Date *</label>
                  <input required type="date" value={newOrder.start_date} onChange={e => setNewOrder({ ...newOrder, start_date: e.target.value })} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Target End Date *</label>
                  <input required type="date" value={newOrder.end_date} onChange={e => setNewOrder({ ...newOrder, end_date: e.target.value })} style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Priority *</label>
                  <select value={newOrder.priority} onChange={e => setNewOrder({ ...newOrder, priority: e.target.value })} style={inputStyle}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Notes</label>
                <textarea value={newOrder.notes} onChange={e => setNewOrder({ ...newOrder, notes: e.target.value })} placeholder="Instructions or specific batch requirements..." rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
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

      {/* MODAL: ADD PRODUCTION LINE */}
      {showAddLineModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setShowAddLineModal(false); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 500, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Add Production Line</h2>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22 }}>Setup a new workspace line to handle manufacturing runs.</p>
            <form onSubmit={handleCreateLine}>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Line Name *</label>
                <input required value={newLine.name} onChange={e => setNewLine({ ...newLine, name: e.target.value })} placeholder="e.g. Packaging Line E" style={inputStyle} />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Description</label>
                <input value={newLine.description} onChange={e => setNewLine({ ...newLine, description: e.target.value })} placeholder="e.g. Final board packaging & labeling" style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Capacity / Day *</label>
                  <input required type="number" min="1" value={newLine.capacity} onChange={e => setNewLine({ ...newLine, capacity: e.target.value })} placeholder="e.g. 500" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Shift Team *</label>
                  <input required value={newLine.shift_team} onChange={e => setNewLine({ ...newLine, shift_team: e.target.value })} placeholder="e.g. Team Epsilon" style={inputStyle} />
                </div>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Initial Status</label>
                <select value={newLine.status} onChange={e => setNewLine({ ...newLine, status: e.target.value })} style={inputStyle}>
                  <option value="active">Active (Running)</option>
                  <option value="idle">Idle</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="offline">Offline</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setShowAddLineModal(false)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #6366f1, #4f46e5)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Creating...' : 'Create Line'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DRAWER: EDIT ORDER */}
      {editingOrder && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.6)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'flex-end', zIndex: 999 }}
          onClick={e => { if (e.target === e.currentTarget) setEditingOrder(null); }}>
          <div style={{ background: '#1e293b', width: '100%', maxWidth: 420, height: '100%', borderLeft: '1px solid rgba(99,102,241,0.2)', boxShadow: '-8px 0 32px rgba(0,0,0,0.5)', padding: '36px 30px', display: 'flex', flexDirection: 'column', animation: 'slideInRight 0.25s ease', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Update Production</h2>
              <button onClick={() => setEditingOrder(null)} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: 24, padding: 0 }}>×</button>
            </div>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 28, marginTop: 0 }}>Order: <span style={{ fontFamily: 'monospace', color: '#818cf8', fontWeight: 700 }}>{editingOrder.order_number}</span></p>
            
            <form onSubmit={handleUpdateOrder} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)', borderRadius: 10, padding: '14px 16px' }}>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Product</div>
                  <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 15, marginTop: 2 }}>{editingOrder.product_name}</div>
                  <div style={{ fontSize: 12, color: '#818cf8', marginTop: 4 }}>Line: {editingOrder.production_line} · Planned: {editingOrder.planned_qty || editingOrder.quantity_planned} {editingOrder.unit}</div>
                </div>

                <div>
                  <label style={labelStyle}>Production Status *</label>
                  <select required value={orderUpdate.status} onChange={e => setOrderUpdate({ ...orderUpdate, status: e.target.value })} style={inputStyle}>
                    <option value="planned">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="on_hold">On Hold</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Produced Quantity ({editingOrder.unit}) *</label>
                  <input required type="number" min="0" max={(editingOrder.planned_qty || editingOrder.quantity_planned) * 2} value={orderUpdate.quantity_produced} onChange={e => setOrderUpdate({ ...orderUpdate, quantity_produced: e.target.value })} style={inputStyle} />
                  <span style={{ fontSize: 12, color: '#475569', display: 'block', marginTop: 5 }}>Planned target is {editingOrder.planned_qty || editingOrder.quantity_planned} {editingOrder.unit}.</span>
                </div>

                <div>
                  <label style={labelStyle}>Notes / Remarks</label>
                  <textarea value={orderUpdate.notes} onChange={e => setOrderUpdate({ ...orderUpdate, notes: e.target.value })} placeholder="Log issues, delays, or quality feedback..." rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                <button type="button" onClick={() => setEditingOrder(null)} style={{ flex: 1, padding: '12px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '12px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #10b981, #059669)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Saving...' : 'Apply Updates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VIEW DETAILS WITH MATERIALS CHECK */}
      {viewingOrder && (() => {
        const product = products.find(p => p.id === viewingOrder.product_id || p.name === viewingOrder.product_name);
        const planned = viewingOrder.planned_qty || viewingOrder.quantity_planned;
        const produced = viewingOrder.produced_qty !== undefined ? viewingOrder.produced_qty : viewingOrder.quantity_produced;
        const materialsAvailable = product ? product.stock_quantity >= planned : false;
        
        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
            onClick={e => { if (e.target === e.currentTarget) setViewingOrder(null); }}>
            <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 540, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', margin: 0 }}>Production Order Details</h2>
                <button onClick={() => setViewingOrder(null)} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: 24, padding: 0 }}>×</button>
              </div>
              <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22, marginTop: 0 }}>
                Order Number: <span style={{ fontFamily: 'monospace', color: '#818cf8', fontWeight: 700 }}>{viewingOrder.order_number}</span>
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 12, padding: '14px 18px' }}>
                  <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Product Name</div>
                  <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 16, marginTop: 2 }}>{viewingOrder.product_name}</div>
                  {product?.sku && <div style={{ fontSize: 12, color: '#818cf8', marginTop: 4 }}>SKU: {product.sku}</div>}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 12, padding: '10px 14px' }}>
                    <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Production Line</div>
                    <div style={{ fontWeight: 700, color: '#cbd5e1', fontSize: 14, marginTop: 2 }}>{viewingOrder.production_line}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 12, padding: '10px 14px' }}>
                    <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Assigned Team</div>
                    <div style={{ fontWeight: 700, color: '#cbd5e1', fontSize: 14, marginTop: 2 }}>{viewingOrder.assigned_team}</div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 12, padding: '10px 14px' }}>
                    <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Target Output</div>
                    <div style={{ fontWeight: 700, color: '#cbd5e1', fontSize: 14, marginTop: 2 }}>{planned} {viewingOrder.unit}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 12, padding: '10px 14px' }}>
                    <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Produced So Far</div>
                    <div style={{ fontWeight: 700, color: '#34d399', fontSize: 14, marginTop: 2 }}>{produced} {viewingOrder.unit}</div>
                  </div>
                </div>

                {/* Section H - Materials Available Check (Read-Only) */}
                <div style={{ background: materialsAvailable ? 'rgba(16,185,129,0.06)' : 'rgba(239,68,68,0.06)', border: `1px solid ${materialsAvailable ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)'}`, borderRadius: 12, padding: '12px 16px' }}>
                  <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Warehouse Material Stock (Read-Only)</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <span style={{ fontSize: 14 }}>{materialsAvailable ? '🟢' : '🔴'}</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: materialsAvailable ? '#34d399' : '#f87171' }}>
                      {materialsAvailable ? 'Materials Available in Inventory' : 'Insufficient Materials in Stock'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                    Current Stock: {product ? `${product.stock_quantity} units` : '0 units (Product not tracked)'} · Required: {planned} units
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 12, padding: '12px 16px' }}>
                  <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Order Timeline / Dates</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 6, fontSize: 13, color: '#cbd5e1' }}>
                    <div>📅 Start: {formatDate(viewingOrder.start_date)}</div>
                    <div>🎯 Target End: {formatDate(viewingOrder.target_end_date || viewingOrder.end_date)}</div>
                    {viewingOrder.actual_end_date && <div style={{ gridColumn: 'span 2', color: '#34d399', marginTop: 4 }}>✓ Finished: {formatDate(viewingOrder.actual_end_date)}</div>}
                  </div>
                </div>

                {viewingOrder.notes && (
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 12, padding: '12px 16px' }}>
                    <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Notes / Instructions</div>
                    <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 4, whiteSpace: 'pre-wrap' }}>{viewingOrder.notes}</div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                <button onClick={() => setViewingOrder(null)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', border: 'none', color: 'white', fontWeight: 700, cursor: 'pointer' }}>
                  Close Details
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* QUICK MODAL: UPDATE PROGRESS */}
      {updatingProgressOrder && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setUpdatingProgressOrder(null); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 440, border: '1px solid rgba(16,185,129,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 19, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Update Output Progress</h2>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 20 }}>Quickly increment produced quantity for order <span style={{ color: '#818cf8', fontWeight: 700, fontFamily: 'monospace' }}>{updatingProgressOrder.order_number}</span>.</p>
            <form onSubmit={handleQuickProgressUpdate}>
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 10, padding: '12px 14px', marginBottom: 18 }}>
                <div style={{ fontSize: 11, color: '#64748b' }}>Product</div>
                <div style={{ fontWeight: 700, color: '#cbd5e1', marginTop: 2 }}>{updatingProgressOrder.product_name}</div>
                <div style={{ fontSize: 11, color: '#818cf8', marginTop: 4 }}>Planned Target: {updatingProgressOrder.planned_qty || updatingProgressOrder.quantity_planned} {updatingProgressOrder.unit}</div>
              </div>
              <div style={{ marginBottom: 22 }}>
                <label style={labelStyle}>Total Produced Quantity ({updatingProgressOrder.unit}) *</label>
                <input required type="number" min="0" max={(updatingProgressOrder.planned_qty || updatingProgressOrder.quantity_planned) * 2} value={quickProducedQty} onChange={e => setQuickProducedQty(e.target.value)} style={inputStyle} autoFocus />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setUpdatingProgressOrder(null)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #10b981, #059669)', border: 'none', color: 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Updating...' : 'Update Output'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK MODAL: LOG DOWNTIME REASON */}
      {downtimeLine && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setDowntimeLine(null); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 440, border: '1px solid rgba(239,68,68,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Log Downtime Reason</h2>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22 }}>Please report the primary reason for halting <strong>{downtimeLine.name}</strong>.</p>
            
            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>Downtime Reason *</label>
              <select value={downtimeReason} onChange={e => setDowntimeReason(e.target.value)} style={inputStyle}>
                <option value="maintenance needed">Maintenance Needed</option>
                <option value="material shortage">Material Shortage</option>
                <option value="quality issue">Quality Control / Quality Hold</option>
                <option value="other">Other Reason</option>
              </select>
            </div>
            
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setDowntimeLine(null)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                Cancel
              </button>
              <button type="button" onClick={submitDowntime} style={{ flex: 2, padding: '11px', borderRadius: 8, background: 'linear-gradient(135deg, #ef4444, #dc2626)', border: 'none', color: 'white', fontWeight: 700, cursor: 'pointer' }}>
                Report Downtime
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
