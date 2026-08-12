"use client";

import { useEffect, useState } from 'react';
import { projectApi, Task, Project } from '@/lib/projectApi';
import { getEmployees, Employee } from '@/lib/hrApi';
import Link from 'next/link';
import { 
  Calendar, CheckCircle, Clock, Save, Edit3, X, User, 
  Briefcase, BarChart, Percent, AlertCircle, Play, FileText, Check, Search,
  RotateCcw, MessageSquare, Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function MyTasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');

  // Quick log modal
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [logForm, setLogForm] = useState({
    status: 'In Progress',
    actual_hours: '',
    completion_note: ''
  });

  // Task communication states
  const [hrMessage, setHrMessage] = useState('');
  const [hodMessage, setHodMessage] = useState('');
  const [sendingHR, setSendingHR] = useState(false);
  const [sendingHOD, setSendingHOD] = useState(false);

  useEffect(() => {
    fetchMyTasksData();
  }, []);

  const fetchMyTasksData = async () => {
    setLoading(true);
    try {
      const emps = await getEmployees();
      const email = localStorage.getItem('email');
      let empId: number | null = null;
      if (email && emps) {
        const found = emps.find(e => e.user?.email === email);
        if (found) {
          setCurrentEmployee(found);
          empId = found.id;
        }
      }

      // Get my tasks
      const myTasks = await projectApi.getMyTasks();
      setTasks(myTasks || []);

      // Get projects for filters
      const projs = await projectApi.getProjects();
      setProjects(projs || []);
    } catch (error) {
      console.error('Failed to fetch My Tasks data', error);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickStatusChange = async (task: Task, newStatus: string) => {
    try {
      await projectApi.updateTask(task.id, { status: newStatus });
      // Refresh list
      const myTasks = await projectApi.getMyTasks();
      setTasks(myTasks || []);
    } catch (error) {
      console.error('Failed to change status', error);
    }
  };

  const openLogModal = (task: Task) => {
    setSelectedTask(task);
    setHrMessage('');
    setHodMessage('');
    setLogForm({
      status: task.status,
      actual_hours: task.actual_hours ? String(task.actual_hours) : '',
      completion_note: task.completion_note || ''
    });
    setShowLogModal(true);
  };

  const handleSaveLogs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    try {
      const payload = {
        status: logForm.status,
        actual_hours: logForm.actual_hours ? parseFloat(logForm.actual_hours) : null,
        completion_note: logForm.completion_note || null
      };
      await projectApi.updateTask(selectedTask.id, payload);
      setShowLogModal(false);
      // Refresh
      const myTasks = await projectApi.getMyTasks();
      setTasks(myTasks || []);
    } catch (error) {
      console.error('Failed to log hours/note', error);
    }
  };

  const handleSendHRReport = async () => {
    if (!selectedTask) return;
    if (!hrMessage.trim()) {
      alert("Please enter a report message for HR");
      return;
    }
    setSendingHR(true);
    try {
      const response = await fetch(`/api/projects/tasks/${selectedTask.id}/hr-report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          content: hrMessage,
          status: logForm.status,
          actual_hours: logForm.actual_hours ? parseFloat(logForm.actual_hours) : null,
          completion_note: logForm.completion_note || null
        })
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || "Failed to report to HR");
      }
      alert("Report successfully sent to HR");
      setHrMessage('');
      setShowLogModal(false);
      const myTasks = await projectApi.getMyTasks();
      setTasks(myTasks || []);
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Error sending HR report");
    } finally {
      setSendingHR(false);
    }
  };

  const handleSendHODEnquiry = async () => {
    if (!selectedTask) return;
    if (!hodMessage.trim()) {
      alert("Please enter an enquiry message for HOD");
      return;
    }
    setSendingHOD(true);
    try {
      const response = await fetch(`/api/projects/tasks/${selectedTask.id}/hod-enquiry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          content: hodMessage
        })
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || "Failed to send HOD enquiry");
      }
      const data = await response.json();
      alert(data.message || "Enquiry successfully sent to HOD");
      setHodMessage('');
      setShowLogModal(false);
      const myTasks = await projectApi.getMyTasks();
      setTasks(myTasks || []);
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Error sending HOD enquiry");
    } finally {
      setSendingHOD(false);
    }
  };

  // KPI Computations
  const totalAssigned = tasks.length;
  const inProgressCount = tasks.filter(t => t.status === 'In Progress').length;
  const reviewCount = tasks.filter(t => t.status === 'Review').length;
  const overdueCount = tasks.filter(t => t.is_overdue).length;

  // Filters application
  const filteredTasks = tasks.filter(t => {
    const matchesSearch = t.title.toLowerCase().includes(search.toLowerCase()) || 
                          (t.description && t.description.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
    const matchesPriority = priorityFilter === 'All' || t.priority.toLowerCase() === priorityFilter.toLowerCase();
    const matchesProject = projectFilter === 'All' || String(t.project_id) === projectFilter;
    return matchesSearch && matchesStatus && matchesPriority && matchesProject;
  });

  return (
    <div className="min-h-screen bg-[#020203] text-white p-8 md:p-12">
      <div className="max-w-[1400px] mx-auto">
        
        {/* Header */}
        <div className="mb-12">
          <span className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.4em] mb-3 block">Employee Portal</span>
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter uppercase mb-3">My Operational <span className="text-indigo-500">Tasks.</span></h1>
          <p className="text-zinc-500 font-semibold text-sm">
            Welcome, {currentEmployee?.name || 'Associate'} • Accessing assigned initiatives, logging progress, and syncing task vectors.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Assigned Tasks</span>
              <span className="text-3xl font-black">{totalAssigned}</span>
            </div>
            <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center border border-white/5 text-zinc-400">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">In Progress</span>
              <span className="text-3xl font-black text-indigo-400">{inProgressCount}</span>
            </div>
            <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center border border-indigo-500/10 text-indigo-400">
              <BarChart className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">In Review</span>
              <span className="text-3xl font-black text-yellow-400">{reviewCount}</span>
            </div>
            <div className="w-12 h-12 bg-yellow-500/10 rounded-xl flex items-center justify-center border border-yellow-500/10 text-yellow-400">
              <Percent className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Overdue Status</span>
              <span className="text-3xl font-black text-red-400">{overdueCount}</span>
            </div>
            <div className="w-12 h-12 bg-red-500/10 rounded-xl flex items-center justify-center border border-red-500/10 text-red-400">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl mb-8 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, description..."
              className="w-full h-11 bg-white/[0.03] border border-white/5 rounded-xl pl-11 pr-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all"
            />
          </div>
          <div className="flex flex-wrap gap-4 w-full md:w-auto">
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="h-11 bg-[#0f111a] border border-white/5 text-xs rounded-xl px-3 cursor-pointer focus:outline-none pr-4 w-full md:w-44"
            >
              <option value="All">All Projects</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-11 bg-[#0f111a] border border-white/5 text-xs rounded-xl px-3 cursor-pointer focus:outline-none pr-4 w-full md:w-36"
            >
              <option value="All">All Statuses</option>
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="Review">Review</option>
              <option value="Done">Done</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-11 bg-[#0f111a] border border-white/5 text-xs rounded-xl px-3 cursor-pointer focus:outline-none pr-4 w-full md:w-36"
            >
              <option value="All">All Priorities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
        </div>

        {/* Tasks grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-40 opacity-30">
            <div className="w-12 h-12 border-2 border-white border-t-transparent rounded-full animate-spin mb-4" />
            <span className="text-[10px] font-black uppercase tracking-widest">Loading task matrix...</span>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 bg-white/[0.01] border border-dashed border-white/5 rounded-3xl text-center">
            <CheckCircle className="w-12 h-12 text-emerald-500 mb-4" />
            <h3 className="text-lg font-bold uppercase mb-1">All Synced up!</h3>
            <p className="text-xs text-zinc-500 max-w-sm">You have no pending task targets assigned in this configuration.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTasks.map((task, idx) => {
              const priorityColors: Record<string, string> = {
                Critical: "bg-red-500/10 text-red-400 border-red-500/20",
                High: "bg-amber-500/10 text-amber-400 border-amber-500/20",
                Medium: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
                Low: "bg-zinc-800 text-zinc-500 border-white/5",
              };
              const statusColors: Record<string, string> = {
                "To Do": "bg-zinc-800 text-zinc-400 border-white/5",
                "In Progress": "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
                Review: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
                Done: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
              };
              
              const isOverdue = task.is_overdue;
              const linkedProject = projects.find(p => p.id === task.project_id);

              return (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.05, 0.4) }}
                  className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 flex flex-col justify-between hover:border-indigo-500/20 transition-all group"
                >
                  <div>
                    {/* Upper header */}
                    <div className="flex justify-between items-start mb-4">
                      <span className="text-[9px] text-zinc-500 uppercase font-black tracking-wider block truncate max-w-[150px]">
                        📁 {linkedProject?.name || `Project #${task.project_id}`}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${priorityColors[task.priority] || priorityColors['Medium']}`}>
                        {task.priority}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-white uppercase tracking-tight mb-2 group-hover:text-indigo-400 transition-colors">
                      {task.title}
                    </h3>
                    
                    {task.description && (
                      <p className="text-zinc-500 text-xs leading-relaxed mb-6 line-clamp-2">
                        {task.description}
                      </p>
                    )}
                  </div>

                  <div>
                    {/* Hours details */}
                    <div className="grid grid-cols-2 gap-4 py-3 border-y border-white/5 mb-4 text-[10px] text-zinc-500 font-semibold">
                      <div>
                        <span className="block text-[8px] uppercase tracking-wider text-zinc-600">Estimate</span>
                        <span className="text-zinc-300 font-bold">{task.estimated_hours || 0} hrs</span>
                      </div>
                      <div>
                        <span className="block text-[8px] uppercase tracking-wider text-zinc-600">Logged actual</span>
                        <span className="text-indigo-400 font-black">{task.actual_hours || 0} hrs</span>
                      </div>
                    </div>

                    {/* Timeline */}
                    <div className="flex justify-between items-center text-[10px] text-zinc-500 mb-6">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {task.due_date ? new Date(task.due_date).toLocaleDateString() : 'No Deadline'}
                      </span>
                      {isOverdue && (
                        <span className="text-red-400 font-black uppercase text-[8px] flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> Overdue
                        </span>
                      )}
                    </div>

                    {/* Operational action triggers */}
                    <div className="flex gap-2">
                      {task.status === 'To Do' && (
                        <button
                          onClick={() => handleQuickStatusChange(task, 'In Progress')}
                          className="flex-1 py-2 bg-indigo-600/15 border border-indigo-500/25 hover:bg-indigo-600 text-indigo-300 hover:text-white font-bold text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-3 h-3" /> Start Task
                        </button>
                      )}
                      
                      {task.status === 'In Progress' && (
                        <>
                          <button
                            onClick={() => handleQuickStatusChange(task, 'Review')}
                            className="flex-1 py-2 bg-yellow-500/10 border border-yellow-500/20 hover:bg-yellow-500 text-yellow-400 hover:text-black font-bold text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            Submit Review
                          </button>
                          <button
                            onClick={() => handleQuickStatusChange(task, 'Done')}
                            className="py-2 px-3 bg-emerald-600/10 border border-emerald-500/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-xl transition-all cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {task.status === 'Review' && (
                        <>
                          <button
                            onClick={() => handleQuickStatusChange(task, 'In Progress')}
                            className="flex-1 py-2 bg-white/5 border border-white/5 hover:border-zinc-500 text-zinc-400 hover:text-white font-bold text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Replay Task
                          </button>
                          <button
                            onClick={() => handleQuickStatusChange(task, 'Done')}
                            className="py-2 px-3 bg-emerald-600/10 border border-emerald-500/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-xl transition-all cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {task.status === 'Done' && (
                        <button
                          onClick={() => handleQuickStatusChange(task, 'In Progress')}
                          className="flex-1 py-2 bg-indigo-600/15 border border-indigo-500/25 hover:bg-indigo-600 text-indigo-300 hover:text-white font-bold text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <RotateCcw className="w-3 h-3" /> Replay Task
                        </button>
                      )}

                      <button
                        onClick={() => openLogModal(task)}
                        className="py-2 px-3 bg-white/5 border border-white/5 hover:border-zinc-500 text-zinc-400 hover:text-white rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wider"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Log Specs
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Dynamic Log hours/note modal dialog */}
        <AnimatePresence>
          {showLogModal && selectedTask && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-[#0f111a] border border-white/10 rounded-2xl p-6 max-w-sm w-full max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-start mb-5 pb-3 border-b border-white/5">
                  <div>
                    <h3 className="text-sm font-black uppercase text-white">Log Task Action</h3>
                    <p className="text-[10px] text-zinc-500 uppercase font-black truncate max-w-[200px] mt-0.5">{selectedTask.title}</p>
                  </div>
                  <button 
                    onClick={() => setShowLogModal(false)}
                    className="p-1 text-zinc-500 hover:text-white hover:bg-white/5 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveLogs} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider block">Sync Status</label>
                    <select
                      value={logForm.status}
                      onChange={(e) => setLogForm({ ...logForm, status: e.target.value })}
                      className="w-full h-10 bg-[#0f111a] border border-white/5 rounded-lg px-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                    >
                      <option value="To Do">To Do</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Review">Review</option>
                      <option value="Done">Done</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider block">Actual Logged Hours</label>
                    <input
                      required
                      type="number"
                      step="0.5"
                      value={logForm.actual_hours}
                      onChange={(e) => setLogForm({ ...logForm, actual_hours: e.target.value })}
                      className="w-full h-10 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50"
                      placeholder="e.g. 8.5"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider block">Task Completion Sync Note</label>
                    <textarea
                      value={logForm.completion_note}
                      onChange={(e) => setLogForm({ ...logForm, completion_note: e.target.value })}
                      className="w-full bg-white/[0.02] border border-white/5 rounded-lg px-4 py-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 h-16 resize-none"
                      placeholder="Roadblocks, achievements, details..."
                    />
                  </div>

                  {/* Department & HR Channels */}
                  <div className="border-t border-white/5 pt-4 mt-4 space-y-4">
                    <h4 className="text-[9px] font-black uppercase tracking-widest text-violet-400">Department & HR Channels</h4>

                    {/* Report to HR */}
                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Report / Reply to HR</label>
                      <textarea
                        value={hrMessage}
                        onChange={(e) => setHrMessage(e.target.value)}
                        className="w-full bg-white/[0.02] border border-white/5 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:border-violet-500/50 h-14 resize-none text-zinc-300"
                        placeholder="Write a message to report to HR and update the task details..."
                      />
                      <button
                        type="button"
                        onClick={handleSendHRReport}
                        disabled={sendingHR}
                        className="w-full py-2 bg-violet-600/10 border border-violet-500/20 hover:bg-violet-600 text-violet-400 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3 h-3" /> {sendingHR ? 'Sending...' : 'Send to HR & Update'}
                      </button>
                    </div>

                    {/* Enquire to HOD */}
                    <div className="space-y-1 pt-2 border-t border-white/5">
                      <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Enquire to HOD</label>
                      <textarea
                        value={hodMessage}
                        onChange={(e) => setHodMessage(e.target.value)}
                        className="w-full bg-white/[0.02] border border-white/5 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 h-14 resize-none text-zinc-300"
                        placeholder="Send task roadblocks or queries to department HOD..."
                      />
                      <button
                        type="button"
                        onClick={handleSendHODEnquiry}
                        disabled={sendingHOD}
                        className="w-full py-2 bg-indigo-600/10 border border-indigo-500/20 hover:bg-indigo-600 text-indigo-400 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> {sendingHOD ? 'Sending...' : 'Send Enquiry to HOD'}
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowLogModal(false)}
                      className="flex-1 h-10 border border-white/5 rounded-lg text-zinc-500 font-bold text-[10px] uppercase tracking-wider hover:text-white cursor-pointer"
                    >
                      Abort
                    </button>
                    <button
                      type="submit"
                      className="flex-1 h-10 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Save Log
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
