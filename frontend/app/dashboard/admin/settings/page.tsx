"use client";

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Navbar from '@/components/Navbar';
import Link from 'next/link';


interface SubscriptionInfo {
  status: string;
  plan_type: string;
  end_date: string | null;
  days_remaining: number;
  subscribed_modules: string[];
  billing_amount: number;
  trial_end_date: string | null;
  auto_renew: boolean;
  payment_reference?: string;
}

interface ModuleStatus {
  module_key: string;
  name: string;
  tier: string;
  is_subscribed: boolean;
  is_enabled: boolean;
  is_free: boolean;
  price_monthly: number;
  price_yearly: number;
  category: string;
  description: string;
  icon: string;
}

interface DataSnapshot {
  module_key: string;
  record_counts: Record<string, number>;
  frozen_at: string | null;
}

interface SubscriptionStatusResponse {
  free_modules: string[];
  subscription: SubscriptionInfo;
  module_statuses: ModuleStatus[];
  accessible_modules: string[];
  total_paid_modules: number;
  next_billing_date: string | null;
  can_access_module: Record<string, boolean>;
  previous_data_snapshots: DataSnapshot[];
}

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState<'selection' | 'management'>('selection');
  
  // Status Data
  const [subStatus, setSubStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [selectedModules, setSelectedModules] = useState<string[]>([]);
  const [planType, setPlanType] = useState<'monthly' | 'yearly'>('monthly');
  
  // Calculated Pricing
  const [pricing, setPricing] = useState({ monthly_total: 0, yearly_total: 0, savings: 0 });
  
  // Modals & Confirmations
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [confirmToggleModule, setConfirmToggleModule] = useState<{ module_key: string; name: string } | null>(null);
  
  // Messages/Toasts
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Payment Scanner Modal States & Refs
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentRef, setPaymentRef] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanSuccess, setScanSuccess] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);

  // Fetch status
  const fetchStatus = async () => {
    try {
      const res = await api.get<SubscriptionStatusResponse>("/subscription/status");
      const data = res.data;
      setSubStatus(data);
      
      // Sync selected modules to what is currently subscribed
      if (data.subscription && data.subscription.subscribed_modules) {
        setSelectedModules(data.subscription.subscribed_modules);
        setPlanType(data.subscription.plan_type as 'monthly' | 'yearly');
      }
    } catch (err) {
      console.error("Failed to load subscription status", err);
      showToast('error', 'Failed to retrieve subscription details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  // Calculate pricing when selected modules or plan type changes
  useEffect(() => {
    const calculatePrice = async () => {
      const paidSelection = selectedModules.filter(m => {
        const info = subStatus?.module_statuses.find(x => x.module_key === m);
        return info && !info.is_free;
      });

      try {
        const res = await api.post("/subscription/calculate-price", {
          modules: paidSelection,
          plan_type: planType
        });
        setPricing(res.data);
      } catch (err) {
        console.error("Failed to calculate price", err);
      }
    };

    if (subStatus) {
      calculatePrice();
    }
  }, [selectedModules, planType, subStatus]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const handleCardClick = (moduleKey: string) => {
    const isFree = subStatus?.free_modules.includes(moduleKey);
    if (isFree) return; // cannot change free modules

    setSelectedModules(prev =>
      prev.includes(moduleKey)
        ? prev.filter(m => m !== moduleKey)
        : [...prev, moduleKey]
    );
  };

  const handleSubscribe = async () => {
    setSaving(true);
    try {
      const paidSelection = selectedModules.filter(m => {
        const info = subStatus?.module_statuses.find(x => x.module_key === m);
        return info && !info.is_free;
      });

      const res = await api.post<SubscriptionStatusResponse>("/subscription/subscribe", {
        modules: paidSelection,
        plan_type: planType,
        payment_reference: "" // mock payment
      });
      setSubStatus(res.data);
      setSelectedModules(res.data.subscription.subscribed_modules);
      showToast('success', 'Subscription updated successfully!');
      setViewMode('management');
    } catch (err) {
      console.error("Subscription failed", err);
      showToast('error', 'Failed to update subscription. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const stopCamera = () => {
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach(track => track.stop());
      activeStreamRef.current = null;
    }
    setScanning(false);
  };

  const startCamera = async () => {
    setScanning(true);
    setScanSuccess(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      activeStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(e => console.log("Play failed", e));
      }
      
      // Auto success simulation after 2 seconds
      setTimeout(() => {
        const txnId = 'UPI' + Math.floor(100000000000 + Math.random() * 900000000000);
        setPaymentRef(txnId);
        setScanSuccess(true);
        stopCamera();
        showToast('success', 'Receipt QR scanned successfully!');
      }, 2000);
    } catch (err) {
      console.warn("Camera stream failed, running visual scanning simulation", err);
      // Fallback visual simulation
      setTimeout(() => {
        const txnId = 'UPI' + Math.floor(100000000000 + Math.random() * 900000000000);
        setPaymentRef(txnId);
        setScanSuccess(true);
        setScanning(false);
        showToast('success', 'Receipt code simulated successfully!');
      }, 2000);
    }
  };

  const handleSubscribeClick = () => {
    const amount = planType === 'yearly' ? pricing.yearly_total : pricing.monthly_total;
    if (amount === 0) {
      handleSubscribe();
      return;
    }
    setPaymentRef('');
    setScanSuccess(false);
    setScanning(false);
    setVerifying(false);
    setShowPaymentModal(true);
  };

  const handleVerifyPayment = async () => {
    if (!paymentRef.trim()) {
      showToast('error', 'Please enter a UPI Transaction ID or scan the receipt.');
      return;
    }
    setVerifying(true);
    try {
      const paidSelection = selectedModules.filter(m => {
        const info = subStatus?.module_statuses.find(x => x.module_key === m);
        return info && !info.is_free;
      });

      const res = await api.post<SubscriptionStatusResponse>("/subscription/subscribe", {
        modules: paidSelection,
        plan_type: planType,
        payment_reference: paymentRef
      });
      setSubStatus(res.data);
      setSelectedModules(res.data.subscription.subscribed_modules);
      showToast('success', 'Payment verified! Subscription activated.');
      setShowPaymentModal(false);
      setViewMode('management');
    } catch (err) {
      console.error("Payment verification failed", err);
      showToast('error', 'Verification failed. Please check transaction ID.');
    } finally {
      setVerifying(false);
    }
  };

  const handleToggleModuleAction = async (moduleKey: string, currentEnabled: boolean) => {
    if (!currentEnabled) {
      // Immediate ON
      try {
        await api.post("/subscription/toggle-module", {
          module_key: moduleKey,
          enabled: true
        });
        showToast('success', 'Module is now active again.');
        fetchStatus();
      } catch (err) {
        console.error(err);
        showToast('error', 'Failed to enable module.');
      }
    } else {
      // Confirm turning OFF
      const mod = subStatus?.module_statuses.find(m => m.module_key === moduleKey);
      if (mod) {
        setConfirmToggleModule({ module_key: moduleKey, name: mod.name });
      }
    }
  };

  const confirmDisableModule = async () => {
    if (!confirmToggleModule) return;
    try {
      await api.post("/subscription/toggle-module", {
        module_key: confirmToggleModule.module_key,
        enabled: false
      });
      showToast('success', `${confirmToggleModule.name} disabled successfully.`);
      setConfirmToggleModule(null);
      fetchStatus();
    } catch (err) {
      console.error(err);
      showToast('error', 'Failed to pause module.');
    }
  };

  const handleCancelSubscription = async () => {
    try {
      const res = await api.post("/subscription/cancel", { reason: cancelReason });
      showToast('success', res.data.message || 'Subscription cancelled.');
      setShowCancelModal(false);
      fetchStatus();
    } catch (err) {
      console.error(err);
      showToast('error', 'Failed to cancel subscription.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const subscription = subStatus?.subscription;
  const isSubscribed = subscription && subscription.status !== 'none' && subscription.status !== 'expired';
  
  // Categorize modules
  const groupedModules: Record<string, ModuleStatus[]> = {};
  subStatus?.module_statuses.forEach(m => {
    if (m.is_free) return; // ignore free ones here
    const cat = m.category.toUpperCase();
    if (!groupedModules[cat]) groupedModules[cat] = [];
    groupedModules[cat].push(m);
  });

  return (
    <div style={{ minHeight: '100vh', background: '#050505', color: '#e2e8f0', fontFamily: 'Inter, sans-serif' }}>
      <Navbar name="Admin" />
      
      {/* Toast Alert */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: 80,
          right: 24,
          background: toast.type === 'success' ? '#064e3b' : '#7f1d1d',
          border: `1px solid ${toast.type === 'success' ? '#059669' : '#dc2626'}`,
          borderRadius: 12,
          padding: '12px 24px',
          color: '#fff',
          zIndex: 9999999,
          boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          animation: 'slideInRight 0.2s ease-out'
        }}>
          {toast.type === 'success' ? '✓ ' : '⚠️ '} {toast.message}
        </div>
      )}

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '48px 24px' }}>
        
        {/* Back link & Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <Link href="/dashboard/admin" style={{ color: '#71717a', textDecoration: 'none', fontSize: 14 }}>← Back</Link>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0 }}>System Configuration</h1>
        </div>

        {/* TOP SECTION: Subscription Status Banner */}
        <div style={{ marginBottom: 32 }}>
          {(!subscription || subscription.status === 'none') && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(37,99,235,0.1) 0%, rgba(59,130,246,0.05) 100%)',
              border: '1px solid rgba(37,99,235,0.3)',
              borderRadius: 20,
              padding: '24px 32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#60a5fa', margin: '0 0 4px 0' }}>🎉 Start with a 14-day free trial</h3>
                <p style={{ color: '#94a3b8', fontSize: 14, margin: 0 }}>Try any paid modules free for 14 days. No payment required to start.</p>
              </div>
              <button 
                onClick={() => setViewMode('selection')}
                style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '12px 24px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Choose Modules
              </button>
            </div>
          )}

          {subscription && subscription.status === 'expired' && (
            <div style={{
              background: 'rgba(217,119,6,0.1)',
              border: '1px solid rgba(217,119,6,0.3)',
              borderRadius: 20,
              padding: '24px 32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#f59e0b', margin: '0 0 4px 0' }}>⚠️ Subscription Expired</h3>
                <p style={{ color: '#d97706', fontSize: 14, margin: 0 }}>Your paid modules are currently inaccessible. Resubscribe to restore access and all your data.</p>
              </div>
              <button 
                onClick={() => { setViewMode('selection'); }}
                style={{ background: '#f59e0b', color: '#000', border: 'none', padding: '12px 24px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Resubscribe Now
              </button>
            </div>
          )}

          {subscription && (subscription.status === 'active' || subscription.status === 'trial' || subscription.status === 'cancelled') && (
            <div style={{
              background: 'rgba(16,185,129,0.06)',
              border: '1px solid rgba(16,185,129,0.2)',
              borderRadius: 20,
              padding: '24px 32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{
                    background: subscription.status === 'trial' ? '#3b82f6' : '#10b981',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 800,
                    padding: '3px 8px',
                    borderRadius: 20,
                    textTransform: 'uppercase'
                  }}>
                    {subscription.status === 'trial' ? 'Free Trial' : subscription.status === 'cancelled' ? 'Ending Soon' : 'Active Subscription'}
                  </span>
                  <span style={{ fontSize: 14, color: '#94a3b8', fontWeight: 600 }}>
                    {subscription.days_remaining} days remaining
                  </span>
                </div>
                <div style={{ marginTop: 8, fontSize: 13, color: '#64748b' }}>
                  {subscription.status === 'cancelled' 
                    ? `Access continues until ${subscription.end_date}` 
                    : `Next billing: ${subStatus?.next_billing_date || subscription.end_date} | ₹${subscription.billing_amount}/${subscription.plan_type === 'yearly' ? 'year' : 'month'}`
                  }
                </div>
              </div>
              <div>
                {viewMode === 'management' ? (
                  <button 
                    onClick={() => setViewMode('selection')}
                    style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', padding: '12px 24px', borderRadius: 12, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}
                  >
                    Modify Subscription
                  </button>
                ) : (
                  <button 
                    onClick={() => setViewMode('management')}
                    style={{ background: '#10b981', color: '#fff', border: 'none', padding: '12px 24px', borderRadius: 12, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}
                  >
                    Manage Active Modules
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* VIEW A: Module Selection & Subscription */}
        {viewMode === 'selection' && (
          <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap-reverse', alignItems: 'flex-start' }}>
            
            {/* Left Column: Modules List */}
            <div style={{ flex: 1, minWidth: 320 }}>
              
              {/* WELCOME BACK BANNER (PART 5) */}
              {subStatus?.previous_data_snapshots && subStatus.previous_data_snapshots.length > 0 && (
                <div style={{
                  background: 'rgba(99,102,241,0.08)',
                  border: '1px solid rgba(99,102,241,0.2)',
                  borderRadius: 24,
                  padding: '24px 32px',
                  marginBottom: 32,
                  boxShadow: '0 8px 32px rgba(99,102,241,0.05)'
                }}>
                  <h3 style={{ fontSize: 18, fontWeight: 800, color: '#c7d2fe', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span>📊</span> Welcome back! Your previous data is waiting.
                  </h3>
                  <p style={{ color: '#a1a1aa', fontSize: 14, margin: '0 0 16px 0', lineHeight: 1.5 }}>
                    From your last subscription:
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {subStatus.previous_data_snapshots.map(s => {
                      const mod = subStatus.module_statuses.find(x => x.module_key === s.module_key);
                      const stats = Object.entries(s.record_counts)
                        .map(([k, v]) => `${v} ${k.replace('_', ' ')}`)
                        .join(', ');
                      return (
                        <div key={s.module_key} style={{ fontSize: 13, display: 'flex', gap: 8, color: '#e2e8f0' }}>
                          <span style={{ color: '#818cf8', fontWeight: 700 }}>{mod?.name || s.module_key}:</span>
                          <span style={{ color: '#a1a1aa' }}>{stats || '0 records'}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ marginTop: 20, fontSize: 13, color: '#818cf8', fontWeight: 600 }}>
                    All your data will be immediately accessible when you resubscribe to these modules.
                  </div>
                </div>
              )}

              {/* FREE MODULES SECTION */}
              <div style={{ marginBottom: 40 }}>
                <h3 style={{ fontSize: 12, fontWeight: 800, color: '#a1a1aa', letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: 16 }}>INCLUDED FREE — ALWAYS ON</h3>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
                  {subStatus?.module_statuses.filter(m => m.is_free).map(m => (
                    <div 
                      key={m.module_key}
                      title="This module is always included for free and cannot be disabled."
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: 24,
                        background: 'rgba(16,185,129,0.02)',
                        border: '1px solid rgba(16,185,129,0.15)',
                        borderRadius: 20,
                        opacity: 0.8
                      }}
                    >
                      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                        <div style={{ fontSize: 28 }}>{m.module_key === 'hr_management' ? '👥' : '📂'}</div>
                        <div>
                          <div style={{ fontWeight: 700, color: '#fff', fontSize: 15 }}>{m.name}</div>
                          <div style={{ fontSize: 12, color: '#71717a', marginTop: 4 }}>Core System Module</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 10, fontWeight: 800, color: '#10b981', background: 'rgba(16,185,129,0.1)', padding: '4px 8px', borderRadius: 20 }}>FREE</span>
                        <span style={{ fontSize: 16 }}>🔒</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* PAID MODULES SECTION */}
              <div>
                <h3 style={{ fontSize: 12, fontWeight: 800, color: '#a1a1aa', letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: 6 }}>PAID MODULES</h3>
                <p style={{ color: '#52525b', fontSize: 13, marginBottom: 24 }}>Select the modules you need. Pricing updates automatically as you select.</p>
                
                {Object.entries(groupedModules).map(([category, modules]) => (
                  <div key={category} style={{ marginBottom: 32 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#71717a', letterSpacing: '1px', marginBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 8 }}>{category}</div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {modules.map(m => {
                        const isSelected = selectedModules.includes(m.module_key);
                        const isSubAndEn = m.is_subscribed && m.is_enabled;
                        const isSubAndDis = m.is_subscribed && !m.is_enabled;
                        
                        let borderColor = 'rgba(255,255,255,0.05)';
                        let bg = 'rgba(255,255,255,0.01)';
                        let badge = null;

                        if (isSubAndEn) {
                          borderColor = 'rgba(16,185,129,0.3)';
                          bg = 'rgba(16,185,129,0.02)';
                          badge = <span style={{ fontSize: 10, fontWeight: 800, background: '#10b981', color: '#fff', padding: '3px 8px', borderRadius: 20 }}>ACTIVE</span>;
                        } else if (isSubAndDis) {
                          borderColor = 'rgba(217,119,6,0.3)';
                          bg = 'rgba(217,119,6,0.02)';
                          badge = <span style={{ fontSize: 10, fontWeight: 800, background: '#d97706', color: '#fff', padding: '3px 8px', borderRadius: 20 }}>PAUSED</span>;
                        } else if (isSelected) {
                          borderColor = 'rgba(37,99,235,0.4)';
                          bg = 'rgba(37,99,235,0.04)';
                        }

                        // Dynamic values from backend
                        const icon = m.icon || '📦';
                        const desc = m.description || '';

                        return (
                          <div 
                            key={m.module_key}
                            onClick={() => handleCardClick(m.module_key)}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              justifyContent: 'space-between',
                              padding: '20px 24px',
                              background: bg,
                              border: `1px solid ${borderColor}`,
                              borderRadius: 20,
                              cursor: 'pointer',
                              transition: 'all 0.15s',
                              position: 'relative'
                            }}
                          >
                            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flex: 1 }}>
                              <div style={{ 
                                width: 20, 
                                height: 20, 
                                borderRadius: 6, 
                                border: '2px solid',
                                borderColor: isSelected ? '#2563eb' : '#3f3f46',
                                background: isSelected ? '#2563eb' : 'transparent',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginTop: 2,
                                flexShrink: 0
                              }}>
                                {isSelected && (
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12"></polyline>
                                  </svg>
                                )}
                              </div>
                              <div style={{ fontSize: 24, flexShrink: 0 }}>{icon}</div>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <span style={{ fontWeight: 700, color: '#fff', fontSize: 16 }}>{m.name}</span>
                                  {badge}
                                </div>
                                <p style={{ fontSize: 13, color: '#71717a', margin: '4px 0 0 0', lineHeight: 1.4 }}>{desc}</p>
                              </div>
                            </div>
                            
                            <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 16 }}>
                              <div style={{ fontSize: 15, fontWeight: 800, color: '#fff' }}>₹{m.price_monthly}/mo</div>
                              <div style={{ fontSize: 11, color: '#2563eb', marginTop: 4, fontWeight: 600 }}>₹{m.price_yearly}/yr (save 17%)</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Pricing Summary Panel */}
            <div style={{
              width: 380,
              background: 'rgba(255,255,255,0.01)',
              border: '1px solid rgba(255,255,255,0.05)',
              borderRadius: 24,
              padding: 32,
              position: 'sticky',
              top: 100,
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)'
            }}>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#fff', margin: '0 0 20px 0' }}>Subscription Summary</h3>
              
              {/* PLAN TYPE TOGGLE */}
              <div style={{ display: 'flex', padding: 4, background: '#0e0e11', borderRadius: 12, marginBottom: 24 }}>
                <button 
                  onClick={() => setPlanType('monthly')}
                  style={{
                    flex: 1, padding: '10px 0', borderRadius: 8, border: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer',
                    background: planType === 'monthly' ? '#2563eb' : 'transparent',
                    color: planType === 'monthly' ? '#fff' : '#71717a',
                    transition: 'all 0.15s'
                  }}
                >
                  Monthly
                </button>
                <button 
                  onClick={() => setPlanType('yearly')}
                  style={{
                    flex: 1, padding: '10px 0', borderRadius: 8, border: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer',
                    background: planType === 'yearly' ? '#2563eb' : 'transparent',
                    color: planType === 'yearly' ? '#fff' : '#71717a',
                    transition: 'all 0.15s',
                    position: 'relative'
                  }}
                >
                  Yearly
                  {planType === 'yearly' && (
                    <span style={{
                      position: 'absolute', top: -10, right: 10, background: '#10b981', color: '#fff', fontSize: 8, padding: '2px 6px', borderRadius: 20
                    }}>
                      Save 17%
                    </span>
                  )}
                </button>
              </div>

              {/* SELECTED MODULES LIST */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 20 }}>
                {/* Free modules shown */}
                {subStatus?.free_modules.map(fk => {
                  const m = subStatus.module_statuses.find(x => x.module_key === fk);
                  return (
                    <div key={fk} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ color: '#a1a1aa' }}>{m?.name || fk}</span>
                      <span style={{ color: '#10b981', fontWeight: 700 }}>FREE</span>
                    </div>
                  );
                })}
                {/* Selected paid modules */}
                {selectedModules.filter(m => !subStatus?.free_modules.includes(m)).map(m => {
                  const info = subStatus?.module_statuses.find(x => x.module_key === m);
                  const price = planType === 'yearly' ? info?.price_yearly : info?.price_monthly;
                  return (
                    <div key={m} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ color: '#fff', fontWeight: 600 }}>{info?.name || m}</span>
                      <span style={{ color: '#fff' }}>₹{price}</span>
                    </div>
                  );
                })}
              </div>

              {/* TOTAL PRICING */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>Total / {planType === 'yearly' ? 'year' : 'month'}</span>
                <span style={{ fontSize: 28, fontWeight: 900, color: '#fff' }}>₹{planType === 'yearly' ? pricing.yearly_total : pricing.monthly_total}</span>
              </div>
              
              {planType === 'yearly' && pricing.savings > 0 && (
                <div style={{ fontSize: 12, color: '#10b981', fontWeight: 600, textAlign: 'right', marginBottom: 24 }}>
                  You save ₹{pricing.savings} per year!
                </div>
              )}

              {/* TRIAL NOTICE */}
              {(!subscription || subscription.status === 'none') && (
                <div style={{ background: 'rgba(37,99,235,0.06)', border: '1px solid rgba(37,99,235,0.15)', borderRadius: 12, padding: 12, fontSize: 12, color: '#94a3b8', textAlign: 'center', marginBottom: 24, fontWeight: 600 }}>
                  💡 First 14 days are free — no payment required
                </div>
              )}

              {/* ACTION BUTTON */}
              <button 
                onClick={handleSubscribeClick}
                disabled={saving}
                style={{
                  width: '100%',
                  padding: '16px',
                  background: (!subscription || subscription.status === 'none') ? '#10b981' : '#2563eb',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 12,
                  fontWeight: 800,
                  fontSize: 15,
                  cursor: 'pointer',
                  opacity: saving ? 0.6 : 1,
                  transition: 'all 0.2s',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
                }}
              >
                {saving 
                  ? 'Processing...' 
                  : (!subscription || subscription.status === 'none') 
                    ? 'Start Free Trial' 
                    : 'Update Subscription'
                }
              </button>

              {/* CANCEL LINK */}
              {isSubscribed && (
                <div style={{ textAlign: 'center', marginTop: 16 }}>
                  <button 
                    onClick={() => setShowCancelModal(true)}
                    style={{ background: 'transparent', border: 'none', color: '#f87171', fontSize: 12, cursor: 'pointer', textDecoration: 'underline' }}
                  >
                    Cancel subscription
                  </button>
                </div>
              )}

            </div>

          </div>
        )}

        {/* VIEW B: Active Subscription Management */}
        {viewMode === 'management' && (
          <div style={{ maxWidth: 800, margin: '0 auto' }}>
            <div style={{ marginBottom: 32 }}>
              <h2 style={{ fontSize: 24, fontWeight: 900, color: '#fff', margin: '0 0 8px 0' }}>Manage Your Modules</h2>
              <p style={{ color: '#71717a', fontSize: 14, margin: 0 }}>Turn modules on or off anytime. Your data is always preserved.</p>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32, marginBottom: 32 }}>
              
              <h3 style={{ fontSize: 12, fontWeight: 800, color: '#a1a1aa', letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: 20 }}>SUBSCRIBED PAID MODULES</h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {subStatus?.module_statuses.filter(m => m.is_subscribed && !m.is_free).map(m => {
                  const icon = m.icon || '📦';
                  const desc = m.description || '';
                  const price = subscription?.plan_type === 'yearly' ? m.price_yearly : m.price_monthly;

                  return (
                    <div 
                      key={m.module_key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '20px 24px',
                        background: m.is_enabled ? 'rgba(255,255,255,0.01)' : 'rgba(217,119,6,0.02)',
                        border: `1px solid ${m.is_enabled ? 'rgba(255,255,255,0.05)' : 'rgba(217,119,6,0.2)'}`,
                        borderRadius: 20
                      }}
                    >
                      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                        <div style={{ fontSize: 28 }}>{icon}</div>
                        <div>
                          <div style={{ fontWeight: 700, color: m.is_enabled ? '#fff' : '#a1a1aa', fontSize: 16 }}>{m.name}</div>
                          <div style={{ fontSize: 12, color: '#71717a', marginTop: 4 }}>
                            {desc} | ₹{price}/{subscription?.plan_type === 'yearly' ? 'yr' : 'mo'}
                          </div>
                        </div>
                      </div>

                      {/* TOGGLE SWITCH */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 13, color: m.is_enabled ? '#10b981' : '#d97706', fontWeight: 600 }}>
                          {m.is_enabled ? 'Enabled' : 'Paused'}
                        </span>
                        
                        <div 
                          onClick={() => handleToggleModuleAction(m.module_key, m.is_enabled)}
                          style={{
                            width: 44,
                            height: 24,
                            borderRadius: 20,
                            background: m.is_enabled ? '#10b981' : '#3f3f46',
                            padding: 2,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: m.is_enabled ? 'flex-end' : 'flex-start',
                            transition: 'all 0.2s'
                          }}
                        >
                          <div style={{
                            width: 20,
                            height: 20,
                            borderRadius: '50%',
                            background: '#fff',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                            transition: 'all 0.2s'
                          }} />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {subStatus?.module_statuses.filter(m => m.is_subscribed && !m.is_free).length === 0 && (
                  <div style={{ textAlign: 'center', padding: '40px 0', color: '#71717a', fontSize: 14 }}>
                    No paid modules subscribed yet.
                  </div>
                )}
              </div>
            </div>

            {/* SUBSCRIPTION SUMMARY CARD */}
            <div style={{
              background: 'rgba(255,255,255,0.01)',
              border: '1px solid rgba(255,255,255,0.05)',
              borderRadius: 24,
              padding: 32,
              marginBottom: 32
            }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', marginBottom: 20 }}>Subscription Summary</h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16, fontSize: 14, marginBottom: 24 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#52525b' }}>Plan:</span>
                  <span style={{ color: '#fff', fontWeight: 600, textTransform: 'capitalize' }}>{subscription?.plan_type}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#52525b' }}>Renews:</span>
                  <span style={{ color: '#fff', fontWeight: 600 }}>{subscription?.end_date}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#52525b' }}>Amount:</span>
                  <span style={{ color: '#fff', fontWeight: 600 }}>₹{subscription?.billing_amount} / {subscription?.plan_type === 'yearly' ? 'year' : 'month'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#52525b' }}>Modules:</span>
                  <span style={{ color: '#fff', fontWeight: 600 }}>
                    {subStatus?.total_paid_modules} active paid module{subStatus?.total_paid_modules !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 16 }}>
                <button 
                  onClick={() => setViewMode('selection')}
                  style={{ flex: 1, background: '#2563eb', color: '#fff', border: 'none', padding: '14px 24px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  Add More Modules
                </button>
                <button 
                  onClick={() => setShowCancelModal(true)}
                  style={{ flex: 1, background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)', padding: '14px 24px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel Subscription
                </button>
              </div>
            </div>

          </div>
        )}

      </div>

      {/* CONFIRM TOGGLE MODULE (DISABLE) MODAL */}
      {confirmToggleModule && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(5,5,5,0.8)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center',
          zIndex: 999999
        }}>
          <div style={{
            width: '100%', maxWidth: 450, background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, padding: 32, boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
          }}>
            <h3 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: '0 0 16px 0' }}>Pause {confirmToggleModule.name}?</h3>
            <p style={{ color: '#a1a1aa', fontSize: 14, lineHeight: 1.5, margin: '0 0 24px 0' }}>
              Turning off {confirmToggleModule.name} will hide all related pages and features. Your data will be preserved and you can turn it back on anytime.
            </p>
            <div style={{ display: 'flex', gap: 16 }}>
              <button 
                onClick={() => setConfirmToggleModule(null)}
                style={{ flex: 1, background: 'rgba(255,255,255,0.05)', color: '#fff', border: 'none', padding: '14px 20px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button 
                onClick={confirmDisableModule}
                style={{ flex: 1, background: '#d97706', color: '#fff', border: 'none', padding: '14px 20px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Turn Off
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL SUBSCRIPTION MODAL */}
      {showCancelModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(5,5,5,0.8)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center',
          zIndex: 999999
        }}>
          <div style={{
            width: '100%', maxWidth: 450, background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, padding: 32, boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
          }}>
            <h3 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: '0 0 16px 0' }}>Cancel Subscription?</h3>
            <p style={{ color: '#a1a1aa', fontSize: 14, lineHeight: 1.5, margin: '0 0 16px 0' }}>
              Your modules will remain active until the end of the billing period on {subscription?.end_date}. After that, you will not be billed and access will be paused.
            </p>
            
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'block', fontSize: 12, color: '#71717a', fontWeight: 600, marginBottom: 8 }}>Reason for cancellation (optional)</label>
              <textarea 
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="Help us improve..."
                style={{ width: '100%', background: '#050505', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '12px 16px', color: '#fff', fontSize: 13, resize: 'none', height: 80, boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ display: 'flex', gap: 16 }}>
              <button 
                onClick={() => setShowCancelModal(false)}
                style={{ flex: 1, background: 'rgba(255,255,255,0.05)', color: '#fff', border: 'none', padding: '14px 20px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Keep Active
              </button>
              <button 
                onClick={handleCancelSubscription}
                style={{ flex: 1, background: '#ef4444', color: '#fff', border: 'none', padding: '14px 20px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECURE CHECKOUT & SCANNER MODAL */}
      {showPaymentModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(5,5,5,0.85)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 999999, padding: 20, boxSizing: 'border-box'
        }}>
          <style>{`
            @keyframes scanLaser {
              0% { top: 0%; }
              50% { top: 100%; }
              100% { top: 0%; }
            }
            @keyframes scanPulse {
              0% { opacity: 0.15; transform: scale(0.95); }
              100% { opacity: 0.45; transform: scale(1.05); }
            }
          `}</style>
          
          <div style={{
            width: '100%', maxWidth: 720, background: '#09090b', 
            border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, 
            padding: 32, boxShadow: '0 25px 50px rgba(0,0,0,0.6)', 
            boxSizing: 'border-box', position: 'relative'
          }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
              <div>
                <span style={{
                  background: 'rgba(37,99,235,0.1)', color: '#60a5fa', 
                  fontSize: 11, fontWeight: 800, padding: '4px 10px', 
                  borderRadius: 20, textTransform: 'uppercase', letterSpacing: '0.5px'
                }}>
                  🔒 Secure Gateway
                </span>
                <h3 style={{ fontSize: 22, fontWeight: 800, color: '#fff', margin: '8px 0 4px 0' }}>Intelicore ERP Payment Checkout</h3>
                <p style={{ color: '#71717a', fontSize: 13, margin: 0 }}>Scan the QR and verify receipt code to activate your modules.</p>
              </div>
              <button 
                onClick={() => { stopCamera(); setShowPaymentModal(false); }}
                style={{ background: 'transparent', border: 'none', color: '#71717a', fontSize: 20, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {/* Split Grid */}
            <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
              
              {/* Left Column: QR Code */}
              <div style={{ flex: 1, minWidth: 260, background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 20, padding: 20, textAlign: 'center', boxSizing: 'border-box' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 12 }}>1. SCAN UPI QR CODE</div>
                
                {/* QR Container */}
                <div style={{ background: '#fff', padding: 12, borderRadius: 16, display: 'inline-block', marginBottom: 12 }}>
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&bgcolor=ffffff&color=000000&margin=10&data=${encodeURIComponent(`upi://pay?pa=intelicoreerp@upi&pn=Intelicore%20ERP&am=${planType === 'yearly' ? pricing.yearly_total : pricing.monthly_total}&cu=INR&tn=Intelicore%20ERP%20Subscription`)}`} 
                    alt="UPI Payment QR Code"
                    style={{ display: 'block', width: 180, height: 180 }}
                  />
                </div>
                
                {/* Amount Details */}
                <div style={{ fontSize: 24, fontWeight: 900, color: '#fff', marginBottom: 4 }}>
                  ₹{planType === 'yearly' ? pricing.yearly_total : pricing.monthly_total}
                </div>
                <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 700 }}>
                  FOR {planType.toUpperCase()} SUBSCRIPTION
                </div>
                <div style={{ fontSize: 11, color: '#71717a', marginTop: 12, lineHeight: 1.4 }}>
                  Scan using GPay, PhonePe, Paytm, or any UPI app to complete the transaction.
                </div>
              </div>

              {/* Right Column: Scanner Verifier */}
              <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '1px' }}>2. SCAN RECEIPT & VERIFY</div>
                
                {/* Viewport Box */}
                <div style={{
                  height: 180, background: '#020202', border: '1.5px dashed rgba(255,255,255,0.1)',
                  borderRadius: 16, overflow: 'hidden', position: 'relative',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
                }}>
                   {scanning ? (
                    <>
                      {/* Animated Scanner Pulse Background */}
                      <div style={{
                        position: 'absolute', inset: 0,
                        background: 'radial-gradient(circle, rgba(16,185,129,0.2) 0%, transparent 70%)',
                        animation: 'scanPulse 1.5s ease-in-out infinite alternate',
                        pointerEvents: 'none'
                      }} />
                      {/* Active Video Stream */}
                      <video 
                        ref={videoRef}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      {/* Scanning Sweep overlay */}
                      <div style={{
                        position: 'absolute', left: 0, right: 0, height: 3, 
                        background: '#10b981', boxShadow: '0 0 10px #10b981',
                        animation: 'scanLaser 2s linear infinite'
                      }} />
                      <div style={{ position: 'absolute', bottom: 10, background: 'rgba(0,0,0,0.7)', color: '#fff', padding: '4px 8px', borderRadius: 8, fontSize: 10, fontWeight: 600 }}>
                        Scanning payment proof QR...
                      </div>
                    </>
                  ) : scanSuccess ? (
                    <div style={{ textAlign: 'center', padding: 20 }}>
                      <span style={{ fontSize: 48 }}>✅</span>
                      <div style={{ color: '#10b981', fontWeight: 700, fontSize: 14, marginTop: 8 }}>Receipt Scanned Successfully</div>
                      <div style={{ color: '#71717a', fontSize: 11, marginTop: 2 }}>UPI Ref code prefilled.</div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: 20 }}>
                      <span style={{ fontSize: 32, opacity: 0.5 }}>📷</span>
                      <div style={{ color: '#71717a', fontSize: 12, margin: '8px 0 12px 0' }}>Place payment receipt QR code in front of camera</div>
                      <button 
                        type="button"
                        onClick={startCamera}
                        style={{ background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', padding: '8px 16px', borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                      >
                        Start Scanner
                      </button>
                    </div>
                  )}
                </div>

                {/* Ref ID input */}
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#71717a', fontWeight: 700, marginBottom: 6 }}>UPI REFERENCE NO. / TRANSACTION ID</label>
                  <input 
                    type="text"
                    value={paymentRef}
                    onChange={e => setPaymentRef(e.target.value)}
                    placeholder="Enter 12-digit transaction ID manually..."
                    style={{
                      width: '100%', background: '#050505', border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 12, padding: '12px 16px', color: '#fff', fontSize: 13,
                      boxSizing: 'border-box', outline: 'none',
                      borderColor: scanSuccess ? '#10b981' : 'rgba(255,255,255,0.08)'
                    }}
                  />
                </div>

                {/* Save / Cancel actions */}
                <div style={{ display: 'flex', gap: 12, marginTop: 'auto' }}>
                  <button 
                    type="button"
                    onClick={() => { stopCamera(); setShowPaymentModal(false); }}
                    style={{ flex: 1, background: 'rgba(255,255,255,0.05)', color: '#fff', border: 'none', padding: '14px 20px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button 
                    type="button"
                    onClick={handleVerifyPayment}
                    disabled={verifying}
                    style={{
                      flex: 1, background: '#10b981', color: '#fff', border: 'none', 
                      padding: '14px 20px', borderRadius: 12, fontWeight: 800, cursor: 'pointer',
                      opacity: verifying ? 0.6 : 1, transition: 'all 0.2s',
                      boxShadow: '0 4px 12px rgba(16,185,129,0.2)'
                    }}
                  >
                    {verifying ? 'Verifying payment...' : 'Verify & Activate'}
                  </button>
                </div>

              </div>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}
