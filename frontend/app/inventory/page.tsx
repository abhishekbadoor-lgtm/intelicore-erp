"use client";

import { useEffect, useState, useCallback } from 'react';
import { inventoryApi, Product, StockMovement } from '@/lib/inventoryApi';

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

// ── Main Page ─────────────────────────────────────────────────────────────────
type TabId = 'products' | 'movements' | 'alerts';

export default function InventoryPage() {
  const [activeTab, setActiveTab] = useState<TabId>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [alerts, setAlerts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Modals
  const [showProductModal, setShowProductModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Product | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState<Product | null>(null);
  const [productHistory, setProductHistory] = useState<StockMovement[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [newProduct, setNewProduct] = useState({ sku: '', name: '', description: '', price: '', stock_quantity: '', category: '' });
  const [adjustment, setAdjustment] = useState({ quantity: '', reason: '' });
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);
  const addToast = useCallback((type: ToastType, message: string) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);
  const dismissToast = (id: number) => setToasts(prev => prev.filter(t => t.id !== id));

  // ── Data Fetching ───────────────────────────────────────────────────────────
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await inventoryApi.getProducts();
      setProducts(data);
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to load products.'));
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  const fetchMovements = useCallback(async () => {
    setMovementsLoading(true);
    try {
      const data = await inventoryApi.getMovements();
      setMovements(data);
    } catch (err: any) {
      addToast('error', 'Failed to load stock movements.');
    } finally {
      setMovementsLoading(false);
    }
  }, [addToast]);

  const fetchAlerts = useCallback(async () => {
    try {
      const data = await inventoryApi.getAlerts();
      setAlerts(data);
    } catch { /* silent */ }
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => {
    if (activeTab === 'movements') fetchMovements();
    if (activeTab === 'alerts') fetchAlerts();
  }, [activeTab, fetchMovements, fetchAlerts]);

  // ── Derived Data ────────────────────────────────────────────────────────────
  const categories = ['All', ...Array.from(new Set(products.map(p => p.category).filter(Boolean))) as string[]];
  const filteredProducts = products.filter(p => {
    const q = searchQuery.toLowerCase();
    const matchSearch = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q);
    const matchCat = categoryFilter === 'All' || p.category === categoryFilter;
    return matchSearch && matchCat;
  });

  const totalProducts = products.length;
  const totalStock = products.reduce((s, p) => s + p.stock_quantity, 0);
  const totalValue = products.reduce((s, p) => s + p.price * p.stock_quantity, 0);
  const lowStockCount = products.filter(p => p.stock_quantity < 10).length;

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const price = Math.round(parseFloat(newProduct.price) * 100);
      const stock_quantity = parseInt(newProduct.stock_quantity) || 0;
      const data = { ...newProduct, price, stock_quantity };
      await inventoryApi.createProduct(data);
      addToast('success', `Product "${newProduct.name}" created successfully!`);
      setShowProductModal(false);
      setNewProduct({ sku: '', name: '', description: '', price: '', stock_quantity: '', category: '' });
      await fetchProducts();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Failed to create product. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSubmitting(true);
    try {
      const price = Math.round(parseFloat(newProduct.price) * 100);
      await inventoryApi.updateProduct(editingProduct.id, { name: newProduct.name, description: newProduct.description, price, category: newProduct.category });
      addToast('success', `Product "${newProduct.name}" updated.`);
      setShowProductModal(false);
      setEditingProduct(null);
      setNewProduct({ sku: '', name: '', description: '', price: '', stock_quantity: '', category: '' });
      await fetchProducts();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Update failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setSubmitting(true);
    try {
      const qty = parseInt(adjustment.quantity);
      await inventoryApi.adjustStock(selectedProduct.id, qty, adjustment.reason);
      addToast('success', `Stock adjusted for "${selectedProduct.name}" by ${qty > 0 ? '+' : ''}${qty} units.`);
      setShowAdjustModal(false);
      setAdjustment({ quantity: '', reason: '' });
      setSelectedProduct(null);
      await fetchProducts();
    } catch (err: any) {
      addToast('error', getErrorMessage(err, 'Stock adjustment failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewHistory = async (product: Product) => {
    setShowHistoryModal(product);
    setHistoryLoading(true);
    try {
      const data = await inventoryApi.getMovements(product.id);
      setProductHistory(data);
    } catch {
      addToast('error', 'Failed to load stock history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setNewProduct({
      sku: product.sku,
      name: product.name,
      description: product.description || '',
      price: (product.price / 100).toString(),
      stock_quantity: product.stock_quantity.toString(),
      category: product.category || '',
    });
    setShowProductModal(true);
  };

  const formatCurrency = (paise: number) =>
    (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  // ── Styles ──────────────────────────────────────────────────────────────────
  const tabStyle = (id: TabId): React.CSSProperties => ({
    padding: '10px 22px', borderRadius: 8, fontSize: 14, fontWeight: 600,
    cursor: 'pointer', border: 'none', transition: 'all 0.2s',
    background: activeTab === id ? 'rgba(99,102,241,0.2)' : 'transparent',
    color: activeTab === id ? '#818cf8' : '#64748b',
    borderBottom: activeTab === id ? '2px solid #6366f1' : '2px solid transparent',
  });

  return (
    <>
      <style>{`
        @keyframes slideInRight { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:translateX(0); } }
        @keyframes fadeIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        input:focus, textarea:focus, select:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: rgba(255,255,255,0.02); }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
        .inv-row:hover { background: rgba(255,255,255,0.025) !important; }
      `}</style>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div style={{ padding: '36px 28px', maxWidth: 1320, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>

        {/* ── Header ── */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
              Inventory Management
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Manage products, track stock levels & monitor movements</p>
          </div>
          <button
            onClick={() => { setEditingProduct(null); setNewProduct({ sku: '', name: '', description: '', price: '', stock_quantity: '', category: '' }); setShowProductModal(true); }}
            style={{ padding: '11px 22px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14, boxShadow: '0 4px 14px rgba(99,102,241,0.4)', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add Product
          </button>
        </div>

        {/* ── KPI Cards ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18, marginBottom: 32 }}>
          {[
            { label: 'Total Products', value: totalProducts, icon: '📦', color: '#6366f1', glow: 'rgba(99,102,241,0.3)' },
            { label: 'Total In Stock', value: totalStock.toLocaleString(), icon: '📊', color: '#10b981', glow: 'rgba(16,185,129,0.3)' },
            { label: 'Inventory Value', value: formatCurrency(totalValue), icon: '💰', color: '#a78bfa', glow: 'rgba(139,92,246,0.3)' },
            { label: 'Low Stock Alerts', value: lowStockCount, icon: '⚠️', color: lowStockCount > 0 ? '#f87171' : '#34d399', glow: lowStockCount > 0 ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.2)' },
          ].map((kpi, i) => (
            <div key={i} style={{ background: 'rgba(30,41,59,0.5)', backdropFilter: 'blur(12px)', borderRadius: 14, padding: '20px 22px', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', gap: 16, transition: 'all 0.3s', cursor: 'default' }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = `0 6px 24px ${kpi.glow}`; (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = 'none'; (e.currentTarget as HTMLDivElement).style.transform = 'none'; }}>
              <div style={{ fontSize: 22, width: 48, height: 48, borderRadius: 12, background: `${kpi.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{kpi.icon}</div>
              <div>
                <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{kpi.label}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: kpi.color, marginTop: 2 }}>{kpi.value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Tabs ── */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 24, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 0 }}>
          <button style={tabStyle('products')} onClick={() => setActiveTab('products')}>📦 Products</button>
          <button style={tabStyle('movements')} onClick={() => setActiveTab('movements')}>📋 Stock History</button>
          <button style={{ ...tabStyle('alerts'), color: activeTab === 'alerts' ? '#f87171' : (lowStockCount > 0 ? '#fca5a5' : '#64748b') }} onClick={() => setActiveTab('alerts')}>
            ⚠ Alerts {lowStockCount > 0 && <span style={{ background: '#ef4444', color: 'white', borderRadius: 10, padding: '1px 7px', fontSize: 11, marginLeft: 6 }}>{lowStockCount}</span>}
          </button>
        </div>

        {/* ══════════ TAB: PRODUCTS ══════════ */}
        {activeTab === 'products' && (
          <>
            {/* Search & Filter Bar */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
                <span style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b', pointerEvents: 'none' }}>🔍</span>
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search by name, SKU or category..."
                  style={{ ...inputStyle, paddingLeft: 38 }}
                />
              </div>
              <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
                style={{ ...inputStyle, width: 180, cursor: 'pointer' }}>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {loading ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#475569' }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
                Loading inventory...
              </div>
            ) : (
              <div style={{ background: 'rgba(15,23,42,0.7)', backdropFilter: 'blur(16px)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.04)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: 'rgba(31,41,55,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      {['SKU', 'Product', 'Category', 'Unit Price', 'Stock Qty', 'Actions'].map((h, i) => (
                        <th key={h} style={{ padding: '15px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px', textAlign: i === 5 ? 'right' : 'left' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ padding: '60px 24px', textAlign: 'center', color: '#475569' }}>
                          <div style={{ fontSize: 36, marginBottom: 12 }}>📦</div>
                          {searchQuery ? 'No products match your search.' : 'No products yet. Click "+ Add Product" to get started.'}
                        </td>
                      </tr>
                    ) : filteredProducts.map(product => (
                      <tr key={product.id} className="inv-row" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s' }}>
                        <td style={{ padding: '15px 20px', fontFamily: 'monospace', color: '#818cf8', fontWeight: 700, fontSize: 13 }}>{product.sku}</td>
                        <td style={{ padding: '15px 20px' }}>
                          <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 14 }}>{product.name}</div>
                          {product.description && <div style={{ fontSize: 12, color: '#475569', marginTop: 2, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{product.description}</div>}
                        </td>
                        <td style={{ padding: '15px 20px' }}>
                          {product.category
                            ? <span style={{ fontSize: 12, color: '#a5b4fc', background: 'rgba(99,102,241,0.12)', padding: '3px 10px', borderRadius: 20, fontWeight: 600 }}>{product.category}</span>
                            : <span style={{ fontSize: 12, color: '#334155', fontStyle: 'italic' }}>—</span>}
                        </td>
                        <td style={{ padding: '15px 20px', fontWeight: 700, color: '#cbd5e1' }}>{formatCurrency(product.price)}</td>
                        <td style={{ padding: '15px 20px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontWeight: 800, fontSize: 15, color: product.stock_quantity === 0 ? '#ef4444' : product.stock_quantity < 10 ? '#f59e0b' : '#34d399' }}>
                              {product.stock_quantity}
                            </span>
                            {product.stock_quantity === 0
                              ? <span style={{ fontSize: 10, background: 'rgba(239,68,68,0.15)', color: '#f87171', padding: '2px 7px', borderRadius: 4, fontWeight: 700, textTransform: 'uppercase' }}>Out of Stock</span>
                              : product.stock_quantity < 10
                                ? <span style={{ fontSize: 10, background: 'rgba(245,158,11,0.15)', color: '#fbbf24', padding: '2px 7px', borderRadius: 4, fontWeight: 700, textTransform: 'uppercase' }}>Low Stock</span>
                                : null}
                          </div>
                        </td>
                        <td style={{ padding: '15px 20px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <ActionButton label="History" onClick={() => handleViewHistory(product)} color="#6366f1" />
                            <ActionButton label="Adjust" onClick={() => { setSelectedProduct(product); setAdjustment({ quantity: '', reason: '' }); setShowAdjustModal(true); }} color="#10b981" />
                            <ActionButton label="Edit" onClick={() => openEditModal(product)} color="#8b5cf6" />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* ══════════ TAB: STOCK HISTORY ══════════ */}
        {activeTab === 'movements' && (
          movementsLoading ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: '#475569' }}>⏳ Loading stock history...</div>
          ) : (
            <div style={{ background: 'rgba(15,23,42,0.7)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.04)', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'rgba(31,41,55,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    {['Date', 'Product', 'SKU', 'Type', 'Quantity', 'Reason'].map((h, i) => (
                      <th key={h} style={{ padding: '15px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                  {movements.length === 0 ? (
                    <tr><td colSpan={6} style={{ padding: '60px 24px', textAlign: 'center', color: '#475569' }}>No stock movements recorded yet.</td></tr>
                  ) : movements.map(m => (
                    <tr key={m.id} className="inv-row" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                      <td style={{ padding: '14px 20px', fontSize: 13, color: '#94a3b8' }}>{formatDate(m.date)}</td>
                      <td style={{ padding: '14px 20px', fontWeight: 600 }}>{m.product?.name || `Product #${m.product_id}`}</td>
                      <td style={{ padding: '14px 20px', fontFamily: 'monospace', color: '#818cf8', fontSize: 12 }}>{m.product?.sku || '—'}</td>
                      <td style={{ padding: '14px 20px' }}>
                        <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
                          background: m.type === 'Addition' ? 'rgba(16,185,129,0.12)' : m.type === 'Deduction' ? 'rgba(239,68,68,0.12)' : 'rgba(99,102,241,0.12)',
                          color: m.type === 'Addition' ? '#34d399' : m.type === 'Deduction' ? '#f87171' : '#818cf8' }}>
                          {m.type}
                        </span>
                      </td>
                      <td style={{ padding: '14px 20px', fontWeight: 700, color: m.quantity > 0 ? '#34d399' : '#f87171' }}>
                        {m.quantity > 0 ? '+' : ''}{m.quantity}
                      </td>
                      <td style={{ padding: '14px 20px', color: '#94a3b8' }}>{m.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* ══════════ TAB: ALERTS ══════════ */}
        {activeTab === 'alerts' && (
          alerts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '80px 0', color: '#475569' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#34d399' }}>All stock levels are healthy!</div>
              <div style={{ fontSize: 14, marginTop: 8 }}>No products are below the threshold of 10 units.</div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
              {alerts.map(product => (
                <div key={product.id} style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 12, padding: 20, transition: 'all 0.2s' }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'rgba(239,68,68,0.5)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'rgba(239,68,68,0.25)')}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div>
                      <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#818cf8', marginBottom: 4 }}>{product.sku}</div>
                      <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 15 }}>{product.name}</div>
                    </div>
                    <span style={{ fontSize: 11, background: product.stock_quantity === 0 ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)', color: product.stock_quantity === 0 ? '#f87171' : '#fbbf24', padding: '3px 10px', borderRadius: 20, fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {product.stock_quantity === 0 ? '⛔ Out of Stock' : '⚠ Low Stock'}
                    </span>
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: product.stock_quantity === 0 ? '#ef4444' : '#f59e0b', marginBottom: 6 }}>
                    {product.stock_quantity} <span style={{ fontSize: 14, fontWeight: 500, color: '#64748b' }}>units remaining</span>
                  </div>
                  <button onClick={() => { setSelectedProduct(product); setAdjustment({ quantity: '', reason: '' }); setShowAdjustModal(true); }}
                    style={{ width: '100%', padding: '9px 0', borderRadius: 8, background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', cursor: 'pointer', fontWeight: 600, fontSize: 13, transition: 'all 0.2s' }}
                    onMouseEnter={e => { (e.currentTarget.style.background = '#6366f1'); (e.currentTarget.style.color = 'white'); }}
                    onMouseLeave={e => { (e.currentTarget.style.background = 'rgba(99,102,241,0.15)'); (e.currentTarget.style.color = '#a5b4fc'); }}>
                    Restock Now
                  </button>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* ══════════ MODAL: ADD / EDIT PRODUCT ══════════ */}
      {showProductModal && (
        <Modal onClose={() => { setShowProductModal(false); setEditingProduct(null); }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>
          <p style={{ color: '#64748b', fontSize: 13, marginBottom: 22 }}>
            {editingProduct ? `Updating details for SKU: ${editingProduct.sku}` : 'SKU is auto-generated if left blank'}
          </p>
          <form onSubmit={editingProduct ? handleUpdateProduct : handleCreateProduct}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
              <div>
                <label style={labelStyle}>SKU Code {editingProduct ? '(readonly)' : '(Optional)'}</label>
                <input value={newProduct.sku} onChange={e => setNewProduct({ ...newProduct, sku: e.target.value })}
                  placeholder={editingProduct ? '' : 'Auto-generated if blank'}
                  readOnly={!!editingProduct}
                  style={{ ...inputStyle, ...(editingProduct ? { opacity: 0.5, cursor: 'not-allowed' } : {}) }} />
              </div>
              <div>
                <label style={labelStyle}>Category</label>
                <input value={newProduct.category} onChange={e => setNewProduct({ ...newProduct, category: e.target.value })}
                  placeholder="e.g. Electronics" style={inputStyle} />
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Product Name *</label>
              <input required value={newProduct.name} onChange={e => setNewProduct({ ...newProduct, name: e.target.value })}
                placeholder="e.g. Intel Core i9 Processor" style={inputStyle} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
              <div>
                <label style={labelStyle}>Unit Price (₹) *</label>
                <input type="number" step="0.01" min="0" required value={newProduct.price}
                  onChange={e => setNewProduct({ ...newProduct, price: e.target.value })}
                  placeholder="0.00" style={inputStyle} />
              </div>
              {!editingProduct && (
                <div>
                  <label style={labelStyle}>Initial Stock Qty *</label>
                  <input type="number" min="0" required value={newProduct.stock_quantity}
                    onChange={e => setNewProduct({ ...newProduct, stock_quantity: e.target.value })}
                    placeholder="0" style={inputStyle} />
                </div>
              )}
            </div>
            <div style={{ marginBottom: 24 }}>
              <label style={labelStyle}>Description</label>
              <textarea value={newProduct.description} onChange={e => setNewProduct({ ...newProduct, description: e.target.value })}
                placeholder="Product details, specs, or notes..." rows={3}
                style={{ ...inputStyle, resize: 'vertical', minHeight: 70 }} />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => { setShowProductModal(false); setEditingProduct(null); }}
                style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                Cancel
              </button>
              <button type="submit" disabled={submitting}
                style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #6366f1, #4f46e5)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer', fontSize: 14 }}>
                {submitting ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ══════════ MODAL: ADJUST STOCK ══════════ */}
      {showAdjustModal && selectedProduct && (
        <Modal onClose={() => setShowAdjustModal(false)}>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Adjust Stock Level</h2>
          <div style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: 8, padding: '12px 16px', marginBottom: 20 }}>
            <div style={{ fontSize: 13, color: '#64748b' }}>Product</div>
            <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 15 }}>{selectedProduct.name}</div>
            <div style={{ fontSize: 12, color: '#818cf8', fontFamily: 'monospace', marginTop: 2 }}>SKU: {selectedProduct.sku} · Current Stock: {selectedProduct.stock_quantity}</div>
          </div>
          <form onSubmit={handleAdjustStock}>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Quantity Change *</label>
              <input required type="number" value={adjustment.quantity}
                onChange={e => setAdjustment({ ...adjustment, quantity: e.target.value })}
                placeholder="e.g. +50 to restock, -10 to deduct" style={inputStyle} />
              <span style={{ fontSize: 12, color: '#475569', display: 'block', marginTop: 5 }}>Use positive (+50) to add stock, negative (-10) to deduct.</span>
            </div>
            <div style={{ marginBottom: 24 }}>
              <label style={labelStyle}>Reason *</label>
              <input required value={adjustment.reason}
                onChange={e => setAdjustment({ ...adjustment, reason: e.target.value })}
                placeholder="e.g. Weekly Restock, Cycle Count, Damage Write-off" style={inputStyle} />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setShowAdjustModal(false)}
                style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
                Cancel
              </button>
              <button type="submit" disabled={submitting}
                style={{ flex: 2, padding: '11px', borderRadius: 8, background: submitting ? '#334155' : 'linear-gradient(135deg, #10b981, #059669)', border: 'none', color: submitting ? '#64748b' : 'white', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer' }}>
                {submitting ? 'Applying...' : 'Apply Adjustment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ══════════ MODAL: STOCK HISTORY ══════════ */}
      {showHistoryModal && (
        <Modal onClose={() => { setShowHistoryModal(null); setProductHistory([]); }} wide>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', marginBottom: 4 }}>Stock Movement History</h2>
          <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>
            {showHistoryModal.name} · <span style={{ fontFamily: 'monospace', color: '#818cf8' }}>{showHistoryModal.sku}</span>
          </div>
          {historyLoading ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: '#475569' }}>⏳ Loading history...</div>
          ) : productHistory.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: '#475569' }}>No movements recorded yet.</div>
          ) : (
            <div style={{ maxHeight: 380, overflowY: 'auto' }}>
              {productHistory.map(m => (
                <div key={m.id} style={{ display: 'flex', gap: 16, alignItems: 'center', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: m.quantity > 0 ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <span style={{ fontSize: 16 }}>{m.quantity > 0 ? '↑' : '↓'}</span>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: m.quantity > 0 ? '#34d399' : '#f87171' }}>
                        {m.quantity > 0 ? '+' : ''}{m.quantity} units
                      </span>
                      <span style={{ fontSize: 11, color: '#475569' }}>{formatDate(m.date)}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{m.type} · {m.reason || 'No reason given'}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <button onClick={() => { setShowHistoryModal(null); setProductHistory([]); }}
            style={{ width: '100%', marginTop: 20, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>
            Close
          </button>
        </Modal>
      )}
    </>
  );
}

// ── Reusable Modal ────────────────────────────────────────────────────────────
function Modal({ children, onClose, wide }: { children: React.ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(7,15,30,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ background: '#1e293b', borderRadius: 18, padding: '32px 36px', width: '100%', maxWidth: wide ? 680 : 520, border: '1px solid rgba(99,102,241,0.2)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', animation: 'fadeIn 0.25s ease' }}>
        {children}
      </div>
    </div>
  );
}

// ── Reusable Action Button ────────────────────────────────────────────────────
function ActionButton({ label, onClick, color }: { label: string; onClick: () => void; color: string }) {
  return (
    <button onClick={onClick} style={{ padding: '6px 13px', borderRadius: 6, background: `${color}18`, border: `1px solid ${color}50`, color: color, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
      onMouseEnter={e => { (e.currentTarget.style.background = color); (e.currentTarget.style.color = 'white'); }}
      onMouseLeave={e => { (e.currentTarget.style.background = `${color}18`); (e.currentTarget.style.color = color); }}>
      {label}
    </button>
  );
}
