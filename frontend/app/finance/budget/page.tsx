"use client";

import { useEffect, useState } from 'react';
import { financeApi } from '@/lib/financeApi';
import { getDepartments, Department } from '@/lib/hrApi';
import { Plus, Edit3, Trash2, Target, DollarSign, Calendar, Building, AlertCircle, RefreshCw } from 'lucide-react';

export default function BudgetPage() {
  const [budgets, setBudgets] = useState<any[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [comparisons, setComparisons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [category, setCategory] = useState('Office');
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [selectedDept, setSelectedDept] = useState('');
  const [editingBudget, setEditingBudget] = useState<any | null>(null);
  const [editAmount, setEditAmount] = useState('');

  // Notifications
  const [alertMsg, setAlertMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const budgetData = await financeApi.getBudgets();
      const compData = await financeApi.getBudgetComparison();
      setBudgets(budgetData);
      setComparisons(compData);
      
      try {
        const deptData = await getDepartments();
        setDepartments(deptData);
      } catch (err) {
        console.error("Failed to load departments, fallback to empty list", err);
      }
    } catch (error) {
      console.error("Failed to load budget assets", error);
      triggerAlert('error', 'Failed to retrieve financial budgets.');
    } finally {
      setLoading(false);
    }
  };

  const triggerAlert = (type: 'success' | 'error', text: string) => {
    setAlertMsg({ type, text });
    setTimeout(() => setAlertMsg(null), 5000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      triggerAlert('error', 'Please enter a valid positive budget amount.');
      return;
    }

    setSubmitting(true);
    try {
      const budgetPaise = Math.round(parseFloat(amount) * 100);
      await financeApi.createBudget({
        category,
        amount: budgetPaise,
        period,
        department_id: selectedDept ? parseInt(selectedDept) : null
      });
      triggerAlert('success', 'Budget limit defined successfully!');
      setAmount('');
      loadData();
    } catch (error: any) {
      console.error(error);
      const errorMsg = error.response?.data?.detail || error.message || 'Error setting budget limit. Check if category already has a limit for this month.';
      triggerAlert('error', typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAmount || isNaN(Number(editAmount)) || Number(editAmount) <= 0) {
      triggerAlert('error', 'Please enter a valid amount.');
      return;
    }

    try {
      const budgetPaise = Math.round(parseFloat(editAmount) * 100);
      await financeApi.updateBudget(editingBudget.id, {
        amount: budgetPaise
      });
      triggerAlert('success', 'Budget limit modified successfully.');
      setEditingBudget(null);
      setEditAmount('');
      loadData();
    } catch (error: any) {
      console.error(error);
      const errorMsg = error.response?.data?.detail || error.message || 'Failed to update budget limit.';
      triggerAlert('error', typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this budget limit?')) {
      return;
    }
    try {
      await financeApi.deleteBudget(id);
      triggerAlert('success', 'Budget limit deleted successfully.');
      loadData();
    } catch (error: any) {
      console.error(error);
      const errorMsg = error.response?.data?.detail || error.message || 'Failed to delete budget limit.';
      triggerAlert('error', typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    }
  };

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  };

  const getProgressColor = (pct: number) => {
    if (pct >= 95) return '#ef4444'; // Red
    if (pct >= 75) return '#f59e0b'; // Amber
    return '#10b981'; // Green
  };

  return (
    <div style={{ padding: '40px 48px', maxWidth: 1300, margin: '0 auto', fontFamily: "'Inter', sans-serif", color: '#e2e8f0' }}>
      
      {/* Alert Component */}
      {alertMsg && (
        <div style={{
          position: 'fixed', top: 24, right: 24, zIndex: 1000,
          background: alertMsg.type === 'success' ? 'rgba(6,78,59,0.95)' : 'rgba(127,29,29,0.95)',
          color: '#fff', border: `1px solid ${alertMsg.type === 'success' ? '#059669' : '#dc2626'}`,
          padding: '16px 28px', borderRadius: 16, boxShadow: '0 12px 40px rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', gap: 12, backdropFilter: 'blur(8px)',
          animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          <AlertCircle size={20} />
          <span style={{ fontSize: 14, fontWeight: 600 }}>{alertMsg.text}</span>
        </div>
      )}

      {/* Header Panel */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 900, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-1px', margin: 0 }}>Budget Management</h1>
          <p style={{ color: '#94a3b8', marginTop: 6, fontSize: 15, fontWeight: 400 }}>Allocate operational budget boundaries and track real-time spent aggregates</p>
        </div>
        <button 
          onClick={loadData}
          style={{
            padding: '10px 18px', borderRadius: 10, background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)', color: '#cbd5e1', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.2s', fontSize: 13, fontWeight: 600
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; }}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Reload Data
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 32, alignItems: 'start' }}>
        
        {/* Left Side - Comparison Visualizer & Active Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
          
          {/* Comparison Cards */}
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: '#fff', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10, letterSpacing: '-0.3px' }}>
              <Target size={20} style={{ color: '#6366f1' }} />
              Live Budget vs. Spending Tracking
            </h2>

            {loading ? (
              <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', background: 'rgba(255,255,255,0.02)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 32, height: 32, border: '3px solid rgba(99,102,241,0.2)', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                  <span style={{ fontSize: 13 }}>Fetching comparison analytics...</span>
                </div>
              </div>
            ) : comparisons.length === 0 ? (
              <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', padding: '56px', borderRadius: 20, textAlign: 'center', color: '#64748b' }}>
                <Target size={36} style={{ color: '#334155', marginBottom: 12 }} />
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>No active budget thresholds set for this month.</p>
                <p style={{ margin: '6px 0 0 0', fontSize: 12, color: '#475569' }}>Set a budget on the right to start tracking expenses.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
                {comparisons.map((c, idx) => {
                  const remaining = c.budgeted_amount - c.actual_spent;
                  const isOver = remaining < 0;
                  const color = getProgressColor(c.percentage);
                  
                  return (
                    <div key={idx} style={{
                      background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)',
                      borderRadius: 20, padding: 22, position: 'relative', overflow: 'hidden',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.15)', transition: 'all 0.2s'
                    }}
                      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.borderColor = 'rgba(99,102,241,0.2)'; }}
                      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'; }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span style={{ fontSize: 11, background: 'rgba(99,102,241,0.12)', color: '#a5b4fc', padding: '3px 8px', borderRadius: 20, fontWeight: 700, width: 'fit-content' }}>
                            {c.category}
                          </span>
                          {c.department_name && (
                            <span style={{ fontSize: 11, color: '#64748b', display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                              🏢 {c.department_name}
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace', fontWeight: 600 }}>{c.period}</span>
                      </div>

                      <div style={{ margin: '16px 0' }}>
                        <div style={{ fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: '-0.5px' }}>{formatCurrency(c.actual_spent)}</div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>spent out of {formatCurrency(c.budgeted_amount)}</div>
                      </div>

                      {/* Progress Bar */}
                      <div style={{ width: '100%', height: 8, background: 'rgba(255,255,255,0.04)', borderRadius: 10, overflow: 'hidden', marginBottom: 12 }}>
                        <div style={{
                          width: `${Math.min(c.percentage, 100)}%`, height: '100%',
                          background: `linear-gradient(90deg, ${color}cc, ${color})`, borderRadius: 10, transition: 'width 0.5s ease'
                        }}></div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700 }}>
                        <span style={{ color: color }}>{c.percentage}% Used</span>
                        {isOver ? (
                          <span style={{ color: '#ef4444' }}>Exceeded by {formatCurrency(Math.abs(remaining))}</span>
                        ) : (
                          <span style={{ color: '#10b981' }}>{formatCurrency(remaining)} Left</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Budget Threshold Ledger */}
          <div style={{ background: 'rgba(255,255,255,0.02)', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.01)' }}>
              <h3 style={{ fontSize: 17, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.3px' }}>Active Budgets Ledger</h3>
            </div>
            
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead style={{ background: 'rgba(255,255,255,0.03)', color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                  <tr>
                    <th style={{ padding: '14px 20px', fontWeight: 700 }}>Category</th>
                    <th style={{ padding: '14px 20px', fontWeight: 700 }}>Department</th>
                    <th style={{ padding: '14px 20px', fontWeight: 700 }}>Period</th>
                    <th style={{ padding: '14px 20px', fontWeight: 700 }}>Limit Amount</th>
                    <th style={{ padding: '14px 20px', fontWeight: 700 }}>Spent to Date</th>
                    <th style={{ padding: '14px 20px', fontWeight: 700, textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ color: '#e2e8f0', fontSize: 13 }}>
                  {loading ? (
                    <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
                      <div style={{ display: 'inline-block', width: 20, height: 20, border: '2px solid rgba(99,102,241,0.2)', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 1s linear infinite', marginRight: 8, verticalAlign: 'middle' }} />
                      Retrieving ledger columns...
                    </td></tr>
                  ) : budgets.length === 0 ? (
                    <tr><td colSpan={6} style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>No record limits set.</td></tr>
                  ) : (
                    budgets.map((b, idx) => (
                      <tr key={b.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(99,102,241,0.04)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <td style={{ padding: '14px 20px', fontWeight: 600 }}>{b.category}</td>
                        <td style={{ padding: '14px 20px', color: '#94a3b8' }}>{b.department?.name || 'All Departments'}</td>
                        <td style={{ padding: '14px 20px', fontFamily: 'monospace', fontWeight: 600 }}>{b.period}</td>
                        <td style={{ padding: '14px 20px', fontWeight: 700, color: '#a5b4fc' }}>{formatCurrency(b.amount)}</td>
                        <td style={{ padding: '14px 20px', color: '#10b981', fontWeight: 600 }}>{formatCurrency(b.spent_amount)}</td>
                        <td style={{ padding: '14px 20px', display: 'flex', gap: 8, justifyContent: 'center' }}>
                          <button
                            onClick={() => {
                              setEditingBudget(b);
                              setEditAmount((b.amount / 100).toString());
                            }}
                            style={{
                              padding: '6px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.03)',
                              border: '1px solid rgba(255,255,255,0.08)', color: '#cbd5e1', cursor: 'pointer',
                              display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, transition: 'all 0.15s', fontWeight: 600
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; }}
                          >
                            <Edit3 size={12} />
                            Modify
                          </button>
                          <button
                            onClick={() => handleDelete(b.id)}
                            style={{
                              padding: '6px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.05)',
                              border: '1px solid rgba(239,68,68,0.15)', color: '#f87171', cursor: 'pointer',
                              display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, transition: 'all 0.15s', fontWeight: 600
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.15)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.3)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.05)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.15)'; }}
                          >
                            <Trash2 size={12} />
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Right Side - Setup Budget limits Form / Inline Edit Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
          
          {/* Modify existing limit Amount panel */}
          {editingBudget && (
            <div style={{
              background: 'rgba(30, 27, 75, 0.4)', backdropFilter: 'blur(16px)',
              border: '1px solid rgba(99, 102, 241, 0.25)', borderRadius: 20, padding: 28,
              boxShadow: '0 8px 32px rgba(99,102,241,0.1)', animation: 'fadeIn 0.2s ease-out'
            }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                <Edit3 size={18} style={{ color: '#818cf8' }} />
                Modify Budget Limit
              </h3>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: '4px 0 20px 0' }}>
                Updating limit for {editingBudget.category} ({editingBudget.period})
              </p>

              <form onSubmit={handleUpdateAmount} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Limit Amount (INR)</label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontSize: 14, fontWeight: 600 }}>₹</span>
                    <input
                      type="number"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      placeholder="e.g., 50000"
                      required
                      style={{
                        width: '100%', background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)',
                        padding: '12px 14px 12px 28px', borderRadius: 10, fontSize: 13, outline: 'none', transition: 'all 0.2s', boxSizing: 'border-box'
                      }}
                      onFocus={e => { e.currentTarget.style.borderColor = '#6366f1'; e.currentTarget.style.background = 'rgba(99,102,241,0.06)'; }}
                      onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                  <button
                    type="submit"
                    style={{
                      flex: 1, padding: '12px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                      color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 13, transition: 'opacity 0.2s',
                      boxShadow: '0 4px 12px rgba(99, 102, 241, 0.2)'
                    }}
                    onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                    onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBudget(null)}
                    style={{
                      padding: '12px 16px', borderRadius: 10, background: 'transparent',
                      color: '#cbd5e1', border: '1px solid rgba(255,255,255,0.08)', cursor: 'pointer', fontSize: 13, transition: 'all 0.2s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Create New Budget Form */}
          <div style={{
            background: 'rgba(255,255,255,0.02)', backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 28,
            boxShadow: '0 8px 30px rgba(0,0,0,0.2)'
          }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: '#fff', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8, margin: 0, letterSpacing: '-0.3px' }}>
              <Plus size={20} style={{ color: '#10b981' }} />
              Set Budget Limit
            </h3>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Expense Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  style={{
                    width: '100%', background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)',
                    padding: '12px 14px', borderRadius: 10, fontSize: 13, outline: 'none', cursor: 'pointer', transition: 'all 0.2s', boxSizing: 'border-box'
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = '#6366f1'; e.currentTarget.style.background = 'rgba(99,102,241,0.06)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                >
                  <option value="Office" style={{ background: '#0f1117' }}>Office Supplies & Rent</option>
                  <option value="Travel" style={{ background: '#0f1117' }}>Travel & Transportation</option>
                  <option value="Marketing" style={{ background: '#0f1117' }}>Marketing & Advertising</option>
                  <option value="Salary" style={{ background: '#0f1117' }}>Salary Payroll (Extensible)</option>
                  <option value="Other" style={{ background: '#0f1117' }}>Miscellaneous Outflows</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Budget Limit Amount (INR)
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontSize: 14, fontWeight: 600 }}>₹</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g., 100000"
                    required
                    style={{
                      width: '100%', background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)',
                      padding: '12px 14px 12px 28px', borderRadius: 10, fontSize: 13, outline: 'none', transition: 'all 0.2s', boxSizing: 'border-box'
                    }}
                    onFocus={e => { e.currentTarget.style.borderColor = '#6366f1'; e.currentTarget.style.background = 'rgba(99,102,241,0.06)'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Budget Period
                </label>
                <input
                  type="month"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  required
                  style={{
                    width: '100%', background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)',
                    padding: '12px 14px', borderRadius: 10, fontSize: 13, outline: 'none', cursor: 'pointer', transition: 'all 0.2s', boxSizing: 'border-box', colorScheme: 'dark'
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = '#6366f1'; e.currentTarget.style.background = 'rgba(99,102,241,0.06)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Department Selection (Optional)
                </label>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  style={{
                    width: '100%', background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)',
                    padding: '12px 14px', borderRadius: 10, fontSize: 13, outline: 'none', cursor: 'pointer', transition: 'all 0.2s', boxSizing: 'border-box'
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = '#6366f1'; e.currentTarget.style.background = 'rgba(99,102,241,0.06)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                >
                  <option value="" style={{ background: '#0f1117' }}>Apply Globally (All Departments)</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id} style={{ background: '#0f1117' }}>{dept.name}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%', padding: '13px', borderRadius: 10, background: 'linear-gradient(135deg, #10b981, #059669)',
                  color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer',
                  fontSize: 14, opacity: submitting ? 0.6 : 1, transition: 'all 0.2s', marginTop: 12,
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.2)'
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={e => e.currentTarget.style.opacity = '1'}
              >
                {submitting ? 'Setting Limit...' : 'Enforce Budget'}
              </button>
            </form>
          </div>

        </div>

      </div>

      {/* CSS Animations & Scrollbar customization */}
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .animate-spin { animation: spin 1s linear infinite; }
        input[type="month"]::-webkit-calendar-picker-indicator { filter: invert(0.6); }
        select option { background: #0f1117; color: #e2e8f0; }
        @keyframes fadeIn { from { opacity: 0; transform: scale(0.98); } to { opacity: 1; transform: scale(1); } }
      `}</style>

    </div>
  );
}
