"use client";

import { useEffect, useState } from 'react';
import { salesApi } from '@/lib/salesApi';
import { inventoryApi, Product } from '@/lib/inventoryApi';
import { useRouter } from 'next/navigation';

export default function NewOrderPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | "">("");
  const [orderItems, setOrderItems] = useState<{ product_id: number; quantity: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'invoice'>('cash');
  const [cashierConfirmed, setCashierConfirmed] = useState(false);

  useEffect(() => {
    Promise.all([salesApi.getCustomers(), inventoryApi.getProducts()])
      .then(([custData, prodData]) => {
        setCustomers(custData);
        setProducts(prodData);
      })
      .catch(error => {
        console.error("Failed to fetch form setup data", error);
      })
      .finally(() => setLoading(false));
  }, []);

  const addItem = () => {
    setOrderItems([...orderItems, { product_id: 0, quantity: 1 }]);
  };

  const removeItem = (index: number) => {
    setOrderItems(orderItems.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updated = [...orderItems];
    updated[index] = { ...updated[index], [field]: parseInt(value) || 0 };
    setOrderItems(updated);
  };

  const calculateSubtotal = () => {
    return orderItems.reduce((sum, item) => {
      const product = products.find(p => p.id === item.product_id);
      return sum + (product ? product.price * item.quantity : 0);
    }, 0);
  };

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  // Advanced Frontend Validation Checks
  const hasErrorsOrEmpty = () => {
    if (!selectedCustomerId) return true;
    if (orderItems.length === 0) return true;
    
    // Check if any product is unselected (product_id === 0), quantity <= 0, or stock is insufficient
    for (const item of orderItems) {
      if (item.product_id === 0) return true;
      if (item.quantity <= 0) return true;
      
      const product = products.find(p => p.id === item.product_id);
      if (!product || item.quantity > product.stock_quantity) {
        return true;
      }
    }
    
    // If payment method is UPI or Cash, the cashier must confirm payment verification
    if ((paymentMethod === 'upi' || paymentMethod === 'cash') && !cashierConfirmed) {
      return true;
    }
    
    return false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasErrorsOrEmpty()) return;
    
    setSubmitting(true);
    try {
      await salesApi.createOrder({
        customer_id: Number(selectedCustomerId),
        items: orderItems.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity
        })),
        status: (paymentMethod === 'upi' || paymentMethod === 'cash') ? 'confirmed' : 'pending',
        payment_status: (paymentMethod === 'upi' || paymentMethod === 'cash') ? 'paid' : 'unpaid'
      });
      router.push('/sales');
    } catch (error: any) {
      alert(error.response?.data?.detail || "Failed to create sales order.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div style={{ padding: 40, color: '#94a3b8', fontFamily: 'Inter, sans-serif' }}>Loading order form components...</div>;

  return (
    <>
      <style>{`
        input:focus, select:focus, textarea:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .glow-hover:hover { background: linear-gradient(135deg, #4f46e5, #4338ca) !important; transform: translateY(-1px); }
        @keyframes scan {
          0% { top: 0%; opacity: 0.3; }
          50% { top: 100%; opacity: 1; }
          100% { top: 0%; opacity: 0.3; }
        }
      `}</style>

      {/* Main Order Creation Form */}
      <div style={{ padding: '72px 40px 40px', maxWidth: 1000, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
        
        {/* Page Title */}
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 32, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
            Create Sales Order
          </h1>
          <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Select an active customer, check live stock metrics, and assemble product cart.</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 28, alignItems: 'start' }}>
          
          {/* Left Column: Form Details & Items */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            
            {/* Customer Information Card */}
            <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 24 }}>
              <label style={{ display: 'block', marginBottom: 10, fontSize: 14, fontWeight: 700, color: '#f1f5f9' }}>Customer Relationship *</label>
              <select 
                required
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value === "" ? "" : Number(e.target.value))}
                style={{
                  width: '100%', padding: '12px 14px', borderRadius: 10, background: '#0f172a',
                  border: '1px solid #334155', color: 'white', fontSize: 14, outline: 'none', transition: 'all 0.2s'
                }}
              >
                <option value="">-- Choose Customer Directory --</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.email ? `(${c.email})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Order Items Selection List */}
            <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#f1f5f9' }}>Cart Line Items</h3>
                <button
                  type="button"
                  onClick={addItem}
                  style={{
                    background: '#6366f1', color: 'white', border: 'none', padding: '8px 16px',
                    borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 700, transition: 'all 0.2s'
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = '#4f46e5'}
                  onMouseLeave={e => e.currentTarget.style.background = '#6366f1'}
                >
                  + Add Line Item
                </button>
              </div>

              {orderItems.length === 0 ? (
                <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b', border: '2px dashed rgba(255,255,255,0.05)', borderRadius: 12 }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🛒</div>
                  Order cart is currently empty. Click Add Line Item to begin.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {orderItems.map((item, idx) => {
                    const activeProduct = products.find(p => p.id === item.product_id);
                    const stockExceeded = activeProduct && item.quantity > activeProduct.stock_quantity;
                    
                    return (
                      <div 
                        key={idx} 
                        style={{
                          background: 'rgba(15,23,42,0.3)', border: '1px solid rgba(255,255,255,0.03)',
                          padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 12
                        }}
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: '3fr 1.5fr 40px', gap: 12, alignItems: 'center' }}>
                          {/* Product Selection */}
                          <div>
                            <label style={{ display: 'block', fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Product Spec *</label>
                            <select
                              required
                              value={item.product_id}
                              onChange={(e) => updateItem(idx, 'product_id', e.target.value)}
                              style={{
                                width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                                border: '1px solid #334155', color: 'white', fontSize: 13, outline: 'none'
                              }}
                            >
                              <option value="0">Select Product Catalogue</option>
                              {products.map(p => (
                                <option key={p.id} value={p.id}>
                                  {p.name} (SKU: {p.sku} · Stock: {p.stock_quantity})
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Quantity selection */}
                          <div>
                            <label style={{ display: 'block', fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Qty *</label>
                            <input
                              type="number"
                              min="1"
                              required
                              value={item.quantity}
                              onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                              style={{
                                width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                                border: stockExceeded ? '1px solid #ef4444' : '1px solid #334155',
                                color: 'white', fontSize: 13, outline: 'none', boxSizing: 'border-box'
                              }}
                            />
                          </div>

                          {/* Remove button */}
                          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
                            <button
                              type="button"
                              onClick={() => removeItem(idx)}
                              style={{
                                background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
                                color: '#f87171', width: 34, height: 34, borderRadius: 8, cursor: 'pointer',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, transition: 'all 0.2s'
                              }}
                              onMouseEnter={e => { e.currentTarget.style.background = '#ef4444'; e.currentTarget.style.color = 'white'; }}
                              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.color = '#f87171'; }}
                            >
                              ✕
                            </button>
                          </div>
                        </div>

                        {/* Stock & Calculation Meta Indicators */}
                        {activeProduct && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'rgba(255,255,255,0.02)', borderRadius: 8, fontSize: 12 }}>
                            <div style={{ color: '#94a3b8' }}>
                              Unit: <span style={{ fontWeight: 700, color: '#cbd5e1' }}>{formatCurrency(activeProduct.price)}</span>
                              <span style={{ margin: '0 8px', color: '#334155' }}>|</span>
                              Line Total: <span style={{ fontWeight: 800, color: '#6366f1' }}>{formatCurrency(activeProduct.price * item.quantity)}</span>
                            </div>
                            
                            {/* Insufficient Stock Warning */}
                            {stockExceeded ? (
                              <div style={{ color: '#ef4444', fontWeight: 700, fontSize: 11 }}>
                                ⚠️ Low Stock! Max available: {activeProduct.stock_quantity}
                              </div>
                            ) : (
                              <div style={{ color: '#10b981', fontWeight: 600, fontSize: 11 }}>
                                ✓ Available (Stock: {activeProduct.stock_quantity})
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Order Summary & Checkout Card */}
          <div style={{ position: 'sticky', top: 96, display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div style={{ background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 28 }}>
              <h3 style={{ margin: '0 0 20px', fontSize: 18, fontWeight: 800, color: '#f1f5f9' }}>Billing Summary</h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#94a3b8' }}>
                  <span>Cart Items Qty</span>
                  <span style={{ fontWeight: 600, color: '#f1f5f9' }}>{orderItems.reduce((sum, item) => sum + item.quantity, 0)} units</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#94a3b8' }}>
                  <span>Subtotal</span>
                  <span style={{ fontWeight: 600, color: '#f1f5f9' }}>{formatCurrency(calculateSubtotal())}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#94a3b8' }}>
                  <span>Taxes (Included)</span>
                  <span style={{ fontWeight: 600, color: '#f1f5f9' }}>₹0.00</span>
                </div>
              </div>

              {/* Net Grand Total */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 24 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#f1f5f9' }}>Grand Total</span>
                <span style={{ fontSize: 24, fontWeight: 900, color: '#818cf8' }}>{formatCurrency(calculateSubtotal())}</span>
              </div>

              {/* Payment Option Selector */}
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', marginBottom: 10, fontSize: 13, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Payment Option</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => { setPaymentMethod('cash'); setCashierConfirmed(false); }}
                    style={{
                      padding: '10px 6px',
                      borderRadius: 10,
                      background: paymentMethod === 'cash' ? 'rgba(99,102,241,0.15)' : 'rgba(15,23,42,0.4)',
                      border: paymentMethod === 'cash' ? '1px solid #6366f1' : '1px solid #334155',
                      color: paymentMethod === 'cash' ? '#818cf8' : '#94a3b8',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      textAlign: 'center'
                    }}
                  >
                    💵 Cash
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPaymentMethod('upi'); setCashierConfirmed(false); }}
                    style={{
                      padding: '10px 6px',
                      borderRadius: 10,
                      background: paymentMethod === 'upi' ? 'rgba(99,102,241,0.15)' : 'rgba(15,23,42,0.4)',
                      border: paymentMethod === 'upi' ? '1px solid #6366f1' : '1px solid #334155',
                      color: paymentMethod === 'upi' ? '#818cf8' : '#94a3b8',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      textAlign: 'center'
                    }}
                  >
                    📱 UPI QR
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPaymentMethod('invoice'); setCashierConfirmed(false); }}
                    style={{
                      padding: '10px 6px',
                      borderRadius: 10,
                      background: paymentMethod === 'invoice' ? 'rgba(99,102,241,0.15)' : 'rgba(15,23,42,0.4)',
                      border: paymentMethod === 'invoice' ? '1px solid #6366f1' : '1px solid #334155',
                      color: paymentMethod === 'invoice' ? '#818cf8' : '#94a3b8',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      textAlign: 'center'
                    }}
                  >
                    📝 Pay Later
                  </button>
                </div>
              </div>

              {/* Cash Payment Block */}
              {paymentMethod === 'cash' && (
                <div style={{
                  background: 'rgba(15,23,42,0.3)',
                  border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 24,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12
                }}>
                  {calculateSubtotal() <= 0 ? (
                    <div style={{ padding: '12px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                      Add items to cart to calculate cash total.
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', width: '100%', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Cash Payment Receipt</span>
                        <span style={{ fontSize: 11, background: '#818cf8', color: 'white', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>CASH ONLY</span>
                      </div>
                      
                      <div style={{ textAlign: 'left', width: '100%' }}>
                        <div style={{ fontSize: 12, color: '#94a3b8' }}>Please collect exact amount in physical cash from customer:</div>
                        <div style={{ fontSize: 18, fontWeight: 900, color: '#818cf8', marginTop: 6 }}>
                          ₹{(calculateSubtotal() / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                      </div>

                      {/* Cashier physical collection verification checkbox */}
                      <label style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        padding: '10px 12px',
                        background: cashierConfirmed ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.02)',
                        border: cashierConfirmed ? '1px solid rgba(16,185,129,0.3)' : '1px solid rgba(255,255,255,0.05)',
                        borderRadius: 8,
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}>
                        <input
                          type="checkbox"
                          checked={cashierConfirmed}
                          onChange={(e) => setCashierConfirmed(e.target.checked)}
                          style={{ marginTop: 2, cursor: 'pointer', accentColor: '#10b981' }}
                        />
                        <span style={{ fontSize: 12, color: cashierConfirmed ? '#34d399' : '#cbd5e1', fontWeight: 500, lineHeight: '1.4' }}>
                          Confirm physical cash has been collected and counted
                        </span>
                      </label>
                    </>
                  )}
                </div>
              )}

              {/* UPI QR Payment Block */}
              {paymentMethod === 'upi' && (
                <div style={{
                  background: 'rgba(15,23,42,0.3)',
                  border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 24,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 12
                }}>
                  {calculateSubtotal() <= 0 ? (
                    <div style={{ padding: '24px 12px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                      Add items to cart to generate a dynamic payment QR code.
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', width: '100%', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 8, display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>UPI Dynamic QR Pay</span>
                        <span style={{ fontSize: 11, background: '#10b981', color: 'white', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>LIVE</span>
                      </div>
                      
                      {/* QR Image Container with a scanning laser animation overlay */}
                      <div style={{
                        position: 'relative',
                        padding: 8,
                        background: '#ffffff',
                        borderRadius: 8,
                        boxShadow: '0 4px 20px rgba(99,102,241,0.15)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 176,
                        height: 176,
                        overflow: 'hidden'
                      }}>
                        <div style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          height: '2px',
                          background: 'linear-gradient(90deg, transparent, #6366f1, transparent)',
                          animation: 'scan 2.5s infinite linear'
                        }} />
                        <img 
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(`upi://pay?pa=intelicorepayments@icici&pn=${encodeURIComponent("InteliCore ERP")}&am=${(calculateSubtotal() / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(`ERP Order Payment`)}`)}`} 
                          alt="Payment QR Code" 
                          style={{ width: '100%', height: '100%' }}
                        />
                      </div>
                      
                      <div style={{ textAlign: 'center', width: '100%' }}>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>Scan using GPay, PhonePe, or Paytm</div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: '#818cf8', marginTop: 4 }}>
                          Amount: ₹{(calculateSubtotal() / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                        <div style={{ fontSize: 10, color: '#64748b', marginTop: 2, fontFamily: 'monospace' }}>
                          ID: intelicorepayments@icici
                        </div>
                      </div>

                      {/* Cashier verification checkbox */}
                      <label style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        padding: '10px 12px',
                        background: cashierConfirmed ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.02)',
                        border: cashierConfirmed ? '1px solid rgba(16,185,129,0.3)' : '1px solid rgba(255,255,255,0.05)',
                        borderRadius: 8,
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}>
                        <input
                          type="checkbox"
                          checked={cashierConfirmed}
                          onChange={(e) => setCashierConfirmed(e.target.checked)}
                          style={{ marginTop: 2, cursor: 'pointer', accentColor: '#10b981' }}
                        />
                        <span style={{ fontSize: 12, color: cashierConfirmed ? '#34d399' : '#cbd5e1', fontWeight: 500, lineHeight: '1.4' }}>
                          Confirm payment receipt on merchant device
                        </span>
                      </label>
                    </>
                  )}
                </div>
              )}

              {/* Submit Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <button
                  type="submit"
                  disabled={submitting || hasErrorsOrEmpty()}
                  className="glow-hover"
                  style={{
                    width: '100%', padding: '14px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                    color: 'white', border: 'none', fontWeight: 700, cursor: (submitting || hasErrorsOrEmpty()) ? 'not-allowed' : 'pointer',
                    fontSize: 14, opacity: (submitting || hasErrorsOrEmpty()) ? 0.4 : 1, transition: 'all 0.2s',
                    boxShadow: (submitting || hasErrorsOrEmpty()) ? 'none' : '0 4px 14px rgba(99,102,241,0.35)'
                  }}
                >
                  {submitting ? 'Processing Order...' : 'Place Sales Order'}
                </button>
                <button
                  type="button"
                  onClick={() => router.back()}
                  style={{
                    width: '100%', padding: '12px', borderRadius: 10, background: 'transparent',
                    color: '#94a3b8', border: '1px solid #334155', cursor: 'pointer',
                    fontSize: 13, fontWeight: 600, transition: 'all 0.2s'
                  }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = '#475569'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = '#334155'}
                >
                  Cancel & Go Back
                </button>
              </div>
            </div>
          </div>
          
        </form>
      </div>
    </>
  );
}
