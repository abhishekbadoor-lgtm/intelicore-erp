"use client";

import { useEffect, useState } from 'react';
import { projectApi } from '@/lib/projectApi';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from 'recharts';
import { 
  TrendingUp, Award, Clock, Users, ArrowUpRight, BarChart2, Briefcase, 
  CheckCircle, ShieldAlert, Percent 
} from 'lucide-react';
import Link from 'next/link';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function StatisticsPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetchStats();
  }, []);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const data = await projectApi.getStats();
      setStats(data);
    } catch (error) {
      console.error('Failed to fetch statistics data', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020203] text-white flex flex-col items-center justify-center opacity-40">
        <div className="w-12 h-12 border-2 border-white border-t-transparent rounded-full animate-spin mb-4" />
        <span className="text-[10px] font-black uppercase tracking-widest">Compiling Analytics Data...</span>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="min-h-screen bg-[#020203] text-white flex flex-col items-center justify-center p-8">
        <ShieldAlert className="w-12 h-12 text-red-500 mb-4" />
        <h2 className="text-xl font-black uppercase mb-1">Analytics Failed to Build</h2>
        <p className="text-zinc-500 text-xs mb-6">Database connection was refused or empty payload returned.</p>
        <button onClick={fetchStats} className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-white/10 cursor-pointer">
          Retry Sync
        </button>
      </div>
    );
  }

  // Formatting data for Recharts
  // Projects by status
  const projectsByStatusData = Object.entries(stats.projects_by_status || {}).map(([name, value]) => ({
    name,
    value
  }));

  // Tasks by priority
  const tasksByPriorityData = Object.entries(stats.tasks_by_priority || {}).map(([name, value]) => ({
    name,
    value
  }));

  // Task progress chart
  const progressChartData = (stats.project_progress || []).slice(0, 8); // Top 8 projects for readability

  return (
    <div className="min-h-screen bg-[#020203] text-white p-8 md:p-12">
      <div className="max-w-[1400px] mx-auto">

        {/* Header */}
        <div className="mb-12 flex justify-between items-end">
          <div>
            <span className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.4em] mb-3 block">Diagnostics Node</span>
            <h1 className="text-4xl md:text-5xl font-black tracking-tighter uppercase mb-3">Operational <span className="text-indigo-500">Analytics.</span></h1>
            <p className="text-zinc-500 font-semibold text-sm">Real-time charts, progress curves, and workload allocations for company initiatives.</p>
          </div>
          <button 
            onClick={fetchStats}
            className="px-5 py-2.5 bg-white/5 border border-white/5 text-zinc-300 hover:text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Refresh Logs
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Total Initiatives</span>
              <span className="text-3xl font-black">{stats.total_projects || 0}</span>
            </div>
            <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center border border-white/5 text-zinc-400">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Total Task Syncs</span>
              <span className="text-3xl font-black text-indigo-400">{stats.total_tasks || 0}</span>
            </div>
            <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center border border-indigo-500/10 text-indigo-400">
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Active Projects</span>
              <span className="text-3xl font-black text-amber-400">
                {stats.projects_by_status?.Active || 0}
              </span>
            </div>
            <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/10 text-amber-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Review Requests</span>
              <span className="text-3xl font-black text-purple-400">
                {stats.tasks_by_status?.Review || 0}
              </span>
            </div>
            <div className="w-12 h-12 bg-purple-500/10 rounded-xl flex items-center justify-center border border-purple-500/10 text-purple-400">
              <Percent className="w-5 h-5" />
            </div>
          </div>
        </div>

        {mounted && (
          <div className="space-y-8">
            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              
              {/* Project Status distribution (Pie Chart) */}
              <div className="bg-[#050508] border border-white/5 p-6 rounded-2xl flex flex-col justify-between">
                <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-6">Projects Status Vectors</h3>
                {projectsByStatusData.length > 0 ? (
                  <div className="h-64 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={projectsByStatusData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {projectsByStatusData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f111a', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }}
                        />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-zinc-600 font-semibold text-[10px] uppercase">
                    No status vectors available
                  </div>
                )}
              </div>

              {/* Tasks by priority (Bar Chart) */}
              <div className="bg-[#050508] border border-white/5 p-6 rounded-2xl flex flex-col justify-between">
                <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-6">Tasks Priority Weights</h3>
                {tasksByPriorityData.length > 0 ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={tasksByPriorityData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                        <XAxis dataKey="name" stroke="#6b7280" fontSize={10} fontStyle="bold" />
                        <YAxis stroke="#6b7280" fontSize={10} fontStyle="bold" />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f111a', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }}
                        />
                        <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]}>
                          {tasksByPriorityData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.name.toLowerCase() === 'critical' ? '#ef4444' : entry.name.toLowerCase() === 'high' ? '#f59e0b' : '#6366f1'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-zinc-600 font-semibold text-[10px] uppercase">
                    No task vectors available
                  </div>
                )}
              </div>
            </div>

            {/* Project Progress Tracker (Horizontal Bar Chart) */}
            <div className="bg-[#050508] border border-white/5 p-6 rounded-2xl">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-6">Project Progress Distribution</h3>
              {progressChartData.length > 0 ? (
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={progressChartData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} stroke="#6b7280" fontSize={10} fontStyle="bold" />
                      <YAxis type="category" dataKey="name" stroke="#6b7280" fontSize={10} fontStyle="bold" width={120} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f111a', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }}
                        formatter={(val) => [`${val}%`, 'Progress']}
                      />
                      <Bar dataKey="progress" fill="#10b981" radius={[0, 4, 4, 0]} barSize={14} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-12 text-center text-zinc-600 font-semibold text-[10px] uppercase">
                  No project progress tracking logs
                </div>
              )}
            </div>

            {/* Team Workload distribution table */}
            <div className="bg-[#050508] border border-white/5 rounded-2xl p-6">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-6">Team Workload Distribution (Top 5 active loads)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 text-[9px] uppercase tracking-wider font-black text-zinc-500">
                      <th className="py-4 px-4">Employee Identifier</th>
                      <th className="py-4 px-4">Employee Code</th>
                      <th className="py-4 px-4">Active Tasks Assigned</th>
                      <th className="py-4 px-4 text-right">Workspace Diagnostics</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.02] text-xs">
                    {(stats.top_workloads || []).map((workload: any) => (
                      <tr key={workload.employee_id} className="hover:bg-white/[0.01]">
                        <td className="py-4 px-4 font-bold text-white uppercase">{workload.employee_name}</td>
                        <td className="py-4 px-4 text-zinc-400 font-semibold">{workload.employee_code}</td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <span className="font-black text-indigo-400">{workload.task_count}</span>
                            <div className="w-24 h-1.5 bg-white/5 rounded-full overflow-hidden">
                              <div className="h-full bg-indigo-500" style={{ width: `${Math.min(workload.task_count * 15, 100)}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <span className="text-[10px] font-bold text-zinc-500 uppercase">Sync Level Operational</span>
                        </td>
                      </tr>
                    ))}
                    {(!stats.top_workloads || stats.top_workloads.length === 0) && (
                      <tr>
                        <td colSpan={4} className="py-12 text-center text-zinc-600 font-semibold text-[10px] uppercase tracking-wider">
                          No team workloads registered
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
