"use client";

import { useEffect, useState, useCallback } from 'react';
import { manufacturingApi, ProcurementRequest, ProcurementSummary } from '@/lib/manufacturingApi';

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

export default function ProcurementPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<ProcurementRequest[]>([]);
  const [summary, setSummary] = useState<ProcurementSummary>({
    pending_approvals: 0,
    urgent_requests: 0,
    approved_this_month: 0,
    total_spend_this_month: 0,
  });

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Forms
  const [newRequest, setNewRequest] = useState({
    item_name: '',
    quantity: '',
    unit: 'Units',
    estimated_cost: '', // standard rupees
    vendor_name: '',
    reason: '',
    priority: 'medium',
  });

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);
  const addToast = useCallback((type: ToastType, message: string) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);
  const dismissToast = (id: number) => setToasts(prev => prev.filter(t => t.id !== id));

  // Determine role
  useEffect(() => {
    const role = localStorage.getItem('role') || 'Employee';
    setIsAdmin(role === 'Admin' || role === 'SuperAdmin');
  }, []);

  // Fetch Data
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const summaryData = await manufacturingApi.getProcurementSummary();
      setSummary(summaryData);

      const reqsData = await manufacturingApi.getProcurementRequests({
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
      });
      setRequests(reqsData);
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to retrieve procurement requests.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, addToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle Create Request
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const qty = parseInt(newRequest.quantity);
      const estCost = Math.round(parseFloat(newRequest.estimated_cost) * 100); // paise

      if (isNaN(qty) || qty <= 0) throw new Error('Quantity must be a positive integer.');
      if (isNaN(estCost) || estCost < 0) throw new Error('Estimated cost must be positive.');

      await manufacturingApi.createProcurementRequest({
        item_name: newRequest.item_name,
        quantity: qty,
        unit: newRequest.unit,
        estimated_cost: estCost,
        vendor_name: newRequest.vendor_name,
        reason: newRequest.reason,
        priority: newRequest.priority as any,
      });

      addToast('success', `Procurement request for "${newRequest.item_name}" submitted successfully.`);
      setShowAddModal(false);
      setNewRequest({
        item_name: '',
        quantity: '',
        unit: 'Units',
        estimated_cost: '',
        vendor_name: '',
        reason: '',
        priority: 'medium',
      });
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to submit procurement request.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Handle status update
  const handleUpdateStatus = async (id: number, nextStatus: string) => {
    try {
      await manufacturingApi.updateProcurementStatus(id, nextStatus);
      addToast('success', `Procurement request updated to ${nextStatus}.`);
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, `Failed to update status to ${nextStatus}.`));
    }
  };

  // Format Helpers
  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR'
    });
  };

  return (
    <>
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        input:focus, textarea:focus, select:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .row-hover:hover { background: rgba(255,255,255,0.025) !important; }
      `}</style>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div style={{ maxWidth: 1320, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
              Procurement Requests
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Request raw materials, manage approvals, and track ordering cycles.</p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            style={{ padding: '11px 22px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14, boxShadow: '0 4px 14px rgba(99,102,241,0.4)', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> New Request
          </button>
        </div>

        {/* KPI Summary Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18, marginBottom: 32 }}>
          {[
            { label: 'Pending Approvals', value: summary.pending_approvals, icon: '⏳', color: '#3b82f6', borderLeft: '4px solid #3b82f6' },
            { label: 'Urgent Requests', value: summary.urgent_requests, icon: '🚨', color: '#ef4444', borderLeft: '4px solid #ef4444' },
            { label: 'Approved This Month', value: summary.approved_this_month, icon: '✅', color: '#10b981', borderLeft: '4px solid #10b981' },
            { label: 'Total Spend (Month)', value: formatCurrency(summary.total_spend_this_month), icon: '💰', color: '#a78bfa', borderLeft: '4px solid #a78bfa' },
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
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>Requests Catalog</h2>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...inputStyle, width: 160 }}>
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="ordered">Ordered</option>
              <option value="received">Received</option>
            </select>
            <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} style={{ ...inputStyle, width: 140 }}>
              <option value="">All Priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        {/* Procurement Requests Table */}
        {loading && requests.length === 0 ? (
          <div style={{ background: 'rgba(15,23,42,0.7)', borderRadius: 14, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
            ⏳ Loading procurement registry...
          </div>
        ) : (
          <div style={{ background: 'rgba(15,23,42,0.7)', backdropFilter: 'blur(16px)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.04)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 1000 }}>
                <thead>
                  <tr style={{ background: 'rgba(31,41,55,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    {['Item Requested', 'Quantity', 'Vendor Name', 'Estimated Cost', 'Reason / Notes', 'Priority', 'Requested By', 'Status', 'Actions'].map((h) => (
                      <th key={h} style={{ padding: '15px 18px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                  {requests.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ padding: '60px 24px', textAlign: 'center', color: '#475569' }}>
                        <div style={{ fontSize: 36, marginBottom: 12 }}>🛒</div>
                        No procurement requests recorded. Click "+ New Request" to file one.
                      </td>
                    </tr>
                  ) : requests.map(req => {
                    const priorityColors = {
                      urgent: { text: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
                      high: { text: '#fbbf24', bg: 'rgba(245,158,11,0.12)' },
                      medium: { text: '#60a5fa', bg: 'rgba(96,165,250,0.12)' },
                      low: { text: '#94a3b8', bg: 'rgba(148,163,184,0.12)' },
                    };
                    const prio = priorityColors[req.priority] || priorityColors.medium;

                    const statusColors = {
                      draft: { text: '#94a3b8', bg: 'rgba(148,163,184,0.12)' },
                      submitted: { text: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
                      approved: { text: '#10b981', bg: 'rgba(16,185,129,0.12)' },
                      rejected: { text: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
                      ordered: { text: '#a78bfa', bg: 'rgba(167,139,250,0.12)' },
                      received: { text: '#14b8a6', bg: 'rgba(20,184,166,0.12)' },
                    };
                    const stat = statusColors[req.status] || statusColors.submitted;

                    return (
                      <tr key={req.id} className="row-hover" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s' }}>
                        <td style={{ padding: '15px 18px', fontWeight: 600, color: '#f1f5f9' }}>{req.item_name}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700 }}>{req.quantity} {req.unit}</td>
                        <td style={{ padding: '15px 18px' }}>{req.vendor_name}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700, color: '#f8fafc' }}>{formatCurrency(req.estimated_cost)}</td>
                        <td style={{ padding: '15px 18px', color: '#94a3b8', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={req.reason}>{req.reason}</td>
                        <td style={{ padding: '15px 18px' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: prio.text, background: prio.bg, padding: '3px 8px', borderRadius: 20 }}>
                            {req.priority.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '15px 18px', color: '#cbd5e1' }}>User #{req.requested_by}</td>
                        <td style={{ padding: '15px 18px' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: stat.text, background: stat.bg, padding: '3px 8px', borderRadius: 20 }}>
                            {req.status.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '15px 18px' }}>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {req.status === 'submitted' && (
                              isAdmin ? (
                                <>
                                  <button
                                    onClick={() => handleUpdateStatus(req.id, 'approved')}
                                    style={{ padding: '5px 10px', borderRadius: 5, background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                                  >
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => handleUpdateStatus(req.id, 'rejected')}
                                    style={{ padding: '5px 10px', borderRadius: 5, background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                                  >
                                    Reject
                                  </button>
                                </>
                              ) : (
                                <span style={{ fontSize: 12, color: '#64748b', fontStyle: 'italic' }}>Pending Admin</span>
                              )
                            )}

                            {req.status === 'approved' && (
                              <button
                                onClick={() => handleUpdateStatus(req.id, 'ordered')}
                                style={{ padding: '5px 10px', borderRadius: 5, background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.3)', color: '#a78bfa', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                              >
                                Mark Ordered
                              </button>
                            )}

                            {req.status === 'ordered' && (
                              <button
                                onClick={() => handleUpdateStatus(req.id, 'received')}
                                style={{ padding: '5px 10px', borderRadius: 5, background: 'rgba(20,184,166,0.15)', border: '1px solid rgba(20,184,166,0.3)', color: '#14b8a6', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                              >
                                Mark Received
                              </button>
                            )}

                            {req.status === 'received' && (
                              <span style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>Fulfilled ✓</span>
                            )}
                            {req.status === 'rejected' && (
                              <span style={{ fontSize: 12, color: '#ef4444', fontWeight: 600 }}>Rejected ✕</span>
                            )}
                          </div>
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

      {/* MODAL: NEW REQUEST */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setShowAddModal(false); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 500, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>New Procurement Request</h2>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22 }}>File a request for ordering materials or equipment.</p>
            <form onSubmit={handleCreateRequest}>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Item Name *</label>
                <input required value={newRequest.item_name} onChange={e => setNewRequest({ ...newRequest, item_name: e.target.value })} placeholder="e.g. Copper wiring reels (500m)" style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Quantity Requested *</label>
                  <input required type="number" min="1" value={newRequest.quantity} onChange={e => setNewRequest({ ...newRequest, quantity: e.target.value })} placeholder="e.g. 10" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Unit of Measure *</label>
                  <input required value={newRequest.unit} onChange={e => setNewRequest({ ...newRequest, unit: e.target.value })} placeholder="e.g. Reels, Units, Tons" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Estimated Cost (₹) *</label>
                  <input required type="number" step="0.01" min="0" value={newRequest.estimated_cost} onChange={e => setNewRequest({ ...newRequest, estimated_cost: e.target.value })} placeholder="0.00" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Vendor Name *</label>
                  <input required value={newRequest.vendor_name} onChange={e => setNewRequest({ ...newRequest, vendor_name: e.target.value })} placeholder="e.g. Global Electricals" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Priority *</label>
                  <select value={newRequest.priority} onChange={e => setNewRequest({ ...newRequest, priority: e.target.value })} style={inputStyle}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Reason / Justification *</label>
                <textarea required value={newRequest.reason} onChange={e => setNewRequest({ ...newRequest, reason: e.target.value })} placeholder="State the purpose (e.g. Needed for order #PR0043)..." rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #6366f1, #4f46e5)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
