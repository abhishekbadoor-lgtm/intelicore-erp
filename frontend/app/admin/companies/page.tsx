'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { companyApi } from '@/lib/companyApi';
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

export default function SuperAdminCompaniesPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'companies' | 'requests' | 'subscriptions' | 'modules'>('requests');
  const [editingCompany, setEditingCompany] = useState<any | null>(null);

  // Modular Subscription State
  const [subCompanies, setSubCompanies] = useState<CompanySubscriptionInfo[]>([]);
  const [metrics, setMetrics] = useState<Metrics>({
    monthly_recurring_revenue: 0,
    total_active_subscribers: 0,
    total_trial_subscribers: 0,
  });
  const [subLoading, setSubLoading] = useState(true);
  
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
  const [dynamicPaidModules, setDynamicPaidModules] = useState<Array<{ key: string, name: string, description: string, icon: string, category: string, price_monthly: number, price_yearly: number, is_active: boolean }>>([]);
  const [showModifyRatesModal, setShowModifyRatesModal] = useState(false);
  const [editingRates, setEditingRates] = useState<Record<string, { 
    name: string;
    description: string;
    icon: string;
    category: string;
    price_monthly: number;
    price_yearly: number;
    is_active?: boolean;
  }>>({});

  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };
  
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const data = await companyApi.getAll();
      setCompanies(data);
    } catch (err) {
      console.error("Failed to fetch companies", err);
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
    fetchCompanies();
  }, [router]);

  const fetchSubscriptionsData = async () => {
    setSubLoading(true);
    try {
      const [companiesRes, metricsRes, pricingRes] = await Promise.all([
        api.get<CompanySubscriptionInfo[]>("/subscription/admin/companies"),
        api.get<Metrics>("/subscription/admin/metrics"),
        api.get("/subscription/pricing")
      ]);
      setSubCompanies(companiesRes.data);
      setMetrics(metricsRes.data);

      const pricingModulesList: Array<{ key: string, name: string, description: string, icon: string, category: string, price_monthly: number, price_yearly: number, is_active: boolean }> = [];
      (pricingRes.data as Array<{
        category: string;
        modules: Array<{
          module_key: string;
          name: string;
          description: string;
          icon: string;
          price_monthly: number;
          price_yearly: number;
          is_active: boolean;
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
            price_yearly: mod.price_yearly,
            is_active: mod.is_active !== undefined ? mod.is_active : true
          });
        });
      });
      setDynamicPaidModules(pricingModulesList);
    } catch (err) {
      console.error("Failed to fetch SuperAdmin subscription data", err);
      showToast('error', 'Failed to retrieve subscription data from server.');
    } finally {
      setSubLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'subscriptions' || activeTab === 'modules') {
      fetchSubscriptionsData();
    }
  }, [activeTab]);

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
        price_yearly: m.price_yearly,
        is_active: m.is_active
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

  const activeCompanies = companies.filter(c => c.is_active);
  const pendingRequests = companies.filter(c => !c.is_active);

  const handleApprove = async (id: number) => {
    try {
      await companyApi.updateStatus(id, true);
      // Optimistic UI update
      setCompanies(companies.map(c => c.id === id ? { ...c, is_active: true } : c));
    } catch (err) {
      console.error("Failed to approve company", err);
    }
  };

  const handleReject = async (id: number) => {
    // For now we just suspend it or it remains inactive
    // You could also implement a DELETE endpoint to completely remove it
    alert("Rejection logic (e.g. Delete Company) could be connected here. For now, it will remain in the pending list.");
  };

  const saveCompanyDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // You can expand the backend API to handle full updates. 
      // For now, we update the local state and status.
      if (editingCompany.status === 'Suspended') {
        await companyApi.updateStatus(editingCompany.id, false);
      } else if (editingCompany.status === 'Active') {
        await companyApi.updateStatus(editingCompany.id, true);
      }
      if (editingCompany.subscription_plan !== undefined) {
        await companyApi.updateSubscription(editingCompany.id, {
          subscription_plan: editingCompany.subscription_plan,
          subscription_status: editingCompany.subscription_status,
          subscription_end_date: editingCompany.subscription_end_date || null
        });
      }
      
      setCompanies(companies.map(c => c.id === editingCompany.id ? 
        { ...c, name: editingCompany.name, is_active: editingCompany.status === 'Active', subscription_plan: editingCompany.subscription_plan, subscription_status: editingCompany.subscription_status } : c
      ));
      setEditingCompany(null);
    } catch (err) {
      console.error("Failed to save details", err);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-slate-200 p-8 font-['Inter']">
      <div className="max-w-7xl mx-auto">
        
        {/* Header Section */}
        <header className="mb-12 flex justify-between items-end border-b border-white/5 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <span className="text-xl">🏢</span>
              </div>
              <h1 className="text-4xl font-black text-white tracking-tight">Organizations</h1>
            </div>
            <p className="text-slate-400 font-medium">Manage organization requests, details, and platform access.</p>
          </div>
          
          <div className="flex gap-3">
            <button 
              onClick={() => setActiveTab('requests')}
              className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'requests' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
            >
              Pending Requests <span className="ml-2 bg-indigo-600/50 px-2 py-0.5 rounded-full text-xs">{pendingRequests.length}</span>
            </button>
            <button 
              onClick={() => setActiveTab('companies')}
              className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'companies' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
            >
              Active Organizations
            </button>
            <button 
              onClick={() => setActiveTab('subscriptions')}
              className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'subscriptions' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
            >
              Subscriptions
            </button>
            <button 
              onClick={() => setActiveTab('modules')}
              className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'modules' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
            >
              Module Settings
            </button>
            <button 
              onClick={() => {
                if (activeTab === 'subscriptions' || activeTab === 'modules') {
                  fetchSubscriptionsData();
                } else {
                  fetchCompanies();
                }
              }}
              className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-colors"
              title="Refresh Data"
            >
              <svg className={`w-5 h-5 ${(loading || (subLoading && (activeTab === 'subscriptions' || activeTab === 'modules'))) ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            </button>
            <LogoutButton 
              style={{ padding: '10px 20px', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', color: '#f87171', fontSize: '13px', fontWeight: '700', border: '1px solid rgba(239,68,68,0.2)', cursor: 'pointer' }}
            />
          </div>
        </header>

        {/* Dynamic Content Area */}
        <main className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden backdrop-blur-xl shadow-2xl">
          
          {loading && companies.length === 0 ? (
            <div className="p-20 text-center text-slate-500 flex flex-col items-center">
               <svg className="animate-spin h-8 w-8 text-indigo-500 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
               Loading organizations...
            </div>
          ) : activeTab === 'requests' ? (
            <div className="p-0">
              <div className="p-6 border-b border-white/5 bg-white/[0.01]">
                <h2 className="text-lg font-bold text-white">Review Registration Requests</h2>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-xs uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-4 font-bold">Organization</th>
                    <th className="px-6 py-4 font-bold">Contact</th>
                    <th className="px-6 py-4 font-bold">Industry</th>
                    <th className="px-6 py-4 font-bold">Requested On</th>
                    <th className="px-6 py-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {pendingRequests.length === 0 ? (
                    <tr><td colSpan={5} className="p-12 text-center text-slate-500">No pending requests at the moment.</td></tr>
                  ) : pendingRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="px-6 py-5">
                        <div className="font-bold text-white group-hover:text-indigo-400 transition-colors">{req.name}</div>
                        <div className="text-xs text-slate-500 mt-1">ID: {req.id}</div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="text-sm text-slate-300">{req.email || 'N/A'}</div>
                        <div className="text-xs text-slate-500">{req.phone || 'N/A'}</div>
                      </td>
                      <td className="px-6 py-5 text-sm text-slate-400">{req.industry || 'Unknown'}</td>
                      <td className="px-6 py-5 text-sm text-slate-400">
                        {new Date(req.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-5 text-right flex justify-end gap-2">
                        <button onClick={() => handleApprove(req.id)} className="px-3 py-1.5 rounded-md bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-bold transition-colors">Approve</button>
                        <button onClick={() => handleReject(req.id)} className="px-3 py-1.5 rounded-md bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-xs font-bold transition-colors">Reject</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeTab === 'companies' ? (
            <div className="p-0">
              <div className="p-6 border-b border-white/5 bg-white/[0.01]">
                <h2 className="text-lg font-bold text-white">Manage Active Organizations</h2>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-xs uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-4 font-bold">Organization</th>
                    <th className="px-6 py-4 font-bold">Industry / Size</th>
                    <th className="px-6 py-4 font-bold">Subscription</th>
                    <th className="px-6 py-4 font-bold">Status</th>
                    <th className="px-6 py-4 font-bold">Registered</th>
                    <th className="px-6 py-4 font-bold text-right">Settings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {activeCompanies.length === 0 ? (
                     <tr><td colSpan={5} className="p-12 text-center text-slate-500">No active organizations found.</td></tr>
                  ) : activeCompanies.map((company) => (
                    <tr key={company.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="px-6 py-5">
                        <div className="font-bold text-white">{company.name}</div>
                        <div className="text-xs text-slate-500 mt-1">{company.email || 'N/A'}</div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="text-sm text-slate-300">{company.industry || 'Unknown'}</div>
                        <div className="text-xs text-slate-500">{company.company_size || '?'} employees</div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="font-medium text-white">{company.subscription_plan || 'Free'}</div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${company.subscription_status === 'Active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                          {company.subscription_status || 'Active'}
                        </span>
                      </td>
                      <td className="px-6 py-5">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${company.is_active ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                          {company.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-sm text-slate-400">
                         {new Date(company.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-5 text-right">
                        <button 
                          onClick={() => setEditingCompany({ ...company, status: company.is_active ? 'Active' : 'Suspended', subscription_plan: company.subscription_plan || 'Free', subscription_status: company.subscription_status || 'Active' })}
                          className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white text-sm font-medium transition-colors"
                        >
                          Edit Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeTab === 'subscriptions' ? (
            <div className="p-0">
              <div className="p-6 border-b border-white/5 bg-white/[0.01] flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-white">Tenant Subscriptions</h2>
                  <p className="text-xs text-slate-500 font-sans mt-1">SuperAdmin control panel for tenant subscription management.</p>
                </div>
                <div className="flex gap-4">
                  <div className="bg-white/5 px-4 py-2 rounded-xl border border-white/5">
                    <div className="text-[10px] uppercase font-bold text-slate-500">Total Monthly Revenue (MRR)</div>
                    <div className="text-xl font-black text-indigo-400">₹{metrics.monthly_recurring_revenue.toLocaleString()}</div>
                  </div>
                  <div className="bg-white/5 px-4 py-2 rounded-xl border border-white/5">
                    <div className="text-[10px] uppercase font-bold text-slate-500">Active / Trial Tenants</div>
                    <div className="text-xl font-black text-purple-400">{metrics.total_active_subscribers} / {metrics.total_trial_subscribers}</div>
                  </div>
                </div>
              </div>
              
              {subLoading && subCompanies.length === 0 ? (
                <div className="p-20 text-center text-slate-500 flex flex-col items-center">
                   <div className="animate-spin h-8 w-8 text-indigo-500 mb-4 border-2 border-indigo-500 border-t-transparent rounded-full" />
                   Loading subscriptions...
                </div>
              ) : (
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
                    {subCompanies.length === 0 ? (
                      <tr><td colSpan={8} className="p-12 text-center text-slate-500">No company subscriptions found.</td></tr>
                    ) : subCompanies.map((c) => {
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
                          <td className="px-6 py-5 text-sm text-slate-300 capitalize">{c.plan_type}</td>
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
                          <td className="px-6 py-5 text-right flex gap-2 justify-end">
                            <button 
                              onClick={() => handleOpenEditSubscription(c)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer"
                            >
                              Edit Details
                            </button>
                            <button 
                              onClick={() => handleOpenModifyModules(c)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 transition-all cursor-pointer"
                            >
                              Modify Modules
                            </button>
                            <button 
                              onClick={() => { setExtendingCompany(c); setExtendDays(30); }}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all cursor-pointer"
                            >
                              Extend
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          ) : activeTab === 'modules' ? (
            <div className="p-6 space-y-6">
              <div className="flex justify-between items-center bg-white/[0.01] border border-white/5 p-6 rounded-3xl backdrop-blur-xl">
                <div>
                  <h2 className="text-xl font-bold text-white mb-1">Global Module Configuration</h2>
                  <p className="text-sm text-slate-400 font-sans mt-1">Configure default names, descriptions, categories, and custom subscription rates for modules.</p>
                </div>
                <button 
                  onClick={handleOpenModifyRates}
                  className="text-sm font-semibold bg-indigo-500 text-white font-bold px-5 py-2.5 rounded-xl hover:bg-indigo-600 transition-all shadow-lg shadow-indigo-500/20 cursor-pointer"
                >
                  ⚙️ Edit All Modules
                </button>
              </div>

              {subLoading && dynamicPaidModules.length === 0 ? (
                <div className="p-20 text-center text-slate-500 flex flex-col items-center">
                   <div className="animate-spin h-8 w-8 text-indigo-500 mb-4 border-2 border-indigo-500 border-t-transparent rounded-full" />
                   Loading modules...
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {dynamicPaidModules.map(m => (
                    <div key={m.key} className="bg-white/[0.01] border border-white/5 p-6 rounded-3xl backdrop-blur-xl hover:bg-white/[0.02] transition-all flex flex-col justify-between shadow-lg">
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
                          <div className="text-xs text-indigo-400 font-semibold mt-0.5">₹{m.price_yearly.toLocaleString()}/yr</div>
                        </div>
                        
                        <div className="flex gap-2 items-center">
                          <button 
                            type="button"
                            onClick={async () => {
                              setActionLoading(true);
                              try {
                                await api.post("/subscription/admin/update-pricing", {
                                  modules: {
                                    [m.key]: {
                                      is_active: !m.is_active
                                    }
                                  }
                                });
                                showToast('success', `${m.name} is now ${!m.is_active ? 'Active' : 'Inactive'}.`);
                                fetchSubscriptionsData();
                              } catch (err) {
                                console.error(err);
                                showToast('error', 'Failed to toggle module status.');
                              } finally {
                                setActionLoading(false);
                              }
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                              m.is_active 
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20' 
                                : 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20'
                            }`}
                            disabled={actionLoading}
                          >
                            {m.is_active ? '● Active' : '○ Inactive'}
                          </button>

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
                                price_yearly: m.price_yearly,
                                is_active: m.is_active
                              };
                              setEditingRates(initialRates);
                              setShowModifyRatesModal(true);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

        </main>
      </div>

      {/* Edit Details Modal */}
      {editingCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#0f0f13] border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl transform scale-100 transition-all">
            <div className="p-6 border-b border-white/5">
              <h3 className="text-xl font-bold text-white">Edit Organization Profile</h3>
              <p className="text-sm text-slate-400">Update details for {editingCompany.name}</p>
            </div>
            <form onSubmit={saveCompanyDetails} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Company Name</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    value={editingCompany.name} onChange={e => setEditingCompany({...editingCompany, name: e.target.value})} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Industry</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    value={editingCompany.industry || ''} onChange={e => setEditingCompany({...editingCompany, industry: e.target.value})} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Contact Email</label>
                  <input type="email" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    value={editingCompany.email || ''} onChange={e => setEditingCompany({...editingCompany, email: e.target.value})} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Phone</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    value={editingCompany.phone || ''} onChange={e => setEditingCompany({...editingCompany, phone: e.target.value})} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Account Status</label>
                  <select className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors appearance-none"
                    value={editingCompany.status} onChange={e => setEditingCompany({...editingCompany, status: e.target.value})}>
                    <option value="Active" className="bg-[#0f0f13]">Active</option>
                    <option value="Suspended" className="bg-[#0f0f13]">Suspended</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Subscription Plan</label>
                  <select className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors appearance-none"
                    value={editingCompany.subscription_plan} onChange={e => setEditingCompany({...editingCompany, subscription_plan: e.target.value})}>
                    <option value="Free" className="bg-[#0f0f13]">Free</option>
                    <option value="Professional" className="bg-[#0f0f13]">Professional</option>
                    <option value="Enterprise" className="bg-[#0f0f13]">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Sub Status</label>
                  <select className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors appearance-none"
                    value={editingCompany.subscription_status} onChange={e => setEditingCompany({...editingCompany, subscription_status: e.target.value})}>
                    <option value="Active" className="bg-[#0f0f13]">Active</option>
                    <option value="Past Due" className="bg-[#0f0f13]">Past Due</option>
                    <option value="Canceled" className="bg-[#0f0f13]">Canceled</option>
                  </select>
                </div>
              </div>
              
              <div className="pt-6 flex justify-end gap-3 border-t border-white/5 mt-6">
                <button type="button" onClick={() => setEditingCompany(null)} className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:bg-white/5 transition-colors">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-lg font-medium bg-indigo-500 text-white hover:bg-indigo-600 shadow-lg shadow-indigo-500/20 transition-all">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
        }}>
          {toast.type === 'success' ? '✓ ' : '⚠️ '} {toast.message}
        </div>
      )}

      {/* EXTEND SUBSCRIPTION MODAL */}
      {extendingCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#0f0f13] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/5">
              <h3 className="text-xl font-bold text-white font-sans">Extend Subscription</h3>
              <p className="text-sm text-slate-400 font-sans mt-1">Manually add days to {extendingCompany.company_name}&apos;s subscription.</p>
            </div>
            <form onSubmit={handleExtendSubscription} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-sans">Number of Days</label>
                <input 
                  type="number" 
                  min="1"
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 font-sans"
                  value={extendDays} 
                  onChange={e => setExtendDays(Number(e.target.value))} 
                />
              </div>
              <div className="pt-6 flex justify-end gap-3 border-t border-white/5 mt-6">
                <button type="button" onClick={() => setExtendingCompany(null)} className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:bg-white/5 font-sans">
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="px-5 py-2.5 rounded-lg font-medium bg-indigo-500 text-white hover:bg-indigo-600 shadow-lg shadow-indigo-500/20 font-sans">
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
              <h3 className="text-xl font-bold text-white font-sans">Modify Subscribed Modules</h3>
              <p className="text-sm text-slate-400 font-sans mt-1">Add or remove modules manually for {modifyingCompany.company_name}.</p>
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
                        background: isSelected ? 'rgba(99,102,241,0.06)' : 'rgba(255,255,255,0.01)',
                        border: `1px solid ${isSelected ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.05)'}`,
                        borderRadius: 12,
                        cursor: 'pointer'
                      }}
                    >
                      <div className="flex gap-3 items-center">
                        <span className="text-xl">{m.icon}</span>
                        <span className="text-sm font-bold text-white font-sans">{m.name}</span>
                      </div>
                      
                      <div style={{ 
                        width: 18, 
                        height: 18, 
                        borderRadius: 4, 
                        border: '2px solid',
                        borderColor: isSelected ? '#6366f1' : '#3f3f46',
                        background: isSelected ? '#6366f1' : 'transparent',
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
                <button type="button" onClick={() => setModifyingCompany(null)} className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:bg-white/5 font-sans">
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="px-5 py-2.5 rounded-lg font-medium bg-indigo-500 text-white hover:bg-indigo-600 shadow-lg shadow-indigo-500/20 font-sans">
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
              <h3 className="text-xl font-bold text-white font-sans">
                {Object.keys(editingRates).length === 1 
                  ? `Modify ${editingRates[Object.keys(editingRates)[0]]?.name || 'Module'} Details`
                  : 'Modify Module Plans & Details'}
              </h3>
              <p className="text-sm text-slate-400 font-sans mt-1">
                {Object.keys(editingRates).length === 1 
                  ? 'Update configuration, description, and pricing for this module.'
                  : 'Configure global configurations, names, descriptions, and subscription rates for paid modules.'}
              </p>
            </div>
            <form onSubmit={handleSaveRates} className="p-6 space-y-4">
              <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-2">
                {dynamicPaidModules
                  .filter(m => editingRates[m.key] !== undefined)
                  .map(m => {
                    const rate = editingRates[m.key];
                    return (
                    <div key={m.key} className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl flex flex-col gap-4">
                      {/* Name, Icon, Category */}
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-sans">Module Icon</label>
                          <input 
                            type="text"
                            maxLength={10}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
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
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-sans">Module Name</label>
                          <input 
                            type="text"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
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
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-sans">Category</label>
                          <input 
                            type="text"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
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
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-sans">Monthly (₹)</label>
                          <input 
                            type="number"
                            min="0"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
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
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-sans">Yearly (₹)</label>
                          <input 
                            type="number"
                            min="0"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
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
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-sans">Description</label>
                        <textarea 
                          rows={2}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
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

                      {/* Active Status Checkbox */}
                      <div className="flex items-center gap-2 mt-1">
                        <input 
                          type="checkbox"
                          id={`active-status-${m.key}`}
                          className="w-4 h-4 rounded bg-white/5 border border-white/10 text-indigo-500 focus:ring-indigo-500 focus:ring-opacity-25 cursor-pointer"
                          checked={rate.is_active !== false}
                          onChange={(e) => {
                            const val = e.target.checked;
                            setEditingRates(prev => ({
                              ...prev,
                              [m.key]: { ...prev[m.key], is_active: val }
                            }));
                          }}
                        />
                        <label htmlFor={`active-status-${m.key}`} className="text-xs font-bold text-slate-300 cursor-pointer font-sans select-none">
                          Active & visible to tenant admins
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              <div className="pt-6 flex justify-end gap-3 border-t border-white/5 mt-6 font-sans">
                <button 
                  type="button" 
                  onClick={() => setShowModifyRatesModal(false)} 
                  className="px-5 py-2.5 rounded-lg font-medium text-slate-300 hover:bg-white/5 font-sans"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={actionLoading} 
                  className="px-5 py-2.5 rounded-lg font-medium bg-indigo-500 text-white font-bold hover:bg-indigo-600 shadow-lg shadow-indigo-500/20 font-sans"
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
              <h3 className="text-xl font-bold text-white font-sans">Edit Subscription Details</h3>
              <p className="text-sm text-slate-400 font-sans mt-1">Modify subscription settings for {editingSubscription.company_name}.</p>
            </div>
            <form onSubmit={handleSaveSubscriptionEdit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-sans">Plan Type</label>
                  <select 
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 font-sans"
                    value={editPlanType}
                    onChange={e => setEditPlanType(e.target.value)}
                  >
                    <option value="monthly" className="bg-[#0f0f13] text-white">Monthly</option>
                    <option value="yearly" className="bg-[#0f0f13] text-white">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-sans">Status</label>
                  <select 
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 font-sans"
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
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-sans">Billing Amount (₹)</label>
                  <input 
                    type="number" 
                    min="0"
                    step="0.01"
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 font-sans"
                    value={editBillingAmount}
                    onChange={e => setEditBillingAmount(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-sans">End / Renewal Date</label>
                  <input 
                    type="date"
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 font-sans"
                    value={editEndDate}
                    onChange={e => setEditEndDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-sans">Payment Reference</label>
                <input 
                  type="text"
                  placeholder="Enter invoice or transaction ID"
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 font-sans"
                  value={editPaymentRef}
                  onChange={e => setEditPaymentRef(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-3 py-2">
                <input 
                  type="checkbox"
                  id="editAutoRenew"
                  className="w-4 h-4 rounded bg-white/5 border border-white/10 text-indigo-500 focus:ring-indigo-500 focus:ring-opacity-25"
                  checked={editAutoRenew}
                  onChange={e => setEditAutoRenew(e.target.checked)}
                />
                <label htmlFor="editAutoRenew" className="text-sm font-semibold text-slate-300 cursor-pointer font-sans">Auto Renew Enabled</label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-sans">Notes</label>
                <textarea 
                  rows={3}
                  placeholder="Add internal subscription notes or modification details..."
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 font-sans"
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                />
              </div>

              <div className="pt-6 flex justify-end gap-3 border-t border-white/5 mt-6 font-sans">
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
                  className="px-5 py-2.5 rounded-lg font-medium bg-indigo-500 text-white font-bold hover:bg-indigo-600 shadow-lg shadow-indigo-500/20 font-sans"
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
