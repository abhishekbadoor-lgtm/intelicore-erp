"use client";

import { useEffect, useState, useCallback } from 'react';
import { manufacturingApi, QualityCheck, QualitySummary, ProductionOrder } from '@/lib/manufacturingApi';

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

export default function QualityPage() {
  const [loading, setLoading] = useState(true);
  const [checks, setChecks] = useState<QualityCheck[]>([]);
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [summary, setSummary] = useState<QualitySummary>({
    total_checks: 0,
    pass_rate_percent: 0,
    failed_units_total: 0,
    most_common_defect: 'None',
  });

  // Filters
  const [resultFilter, setResultFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Forms
  const [newCheck, setNewCheck] = useState({
    product_name: '',
    batch_number: '',
    production_order_id: '',
    check_date: '',
    total_units_checked: '',
    units_passed: '',
    defect_type: '',
    remarks: '',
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
      const summaryData = await manufacturingApi.getQualitySummary();
      setSummary(summaryData);

      const checksData = await manufacturingApi.getQualityChecks({
        result: resultFilter || undefined,
        start_date: startDateFilter || undefined,
        end_date: endDateFilter || undefined,
      });
      setChecks(checksData);

      const ordersData = await manufacturingApi.getProductionOrders();
      setOrders(ordersData);
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to fetch quality inspections.'));
    } finally {
      setLoading(false);
    }
  }, [resultFilter, startDateFilter, endDateFilter, addToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle Create Inspection
  const handleCreateCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const totalChecked = parseInt(newCheck.total_units_checked);
      const passed = parseInt(newCheck.units_passed);
      
      if (isNaN(totalChecked) || totalChecked <= 0) throw new Error('Total units checked must be a positive integer.');
      if (isNaN(passed) || passed < 0) throw new Error('Units passed must be non-negative.');
      if (passed > totalChecked) throw new Error('Units passed cannot exceed total units checked.');

      const failed = totalChecked - passed;
      let result = 'passed';
      if (passed === 0) {
        result = 'failed';
      } else if (failed > 0) {
        result = 'partial';
      }

      await manufacturingApi.createQualityCheck({
        product_name: newCheck.product_name,
        batch_number: newCheck.batch_number,
        production_order_id: newCheck.production_order_id ? parseInt(newCheck.production_order_id) : undefined,
        check_date: newCheck.check_date,
        total_units_checked: totalChecked,
        units_passed: passed,
        units_failed: failed,
        defect_type: newCheck.defect_type || undefined,
        result: result as any,
        remarks: newCheck.remarks || undefined,
      });

      addToast('success', `Quality check logged for "${newCheck.product_name}" (Batch ${newCheck.batch_number}).`);
      setShowAddModal(false);
      setNewCheck({
        product_name: '',
        batch_number: '',
        production_order_id: '',
        check_date: '',
        total_units_checked: '',
        units_passed: '',
        defect_type: '',
        remarks: '',
      });
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to log quality inspection.'));
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  return (
    <>
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        input:focus, textarea:focus, select:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .row-hover:hover { background: rgba(255,255,255,0.025) !important; }
        .failed-check-row { background: rgba(239,68,68,0.03) !important; }
        .failed-check-row:hover { background: rgba(239,68,68,0.05) !important; }
      `}</style>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div style={{ maxWidth: 1320, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
              Quality Control (QA)
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Log batch inspections, track defect types, and manage product compliance.</p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            style={{ padding: '11px 22px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14, boxShadow: '0 4px 14px rgba(99,102,241,0.4)', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Submit Quality Check
          </button>
        </div>

        {/* KPI stat cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18, marginBottom: 32 }}>
          {[
            { label: 'Total Checks', value: summary.total_checks, icon: '✅', color: '#6366f1', borderLeft: '4px solid #6366f1' },
            { label: 'Pass Rate %', value: `${summary.pass_rate_percent}%`, icon: '📈', color: '#10b981', borderLeft: '4px solid #10b981' },
            { label: 'Failed Units', value: summary.failed_units_total.toLocaleString(), icon: '✕', color: '#ef4444', borderLeft: '4px solid #ef4444' },
            { label: 'Most Common Defect', value: summary.most_common_defect, icon: '⚠️', color: '#fbbf24', borderLeft: '4px solid #fbbf24' },
          ].map((kpi, i) => (
            <div key={i} style={{ background: 'rgba(30,41,59,0.5)', backdropFilter: 'blur(12px)', borderRadius: 14, padding: '20px 22px', border: '1px solid rgba(255,255,255,0.05)', borderLeft: kpi.borderLeft, display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ fontSize: 22, width: 48, height: 48, borderRadius: 12, background: `${kpi.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{kpi.icon}</div>
              <div>
                <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{kpi.label}</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }} title={String(kpi.value)}>{kpi.value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Filter bar */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>Inspections Log</h2>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <select value={resultFilter} onChange={e => setResultFilter(e.target.value)} style={{ ...inputStyle, width: 150 }}>
              <option value="">All Results</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
              <option value="partial">Partial</option>
            </select>
            <input type="date" value={startDateFilter} onChange={e => setStartDateFilter(e.target.value)} style={{ ...inputStyle, width: 140 }} placeholder="Start Date" />
            <input type="date" value={endDateFilter} onChange={e => setEndDateFilter(e.target.value)} style={{ ...inputStyle, width: 140 }} placeholder="End Date" />
          </div>
        </div>

        {/* Quality Checks Table */}
        {loading && checks.length === 0 ? (
          <div style={{ background: 'rgba(15,23,42,0.7)', borderRadius: 14, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
            ⏳ Loading quality database...
          </div>
        ) : (
          <div style={{ background: 'rgba(15,23,42,0.7)', backdropFilter: 'blur(16px)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.04)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 1100 }}>
                <thead>
                  <tr style={{ background: 'rgba(31,41,55,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    {['Product', 'Batch #', 'Production Run', 'Checked By', 'Date', 'Checked', 'Passed', 'Failed', 'Pass Rate Bar', 'Defect Type', 'Result', 'Remarks'].map((h) => (
                      <th key={h} style={{ padding: '15px 18px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                  {checks.length === 0 ? (
                    <tr>
                      <td colSpan={12} style={{ padding: '60px 24px', textAlign: 'center', color: '#475569' }}>
                        <div style={{ fontSize: 36, marginBottom: 12 }}>✅</div>
                        No quality checks logged yet. Click "+ Submit Quality Check".
                      </td>
                    </tr>
                  ) : checks.map(check => {
                    const passRate = check.total_units_checked > 0
                      ? Math.round((check.units_passed / check.total_units_checked) * 100)
                      : 0;

                    const statusColors = {
                      passed: { text: '#10b981', bg: 'rgba(16,185,129,0.12)' },
                      failed: { text: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
                      partial: { text: '#fbbf24', bg: 'rgba(245,158,11,0.12)' },
                    };
                    const stat = statusColors[check.result] || statusColors.passed;

                    const orderNum = orders.find(o => o.id === check.production_order_id)?.order_number || '—';

                    return (
                      <tr key={check.id} className={check.result === 'failed' ? "failed-check-row" : "row-hover"} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s' }}>
                        <td style={{ padding: '15px 18px', fontWeight: 600, color: '#f1f5f9' }}>{check.product_name}</td>
                        <td style={{ padding: '15px 18px', fontFamily: 'monospace', color: '#cbd5e1' }}>{check.batch_number}</td>
                        <td style={{ padding: '15px 18px', color: '#818cf8', fontWeight: 600 }}>{orderNum}</td>
                        <td style={{ padding: '15px 18px', color: '#94a3b8' }}>User #{check.checked_by}</td>
                        <td style={{ padding: '15px 18px', color: '#cbd5e1' }}>{formatDate(check.check_date)}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700 }}>{check.total_units_checked}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700, color: '#10b981' }}>{check.units_passed}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700, color: check.units_failed > 0 ? '#ef4444' : '#64748b' }}>{check.units_failed}</td>
                        <td style={{ padding: '15px 18px', minWidth: 100 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{ flex: 1, height: 5, background: '#1e293b', borderRadius: 3, overflow: 'hidden' }}>
                              <div style={{ width: `${passRate}%`, height: '100%', background: passRate === 100 ? '#10b981' : passRate >= 75 ? '#fbbf24' : '#ef4444' }} />
                            </div>
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8' }}>{passRate}%</span>
                          </div>
                        </td>
                        <td style={{ padding: '15px 18px', color: '#e2e8f0' }}>{check.defect_type || '—'}</td>
                        <td style={{ padding: '15px 18px' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: stat.text, background: stat.bg, padding: '3px 8px', borderRadius: 20 }}>
                            {check.result.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '15px 18px', color: '#94a3b8', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={check.remarks}>{check.remarks || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: SUBMIT QUALITY CHECK */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setShowAddModal(false); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 520, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Log Batch Inspection</h2>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22 }}>Submit quality parameters for a production batch.</p>
            <form onSubmit={handleCreateCheck}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Product Name *</label>
                  <input required value={newCheck.product_name} onChange={e => setNewCheck({ ...newCheck, product_name: e.target.value })} placeholder="e.g. Microcontroller Board v4" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Batch Number *</label>
                  <input required value={newCheck.batch_number} onChange={e => setNewCheck({ ...newCheck, batch_number: e.target.value })} placeholder="e.g. BATCH-2026-06" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Production Order (Optional)</label>
                  <select value={newCheck.production_order_id} onChange={e => {
                    const orderId = e.target.value;
                    const order = orders.find(o => o.id === parseInt(orderId));
                    setNewCheck({
                      ...newCheck,
                      production_order_id: orderId,
                      product_name: order ? order.product_name : newCheck.product_name,
                    });
                  }} style={inputStyle}>
                    <option value="">No Link</option>
                    {orders.map(o => <option key={o.id} value={o.id}>{o.order_number} ({o.product_name})</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Inspection Date *</label>
                  <input required type="date" value={newCheck.check_date} onChange={e => setNewCheck({ ...newCheck, check_date: e.target.value })} style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Units Checked *</label>
                  <input required type="number" min="1" value={newCheck.total_units_checked} onChange={e => setNewCheck({ ...newCheck, total_units_checked: e.target.value })} placeholder="e.g. 100" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Units Passed *</label>
                  <input required type="number" min="0" value={newCheck.units_passed} onChange={e => setNewCheck({ ...newCheck, units_passed: e.target.value })} placeholder="e.g. 98" style={inputStyle} />
                </div>
              </div>
              
              {/* Defect field (auto shows defect hint if units passed < total checked) */}
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Defect Type {newCheck.total_units_checked && newCheck.units_passed && parseInt(newCheck.units_passed) < parseInt(newCheck.total_units_checked) ? '*' : '(Optional)'}</label>
                <input value={newCheck.defect_type} onChange={e => setNewCheck({ ...newCheck, defect_type: e.target.value })} placeholder="e.g. Solder Bridging, Scratches" style={inputStyle} />
              </div>

              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Remarks</label>
                <textarea value={newCheck.remarks} onChange={e => setNewCheck({ ...newCheck, remarks: e.target.value })} placeholder="Log specific testing findings, environmental conditions..." rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #6366f1, #4f46e5)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Submitting...' : 'Log Inspection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
