"use client";

import { useEffect, useState } from 'react';
import { salesApi } from '@/lib/salesApi';
import Link from 'next/link';

interface OrderItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: number;
  product?: {
    name: string;
    sku: string;
    category?: string;
  };
}

interface Customer {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

interface Order {
  id: number;
  customer_id: number;
  total_amount: number;
  status: string;
  created_at: string;
  customer?: Customer;
  items: OrderItem[];
}

export default function SalesHistoryPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  
  // Invoice Modal State
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);

  // Live Sales Analytics & secure downloader states
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const data = await salesApi.getOrders();
      setOrders(data);
      try {
        const anal = await salesApi.getSalesAnalytics();
        setAnalytics(anal);
      } catch (err) {
        console.error("Failed to fetch sales analytics data", err);
      }
    } catch (error) {
      console.error('Failed to fetch orders', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadInvoice = async (orderId: number) => {
    setDownloadingId(orderId);
    try {
      const blob = await salesApi.downloadInvoice(orderId);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice_${orderId.toString().padStart(5, '0')}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch (error) {
      console.error("Failed to download PDF invoice", error);
      alert("Failed to compile tax invoice PDF.");
    } finally {
      setDownloadingId(null);
    }
  };

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  // Metrics Calculations
  const totalOrders = orders.length;
  const totalRevenue = orders.reduce((sum, o) => sum + o.total_amount, 0);
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const paidOrdersCount = orders.filter(o => o.status === 'Paid').length;
  const fulfillmentRate = totalOrders > 0 ? Math.round((paidOrdersCount / totalOrders) * 100) : 100;

  // Search & Filter Logic
  const filteredOrders = orders.filter(order => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = 
      !q ||
      order.id.toString().includes(q) ||
      (order.customer?.name || '').toLowerCase().includes(q) ||
      (order.customer?.email || '').toLowerCase().includes(q);
      
    const matchesStatus = statusFilter === 'All' || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'Paid':
        return { bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.3)', color: '#34d399' };
      case 'Pending':
        return { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.3)', color: '#fbbf24' };
      case 'Shipped':
        return { bg: 'rgba(99, 102, 241, 0.15)', border: 'rgba(99, 102, 241, 0.3)', color: '#818cf8' };
      case 'Delivered':
        return { bg: 'rgba(59, 130, 246, 0.15)', border: 'rgba(59, 130, 246, 0.3)', color: '#60a5fa' };
      case 'Cancelled':
        return { bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.3)', color: '#f87171' };
      default:
        return { bg: 'rgba(148, 163, 184, 0.15)', border: 'rgba(148, 163, 184, 0.3)', color: '#cbd5e1' };
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <>
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        input:focus, select:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .row-hover:hover { background: rgba(255,255,255,0.02) !important; }
        
        /* High Fidelity CSS Print Stylesheet */
        @media print {
          body * {
            visibility: hidden;
          }
          .printable-invoice, .printable-invoice * {
            visibility: visible;
          }
          .printable-invoice {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 0;
            background: white !important;
            color: black !important;
            box-shadow: none !important;
            border: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Main Page Content */}
      <div style={{ padding: '72px 40px 40px', maxWidth: 1200, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }} className="no-print">
        {/* Header Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 36 }}>
          <div>
            <h1 style={{ fontSize: 32, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
              Order History
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Monitor, filter, and manage client sales orders</p>
          </div>
          <Link href="/sales/new">
            <button
              style={{
                padding: '12px 24px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white',
                border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14, boxShadow: '0 4px 14px rgba(99,102,241,0.4)',
                transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: 6
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'none'}
            >
              <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Create New Order
            </button>
          </Link>
        </div>

        {/* Sales Performance Metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 36 }}>
          {[
            { label: 'Total Orders Placed', value: totalOrders, icon: '🧾', color: '#6366f1', glow: 'rgba(99,102,241,0.15)' },
            { label: 'Total Sales Revenue', value: formatCurrency(totalRevenue), icon: '💰', color: '#10b981', glow: 'rgba(16,185,129,0.15)' },
            { label: 'Avg. Order Size', value: formatCurrency(avgOrderValue), icon: '📊', color: '#a78bfa', glow: 'rgba(167,139,250,0.15)' },
            { label: 'Order Fulfillment Rate', value: `${fulfillmentRate}%`, icon: '✅', color: '#38bdf8', glow: 'rgba(56,189,248,0.15)' },
          ].map((kpi, idx) => (
            <div
              key={idx}
              style={{
                background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', borderRadius: 16,
                padding: '20px 24px', border: '1px solid rgba(255,255,255,0.05)', display: 'flex',
                alignItems: 'center', gap: 16, transition: 'all 0.3s'
              }}
              onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 8px 30px ${kpi.glow}`; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'; }}
            >
              <div style={{ fontSize: 24, width: 48, height: 48, borderRadius: 12, background: `${kpi.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: kpi.color }}>
                {kpi.icon}
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{kpi.label}</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#f1f5f9', marginTop: 2 }}>{kpi.value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Main Grid Wrapper for Side Panel */}
        <div style={{ display: 'grid', gridTemplateColumns: '3.2fr 1.5fr', gap: 32, alignItems: 'start' }}>
          
          {/* Left Column - Controls & Table */}
          <div>
            {/* Search & Filter Controls */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 260, position: 'relative' }}>
                <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}>🔍</span>
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search by Order ID, Customer name or email..."
                  style={{
                    width: '100%', padding: '12px 14px 12px 40px', borderRadius: 10,
                    background: '#0f172a', border: '1px solid #334155', color: 'white',
                    fontSize: 14, outline: 'none', boxSizing: 'border-box', transition: 'all 0.2s'
                  }}
                />
              </div>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                style={{
                  width: 180, padding: '12px 14px', borderRadius: 10,
                  background: '#0f172a', border: '1px solid #334155', color: 'white',
                  fontSize: 14, outline: 'none', cursor: 'pointer', transition: 'all 0.2s'
                }}
              >
                <option value="All">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {/* Orders Table Container */}
            {loading ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#64748b' }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
                Loading orders list...
              </div>
            ) : (
              <div style={{ background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(16px)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.05)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: 'rgba(30,41,59,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <th style={{ padding: '16px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Order ID</th>
                      <th style={{ padding: '16px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Date</th>
                      <th style={{ padding: '16px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Customer</th>
                      <th style={{ padding: '16px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Quantity</th>
                      <th style={{ padding: '16px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Total Amount</th>
                      <th style={{ padding: '16px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Status</th>
                      <th style={{ padding: '16px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody style={{ color: '#cbd5e1', fontSize: 14 }}>
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ padding: '60px 20px', textAlign: 'center', color: '#475569' }}>
                          <div style={{ fontSize: 36, marginBottom: 12 }}>📦</div>
                          No orders matching selection.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => {
                        const st = getStatusStyle(order.status);
                        return (
                          <tr key={order.id} className="row-hover" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s' }}>
                            <td style={{ padding: '16px 20px', fontFamily: 'monospace', color: '#818cf8', fontWeight: 700, fontSize: 13 }}>
                              <Link href={`/sales/${order.id}`} style={{ textDecoration: 'none', color: '#818cf8' }} onMouseEnter={e => e.currentTarget.style.textDecoration = 'underline'} onMouseLeave={e => e.currentTarget.style.textDecoration = 'none'}>
                                #{order.id.toString().padStart(5, '0')}
                              </Link>
                            </td>
                            <td style={{ padding: '16px 20px' }}>
                              {new Date(order.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </td>
                            <td style={{ padding: '16px 20px' }}>
                              <div style={{ fontWeight: 700, color: '#f1f5f9' }}>{order.customer?.name}</div>
                              <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{order.customer?.email || 'No Email'}</div>
                            </td>
                            <td style={{ padding: '16px 20px' }}>
                              {order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0} items
                            </td>
                            <td style={{ padding: '16px 20px', fontWeight: 800, color: '#f1f5f9' }}>
                              {formatCurrency(order.total_amount)}
                            </td>
                            <td style={{ padding: '16px 20px' }}>
                              <span style={{
                                fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 20,
                                background: st.bg, border: `1px solid ${st.border}`, color: st.color,
                                textTransform: 'uppercase', letterSpacing: '0.3px', display: 'inline-block'
                              }}>
                                {order.status}
                              </span>
                            </td>
                            <td style={{ padding: '16px 20px', textAlign: 'right', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                              <button
                                onClick={() => setSelectedOrderForInvoice(order)}
                                style={{
                                  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                                  color: '#a1a1aa', padding: '6px 12px', borderRadius: 8, fontSize: 12,
                                  fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s', display: 'inline-flex',
                                  alignItems: 'center', gap: 4
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = 'white'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.color = '#a1a1aa'; }}
                              >
                                📄 Preview
                              </button>

                              <button
                                onClick={() => handleDownloadInvoice(order.id)}
                                disabled={downloadingId === order.id}
                                style={{
                                  background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)',
                                  color: '#a5b4fc', padding: '6px 12px', borderRadius: 8, fontSize: 12,
                                  fontWeight: 600, cursor: downloadingId === order.id ? 'not-allowed' : 'pointer', transition: 'all 0.2s', display: 'inline-flex',
                                  alignItems: 'center', gap: 4
                                }}
                                onMouseEnter={e => { if (downloadingId !== order.id) { e.currentTarget.style.background = '#6366f1'; e.currentTarget.style.color = 'white'; } }}
                                onMouseLeave={e => { if (downloadingId !== order.id) { e.currentTarget.style.background = 'rgba(99,102,241,0.12)'; e.currentTarget.style.color = '#a5b4fc'; } }}
                              >
                                {downloadingId === order.id ? '⏳ PDF' : '📥 PDF'}
                              </button>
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

          {/* Right Column - Sales Summary Analytics Side Panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            
            {/* Top 5 Selling Products */}
            <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.05)', padding: '24px' }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: '#fff', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                🔥 Top Selling Items
              </h3>
              {analytics?.top_products?.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {analytics.top_products.map((p: any, idx: number) => (
                    <div key={idx}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#cbd5e1', marginBottom: 4 }}>
                        <span style={{ fontWeight: 600 }}>{p.name}</span>
                        <span style={{ fontFamily: 'monospace', color: '#34d399' }}>{p.quantity} units</span>
                      </div>
                      <div style={{ fontSize: 10, color: '#64748b', marginBottom: 6 }}>SKU: {p.sku}</div>
                      <div style={{ width: '100%', height: 4, background: 'rgba(255,255,255,0.05)', borderRadius: 2 }}>
                        <div style={{
                          width: `${Math.min((p.quantity / (analytics.top_products[0]?.quantity || 1)) * 100, 100)}%`,
                          height: '100%', background: '#34d399', borderRadius: 2
                        }}></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: '#64748b', fontSize: 13, textAlign: 'center', padding: '10px 0' }}>No sales data for this month.</div>
              )}
            </div>

            {/* Payment Status Distribution Summaries */}
            <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.05)', padding: '24px' }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: '#fff', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                💳 Payment Distribution
              </h3>
              {analytics?.payment_status_distribution ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {[
                    { label: 'Paid Orders', count: analytics.payment_status_distribution.paid, color: '#34d399', bg: 'rgba(16,185,129,0.1)' },
                    { label: 'Partial Payments', count: analytics.payment_status_distribution.partial, color: '#a78bfa', bg: 'rgba(167,139,250,0.1)' },
                    { label: 'Unpaid Orders', count: analytics.payment_status_distribution.unpaid, color: '#fbbf24', bg: 'rgba(245,158,11,0.1)' },
                    { label: 'Refunded Orders', count: analytics.payment_status_distribution.refunded, color: '#f87171', bg: 'rgba(239,68,68,0.1)' }
                  ].map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'rgba(255,255,255,0.02)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.03)' }}>
                      <span style={{ fontSize: 13, color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: item.color }}></span>
                        {item.label}
                      </span>
                      <span style={{
                        fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 12,
                        background: item.bg, color: item.color
                      }}>{item.count}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: '#64748b', fontSize: 13, textAlign: 'center', padding: '10px 0' }}>Loading summaries...</div>
              )}
            </div>

            {/* Operational KPIs */}
            <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.05)', padding: '24px' }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: '#fff', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                🛡️ Workflow Integrity
              </h3>
              {analytics ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 8 }}>
                    <span style={{ color: '#64748b' }}>Cancellation Ratio:</span>
                    <span style={{ fontWeight: 700, color: '#f87171' }}>{analytics.cancellation_ratio}%</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 8 }}>
                    <span style={{ color: '#64748b' }}>Delivered vs Paid:</span>
                    <span style={{ fontWeight: 700, color: '#38bdf8' }}>{analytics.delivered_orders_count} / {analytics.paid_orders_count}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Awaiting Payments:</span>
                    <span style={{ fontWeight: 700, color: '#fbbf24' }}>{analytics.pending_payment_count} orders</span>
                  </div>
                </div>
              ) : (
                <div style={{ color: '#64748b', fontSize: 13, textAlign: 'center' }}>Loading metrics...</div>
              )}
            </div>

        </div>
      </div>
    </div>

      {/* Tax Invoice Printable Modal */}
      {selectedOrderForInvoice && (
        <div
          className="fixed inset-0 z-[999] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 no-print"
          onClick={e => { if (e.target === e.currentTarget) setSelectedOrderForInvoice(null); }}
        >
          <div
            style={{
              background: '#1e293b', borderRadius: 20, width: '100%', maxWidth: 740,
              boxShadow: '0 24px 64px rgba(0,0,0,0.5)', border: '1px solid rgba(99,102,241,0.2)',
              overflow: 'hidden', animation: 'fadeIn 0.25s ease'
            }}
          >
            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.05)', background: '#1e293b' }}>
              <span style={{ color: '#94a3b8', fontWeight: 600, fontSize: 14 }}>Invoice Preview</span>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={handlePrint}
                  style={{
                    background: '#6366f1', color: 'white', border: 'none', padding: '8px 16px',
                    borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
                  }}
                >
                  🖨️ Print / Save PDF
                </button>
                <button
                  onClick={() => setSelectedOrderForInvoice(null)}
                  style={{
                    background: 'transparent', border: '1px solid #475569', color: '#94a3b8',
                    padding: '8px 14px', borderRadius: 8, fontSize: 13, cursor: 'pointer'
                  }}
                >
                  Close
                </button>
              </div>
            </div>

            {/* Scrollable Printable Invoice Content */}
            <div style={{ padding: 40, maxHeight: '72vh', overflowY: 'auto', background: '#ffffff', color: '#1e293b' }}>
              
              {/* Outer Wrapper for Print isolation */}
              <div className="printable-invoice" style={{ fontFamily: 'Inter, sans-serif' }}>
                {/* Brand Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #e2e8f0', paddingBottom: 24, marginBottom: 24 }}>
                  <div>
                    <h2 style={{ fontSize: 24, fontWeight: 900, color: '#4f46e5', margin: 0 }}>⚡ INTELICORE ERP</h2>
                    <p style={{ fontSize: 12, color: '#64748b', margin: '4px 0 0', lineHeight: 1.4 }}>
                      InteliCore Technologies Pvt Ltd<br />
                      Finance & Sales Division<br />
                      support@intelicore.com
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <h1 style={{ fontSize: 20, fontWeight: 800, color: '#1e293b', margin: 0, textTransform: 'uppercase', letterSpacing: '0.5px' }}>TAX INVOICE</h1>
                    <p style={{ fontSize: 12, color: '#64748b', margin: '4px 0 0', fontFamily: 'monospace' }}>
                      Invoice No: #INC-{selectedOrderForInvoice.id.toString().padStart(5, '0')}<br />
                      Date: {new Date(selectedOrderForInvoice.created_at).toLocaleDateString('en-IN')}<br />
                      Payment Status: <strong style={{ color: selectedOrderForInvoice.status === 'Paid' ? '#10b981' : '#f59e0b' }}>{selectedOrderForInvoice.status}</strong>
                    </p>
                  </div>
                </div>

                {/* Billing Address Details */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 32 }}>
                  <div>
                    <h4 style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: '1px', margin: '0 0 8px' }}>BILLED TO:</h4>
                    <h3 style={{ fontSize: 16, fontWeight: 800, color: '#1e293b', margin: '0 0 4px' }}>{selectedOrderForInvoice.customer?.name}</h3>
                    <p style={{ fontSize: 13, color: '#475569', margin: 0, lineHeight: 1.5 }}>
                      Email: {selectedOrderForInvoice.customer?.email || 'N/A'}<br />
                      Phone: {selectedOrderForInvoice.customer?.phone || 'N/A'}<br />
                      Address: {selectedOrderForInvoice.customer?.address || 'Billing address not specified.'}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <h4 style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: '1px', margin: '0 0 8px' }}>PAYMENT INFO:</h4>
                    <p style={{ fontSize: 13, color: '#475569', margin: 0, lineHeight: 1.5 }}>
                      Transaction Date: {new Date(selectedOrderForInvoice.created_at).toLocaleString()}<br />
                      Billing Currency: INR (₹)<br />
                      Fulfillment Method: Standard Electronic Delivery
                    </p>
                  </div>
                </div>

                {/* Items List Table */}
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', marginBottom: 32 }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e2e8f0', color: '#64748b', fontSize: 11, textTransform: 'uppercase', fontWeight: 700 }}>
                      <th style={{ padding: '12px 8px' }}>Product Details</th>
                      <th style={{ padding: '12px 8px', textAlign: 'center' }}>SKU</th>
                      <th style={{ padding: '12px 8px', textAlign: 'right' }}>Unit Price</th>
                      <th style={{ padding: '12px 8px', textAlign: 'center' }}>Qty</th>
                      <th style={{ padding: '12px 8px', textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody style={{ fontSize: 13, color: '#334155' }}>
                    {selectedOrderForInvoice.items?.map((item) => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '12px 8px', fontWeight: 700, color: '#1e293b' }}>
                          {item.product?.name || `Product ID #${item.product_id}`}
                          {item.product?.category && <span style={{ fontSize: 10, background: '#f1f5f9', color: '#4f46e5', padding: '1px 6px', borderRadius: 4, marginLeft: 8, fontWeight: 600 }}>{item.product.category}</span>}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'center', fontFamily: 'monospace' }}>
                          {item.product?.sku || 'N/A'}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          {formatCurrency(item.unit_price)}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'center', fontWeight: 700 }}>
                          {item.quantity}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'right', fontWeight: 700, color: '#1e293b' }}>
                          {formatCurrency(item.unit_price * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Subtotal calculations */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                  <div style={{ width: 280 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 13, color: '#64748b' }}>
                      <span>Subtotal</span>
                      <span style={{ fontWeight: 600, color: '#1e293b' }}>{formatCurrency(selectedOrderForInvoice.total_amount)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 13, color: '#64748b' }}>
                      <span>CGST (9.0%)</span>
                      <span>₹0.00</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 13, color: '#64748b' }}>
                      <span>SGST (9.0%)</span>
                      <span>₹0.00</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderTop: '2px solid #e2e8f0', fontSize: 16, fontWeight: 800, color: '#1e293b' }}>
                      <span>Total Paid</span>
                      <span style={{ color: '#4f46e5' }}>{formatCurrency(selectedOrderForInvoice.total_amount)}</span>
                    </div>
                  </div>
                </div>

                {/* Terms and Disclaimers Footer */}
                <div style={{ borderTop: '1px dashed #e2e8f0', marginTop: 40, paddingTop: 20, textAlign: 'center' }}>
                  <p style={{ fontSize: 11, color: '#94a3b8', margin: 0, lineHeight: 1.5 }}>
                    This is an electronically generated document. No physical signature is required.<br />
                    Thank you for choosing InteliCore. Subject to terms & conditions.
                  </p>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  );
}
