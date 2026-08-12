'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';
import LogoutButton from '@/components/LogoutButton';


interface CompanySubscriptionInfo {
  company_id: number;
  company_name: string;
  active_modules_count: number;
  subscribed_modules: string[];
  plan_type: string;
  status: string;
  end_date: string | null;
  billing_amount: number;
  billing_currency: string;
  auto_renew: boolean;
  payment_reference?: string | null;
  notes?: string | null;
}

interface Metrics {
  monthly_recurring_revenue: number;
  total_active_subscribers: number;
  total_trial_subscribers: number;
}

export default function SubscriptionsPage() {
  const router = useRouter();
  const [companies, setCompanies] = useState<CompanySubscriptionInfo[]>([]);
  const [metrics, setMetrics] = useState<Metrics>({
    monthly_recurring_revenue: 0,
    total_active_subscribers: 0,
    total_trial_subscribers: 0,
  });
  const [loading, setLoading] = useState(true);
  
  // Modals & Action States
  const [extendingCompany, setExtendingCompany] = useState<CompanySubscriptionInfo | null>(null);
  const [extendDays, setExtendDays] = useState(30);
  
  const [modifyingCompany, setModifyingCompany] = useState<CompanySubscriptionInfo | null>(null);
  const [companySelectedModules, setCompanySelectedModules] = useState<string[]>([]);

  // Subscription Edit States
  const [editingSubscription, setEditingSubscription] = useState<CompanySubscriptionInfo | null>(null);
  const [editPlanType, setEditPlanType] = useState('monthly');
  const [editStatus, setEditStatus] = useState('active');
  const [editBillingAmount, setEditBillingAmount] = useState(0);
  const [editEndDate, setEditEndDate] = useState('');
  const [editAutoRenew, setEditAutoRenew] = useState(true);
  const [editPaymentRef, setEditPaymentRef] = useState('');
  const [editNotes, setEditNotes] = useState('');
  
  // Rates configuration
  const [dynamicPaidModules, setDynamicPaidModules] = useState<Array<{ key: string, name: string, description: string, icon: string, category: string, price_monthly: number, price_yearly: number }>>([]);
  const [showModifyRatesModal, setShowModifyRatesModal] = useState(false);
  const [editingRates, setEditingRates] = useState<Record<string, { 
    name: string;
    description: string;
    icon: string;
    category: string;
    price_monthly: number;
    price_yearly: number;
  }>>({});

  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'tenants' | 'modules'>('tenants');

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchSubscriptionsData = async () => {
    try {
      const [companiesRes, metricsRes, pricingRes] = await Promise.all([
        api.get<CompanySubscriptionInfo[]>("/subscription/admin/companies"),
        api.get<Metrics>("/subscription/admin/metrics"),
        api.get("/subscription/pricing")
      ]);
      setCompanies(companiesRes.data);
      setMetrics(metricsRes.data);

      const pricingModulesList: Array<{ key: string, name: string, description: string, icon: string, category: string, price_monthly: number, price_yearly: number }> = [];
      (pricingRes.data as Array<{
        category: string;
        modules: Array<{
          module_key: string;
          name: string;
          description: string;
          icon: string;
          price_monthly: number;
          price_yearly: number;
        }>;
      }>).forEach(cat => {
        cat.modules.forEach(mod => {
          pricingModulesList.push({
            key: mod.module_key,
            name: mod.name,
            description: mod.description,
            icon: mod.icon,
            category: cat.category,
            price_monthly: mod.price_monthly,
            price_yearly: mod.price_yearly
          });
        });
      });
      setDynamicPaidModules(pricingModulesList);
    } catch (err) {
      console.error("Failed to fetch SuperAdmin subscription data", err);
      showToast('error', 'Failed to retrieve subscription data from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const role = localStorage.getItem('role');
    const token = localStorage.getItem('token');
    if (!token || role !== 'SuperAdmin') {
      router.push('/login');
      return;
    }

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'modules') {
        setActiveTab('modules');
      }
    }

    fetchSubscriptionsData();
  }, [router]);

  const handleExtendSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendingCompany) return;
    
    setActionLoading(true);
    try {
      await api.post("/subscription/admin/extend", {
        company_id: extendingCompany.company_id,
        days: extendDays
      });
      showToast('success', `Subscription extended for ${extendingCompany.company_name} successfully.`);
      setExtendingCompany(null);
      fetchSubscriptionsData();
    } catch (err) {
      console.error(err);
      showToast('error', 'Failed to extend subscription.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenModifyModules = (company: CompanySubscriptionInfo) => {
    setModifyingCompany(company);
    setCompanySelectedModules(company.subscribed_modules);
  };

  const handleToggleModuleSelection = (key: string) => {
    setCompanySelectedModules(prev =>
      prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]
    );
  };

  const handleSaveModulesModification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modifyingCompany) return;
    
    setActionLoading(true);
    try {
      await api.post("/subscription/admin/modify-modules", {
        company_id: modifyingCompany.company_id,
        modules: companySelectedModules
      });
      showToast('success', `Modules updated for ${modifyingCompany.company_name} successfully.`);
      setModifyingCompany(null);
      fetchSubscriptionsData();
    } catch (err) {
      console.error(err);
      showToast('error', 'Failed to modify modules.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenModifyRates = () => {
    const initialRates: typeof editingRates = {};
    dynamicPaidModules.forEach(m => {
      initialRates[m.key] = {
        name: m.name,
        description: m.description,
        icon: m.icon,
        category: m.category,
        price_monthly: m.price_monthly,
        price_yearly: m.price_yearly
      };
    });
    setEditingRates(initialRates);
    setShowModifyRatesModal(true);
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      await api.post("/subscription/admin/update-pricing", {
        modules: editingRates
      });
      showToast('success', 'Plan pricing rates updated successfully.');
      setShowModifyRatesModal(false);
      fetchSubscriptionsData();
    } catch (err) {
      console.error(err);
      showToast('error', 'Failed to update plan pricing rates.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEditSubscription = (c: CompanySubscriptionInfo) => {
    setEditingSubscription(c);
    setEditPlanType(c.plan_type);
    setEditStatus(c.status);
    setEditBillingAmount(c.billing_amount);
    setEditEndDate(c.end_date || '');
    setEditAutoRenew(c.auto_renew);
    setEditPaymentRef(c.payment_reference || '');
    setEditNotes(c.notes || '');
  };

  const handleSaveSubscriptionEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubscription) return;
    
    setActionLoading(true);
    try {
      await api.post("/subscription/admin/modify-subscription", {
        company_id: editingSubscription.company_id,
        plan_type: editPlanType,
        status: editStatus,
        billing_amount: Number(editBillingAmount),
        end_date: editEndDate,
        auto_renew: editAutoRenew,
        payment_reference: editPaymentRef || null,
        notes: editNotes || null
      });
      showToast('success', `Subscription details for ${editingSubscription.company_name} updated successfully.`);
      setEditingSubscription(null);
      fetchSubscriptionsData();
    } catch (err) {
      console.error(err);
      showToast('error', 'Failed to update subscription details.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-slate-200 p-8 font-['Inter']">
      
      {/* Toast Alert */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: 40,
          right: 24,
          background: toast.type === 'success' ? '#064e3b' : '#7f1d1d',
          border: `1px solid ${toast.type === 'success' ? '#059669' : '#dc2626'}`,
          borderRadius: 12,
          padding: '12px 24px',
          color: '#fff',
          zIndex: 99999,
          boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          animation: 'slideInRight 0.2s ease-out'
        }}>
          {toast.type === 'success' ? '✓ ' : '⚠️ '} {toast.message}
        </div>
      )}

      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <header className="mb-12 flex justify-between items-end border-b border-white/5 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <span className="text-xl">💳</span>
              </div>
              <h1 className="text-4xl font-black text-white tracking-tight">Subscriptions & Billing</h1>
            </div>
            <p className="text-slate-400 font-medium font-sans">SuperAdmin control panel for tenant subscription management.</p>
          </div>
          
          <div className="flex items-center gap-10">
            <div className="text-right">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Monthly Revenue (MRR)</div>
              <div className="text-3xl font-black text-emerald-400">₹{metrics.monthly_recurring_revenue.toLocaleString()}</div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Tenants</div>
              <div className="text-3xl font-black text-blue-400">{metrics.total_active_subscribers}</div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Trial Tenants</div>
              <div className="text-3xl font-black text-purple-400">{metrics.total_trial_subscribers}</div>
            </div>
            <LogoutButton 
              style={{ padding: '10px 20px', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', color: '#f87171', fontSize: '13px', fontWeight: '700', border: '1px solid rgba(239,68,68,0.2)', cursor: 'pointer' }}
            />
          </div>
        </header>

        {loading ? (
          <div className="p-20 text-center text-slate-500 flex flex-col items-center">
             <div className="animate-spin h-8 w-8 text-emerald-500 mb-4 border-2 border-emerald-500 border-t-transparent rounded-full" />
             Loading subscription analytics...
          </div>
        ) : (
          <>
            {/* Tab Selector */}
            <div className="flex gap-4 mb-8 border-b border-white/5 pb-4">
              <button 
                onClick={() => setActiveTab('tenants')}
                className={`text-sm font-bold px-5 py-2.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'tenants' 
                    ? 'bg-emerald-500 text-[#050505] shadow-lg shadow-emerald-500/20' 
                    : 'bg-white/5 text-slate-400 hover:text-white border border-white/5'
                }`}
              >
                🏢 Tenant Subscriptions
              </button>
              <button 
                onClick={() => setActiveTab('modules')}
                className={`text-sm font-bold px-5 py-2.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'modules' 
                    ? 'bg-emerald-500 text-[#050505] shadow-lg shadow-emerald-500/20' 
                    : 'bg-white/5 text-slate-400 hover:text-white border border-white/5'
                }`}
              >
                ⚙️ Global Module Settings
              </button>
            </div>

            {activeTab === 'modules' ? (
              <div className="space-y-6">
                <div className="flex justify-between items-center bg-white/[0.02] border border-white/5 p-6 rounded-3xl backdrop-blur-xl">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">Global Module Settings</h2>
                    <p className="text-sm text-slate-400">Configure global configurations, names, descriptions, and subscription rates for paid modules.</p>
                  </div>
                  <button 
                    onClick={handleOpenModifyRates}
                    className="text-sm font-semibold bg-emerald-500 text-[#050505] font-bold px-5 py-2.5 rounded-xl hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer"
                  >
                    ⚙️ Edit All Modules
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {dynamicPaidModules.map(m => {
                    return (
                      <div key={m.key} className="bg-white/[0.02] border border-white/5 p-6 rounded-3xl backdrop-blur-xl hover:bg-white/[0.03] transition-all flex flex-col justify-between shadow-lg">
                        <div>
                          <div className="flex justify-between items-start mb-4">
                            <span className="text-3xl">{m.icon}</span>
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-white/5 px-2.5 py-1 rounded-full border border-white/5">{m.category}</span>
                          </div>
                          <h3 className="text-lg font-bold text-white mb-2">{m.name}</h3>
                          <p className="text-sm text-slate-400 mb-6 leading-relaxed min-h-[48px]">{m.description}</p>
                        </div>
                        
                        <div className="border-t border-white/5 pt-4 flex justify-between items-end">
                          <div>
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Plans & Rates</div>
                            <div className="text-md font-bold text-white">₹{m.price_monthly.toLocaleString()}/mo</div>
                            <div className="text-xs text-blue-400 font-semibold mt-0.5">₹{m.price_yearly.toLocaleString()}/yr</div>
                          </div>
                          
                          <button 
                            type="button"
                            onClick={() => {
                              const initialRates: typeof editingRates = {};
                              initialRates[m.key] = {
                                name: m.name,
                                description: m.description,
                                icon: m.icon,
                                category: m.category,
                                price_monthly: m.price_monthly,
                                price_yearly: m.price_yearly
                              };
                              setEditingRates(initialRates);
                              setShowModifyRatesModal(true);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer"
                          >
                            Edit Module
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                {/* SuperAdmin Navigation & Actions */}
                <div className="mb-8 flex gap-4 items-center justify-between">
                  <Link href="/admin/companies" className="text-sm font-semibold text-slate-400 hover:text-white px-4 py-2 bg-white/5 border border-white/5 rounded-xl transition-all">
                    ← Manage Tenant Requests
                  </Link>
                  <button 
                    onClick={handleOpenModifyRates}
                    className="text-sm font-semibold text-emerald-400 hover:text-white px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl transition-all flex items-center gap-2 cursor-pointer"
                  >
                    ⚙️ Modify Plan Rates
                  </button>
                </div>

                {/* Tenant Subscriptions Table */}
                <div className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden backdrop-blur-xl shadow-2xl">
              <div className="p-6 border-b border-white/5 flex justify-between items-center">
                <h2 className="text-lg font-bold text-white">Tenant Subscriptions</h2>
                <button className="text-sm font-medium text-emerald-400 hover:text-emerald-300" onClick={fetchSubscriptionsData}>Refresh</button>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-xs uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-4 font-bold">Company ID</th>
                    <th className="px-6 py-4 font-bold">Company Name</th>
                    <th className="px-6 py-4 font-bold">Plan Type</th>
                    <th className="px-6 py-4 font-bold">Active Modules</th>
                    <th className="px-6 py-4 font-bold">Status</th>
                    <th className="px-6 py-4 font-bold">Renewal Date</th>
                    <th className="px-6 py-4 font-bold">Monthly Revenue</th>
                    <th className="px-6 py-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {companies.length === 0 ? (
                    <tr><td colSpan={8} className="p-12 text-center text-slate-500">No company subscriptions found.</td></tr>
                  ) : companies.map((c) => {
                    const statusColors: Record<string, string> = {
                      active: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
                      trial: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
                      expired: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
                      cancelled: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
                      none: 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                    };

                    const monthlyRevenue = c.status === 'trial' || c.status === 'none' || c.status === 'expired' 
                      ? 0 
                      : c.plan_type === 'yearly' ? (c.billing_amount / 12) : c.billing_amount;

                    return (
                      <tr key={c.company_id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-6 py-5 text-sm font-mono text-slate-400">#{c.company_id}</td>
                        <td className="px-6 py-5 font-bold text-white">{c.company_name}</td>
                        <td className="px-6 py-5 text-sm text-slate-300 text-capitalize">{c.plan_type}</td>
                        <td className="px-6 py-5 text-sm text-slate-300">
                          <span className="font-bold text-white">{c.active_modules_count} modules</span>
                        </td>
                        <td className="px-6 py-5">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase ${statusColors[c.status] || 'bg-slate-800 text-slate-400'}`}>
                            {c.status}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-sm text-slate-400">{c.end_date || 'N/A'}</td>
                        <td className="px-6 py-5 text-sm text-white font-medium">₹{Math.round(monthlyRevenue).toLocaleString()}</td>
                        <td className="px-6 py-5 text-right flex gap-3 justify-end">
                          <button 
                            onClick={() => handleOpenEditSubscription(c)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all"
                          >
                            Edit Details
                          </button>
                          <button 
                            onClick={() => handleOpenModifyModules(c)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-all"
                          >
                            Modify Modules
                          </button>
                          <button 
                            onClick={() => { setExtendingCompany(c); setExtendDays(30); }}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all"
                          >
                            Extend
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </>
    )}
  </div>

      {/* EXTEND SUBSCRIPTION MODAL */}
      {extendingCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#0f0f13] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/5">
              <h3 className="text-xl font-bold text-white">Extend Subscription</h3>
              <p className="text-sm text-slate-400">Manually add days to {extendingCompany.company_name}&apos;s subscription.</p>
            </div>
            <form onSubmit={handleExtendSubscription} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Number of Days</label>
                <input 
                  type="number" 
                  min="1"
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500"
                  value={extendDays} 
                  onChange={e => setExtendDays(Number(e.target.value))} 
                />
              </div>
              <div className="pt-6 flex justify-end gap-3 border-t border-white/5 mt-6">
                <button type="button" onClick={() => setExtendingCompany(null)} className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:bg-white/5">
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="px-5 py-2.5 rounded-lg font-medium bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-500/20">
                  {actionLoading ? 'Saving...' : 'Extend'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODIFY MODULES MODAL */}
      {modifyingCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#0f0f13] border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/5">
              <h3 className="text-xl font-bold text-white">Modify Subscribed Modules</h3>
              <p className="text-sm text-slate-400">Add or remove modules manually for {modifyingCompany.company_name}.</p>
            </div>
            <form onSubmit={handleSaveModulesModification} className="p-6 space-y-4">
              
              <div className="max-h-80 overflow-y-auto space-y-3 pr-2">
                {dynamicPaidModules.map(m => {
                  const isSelected = companySelectedModules.includes(m.key);
                  return (
                    <div 
                      key={m.key}
                      onClick={() => handleToggleModuleSelection(m.key)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 16px',
                        background: isSelected ? 'rgba(37,99,235,0.06)' : 'rgba(255,255,255,0.01)',
                        border: `1px solid ${isSelected ? 'rgba(37,99,235,0.3)' : 'rgba(255,255,255,0.05)'}`,
                        borderRadius: 12,
                        cursor: 'pointer'
                      }}
                    >
                      <div className="flex gap-3 items-center">
                        <span className="text-xl">{m.icon}</span>
                        <span className="text-sm font-bold text-white">{m.name}</span>
                      </div>
                      
                      <div style={{ 
                        width: 18, 
                        height: 18, 
                        borderRadius: 4, 
                        border: '2px solid',
                        borderColor: isSelected ? '#2563eb' : '#3f3f46',
                        background: isSelected ? '#2563eb' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        {isSelected && (
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                          </svg>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-6 flex justify-end gap-3 border-t border-white/5 mt-6">
                <button type="button" onClick={() => setModifyingCompany(null)} className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:bg-white/5">
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="px-5 py-2.5 rounded-lg font-medium bg-blue-500 text-white hover:bg-blue-600 shadow-lg shadow-blue-500/20">
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODIFY PLAN RATES MODAL */}
      {showModifyRatesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#0f0f13] border border-white/10 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/5">
              <h3 className="text-xl font-bold text-white">Modify Module Plans & Details</h3>
              <p className="text-sm text-slate-400">Configure global configurations, names, descriptions, and subscription rates for paid modules.</p>
            </div>
            <form onSubmit={handleSaveRates} className="p-6 space-y-4">
              <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-2">
                {dynamicPaidModules.map(m => {
                  const rate = editingRates[m.key] || { 
                    name: '', 
                    description: '', 
                    icon: '', 
                    category: '', 
                    price_monthly: 0, 
                    price_yearly: 0 
                  };
                  return (
                    <div key={m.key} className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl flex flex-col gap-4">
                      {/* Name, Icon, Category */}
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Module Icon</label>
                          <input 
                            type="text"
                            maxLength={10}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                            value={rate.icon || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingRates(prev => ({
                                ...prev,
                                [m.key]: { ...prev[m.key], icon: val }
                              }));
                            }}
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Module Name</label>
                          <input 
                            type="text"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                            value={rate.name || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingRates(prev => ({
                                ...prev,
                                [m.key]: { ...prev[m.key], name: val }
                              }));
                            }}
                          />
                        </div>
                      </div>

                      {/* Category & Prices */}
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Category</label>
                          <input 
                            type="text"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                            value={rate.category || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingRates(prev => ({
                                ...prev,
                                [m.key]: { ...prev[m.key], category: val }
                              }));
                            }}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Monthly (₹)</label>
                          <input 
                            type="number"
                            min="0"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                            value={rate.price_monthly || 0}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setEditingRates(prev => ({
                                ...prev,
                                [m.key]: { ...prev[m.key], price_monthly: val }
                              }));
                            }}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Yearly (₹)</label>
                          <input 
                            type="number"
                            min="0"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                            value={rate.price_yearly || 0}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setEditingRates(prev => ({
                                ...prev,
                                [m.key]: { ...prev[m.key], price_yearly: val }
                              }));
                            }}
                          />
                        </div>
                      </div>

                      {/* Description */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Description</label>
                        <textarea 
                          rows={2}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                          value={rate.description || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingRates(prev => ({
                              ...prev,
                              [m.key]: { ...prev[m.key], description: val }
                            }));
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              
              <div className="pt-6 flex justify-end gap-3 border-t border-white/5 mt-6 font-sans">
                <button 
                  type="button" 
                  onClick={() => setShowModifyRatesModal(false)} 
                  className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={actionLoading} 
                  className="px-5 py-2.5 rounded-lg font-medium bg-emerald-500 text-[#050505] font-bold hover:bg-emerald-600 shadow-lg shadow-emerald-500/20"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* EDIT SUBSCRIPTION DETAILS MODAL */}
      {editingSubscription && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#0f0f13] border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/5">
              <h3 className="text-xl font-bold text-white">Edit Subscription Details</h3>
              <p className="text-sm text-slate-400">Modify subscription settings for {editingSubscription.company_name}.</p>
            </div>
            <form onSubmit={handleSaveSubscriptionEdit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Plan Type</label>
                  <select 
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500"
                    value={editPlanType}
                    onChange={e => setEditPlanType(e.target.value)}
                  >
                    <option value="monthly" className="bg-[#0f0f13] text-white">Monthly</option>
                    <option value="yearly" className="bg-[#0f0f13] text-white">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Status</label>
                  <select 
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500"
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value)}
                  >
                    <option value="active" className="bg-[#0f0f13] text-white">Active</option>
                    <option value="trial" className="bg-[#0f0f13] text-white">Trial</option>
                    <option value="expired" className="bg-[#0f0f13] text-white">Expired</option>
                    <option value="cancelled" className="bg-[#0f0f13] text-white">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Billing Amount (₹)</label>
                  <input 
                    type="number" 
                    min="0"
                    step="0.01"
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500"
                    value={editBillingAmount}
                    onChange={e => setEditBillingAmount(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">End / Renewal Date</label>
                  <input 
                    type="date"
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500"
                    value={editEndDate}
                    onChange={e => setEditEndDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Payment Reference</label>
                <input 
                  type="text"
                  placeholder="Enter invoice or transaction ID"
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500"
                  value={editPaymentRef}
                  onChange={e => setEditPaymentRef(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-3 py-2">
                <input 
                  type="checkbox"
                  id="editAutoRenew"
                  className="w-4 h-4 rounded bg-white/5 border border-white/10 text-emerald-500 focus:ring-emerald-500 focus:ring-opacity-25"
                  checked={editAutoRenew}
                  onChange={e => setEditAutoRenew(e.target.checked)}
                />
                <label htmlFor="editAutoRenew" className="text-sm font-semibold text-slate-300 cursor-pointer">Auto Renew Enabled</label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Notes</label>
                <textarea 
                  rows={3}
                  placeholder="Add internal subscription notes or modification details..."
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500"
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                />
              </div>

              <div className="pt-6 flex justify-end gap-3 border-t border-white/5 mt-6">
                <button 
                  type="button" 
                  onClick={() => setEditingSubscription(null)} 
                  className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:bg-white/5 font-sans"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={actionLoading} 
                  className="px-5 py-2.5 rounded-lg font-medium bg-amber-500 text-[#050505] font-bold hover:bg-amber-600 shadow-lg shadow-amber-500/20 font-sans"
                >
                  {actionLoading ? 'Saving...' : 'Save Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
