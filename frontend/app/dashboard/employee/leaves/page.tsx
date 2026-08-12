"use client";

import { useEffect, useState, useMemo } from 'react';
import Navbar from '@/components/Navbar';
import api from '@/lib/api';
import Link from 'next/link';
import { Calendar, List, ChevronLeft, ChevronRight, CalendarDays, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function EmployeeLeavesPage() {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewMode, setViewMode] = useState('table'); // 'table' or 'calendar'
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [formData, setFormData] = useState({
    leave_type: 'Casual',
    start_date: '',
    end_date: '',
    reason: ''
  });

  const fetchData = async () => {
    try {
      const [leavesRes, summaryRes] = await Promise.all([
        api.get('/employee/leaves'),
        api.get('/employee/dashboard-summary')
      ]);
      setLeaves(leavesRes.data);
      setSummary(summaryRes.data);
    } catch (err) {
      console.error("Failed to load employee leave/summary data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.start_date < todayStr) {
      alert("Start date cannot be in the past.");
      return;
    }
    if (formData.end_date < formData.start_date) {
      alert("End date must be after start date.");
      return;
    }
    try {
      await api.post('/employee/leaves', formData);
      setShowModal(false);
      setFormData({ leave_type: 'Casual', start_date: '', end_date: '', reason: '' });
      fetchData();
    } catch (err) {
      alert("Failed to apply for leave");
    }
  };

  const handleOpenModal = () => {
    setFormData({ leave_type: 'Casual', start_date: '', end_date: '', reason: '' });
    setShowModal(true);
  };

  // Calendar Logic
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(new Date(year, month, i));
    return days;
  }, [currentMonth]);

  const getDayLeaves = (date: Date | null) => {
    if (!date) return [];
    const dStr = date.toISOString().split('T')[0];
    return leaves.filter(l => dStr >= l.start_date && dStr <= l.end_date);
  };

  return (
    <div className="min-h-screen bg-[#020203] text-white font-sans">
      <Navbar name="Employee" />
      
      <div className="max-w-[1400px] mx-auto px-8 py-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
          <div>
            <Link href="/dashboard/employee" className="text-zinc-500 hover:text-white transition-colors text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 mb-4">
              <ChevronLeft className="w-3 h-3" /> Dashboard
            </Link>
            <h1 className="text-4xl font-black tracking-tighter text-white uppercase">My <span className="text-gradient">Leaves</span></h1>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="bg-white/5 p-1 rounded-2xl border border-white/5 flex">
              <button 
                onClick={() => setViewMode('table')}
                className={`p-2.5 rounded-xl transition-all ${viewMode === 'table' ? 'bg-white text-black shadow-lg' : 'text-zinc-500 hover:text-white'}`}
              >
                <List className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setViewMode('calendar')}
                className={`p-2.5 rounded-xl transition-all ${viewMode === 'calendar' ? 'bg-white text-black shadow-lg' : 'text-zinc-500 hover:text-white'}`}
              >
                <CalendarDays className="w-5 h-5" />
              </button>
            </div>
            
            <button 
              onClick={handleOpenModal}
              className="px-8 py-4 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all flex items-center gap-3 shadow-2xl active:scale-95"
            >
              + Apply for Leave
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <div className="glass-premium p-6 rounded-[2rem] border border-white/5 flex flex-col justify-between min-h-[140px]">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Total Leaves Remaining</span>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-black text-white">{summary.leave_balance}</span>
                <span className="text-xs font-bold text-zinc-500">days</span>
              </div>
            </div>

            <div className="glass-premium p-6 rounded-[2rem] border border-white/5 flex flex-col justify-between min-h-[140px] relative overflow-hidden">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Casual Balance</span>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-black text-indigo-400">{summary.casual_balance}</span>
                <span className="text-xs font-bold text-zinc-500">days</span>
              </div>
              {summary.automatic_cuts > 0 && (
                <span className="absolute top-4 right-4 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                </span>
              )}
            </div>

            <div className="glass-premium p-6 rounded-[2rem] border border-white/5 flex flex-col justify-between min-h-[140px]">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Sick Balance</span>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-black text-emerald-400">{summary.sick_balance}</span>
                <span className="text-xs font-bold text-zinc-500">days</span>
              </div>
            </div>

            <div className="glass-premium p-6 rounded-[2rem] border border-white/5 flex flex-col justify-between min-h-[140px]">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Annual Balance</span>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-black text-amber-400">{summary.annual_balance}</span>
                <span className="text-xs font-bold text-zinc-500">days</span>
              </div>
            </div>
          </div>
        )}

        {/* Deficit Alert Warning banner */}
        {summary && (summary.automatic_cuts > 0 || summary.total_deficit_hours > 0) && (
          <div className="mb-12 glass-premium p-8 rounded-[2.5rem] border border-red-500/20 bg-gradient-to-r from-red-500/10 to-transparent flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-rose-500 font-black text-xs uppercase tracking-widest">
                <AlertTriangle className="w-4 h-4" />
                <span>Attendance deficit active</span>
              </div>
              <p className="text-sm text-zinc-400">
                You have accumulated <strong className="text-white">{summary.total_deficit_hours} hours</strong> of deficit (daily required: {summary.working_hours_required} hrs).
                {summary.automatic_cuts > 0 && (
                  <span> Due to this, <strong className="text-rose-400">{summary.automatic_cuts} day(s)</strong> have been automatically deducted from your Casual Leave balance.</span>
                )}
              </p>
            </div>
            <div className="px-6 py-3 bg-white/5 rounded-2xl border border-white/5 text-right self-stretch md:self-auto flex flex-col justify-center">
              <span className="text-[9px] font-black uppercase tracking-wider text-zinc-500">Deficit Rate</span>
              <span className="text-xs font-bold text-white mt-1">1 Day per {summary.working_hours_required} Deficit Hours</span>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          {viewMode === 'table' ? (
            <motion.div 
              key="table"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="glass-premium rounded-[2.5rem] border border-white/5 overflow-hidden"
            >
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white/[0.02] border-b border-white/5">
                    <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Type</th>
                    <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Period</th>
                    <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Reason</th>
                    <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {leaves.map((leave: any) => (
                    <tr key={leave.id} className="hover:bg-white/[0.01] transition-colors group">
                      <td className="px-8 py-6">
                        <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 rounded-lg text-[10px] font-black uppercase tracking-widest border border-indigo-500/10">
                          {leave.leave_type}
                        </span>
                      </td>
                      <td className="px-8 py-6 text-sm font-bold text-white tracking-tight">
                        {leave.start_date} <span className="text-zinc-600 px-2 font-light">→</span> {leave.end_date}
                      </td>
                      <td className="px-8 py-6 text-[11px] font-bold text-zinc-500 uppercase tracking-wider max-w-xs truncate">
                        {leave.reason}
                      </td>
                      <td className="px-8 py-6">
                        <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                          leave.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 
                          leave.status === 'Rejected' ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 
                          'bg-zinc-800/50 text-zinc-500 border-zinc-700/30'
                        }`}>
                          {leave.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {leaves.length === 0 && !loading && (
                    <tr><td colSpan={4} className="px-8 py-20 text-center text-zinc-600 font-black uppercase tracking-widest text-[10px]">No active records found in protocol.</td></tr>
                  )}
                </tbody>
              </table>
            </motion.div>
          ) : (
            <motion.div 
              key="calendar"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between glass-premium p-6 rounded-[2rem] border border-white/5">
                <h2 className="text-xl font-black tracking-tighter uppercase">
                  {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
                </h2>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))}
                    className="p-3 bg-white/5 rounded-xl hover:bg-white/10 transition-all border border-white/5"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))}
                    className="p-3 bg-white/5 rounded-xl hover:bg-white/10 transition-all border border-white/5"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
              
              <div className="grid grid-cols-7 gap-3">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                  <div key={day} className="text-center py-4 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-600">{day}</div>
                ))}
                {calendarDays.map((date, i) => {
                  const dayLeaves = getDayLeaves(date);
                  return (
                    <div 
                      key={i} 
                      className={`min-h-[140px] p-4 glass-premium rounded-3xl border border-white/5 flex flex-col gap-2 transition-all hover:border-white/20 ${!date ? 'opacity-0' : ''}`}
                    >
                      {date && (
                        <>
                          <span className={`text-xs font-black ${date.toISOString().split('T')[0] === todayStr ? 'text-indigo-500' : 'text-zinc-600'}`}>
                            {date.getDate()}
                          </span>
                          <div className="flex flex-col gap-1.5 overflow-hidden">
                            {dayLeaves.map(l => (
                              <div 
                                key={l.id} 
                                className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md border truncate ${
                                  l.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/10' : 
                                  l.status === 'Rejected' ? 'bg-rose-500/10 text-rose-400 border-rose-500/10' : 
                                  'bg-zinc-800 text-zinc-400 border-zinc-700'
                                }`}
                              >
                                {l.leave_type}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-premium rounded-[3rem] border border-white/10 p-10 max-w-lg w-full relative"
            >
              <h2 className="text-3xl font-black tracking-tighter uppercase mb-8">Apply for Leave.</h2>
              <form onSubmit={handleSubmit} className="space-y-8">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Protocol Type</label>
                  <select 
                    className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-bold focus:outline-none focus:border-white/20 transition-all cursor-pointer [color-scheme:dark]"
                    value={formData.leave_type}
                    onChange={e => setFormData({...formData, leave_type: e.target.value})}
                  >
                    <option value="Casual" className="bg-[#0a0a0a] text-white">Casual Leave</option>
                    <option value="Sick" className="bg-[#0a0a0a] text-white">Medical / Sick</option>
                    <option value="Annual" className="bg-[#0a0a0a] text-white">Annual Vacation</option>
                    <option value="Unpaid" className="bg-[#0a0a0a] text-white">Unpaid / Personal</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Initiation Date</label>
                    <div className="relative group">
                      <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-indigo-400 transition-colors pointer-events-none" />
                      <input 
                        type="date" 
                        min={todayStr}
                        value={formData.start_date}
                        className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-14 pr-6 text-sm font-bold focus:outline-none focus:border-indigo-500/30 transition-all [color-scheme:dark]"
                        onChange={e => setFormData({...formData, start_date: e.target.value})} 
                        required 
                      />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Termination Date</label>
                    <div className="relative group">
                      <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-emerald-400 transition-colors pointer-events-none" />
                      <input 
                        type="date" 
                        min={formData.start_date || todayStr}
                        value={formData.end_date}
                        className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-14 pr-6 text-sm font-bold focus:outline-none focus:border-emerald-500/30 transition-all [color-scheme:dark]"
                        onChange={e => setFormData({...formData, end_date: e.target.value})} 
                        required 
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Mission Justification</label>
                  <textarea 
                    rows={3} 
                    value={formData.reason}
                    className="w-full bg-white/[0.03] border border-white/5 rounded-2xl px-6 py-5 text-sm font-bold focus:outline-none focus:border-white/20 transition-all resize-none"
                    onChange={e => setFormData({...formData, reason: e.target.value})} 
                    placeholder="Enter reason for protocol activation..."
                    required 
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <button 
                    type="button" 
                    onClick={() => setShowModal(false)} 
                    className="flex-1 h-16 rounded-2xl border border-white/5 text-zinc-600 font-black text-[10px] uppercase tracking-widest hover:text-white hover:bg-white/5 transition-all"
                  >
                    Abort Request
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 h-16 bg-white text-black rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl active:scale-95"
                  >
                    Initialize Leave
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
