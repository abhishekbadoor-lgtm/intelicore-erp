"use client";

import { useEffect, useState } from 'react';
import { financeApi } from '@/lib/financeApi';
import { aiApi } from '@/lib/aiApi';
import { Calendar, CreditCard, Plus, ArrowUpRight, TrendingUp, Filter, Info, Brain, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newExpense, setNewExpense] = useState({ title: '', amount: 0, category: 'Other', description: '', date: new Date().toISOString().split('T')[0] });
  const [userRole, setUserRole] = useState<string | null>(null);
  const [aiInsights, setAiInsights] = useState<any>(null);
  const [loadingInsights, setLoadingInsights] = useState(true);

  useEffect(() => {
    fetchExpenses();
    fetchAIInsights();
    if (typeof window !== 'undefined') {
      setUserRole(localStorage.getItem('role'));
    }
  }, []);

  const fetchExpenses = async () => {
    try {
      const data = await financeApi.getExpenses();
      setExpenses(data);
    } catch (error) {
      console.error('Failed to fetch expenses', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const expenseData = { ...newExpense, amount: Math.round(newExpense.amount * 100) };
      await financeApi.createExpense(expenseData);
      setShowModal(false);
      setNewExpense({ title: '', amount: 0, category: 'Other', description: '', date: new Date().toISOString().split('T')[0] });
      fetchExpenses();
    } catch (error) {
      console.error('Failed to create expense', error);
    }
  };

  const handleUpdateStatus = async (id: number, status: 'Approved' | 'Rejected') => {
    try {
      await financeApi.updateExpenseStatus(id, status);
      fetchExpenses();
      fetchAIInsights(); // Refresh insights on status updates since approved/rejected count changes!
    } catch (error) {
      console.error(`Failed to update expense status to ${status}`, error);
    }
  };

  const fetchAIInsights = async () => {
    try {
      const res = await aiApi.getExpenseAnomalies();
      if (res.success) {
        setAiInsights(res.data);
      }
    } catch (error) {
      console.error('Failed to fetch AI insights', error);
    } finally {
      setLoadingInsights(false);
    }
  };

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  };

  const totalExpenses = expenses.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <div className="min-h-screen bg-[#020203] text-white p-12">
      <div className="max-w-[1400px] mx-auto">
        <div className="flex justify-between items-end mb-16">
          <div>
            <span className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.4em] mb-4 block">Fiscal Intelligence</span>
            <h1 className="text-5xl font-black tracking-tighter uppercase mb-4">Expense <span className="text-emerald-500">Vault.</span></h1>
            <p className="text-zinc-500 font-bold text-sm tracking-tight">Monitoring organizational capital flow with high-fidelity telemetry.</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="px-10 py-5 bg-white text-black rounded-[2rem] font-black text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all flex items-center gap-3 shadow-2xl active:scale-95"
          >
            <Plus className="w-4 h-4" /> Log Transaction
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          <div className="glass-premium p-8 rounded-[2.5rem] border border-white/5">
            <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center mb-6 border border-emerald-500/10">
              <TrendingUp className="w-6 h-6 text-emerald-500" />
            </div>
            <div className="text-4xl font-black tracking-tighter text-white mb-2">{formatCurrency(totalExpenses)}</div>
            <div className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Total Operational Burn</div>
          </div>
          <div className="glass-premium p-8 rounded-[2.5rem] border border-white/5">
            <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center mb-6 border border-indigo-500/10">
              <CreditCard className="w-6 h-6 text-indigo-500" />
            </div>
            <div className="text-4xl font-black tracking-tighter text-white mb-2">{expenses.length}</div>
            <div className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Active Transactions</div>
          </div>
          {loadingInsights ? (
            <div className="glass-premium p-8 rounded-[2.5rem] border border-white/5 flex flex-col justify-center items-center text-center h-full min-h-[178px]">
              <Brain className="w-8 h-8 text-indigo-400 animate-pulse mb-3" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 animate-pulse">Running AI Anomaly Diagnostics...</span>
            </div>
          ) : aiInsights && aiInsights.summary.total_anomalies_found > 0 ? (
            <div className="glass-premium p-8 rounded-[2.5rem] border border-rose-500/20 bg-rose-500/[0.02] flex flex-col justify-between h-full min-h-[178px] transition-all duration-500 hover:border-rose-500/30">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <span className="px-3 py-1 bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" /> Anomaly Alert
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                    {aiInsights.summary.analysis_period}
                  </span>
                </div>
                <div className="text-sm font-black text-white uppercase tracking-tight mb-2">
                  {aiInsights.summary.total_anomalies_found} Anomalous Pattern{aiInsights.summary.total_anomalies_found > 1 ? 's' : ''}
                </div>
                <p className="text-zinc-500 text-xs font-bold leading-relaxed">
                  Category <span className="text-rose-400 font-black uppercase">{aiInsights.anomalies[0]?.category}</span> deviates from baseline by <span className="text-rose-400 font-black">+{aiInsights.anomalies[0]?.deviation_percent}%</span>.
                </p>
              </div>
              <div className="text-[10px] font-black uppercase tracking-widest text-rose-400 mt-4 flex items-center gap-1">
                <span>Extra outflow:</span>
                <span className="font-bold text-xs">₹{(aiInsights.summary.total_extra_spend).toLocaleString('en-IN')} YTD</span>
              </div>
            </div>
          ) : aiInsights ? (
            <div className="glass-premium p-8 rounded-[2.5rem] border border-emerald-500/20 bg-emerald-500/[0.01] flex flex-col justify-between h-full min-h-[178px] transition-all duration-500 hover:border-emerald-500/30">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Nominal State
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                    {aiInsights.summary?.analysis_period || '6 Months'}
                  </span>
                </div>
                <div className="text-sm font-black text-white uppercase tracking-tight mb-2">
                  Expense baselines stable
                </div>
                <p className="text-zinc-500 text-xs font-bold leading-relaxed">
                  Current month capital expenditures conform completely to baseline averages. No anomalous activities.
                </p>
              </div>
              <div className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mt-4">
                AI Anomaly Shield Active
              </div>
            </div>
          ) : (
            <div className="glass-premium p-8 rounded-[2.5rem] border border-white/5 flex flex-col justify-between h-full min-h-[178px] opacity-60">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <span className="px-3 py-1 bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 rounded-full text-[9px] font-black uppercase tracking-widest">
                    Pending Baselines
                  </span>
                </div>
                <div className="text-sm font-black text-white uppercase tracking-tight mb-2">
                  Model Warm Up
                </div>
                <p className="text-zinc-500 text-xs font-bold leading-relaxed">
                  Acquiring historical transaction telemetry to build analytic spend baselines.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="glass-premium rounded-[3rem] border border-white/5 overflow-hidden shadow-2xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/[0.02] border-b border-white/5">
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Timestamp</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Entity / Details</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Category</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 text-right">Magnitude</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {expenses.length === 0 ? (
                <tr><td colSpan={5} className="px-8 py-32 text-center text-zinc-700 font-black uppercase tracking-widest text-xs">No transaction telemetry recorded.</td></tr>
              ) : (
                expenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-white/[0.01] transition-colors group">
                    <td className="px-8 py-6 text-[11px] font-bold text-zinc-500 tracking-wider">
                      {new Date(expense.date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()}
                    </td>
                    <td className="px-8 py-6">
                      <div className="text-sm font-black text-white tracking-tight uppercase group-hover:text-emerald-400 transition-colors">{expense.title}</div>
                      <div className="text-[10px] font-bold text-zinc-600 mt-0.5 line-clamp-1">{expense.description || 'No metadata provided.'}</div>
                    </td>
                    <td className="px-8 py-6">
                      <span className="px-3 py-1 bg-white/5 border border-white/5 rounded-lg text-[9px] font-black uppercase tracking-widest text-zinc-500">
                        {expense.category}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-right font-black text-white text-sm">
                      {formatCurrency(expense.amount)}
                    </td>
                    <td className="px-8 py-6 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                          expense.status?.toLowerCase() === 'approved' 
                            ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                            : expense.status?.toLowerCase() === 'rejected' 
                            ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' 
                            : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                        }`}>
                          {expense.status}
                        </span>
                        {expense.status?.toLowerCase() === 'pending' && 
                         (userRole?.toLowerCase() === 'hr' || userRole?.toLowerCase() === 'admin' || userRole?.toLowerCase() === 'superadmin') && (
                          <div className="flex gap-2 mt-1">
                            <button
                              onClick={() => handleUpdateStatus(expense.id, 'Approved')}
                              className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-600 text-black text-[9px] font-black uppercase tracking-widest rounded-md transition-colors active:scale-95"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(expense.id, 'Rejected')}
                              className="px-2.5 py-1 bg-rose-500 hover:bg-rose-600 text-white text-[9px] font-black uppercase tracking-widest rounded-md transition-colors active:scale-95"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-premium rounded-[3rem] border border-white/10 p-10 max-w-lg w-full"
            >
              <h2 className="text-3xl font-black tracking-tighter uppercase mb-8">Log Expense.</h2>
              <form onSubmit={handleCreate} className="space-y-8">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Transaction Title</label>
                  <input required type="text" value={newExpense.title} onChange={(e) => setNewExpense({ ...newExpense, title: e.target.value })} className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold focus:outline-none focus:border-white/20 transition-all placeholder:text-zinc-800" placeholder="Enter vendor or title..." />
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Magnitude (INR)</label>
                    <input required type="number" step="0.01" value={newExpense.amount} onChange={(e) => setNewExpense({ ...newExpense, amount: parseFloat(e.target.value) })} className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold focus:outline-none focus:border-white/20 transition-all" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Classification</label>
                    <select value={newExpense.category} onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })} className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold focus:outline-none focus:border-white/20 appearance-none cursor-pointer">
                      <option>Travel</option>
                      <option>Office</option>
                      <option>Marketing</option>
                      <option>Utility</option>
                      <option>Other</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Timestamp</label>
                  <div className="relative group">
                    <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-emerald-500 transition-colors pointer-events-none" />
                    <input required type="date" value={newExpense.date} onChange={(e) => setNewExpense({ ...newExpense, date: e.target.value })} className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-14 pr-6 text-sm font-bold focus:outline-none focus:border-white/20 transition-all [color-scheme:dark]" />
                  </div>
                </div>
                <div className="flex gap-4 pt-4">
                  <button type="button" onClick={() => setShowModal(false)} className="flex-1 h-16 rounded-2xl border border-white/5 text-zinc-600 font-black text-[10px] uppercase tracking-widest hover:text-white transition-all">Abort</button>
                  <button type="submit" className="flex-1 h-16 bg-white text-black rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl">Commit</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
