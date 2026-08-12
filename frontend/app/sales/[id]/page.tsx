"use client";

import { useEffect, useState, use } from 'react';
import { salesApi } from '@/lib/salesApi';
import { useRouter } from 'next/navigation';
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

interface StatusHistory {
  id: number;
  old_status: string | null;
  new_status: string;
  changed_at: string;
  remarks: string | null;
  user?: {
    id: number;
    name: string;
    email: string;
    role: string;
  } | null;
}

interface Order {
  id: number;
  customer_id: number;
  total_amount: number;
  status: string;
  payment_status: string;
  created_at: string;
  customer?: Customer;
  items: OrderItem[];
  status_history: StatusHistory[];
}

export default function OrderDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const orderId = parseInt(id);
  const router = useRouter();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  
  // Local state for actions
  const [transitionRemarks, setTransitionRemarks] = useState('');
  const [paymentRemarks, setPaymentRemarks] = useState('');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState('');
  
  // User authorization / roles
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setUserRole(localStorage.getItem('role'));
      setUserName(localStorage.getItem('name'));
    }
    fetchOrderDetails();
  }, [orderId]);

  const fetchOrderDetails = async () => {
    try {
      setLoading(true);
      const data = await salesApi.getOrder(orderId);
      setOrder(data);
      setSelectedPaymentStatus(data.payment_status);
    } catch (error) {
      console.error('Failed to fetch order details:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadInvoice = async () => {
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
      console.error("Failed to download PDF invoice:", error);
      alert("Failed to download tax invoice PDF.");
    }
  };

  const handleTransitionStatus = async (targetStatus: string) => {
    if (targetStatus === 'cancelled') {
      const confirmCancel = window.confirm("Are you sure you want to CANCEL this order? This action is permanent and will atomically restore allocated stock.");
      if (!confirmCancel) return;
    }

    setUpdating(true);
    try {
      await salesApi.updateOrderStatus(orderId, targetStatus, transitionRemarks || undefined);
      setTransitionRemarks('');
      alert(`Successfully transitioned order to: ${targetStatus.toUpperCase()}`);
      await fetchOrderDetails();
    } catch (error: any) {
      console.error('Failed to transition order status:', error);
      alert(error.response?.data?.detail || "Failed to update order status.");
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdatePaymentStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaymentStatus) return;

    setUpdating(true);
    try {
      await salesApi.updateOrderPaymentStatus(orderId, selectedPaymentStatus, paymentRemarks || undefined);
      setPaymentRemarks('');
      alert(`Successfully adjusted payment status to: ${selectedPaymentStatus.toUpperCase()}`);
      await fetchOrderDetails();
    } catch (error: any) {
      console.error('Failed to update payment status:', error);
      alert(error.response?.data?.detail || "Failed to update payment status.");
    } finally {
      setUpdating(false);
    }
  };

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  // Helper styles for badges
  const getLogisticsBadgeStyle = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending':
        return { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.3)', color: '#fbbf24' };
      case 'confirmed':
        return { bg: 'rgba(167, 139, 250, 0.15)', border: 'rgba(167, 139, 250, 0.3)', color: '#c7d2fe' };
      case 'processing':
        return { bg: 'rgba(14, 165, 233, 0.15)', border: 'rgba(14, 165, 233, 0.3)', color: '#38bdf8' };
      case 'shipped':
        return { bg: 'rgba(99, 102, 241, 0.15)', border: 'rgba(99, 102, 241, 0.3)', color: '#818cf8' };
      case 'delivered':
        return { bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.3)', color: '#34d399' };
      case 'cancelled':
        return { bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.3)', color: '#f87171' };
      default:
        return { bg: 'rgba(148, 163, 184, 0.15)', border: 'rgba(148, 163, 184, 0.3)', color: '#cbd5e1' };
    }
  };

  const getPaymentBadgeStyle = (status: string) => {
    switch (status.toLowerCase()) {
      case 'unpaid':
        return { bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.3)', color: '#f87171' };
      case 'partial':
        return { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.3)', color: '#fbbf24' };
      case 'paid':
        return { bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.3)', color: '#34d399' };
      case 'refunded':
        return { bg: 'rgba(167, 139, 250, 0.15)', border: 'rgba(167, 139, 250, 0.3)', color: '#c7d2fe' };
      default:
        return { bg: 'rgba(148, 163, 184, 0.15)', border: 'rgba(148, 163, 184, 0.3)', color: '#cbd5e1' };
    }
  };

  // Check role restrictions
  const canConfirm = ["SuperAdmin", "Admin", "Inventory", "Accountant"].includes(userRole || '');
  const canLogistics = ["SuperAdmin", "Admin", "Inventory"].includes(userRole || '');
  const canCancel = ["SuperAdmin", "Admin"].includes(userRole || '');
  const canFinance = ["SuperAdmin", "Admin", "Accountant"].includes(userRole || '');

  // Determine current stepper state index
  const stages = ["pending", "confirmed", "processing", "shipped", "delivered"];
  const currentStageIndex = order ? stages.indexOf(order.status.toLowerCase()) : -1;
  const isCancelled = order ? order.status.toLowerCase() === 'cancelled' : false;

  if (loading) {
    return (
      <div style={{ padding: '80px 40px', textAlign: 'center', color: '#94a3b8', fontFamily: 'Inter, sans-serif' }}>
        <div style={{ fontSize: 36, marginBottom: 16, animation: 'pulse 1.5s infinite' }}>⏳</div>
        <p style={{ fontSize: 16, fontWeight: 500 }}>Fetching live ERP order metrics & transitions...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div style={{ padding: '80px 40px', textAlign: 'center', color: '#f87171', fontFamily: 'Inter, sans-serif' }}>
        <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
        <p style={{ fontSize: 18, fontWeight: 700 }}>Sales Order Not Found</p>
        <p style={{ color: '#64748b', fontSize: 14, marginTop: 8 }}>The requested order ID may be invalid or belongs to another company.</p>
        <Link href="/sales" style={{ textDecoration: 'none' }}>
          <button style={{ marginTop: 24, padding: '10px 20px', borderRadius: 8, background: '#3b82f6', color: 'white', border: 'none', fontWeight: 600, cursor: 'pointer' }}>
            Return to Directory
          </button>
        </Link>
      </div>
    );
  }

  const logBadge = getLogisticsBadgeStyle(order.status);
  const payBadge = getPaymentBadgeStyle(order.payment_status);

  return (
    <>
      <style>{`
        input:focus, select:focus, textarea:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .action-btn:hover { transform: translateY(-1px); }
        .row-hover:hover { background: rgba(255,255,255,0.02) !important; }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: .5; }
        }
      `}</style>

      <div style={{ padding: '72px 40px 40px', maxWidth: 1200, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
        
        {/* Top Breadcrumb & Actions Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
          <Link href="/sales" style={{ textDecoration: 'none', color: '#64748b', fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>←</span> Back to Order Directory
          </Link>
          
          <button
            onClick={handleDownloadInvoice}
            style={{
              background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)',
              color: '#a5b4fc', padding: '10px 20px', borderRadius: 10, fontSize: 13,
              fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', display: 'inline-flex',
              alignItems: 'center', gap: 6
            }}
            onMouseEnter={e => { e.currentTarget.style.background = '#6366f1'; e.currentTarget.style.color = 'white'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.12)'; e.currentTarget.style.color = '#a5b4fc'; }}
          >
            📥 Download PDF Tax Invoice
          </button>
        </div>

        {/* Header Title Grid */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20, marginBottom: 36 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <h1 style={{ fontSize: 32, fontWeight: 800, margin: 0, color: '#f1f5f9' }}>
                Order #{order.id.toString().padStart(5, '0')}
              </h1>
              
              {/* Logistics Badge */}
              <span style={{
                fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 20,
                background: logBadge.bg, border: `1px solid ${logBadge.border}`, color: logBadge.color,
                textTransform: 'uppercase', letterSpacing: '0.5px'
              }}>
                Logistics: {order.status}
              </span>

              {/* Payment Badge */}
              <span style={{
                fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 20,
                background: payBadge.bg, border: `1px solid ${payBadge.border}`, color: payBadge.color,
                textTransform: 'uppercase', letterSpacing: '0.5px'
              }}>
                Payment: {order.payment_status}
              </span>
            </div>
            <p style={{ color: '#64748b', fontSize: 14, margin: '8px 0 0' }}>
              Billed on {new Date(order.created_at).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' })}
            </p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>ORDER AMOUNT DUE</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: '#34d399', marginTop: 4 }}>{formatCurrency(order.total_amount)}</div>
          </div>
        </div>

        {/* Stepper Logistics Pipeline Indicator */}
        <div style={{ 
          background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.05)', 
          borderRadius: 16, padding: '32px 40px', marginBottom: 36
        }}>
          {isCancelled ? (
            <div style={{ 
              background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', 
              borderRadius: 12, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, color: '#f87171'
            }}>
              <span style={{ fontSize: 24 }}>🛑</span>
              <div>
                <h4 style={{ margin: 0, fontWeight: 800, fontSize: 15 }}>Order Lifecycle Cancelled</h4>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#fca5a5' }}>
                  This order was aborted by administrative policy. Stock allocations have been atomically restored.
                </p>
              </div>
            </div>
          ) : (
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: '#fff', margin: '0 0 28px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                🚚 Logistics Progress Stepper
              </h3>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', flexWrap: 'wrap', gap: 24 }}>
                
                {/* Visual Connection line */}
                <div style={{ 
                  position: 'absolute', left: '4%', right: '4%', top: '22px', height: 4, 
                  background: 'rgba(255,255,255,0.05)', zIndex: 1 
                }}>
                  <div style={{ 
                    height: '100%', 
                    width: `${(currentStageIndex / (stages.length - 1)) * 100}%`,
                    background: 'linear-gradient(90deg, #6366f1, #34d399)',
                    transition: 'width 0.4s ease'
                  }}></div>
                </div>

                {stages.map((stageName, index) => {
                  const isActive = index <= currentStageIndex;
                  const isCurrent = index === currentStageIndex;
                  
                  return (
                    <div key={index} style={{ 
                      display: 'flex', flexDirection: 'column', alignItems: 'center', 
                      zIndex: 2, flex: 1, minWidth: 90 
                    }}>
                      <div style={{ 
                        width: 44, height: 44, borderRadius: '50%', 
                        background: isCurrent ? '#6366f1' : isActive ? 'rgba(16,185,129,0.2)' : '#0f172a',
                        border: isCurrent ? '2px solid #818cf8' : isActive ? '2px solid #10b981' : '2px solid #334155',
                        color: isCurrent ? 'white' : isActive ? '#34d399' : '#475569',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontWeight: 700, fontSize: 14, transition: 'all 0.3s',
                        boxShadow: isCurrent ? '0 0 16px rgba(99,102,241,0.4)' : 'none'
                      }}>
                        {isActive && index < currentStageIndex ? '✓' : index + 1}
                      </div>
                      
                      <span style={{ 
                        marginTop: 12, fontSize: 13, 
                        fontWeight: isCurrent ? 700 : 500,
                        color: isCurrent ? '#f1f5f9' : isActive ? '#94a3b8' : '#475569',
                        textTransform: 'capitalize'
                      }}>
                        {stageName}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Middle Columns: Left (Actions & Info), Right (Timeline) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: 32, alignItems: 'start' }}>
          
          {/* Left Block */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
            
            {/* Status Transition Action Panel */}
            {!isCancelled && order.status.toLowerCase() !== 'delivered' && (
              <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 24 }}>
                <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: 8 }}>
                  ⚙️ Order Lifecycle Operations
                </h3>
                <p style={{ color: '#94a3b8', fontSize: 13, margin: '0 0 20px', lineHeight: 1.5 }}>
                  Select an authorized workflow transition. State adjustments will alter inventory and sync records inside a protective transaction.
                </p>

                {/* Audit comments textarea */}
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: 12, color: '#cbd5e1', fontWeight: 600, marginBottom: 8 }}>Transition Remarks (Optional)</label>
                  <textarea
                    value={transitionRemarks}
                    onChange={e => setTransitionRemarks(e.target.value)}
                    placeholder="Enter context, carrier tracking details, or warehouse remarks..."
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                      border: '1px solid #334155', color: 'white', fontSize: 13, outline: 'none',
                      boxSizing: 'border-box', minHeight: 68, resize: 'vertical'
                    }}
                  />
                </div>

                {/* Dynamic Actions Grid */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  
                  {/* PENDING -> CONFIRMED */}
                  {order.status.toLowerCase() === 'pending' && (
                    <button
                      onClick={() => handleTransitionStatus('confirmed')}
                      disabled={updating || !canConfirm}
                      className="action-btn"
                      style={{
                        padding: '10px 20px', borderRadius: 8, background: '#6366f1', color: 'white',
                        border: 'none', fontWeight: 700, fontSize: 13, cursor: (updating || !canConfirm) ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s', opacity: (!canConfirm) ? 0.35 : 1
                      }}
                    >
                      {updating ? 'Processing...' : 'Allocate Stock & Confirm'}
                    </button>
                  )}

                  {/* CONFIRMED -> PROCESSING */}
                  {order.status.toLowerCase() === 'confirmed' && (
                    <button
                      onClick={() => handleTransitionStatus('processing')}
                      disabled={updating || !canLogistics}
                      className="action-btn"
                      style={{
                        padding: '10px 20px', borderRadius: 8, background: '#0ea5e9', color: 'white',
                        border: 'none', fontWeight: 700, fontSize: 13, cursor: (updating || !canLogistics) ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s', opacity: (!canLogistics) ? 0.35 : 1
                      }}
                    >
                      {updating ? 'Processing...' : 'Start Packaging (Processing)'}
                    </button>
                  )}

                  {/* PROCESSING -> SHIPPED */}
                  {order.status.toLowerCase() === 'processing' && (
                    <button
                      onClick={() => handleTransitionStatus('shipped')}
                      disabled={updating || !canLogistics}
                      className="action-btn"
                      style={{
                        padding: '10px 20px', borderRadius: 8, background: '#818cf8', color: 'white',
                        border: 'none', fontWeight: 700, fontSize: 13, cursor: (updating || !canLogistics) ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s', opacity: (!canLogistics) ? 0.35 : 1
                      }}
                    >
                      {updating ? 'Processing...' : 'Dispatch Shipment (Shipped)'}
                    </button>
                  )}

                  {/* SHIPPED -> DELIVERED */}
                  {order.status.toLowerCase() === 'shipped' && (
                    <button
                      onClick={() => handleTransitionStatus('delivered')}
                      disabled={updating || !canLogistics}
                      className="action-btn"
                      style={{
                        padding: '10px 20px', borderRadius: 8, background: '#10b981', color: 'white',
                        border: 'none', fontWeight: 700, fontSize: 13, cursor: (updating || !canLogistics) ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s', opacity: (!canLogistics) ? 0.35 : 1
                      }}
                    >
                      {updating ? 'Processing...' : 'Mark as Delivered'}
                    </button>
                  )}

                  {/* CANCELLATION BLOCKER (Prior to shipping only) */}
                  {['pending', 'confirmed', 'processing'].includes(order.status.toLowerCase()) && (
                    <button
                      onClick={() => handleTransitionStatus('cancelled')}
                      disabled={updating || !canCancel}
                      className="action-btn"
                      style={{
                        padding: '10px 20px', borderRadius: 8, background: 'rgba(239, 68, 68, 0.1)', color: '#f87171',
                        border: '1px solid rgba(239, 68, 68, 0.3)', fontWeight: 700, fontSize: 13, cursor: (updating || !canCancel) ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s', opacity: (!canCancel) ? 0.35 : 1
                      }}
                      onMouseEnter={e => { if (!updating && canCancel) { e.currentTarget.style.background = '#ef4444'; e.currentTarget.style.color = 'white'; } }}
                      onMouseLeave={e => { if (!updating && canCancel) { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; e.currentTarget.style.color = '#f87171'; } }}
                    >
                      {updating ? 'Aborting...' : 'Cancel Order'}
                    </button>
                  )}

                </div>

                {/* Unauthorized warning indicators */}
                {!canLogistics && ['confirmed', 'processing', 'shipped'].includes(order.status.toLowerCase()) && (
                  <div style={{ color: '#ef4444', fontSize: 12, fontWeight: 600, marginTop: 14 }}>
                    ⚠️ Your role ({userRole}) is not authorized to advance warehouse shipment logistics.
                  </div>
                )}
                {!canConfirm && order.status.toLowerCase() === 'pending' && (
                  <div style={{ color: '#ef4444', fontSize: 12, fontWeight: 600, marginTop: 14 }}>
                    ⚠️ Your role ({userRole}) is not authorized to confirm sales ledger bookings.
                  </div>
                )}
              </div>
            )}

            {/* Financial Payment Lifecycle Panel */}
            <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 24 }}>
              <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: 8 }}>
                💳 Payment Ledger Control
              </h3>
              
              {canFinance ? (
                <form onSubmit={handleUpdatePaymentStatus}>
                  <p style={{ color: '#94a3b8', fontSize: 13, margin: '0 0 20px', lineHeight: 1.5 }}>
                    Adjust order invoice collection. Refunding and partial markers are independent of logistics status and require strict role overrides.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, color: '#cbd5e1', fontWeight: 600, marginBottom: 8 }}>Target Payment Status *</label>
                      <select
                        required
                        value={selectedPaymentStatus}
                        onChange={e => setSelectedPaymentStatus(e.target.value)}
                        style={{
                          width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                          border: '1px solid #334155', color: 'white', fontSize: 13, outline: 'none'
                        }}
                      >
                        <option value="unpaid">Unpaid</option>
                        <option value="partial">Partial</option>
                        <option value="paid">Paid</option>
                        <option value="refunded">Refunded</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: 12, color: '#cbd5e1', fontWeight: 600, marginBottom: 8 }}>Financial Audit Note (Optional)</label>
                      <input
                        value={paymentRemarks}
                        onChange={e => setPaymentRemarks(e.target.value)}
                        placeholder="E.g. Bank Ref #TXN998..."
                        style={{
                          width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                          border: '1px solid #334155', color: 'white', fontSize: 13, outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={updating || selectedPaymentStatus === order.payment_status}
                    className="action-btn"
                    style={{
                      padding: '10px 20px', borderRadius: 8, background: '#10b981', color: 'white',
                      border: 'none', fontWeight: 700, fontSize: 13, cursor: (updating || selectedPaymentStatus === order.payment_status) ? 'not-allowed' : 'pointer',
                      transition: 'all 0.2s', opacity: (selectedPaymentStatus === order.payment_status) ? 0.4 : 1
                    }}
                  >
                    {updating ? 'Syncing...' : 'Update Payment Record'}
                  </button>
                </form>
              ) : (
                <div style={{ color: '#ef4444', fontSize: 13, fontWeight: 600 }}>
                  🔒 Finance Ledger operations are restricted. Only Accountants and Admins can modify transaction states.
                </div>
              )}
            </div>

            {/* Billed Items List & Client Details */}
            <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, overflow: 'hidden' }}>
              
              {/* Client Info Title Block */}
              <div style={{ padding: '24px 24px 20px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#f1f5f9' }}>Customer & Billing Account</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginTop: 16, fontSize: 13 }}>
                  <div>
                    <span style={{ color: '#64748b', display: 'block', marginBottom: 4 }}>BILLED TO:</span>
                    <strong style={{ color: '#e2e8f0', fontSize: 15 }}>{order.customer?.name}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', display: 'block', marginBottom: 4 }}>EMAIL:</span>
                    <span style={{ color: '#cbd5e1' }}>{order.customer?.email || 'N/A'}</span>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', display: 'block', marginBottom: 4 }}>PHONE:</span>
                    <span style={{ color: '#cbd5e1' }}>{order.customer?.phone || 'N/A'}</span>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', display: 'block', marginBottom: 4 }}>SHIPPING ADDRESS:</span>
                    <span style={{ color: '#cbd5e1', lineHeight: 1.4 }}>{order.customer?.address || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div style={{ padding: 24 }}>
                <h4 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  📦 Invoice Item Cart
                </h4>
                
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#64748b', fontSize: 11, textTransform: 'uppercase', fontWeight: 700 }}>
                      <th style={{ padding: '12px 8px' }}>Product Catalogue details</th>
                      <th style={{ padding: '12px 8px', textAlign: 'center' }}>SKU</th>
                      <th style={{ padding: '12px 8px', textAlign: 'right' }}>Unit Price</th>
                      <th style={{ padding: '12px 8px', textAlign: 'center' }}>Qty</th>
                      <th style={{ padding: '12px 8px', textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody style={{ fontSize: 13, color: '#cbd5e1' }}>
                    {order.items?.map((item) => (
                      <tr key={item.id} className="row-hover" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                        <td style={{ padding: '14px 8px', fontWeight: 700, color: '#f1f5f9' }}>
                          {item.product?.name || `Product ID #${item.product_id}`}
                          {item.product?.category && (
                            <span style={{ 
                              fontSize: 10, background: 'rgba(99,102,241,0.15)', color: '#818cf8', 
                              padding: '1px 6px', borderRadius: 4, marginLeft: 8, fontWeight: 600 
                            }}>
                              {item.product.category}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px 8px', textAlign: 'center', fontFamily: 'monospace', color: '#64748b' }}>
                          {item.product?.sku || 'N/A'}
                        </td>
                        <td style={{ padding: '14px 8px', textAlign: 'right' }}>
                          {formatCurrency(item.unit_price)}
                        </td>
                        <td style={{ padding: '14px 8px', textAlign: 'center', fontWeight: 700, color: '#f1f5f9' }}>
                          {item.quantity}
                        </td>
                        <td style={{ padding: '14px 8px', textAlign: 'right', fontWeight: 700, color: '#34d399' }}>
                          {formatCurrency(item.unit_price * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Subtotal block */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
                  <div style={{ width: 260, fontSize: 13 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', color: '#64748b' }}>
                      <span>Subtotal</span>
                      <span style={{ fontWeight: 600, color: '#e2e8f0' }}>{formatCurrency(order.total_amount)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', color: '#64748b' }}>
                      <span>Taxes (Included)</span>
                      <span>₹0.00</span>
                    </div>
                    <div style={{ 
                      display: 'flex', justifyContent: 'space-between', padding: '10px 0', 
                      borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: 15, fontWeight: 800, color: '#f1f5f9', marginTop: 6 
                    }}>
                      <span>Order Value</span>
                      <span style={{ color: '#818cf8' }}>{formatCurrency(order.total_amount)}</span>
                    </div>
                  </div>
                </div>

              </div>
            </div>

          </div>

          {/* Right Block - Timeline audit trail */}
          <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 24 }}>
            <h3 style={{ margin: '0 0 20px', fontSize: 16, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              🛡️ Audit History Timeline
            </h3>

            {order.status_history?.length === 0 ? (
              <div style={{ padding: '40px 10px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                No state transition histories logged for this order.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24, position: 'relative', paddingLeft: 12 }}>
                
                {/* Visual timeline vertical thread */}
                <div style={{ 
                  position: 'absolute', left: 4, top: 8, bottom: 8, width: 2, 
                  background: 'rgba(255,255,255,0.05)' 
                }}></div>

                {order.status_history.slice().reverse().map((history, idx) => {
                  
                  // Format states nicely
                  const formatState = (s: string | null) => {
                    if (!s) return 'None';
                    if (s.startsWith('payment_')) {
                      return `Payment ${s.replace('payment_', '').toUpperCase()}`;
                    }
                    return s.toUpperCase();
                  };

                  return (
                    <div key={history.id} style={{ position: 'relative', paddingLeft: 20 }}>
                      
                      {/* Timeline dot */}
                      <div style={{
                        position: 'absolute', left: -20, top: 4, width: 10, height: 10, borderRadius: '50%',
                        background: history.new_status.startsWith('payment_') ? '#10b981' : '#6366f1',
                        border: '2px solid #0f172a', boxShadow: '0 0 6px rgba(99,102,241,0.5)'
                      }}></div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9' }}>
                          {formatState(history.old_status)} → {formatState(history.new_status)}
                        </div>
                      </div>

                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                        {new Date(history.changed_at).toLocaleString('en-IN', {
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                        })}
                      </div>

                      {history.user && (
                        <div style={{ fontSize: 11, color: '#818cf8', fontWeight: 600, marginTop: 4 }}>
                          By: {history.user.name} ({history.user.role})
                        </div>
                      )}

                      {history.remarks && (
                        <div style={{ 
                          fontSize: 12, color: '#cbd5e1', background: 'rgba(15,23,42,0.3)', 
                          padding: '6px 10px', borderRadius: 6, border: '1px solid rgba(255,255,255,0.02)',
                          marginTop: 8, fontStyle: 'italic'
                        }}>
                          💬 {history.remarks}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>

      </div>
    </>
  );
}
