"use client";

import { useEffect, useState, useCallback } from 'react';
import { manufacturingApi, WarehouseLocation, WarehouseSummary } from '@/lib/manufacturingApi';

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
const disabledInputStyle: React.CSSProperties = {
  width: '100%', padding: '11px 14px', borderRadius: 8,
  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)',
  color: '#64748b', fontSize: 14, boxSizing: 'border-box',
  outline: 'none', cursor: 'not-allowed'
};
const labelStyle: React.CSSProperties = {
  display: 'block', marginBottom: 7, fontSize: 13,
  color: '#94a3b8', fontWeight: 600, letterSpacing: '0.3px',
};

export default function WarehousePage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState<WarehouseLocation[]>([]);
  const [summary, setSummary] = useState<WarehouseSummary>({
    total_locations: 0,
    low_stock_locations: 0,
    total_items: 0,
    zones_list: [],
  });

  // Filters
  const [activeZoneTab, setActiveZoneTab] = useState('All');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingLoc, setEditingLoc] = useState<WarehouseLocation | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Forms
  const [newLoc, setNewLoc] = useState({
    zone: '',
    aisle: '',
    rack: '',
    bin: '',
    product_name: '',
    sku: '',
    quantity: '',
    min_quantity: '',
    max_capacity: '',
  });

  const [locUpdate, setLocUpdate] = useState({
    quantity: '0',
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
      const summaryData = await manufacturingApi.getWarehouseSummary();
      setSummary(summaryData);

      const locsData = await manufacturingApi.getWarehouseLocations();
      setLocations(locsData);
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to load warehouse database.'));
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getNextAisle = () => {
    const aisleNums = locations
      .map(loc => {
        const match = loc.aisle.match(/\d+/);
        return match ? parseInt(match[0], 10) : null;
      })
      .filter((n): n is number => n !== null);

    const maxNum = aisleNums.length > 0 ? Math.max(...aisleNums) : 0;
    const nextNum = maxNum + 1;
    return `Aisle ${String(nextNum).padStart(2, '0')}`;
  };

  const isAisleDuplicate = newLoc.aisle.trim() !== '' && locations.some(
    loc => loc.aisle.toLowerCase().trim() === newLoc.aisle.toLowerCase().trim()
  );

  const getNextSku = () => {
    const skuNums = locations
      .map(loc => {
        const match = loc.sku.match(/\d+/);
        return match ? parseInt(match[0], 10) : null;
      })
      .filter((n): n is number => n !== null);

    const maxNum = skuNums.length > 0 ? Math.max(...skuNums) : 0;
    const nextNum = maxNum + 1;
    return `SKU${String(nextNum).padStart(4, '0')}`;
  };

  const isSkuDuplicate = newLoc.sku.trim() !== '' && locations.some(
    loc => loc.sku.toLowerCase().trim() === newLoc.sku.toLowerCase().trim()
  );

  // Handle Add Location
  const handleCreateLoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const qty = parseInt(newLoc.quantity) || 0;
      const minQty = parseInt(newLoc.min_quantity) || 0;
      const maxCap = parseInt(newLoc.max_capacity) || 0;

      if (qty < 0 || minQty < 0 || maxCap < 0) {
        throw new Error('Quantities and capacities must be positive integers.');
      }
      if (qty > maxCap) {
        throw new Error('Current quantity cannot exceed maximum capacity.');
      }

      await manufacturingApi.createWarehouseLocation({
        zone: newLoc.zone,
        aisle: newLoc.aisle,
        rack: newLoc.rack,
        bin: newLoc.bin,
        product_name: newLoc.product_name,
        sku: newLoc.sku,
        quantity: qty,
        min_quantity: minQty,
        max_capacity: maxCap,
      });

      addToast('success', `Warehouse location ${newLoc.zone}-${newLoc.aisle}-${newLoc.rack}-${newLoc.bin} created.`);
      setShowAddModal(false);
      setNewLoc({
        zone: '',
        aisle: '',
        rack: '',
        bin: '',
        product_name: '',
        sku: '',
        quantity: '',
        min_quantity: '',
        max_capacity: '',
      });
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to create warehouse location.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Update Quantity (Admins only)
  const handleUpdateQty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLoc) return;
    setSubmitting(true);
    try {
      const qty = parseInt(locUpdate.quantity);
      if (isNaN(qty) || qty < 0) throw new Error('Quantity must be non-negative.');
      if (qty > editingLoc.max_capacity) throw new Error(`Quantity exceeds max capacity of ${editingLoc.max_capacity}.`);

      await manufacturingApi.updateWarehouseLocation(editingLoc.id, {
        quantity: qty,
      });

      addToast('success', `Location stock levels updated.`);
      setEditingLoc(null);
      fetchData();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to adjust warehouse quantity.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Derived Data
  const zones = ['All', ...Array.from(new Set(locations.map(l => l.zone).filter(Boolean)))];
  const filteredLocs = locations.filter(l => {
    return activeZoneTab === 'All' || l.zone === activeZoneTab;
  });

  const getStockStatus = (qty: number, min: number) => {
    if (qty === 0) return { text: 'Empty', color: '#ef4444', bg: 'rgba(239,68,68,0.12)' };
    if (qty <= min) return { text: 'Low Stock', color: '#fbbf24', bg: 'rgba(245,158,11,0.12)' };
    return { text: 'OK', color: '#10b981', bg: 'rgba(16,185,129,0.12)' };
  };

  // Styling tab
  const tabStyle = (zName: string): React.CSSProperties => ({
    padding: '9px 18px', borderRadius: 8, fontSize: 13, fontWeight: 600,
    cursor: 'pointer', border: 'none', transition: 'all 0.2s',
    background: activeZoneTab === zName ? 'rgba(99,102,241,0.18)' : 'transparent',
    color: activeZoneTab === zName ? '#818cf8' : '#64748b',
    borderBottom: activeZoneTab === zName ? '2px solid #6366f1' : '2px solid transparent',
  });

  return (
    <>
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        input:focus, textarea:focus, select:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .row-hover:hover { background: rgba(255,255,255,0.025) !important; }
        .low-stock-row { background: rgba(245,158,11,0.03) !important; }
        .low-stock-row:hover { background: rgba(245,158,11,0.05) !important; }
      `}</style>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div style={{ maxWidth: 1320, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
              Warehouse & Storage
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Manage rack placements, bin positions, stock levels, and threshold alerts.</p>
          </div>
          <button
            onClick={() => {
              const nextAisle = getNextAisle();
              const nextSku = getNextSku();
              setNewLoc(prev => ({
                ...prev,
                aisle: nextAisle,
                sku: nextSku,
              }));
              setShowAddModal(true);
            }}
            style={{ padding: '11px 22px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14, boxShadow: '0 4px 14px rgba(99,102,241,0.4)', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add Location
          </button>
        </div>

        {/* Summary KPIs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18, marginBottom: 32 }}>
          {[
            { label: 'Total Locations', value: summary.total_locations, icon: '📍', color: '#6366f1', borderLeft: '4px solid #6366f1' },
            { label: 'Low Stock Locations', value: summary.low_stock_locations, icon: '⚠️', color: '#fbbf24', borderLeft: '4px solid #fbbf24' },
            { label: 'Total items', value: summary.total_items.toLocaleString(), icon: '📦', color: '#10b981', borderLeft: '4px solid #10b981' },
            { label: 'Zones Count', value: summary.zones_list.length, icon: '🏢', color: '#a78bfa', borderLeft: '4px solid #a78bfa' },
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

        {/* Zone Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 24, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 0, overflowX: 'auto' }}>
          {zones.map(z => (
            <button key={z} style={tabStyle(z)} onClick={() => setActiveZoneTab(z)}>
              🏢 {z}
            </button>
          ))}
        </div>

        {/* Warehouse Table */}
        {loading && locations.length === 0 ? (
          <div style={{ background: 'rgba(15,23,42,0.7)', borderRadius: 14, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
            ⏳ Loading warehouse catalog...
          </div>
        ) : (
          <div style={{ background: 'rgba(15,23,42,0.7)', backdropFilter: 'blur(16px)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.04)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 1000 }}>
                <thead>
                  <tr style={{ background: 'rgba(31,41,55,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    {['Zone', 'Aisle', 'Rack', 'Bin', 'Product Name', 'SKU', 'Quantity', 'Min Qty', 'Capacity', 'Status', 'Actions'].map((h) => (
                      <th key={h} style={{ padding: '15px 18px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                  {filteredLocs.length === 0 ? (
                    <tr>
                      <td colSpan={11} style={{ padding: '60px 24px', textAlign: 'center', color: '#475569' }}>
                        <div style={{ fontSize: 36, marginBottom: 12 }}>📍</div>
                        No warehouse locations documented yet. Click "+ Add Location".
                      </td>
                    </tr>
                  ) : filteredLocs.map(loc => {
                    const status = getStockStatus(loc.quantity, loc.min_quantity);
                    const isLowStock = loc.quantity <= loc.min_quantity;

                    return (
                      <tr key={loc.id} className={isLowStock ? "low-stock-row" : "row-hover"} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s' }}>
                        <td style={{ padding: '15px 18px', fontWeight: 700, color: '#818cf8' }}>{loc.zone}</td>
                        <td style={{ padding: '15px 18px' }}>{loc.aisle}</td>
                        <td style={{ padding: '15px 18px' }}>{loc.rack}</td>
                        <td style={{ padding: '15px 18px' }}>{loc.bin}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 600, color: '#f1f5f9' }}>{loc.product_name}</td>
                        <td style={{ padding: '15px 18px', fontFamily: 'monospace', color: '#94a3b8' }}>{loc.sku}</td>
                        <td style={{ padding: '15px 18px', fontWeight: 700, fontSize: 15 }}>{loc.quantity}</td>
                        <td style={{ padding: '15px 18px', color: '#64748b' }}>{loc.min_quantity}</td>
                        <td style={{ padding: '15px 18px', color: '#cbd5e1' }}>{loc.max_capacity}</td>
                        <td style={{ padding: '15px 18px' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: status.color, background: status.bg, padding: '3px 8px', borderRadius: 20 }}>
                            {status.text.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '15px 18px' }}>
                          {isAdmin ? (
                            <button
                              onClick={() => {
                                setEditingLoc(loc);
                                setLocUpdate({
                                  quantity: loc.quantity.toString(),
                                });
                              }}
                              style={{ padding: '6px 13px', borderRadius: 6, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                              onMouseEnter={e => { (e.currentTarget.style.background = '#10b981'); (e.currentTarget.style.color = 'white'); }}
                              onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(16,185,129,0.12)'); (e.currentTarget.style.color = '#34d399'); }}
                            >
                              Edit Stock
                            </button>
                          ) : (
                            <span style={{ fontSize: 12, color: '#475569', fontStyle: 'italic' }}>ReadOnly</span>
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

      {/* MODAL: ADD LOCATION */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setShowAddModal(false); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 520, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Add Storage Location</h2>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22 }}>Register a new physical bin, aisle, or rack location.</p>
            <form onSubmit={handleCreateLoc}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Warehouse Zone *</label>
                  <input required value={newLoc.zone} onChange={e => setNewLoc({ ...newLoc, zone: e.target.value })} placeholder="e.g. Zone A" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Aisle Number (Auto-generated) *</label>
                  <input readOnly disabled value={newLoc.aisle} style={disabledInputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Rack / Shelf Location *</label>
                  <input required value={newLoc.rack} onChange={e => setNewLoc({ ...newLoc, rack: e.target.value })} placeholder="e.g. Rack 12" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Storage Bin / Box *</label>
                  <input required value={newLoc.bin} onChange={e => setNewLoc({ ...newLoc, bin: e.target.value })} placeholder="e.g. Bin B" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Product / Material Name *</label>
                  <input required value={newLoc.product_name} onChange={e => setNewLoc({ ...newLoc, product_name: e.target.value })} placeholder="e.g. Lithium-Ion Battery Pack" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>SKU / Part Code (Auto-generated) *</label>
                  <input readOnly disabled value={newLoc.sku} style={disabledInputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14, marginBottom: 24 }}>
                <div>
                  <label style={labelStyle}>Initial Stock Quantity *</label>
                  <input required type="number" min="0" value={newLoc.quantity} onChange={e => setNewLoc({ ...newLoc, quantity: e.target.value })} placeholder="0" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Minimum Safety Stock Threshold *</label>
                  <input required type="number" min="0" value={newLoc.min_quantity} onChange={e => setNewLoc({ ...newLoc, min_quantity: e.target.value })} placeholder="5" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Maximum Storage Capacity *</label>
                  <input required type="number" min="1" value={newLoc.max_capacity} onChange={e => setNewLoc({ ...newLoc, max_capacity: e.target.value })} placeholder="100" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #6366f1, #4f46e5)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Creating...' : 'Create Location'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT STOCK */}
      {editingLoc && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setEditingLoc(null); }}>
          <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: 480, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Adjust Warehouse Stock</h2>
            <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 8, padding: '12px 16px', marginBottom: 20 }}>
              <div style={{ fontSize: 13, color: '#64748b' }}>Location Placement</div>
              <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 15 }}>{editingLoc.zone}-{editingLoc.aisle}-{editingLoc.rack}-{editingLoc.bin}</div>
              <div style={{ fontSize: 12, color: '#10b981', marginTop: 2 }}>{editingLoc.product_name} (SKU: {editingLoc.sku}) · Max Limit: {editingLoc.max_capacity}</div>
            </div>
            <form onSubmit={handleUpdateQty}>
              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Current Physical Quantity *</label>
                <input required type="number" min="0" max={editingLoc.max_capacity} value={locUpdate.quantity} onChange={e => setLocUpdate({ ...locUpdate, quantity: e.target.value })} style={inputStyle} />
                <span style={{ fontSize: 12, color: '#475569', display: 'block', marginTop: 5 }}>Must be between 0 and {editingLoc.max_capacity}.</span>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setEditingLoc(null)} style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #10b981, #059669)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                  {submitting ? 'Applying...' : 'Apply Stock Level'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
