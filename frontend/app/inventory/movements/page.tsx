"use client";

import { useEffect, useState } from 'react';
import { inventoryApi } from '@/lib/inventoryApi';
import Link from 'next/link';

interface Movement {
  id: number;
  product_id: number;
  quantity: number;
  type: string;
  reason?: string;
  date: string;
  product?: {
    sku: string;
    name: string;
  };
}

export default function StockHistoryPage() {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>('ALL');

  useEffect(() => {
    fetchMovements();
  }, []);

  const fetchMovements = async () => {
    try {
      const data = await inventoryApi.getMovements();
      setMovements(data);
    } catch (error) {
      console.error('Failed to fetch stock movements', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredMovements = movements.filter((mv) => {
    if (filterType === 'ALL') return true;
    return mv.type.toUpperCase() === filterType;
  });

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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
            Stock History
          </h1>
          <p style={{ color: '#94a3b8', fontSize: 15 }}>Comprehensive auditing ledger for all inventory additions, deductions, and sales</p>
        </div>

        {/* Filters */}
        <div style={{ display: 'flex', gap: 10, background: 'rgba(30, 41, 59, 0.4)', padding: 6, borderRadius: 10, border: '1px solid rgba(255, 255, 255, 0.05)' }}>
          {['ALL', 'ADDITION', 'DEDUCTION', 'ORDER'].map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: 'none',
                background: filterType === t ? '#6366f1' : 'transparent',
                color: filterType === t ? 'white' : '#94a3b8',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Table */}
      {loading ? (
        <div style={{ color: '#94a3b8', padding: '40px 0', textAlign: 'center', fontSize: 16 }}>Loading ledger records...</div>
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
                <th style={{ padding: '18px 24px' }}>Timestamp</th>
                <th style={{ padding: '18px 24px' }}>Product</th>
                <th style={{ padding: '18px 24px' }}>Type</th>
                <th style={{ padding: '18px 24px' }}>Qty Change</th>
                <th style={{ padding: '18px 24px' }}>Reason / Notes</th>
              </tr>
            </thead>
            <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '60px 24px', textAlign: 'center', color: '#64748b', fontSize: 16 }}>
                    No stock transaction records match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredMovements.map((movement) => {
                  const isPositive = movement.quantity > 0;
                  const absQty = Math.abs(movement.quantity);
                  
                  return (
                    <tr key={movement.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background-color 0.2s' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.02)'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <td style={{ padding: '18px 24px', color: '#94a3b8' }}>
                        {formatDate(movement.date)}
                      </td>
                      <td style={{ padding: '18px 24px' }}>
                        {movement.product ? (
                          <>
                            <div style={{ fontWeight: 600, color: '#f8fafc', fontSize: 15 }}>{movement.product.name}</div>
                            <div style={{ fontSize: 12, color: '#818cf8', fontFamily: 'monospace', marginTop: 2 }}>{movement.product.sku}</div>
                          </>
                        ) : (
                          <div style={{ color: '#64748b', fontStyle: 'italic' }}>Deleted Product (ID: {movement.product_id})</div>
                        )}
                      </td>
                      <td style={{ padding: '18px 24px' }}>
                        <span style={{ 
                          fontSize: 11, 
                          color: movement.type === 'Addition' ? '#34d399' : (movement.type === 'Order' ? '#6366f1' : '#f87171'), 
                          background: movement.type === 'Addition' ? 'rgba(52,211,153,0.15)' : (movement.type === 'Order' ? 'rgba(99,102,241,0.15)' : 'rgba(248,113,113,0.15)'), 
                          padding: '4px 10px', 
                          borderRadius: 20, 
                          fontWeight: 600,
                          textTransform: 'uppercase'
                        }}>
                          {movement.type}
                        </span>
                      </td>
                      <td style={{ 
                        padding: '18px 24px', 
                        fontWeight: 700, 
                        fontSize: 15,
                        color: isPositive ? '#34d399' : '#f87171' 
                      }}>
                        {isPositive ? `+${absQty}` : `-${absQty}`}
                      </td>
                      <td style={{ padding: '18px 24px', color: '#cbd5e1' }}>
                        {movement.reason || 'No description logged'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
