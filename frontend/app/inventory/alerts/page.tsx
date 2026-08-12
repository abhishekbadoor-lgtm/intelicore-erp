"use client";

import { useEffect, useState } from 'react';
import { inventoryApi, Product } from '@/lib/inventoryApi';
import Link from 'next/link';

export default function LowStockAlertsPage() {
  const [alerts, setAlerts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustment, setAdjustment] = useState({ quantity: 0, reason: 'Restock via Alerts Panel' });

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    try {
      const data = await inventoryApi.getAlerts();
      setAlerts(data);
    } catch (error) {
      console.error('Failed to fetch low stock alerts', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    try {
      await inventoryApi.adjustStock(selectedProduct.id, adjustment.quantity, adjustment.reason);
      setShowAdjustModal(false);
      setAdjustment({ quantity: 0, reason: 'Restock via Alerts Panel' });
      fetchAlerts();
    } catch (error) {
      console.error('Failed to adjust stock', error);
    }
  };

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  return (
    <div style={{ padding: '40px 24px', maxWidth: 1200, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
      
      {/* Header and Back navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <div style={{ marginBottom: 10 }}>
            <Link href="/inventory" style={{ 
              textDecoration: 'none', 
              color: '#818cf8', 
              fontSize: 14, 
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}>
              <span>←</span> Back to Catalog
            </Link>
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: '#f8fafc', marginBottom: 6, letterSpacing: '-0.5px', background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Low Stock Alerts
          </h1>
          <p style={{ color: '#fb7185', fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>⚠️</span> Active Alerts: {alerts.length} item(s) below safety threshold (10 units)
          </p>
        </div>
      </div>

      {/* Warnings & Alerts Grid */}
      {loading ? (
        <div style={{ color: '#94a3b8', padding: '40px 0', textAlign: 'center', fontSize: 16 }}>Loading alerts data...</div>
      ) : (
        <div style={{ 
          background: 'rgba(17, 24, 39, 0.6)', 
          backdropFilter: 'blur(16px)', 
          borderRadius: 16, 
          border: '1px solid rgba(255, 255, 255, 0.04)', 
          overflow: 'hidden',
          boxShadow: '0 10px 40px rgba(0,0,0,0.3)'
        }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'rgba(31, 41, 55, 0.6)', color: '#94a3b8', fontSize: 12, textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <th style={{ padding: '18px 24px' }}>SKU</th>
                <th style={{ padding: '18px 24px' }}>Product</th>
                <th style={{ padding: '18px 24px' }}>Current Stock</th>
                <th style={{ padding: '18px 24px' }}>Threshold</th>
                <th style={{ padding: '18px 24px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
              {alerts.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '80px 24px', textAlign: 'center', color: '#34d399', fontSize: 16, fontWeight: 500 }}>
                    ✨ Perfect! All product stocks are healthy and above threshold levels.
                  </td>
                </tr>
              ) : (
                alerts.map((product) => (
                  <tr key={product.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background-color 0.2s' }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.02)'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <td style={{ padding: '18px 24px', fontFamily: 'monospace', color: '#f87171', fontWeight: 600 }}>{product.sku}</td>
                    <td style={{ padding: '18px 24px' }}>
                      <div style={{ fontWeight: 600, color: '#f8fafc', fontSize: 15 }}>{product.name}</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Category: {product.category || 'N/A'} • Unit Price: {formatCurrency(product.price)}</div>
                    </td>
                    <td style={{ padding: '18px 24px' }}>
                      <span style={{ 
                        fontWeight: 800, 
                        color: '#fb7185',
                        background: 'rgba(244,63,94,0.12)',
                        padding: '4px 12px',
                        borderRadius: 6,
                        fontSize: 15
                      }}>
                        {product.stock_quantity} unit(s)
                      </span>
                    </td>
                    <td style={{ padding: '18px 24px', color: '#94a3b8', fontWeight: 500 }}>
                      10 units
                    </td>
                    <td style={{ padding: '18px 24px', textAlign: 'right' }}>
                      <button 
                        onClick={() => { setSelectedProduct(product); setShowAdjustModal(true); }}
                        style={{ 
                          background: 'linear-gradient(135deg, #fb7185 0%, #f43f5e 100%)', border: 'none', 
                          color: 'white', padding: '8px 16px', borderRadius: 8, fontSize: 13, 
                          cursor: 'pointer', transition: 'transform 0.2s, box-shadow 0.2s', fontWeight: 600,
                          boxShadow: '0 4px 12px rgba(244, 63, 94, 0.3)'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'translateY(-1px)';
                          e.currentTarget.style.boxShadow = '0 6px 16px rgba(244, 63, 94, 0.4)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'translateY(0)';
                          e.currentTarget.style.boxShadow = '0 4px 12px rgba(244, 63, 94, 0.3)';
                        }}
                      >
                        Quick Restock
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Quick Restock Adjustment Modal */}
      {showAdjustModal && selectedProduct && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: '#1e293b', padding: 36, borderRadius: 20, width: '100%', maxWidth: 440, border: '1px solid rgba(251,113,133,0.2)', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 4, color: '#f8fafc', letterSpacing: '-0.5px' }}>Quick Inventory Restock</h2>
            <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 24 }}>Adding units for <b>{selectedProduct.name}</b> (SKU: {selectedProduct.sku})</p>
            <form onSubmit={handleAdjustStock}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 13, color: '#94a3b8', fontWeight: 500 }}>Quantity to Restock (+)</label>
                <input required type="number" min="1" value={adjustment.quantity} onChange={(e) => setAdjustment({ ...adjustment, quantity: parseInt(e.target.value) })} placeholder="e.g. +50, +100" style={{ width: '100%', padding: '12px', borderRadius: 8, background: '#0f172a', border: '1px solid #334155', color: 'white', fontSize: 14 }} />
                <span style={{ fontSize: 11, color: '#64748b', display: 'block', marginTop: 4 }}>Enter the number of units to add to inventory.</span>
              </div>
              <div style={{ marginBottom: 28 }}>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 13, color: '#94a3b8', fontWeight: 500 }}>Adjustment Notes</label>
                <input required value={adjustment.reason} onChange={(e) => setAdjustment({ ...adjustment, reason: e.target.value })} placeholder="e.g. Supplier Restock" style={{ width: '100%', padding: '12px', borderRadius: 8, background: '#0f172a', border: '1px solid #334155', color: 'white', fontSize: 14 }} />
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <button type="button" onClick={() => setShowAdjustModal(false)} style={{ flex: 1, padding: '12px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ flex: 1, padding: '12px', borderRadius: 8, background: 'linear-gradient(135deg, #fb7185 0%, #f43f5e 100%)', border: 'none', color: 'white', fontWeight: 600, cursor: 'pointer', boxShadow: '0 4px 14px rgba(244, 63, 94, 0.3)' }}>Confirm Restock</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
