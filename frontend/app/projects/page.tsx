"use client";

import { useEffect, useState } from 'react';
import { projectApi, Project } from '@/lib/projectApi';
import { getEmployees, getDepartments, Employee, Department } from '@/lib/hrApi';
import Link from 'next/link';
import { Calendar, LayoutGrid, ChevronRight, Plus, Search, Filter, Tag, Users, Award, Briefcase, BarChart, Percent, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ProjectListPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [newProject, setNewProject] = useState({
    name: '',
    description: '',
    deadline: '',
    priority: 'medium',
    manager_id: '',
    progress_percent: 0,
    department_id: '',
    tags: '',
    status: 'Active'
  });
  
  const [userRole, setUserRole] = useState<string | null>(null);

  const todayStr = (() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  })();

  useEffect(() => {
    setUserRole(localStorage.getItem('role'));
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const projs = await projectApi.getProjects();
      setProjects(projs);
      
      const emps = await getEmployees();
      setEmployees(emps || []);
      
      const depts = await getDepartments();
      setDepartments(depts || []);
    } catch (error) {
      console.error('Failed to fetch initial projects data', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newProject.deadline && newProject.deadline < todayStr) {
      alert("Deadline cannot be in the past");
      return;
    }
    try {
      const payload = {
        ...newProject,
        manager_id: newProject.manager_id ? parseInt(newProject.manager_id) : null,
        department_id: newProject.department_id ? parseInt(newProject.department_id) : null,
        progress_percent: Number(newProject.progress_percent)
      };
      await projectApi.createProject(payload);
      setShowModal(false);
      setNewProject({
        name: '',
        description: '',
        deadline: '',
        priority: 'medium',
        manager_id: '',
        progress_percent: 0,
        department_id: '',
        tags: '',
        status: 'Active'
      });
      // Refresh list
      const projs = await projectApi.getProjects();
      setProjects(projs);
    } catch (error) {
      console.error('Failed to create project', error);
    }
  };

  const canCreate = userRole === 'Admin' || userRole === 'Manager' || userRole === 'SuperAdmin';

  // Computed metrics from projects (before filtering)
  const totalCount = projects.length;
  const activeCount = projects.filter(p => p.status === 'Active').length;
  const completedCount = projects.filter(p => p.status === 'Completed').length;
  const avgProgress = totalCount > 0 
    ? Math.round(projects.reduce((acc, p) => acc + (p.progress_percent || 0), 0) / totalCount) 
    : 0;

  // Filtering projects
  const filteredProjects = projects.filter(project => {
    const matchesSearch = project.name.toLowerCase().includes(search.toLowerCase()) ||
                          (project.description && project.description.toLowerCase().includes(search.toLowerCase())) ||
                          (project.tags && project.tags.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus = statusFilter === 'All' || project.status === statusFilter;
    const matchesPriority = priorityFilter === 'All' || project.priority?.toLowerCase() === priorityFilter.toLowerCase();
    
    return matchesSearch && matchesStatus && matchesPriority;
  });

  return (
    <div className="min-h-screen bg-[#020203] text-white p-8 md:p-12">
      <div className="max-w-[1400px] mx-auto">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
          <div>
            <span className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.4em] mb-3 block">Operation Core</span>
            <h1 className="text-4xl md:text-5xl font-black tracking-tighter uppercase mb-3">Strategic <span className="text-indigo-500">Projects.</span></h1>
            <p className="text-zinc-500 font-semibold text-sm">Deploying, managing, and tracking organization-wide initiatives in real-time.</p>
          </div>
          {canCreate && (
            <button
              onClick={() => setShowModal(true)}
              className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-indigo-500 transition-all flex items-center gap-3 shadow-lg hover:shadow-indigo-500/25 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Deployment
            </button>
          )}
        </div>

        {/* 4 KPI summary cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Total Deployments</span>
              <span className="text-3xl font-black">{totalCount}</span>
            </div>
            <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center border border-white/5 text-zinc-400">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Active Projects</span>
              <span className="text-3xl font-black text-indigo-400">{activeCount}</span>
            </div>
            <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center border border-indigo-500/10 text-indigo-400">
              <BarChart className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Completed</span>
              <span className="text-3xl font-black text-emerald-400">{completedCount}</span>
            </div>
            <div className="w-12 h-12 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/10 text-emerald-400">
              <Award className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-1">Avg Progress</span>
              <span className="text-3xl font-black text-violet-400">{avgProgress}%</span>
            </div>
            <div className="w-12 h-12 bg-violet-500/10 rounded-xl flex items-center justify-center border border-violet-500/10 text-violet-400">
              <Percent className="w-5 h-5" />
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
              placeholder="Search by name, description, tags..."
              className="w-full h-11 bg-white/[0.03] border border-white/5 rounded-xl pl-11 pr-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all"
            />
          </div>
          <div className="flex gap-4 w-full md:w-auto">
            <div className="flex items-center gap-2 bg-white/[0.03] border border-white/5 rounded-xl px-3 h-11 w-full md:w-auto">
              <Filter className="w-3.5 h-3.5 text-zinc-500" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent text-xs font-semibold text-zinc-300 focus:outline-none cursor-pointer pr-4"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
                <option value="On Hold">On Hold</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            
            <div className="flex items-center gap-2 bg-white/[0.03] border border-white/5 rounded-xl px-3 h-11 w-full md:w-auto">
              <Filter className="w-3.5 h-3.5 text-zinc-500" />
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="bg-transparent text-xs font-semibold text-zinc-300 focus:outline-none cursor-pointer pr-4"
              >
                <option value="All">All Priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>
        </div>

        {/* Project List / Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-40 opacity-30">
            <div className="w-12 h-12 border-2 border-white border-t-transparent rounded-full animate-spin mb-4" />
            <span className="text-[10px] font-black uppercase tracking-widest">Loading project clusters...</span>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 bg-white/[0.01] border border-dashed border-white/5 rounded-3xl text-center">
            <AlertCircle className="w-12 h-12 text-zinc-600 mb-4" />
            <h3 className="text-lg font-bold uppercase mb-1">No Projects Found</h3>
            <p className="text-xs text-zinc-500 max-w-sm">No initiative logs match your query or filters. Clear your filters or create a new deployment node.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((project, idx) => {
              const priorityColors: Record<string, string> = {
                critical: "bg-red-500/10 text-red-400 border-red-500/20",
                high: "bg-amber-500/10 text-amber-400 border-amber-500/20",
                medium: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
                low: "bg-zinc-800 text-zinc-400 border-white/5",
              };
              const statusColors: Record<string, string> = {
                Active: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
                Completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                "On Hold": "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
                Cancelled: "bg-red-500/10 text-red-400 border-red-500/20",
              };
              
              const projPriority = (project.priority || 'medium').toLowerCase();
              const tagArray = project.tags ? project.tags.split(',').map(t => t.trim()).filter(Boolean) : [];

              return (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.05, 0.4) }}
                >
                  <Link href={`/projects/${project.id}`} className="block group h-full">
                    <div className="bg-white/[0.02] rounded-3xl border border-white/5 p-8 h-full flex flex-col justify-between transition-all group-hover:border-indigo-500/30 group-hover:bg-indigo-500/[0.02]">
                      <div>
                        {/* Upper Badges */}
                        <div className="flex justify-between items-start mb-6">
                          <span className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider border ${statusColors[project.status] || statusColors['Active']}`}>
                            {project.status}
                          </span>
                          <span className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider border ${priorityColors[projPriority] || priorityColors['medium']}`}>
                            {project.priority || 'medium'}
                          </span>
                        </div>
                        
                        {/* Title & Description */}
                        <h3 className="text-xl font-bold tracking-tight mb-2 text-white group-hover:text-indigo-400 transition-colors uppercase">
                          {project.name}
                        </h3>
                        <p className="text-zinc-500 text-xs leading-relaxed mb-6 line-clamp-2">
                          {project.description || 'No detailed parameters provided for this project.'}
                        </p>
                      </div>

                      <div>
                        {/* Progress */}
                        <div className="mb-6">
                          <div className="flex justify-between items-center mb-2 text-[10px]">
                            <span className="text-zinc-500 font-bold uppercase tracking-wider">Progress</span>
                            <span className="text-indigo-400 font-black">{project.progress_percent || 0}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500" 
                              style={{ width: `${project.progress_percent || 0}%` }}
                            />
                          </div>
                        </div>

                        {/* Details Grid */}
                        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5 text-[10px] text-zinc-500">
                          <div>
                            <span className="block text-zinc-600 uppercase font-black tracking-wider mb-1">Manager</span>
                            <span className="text-zinc-300 font-semibold truncate block">
                              {project.manager?.name || project.manager_name || 'Unassigned'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-zinc-600 uppercase font-black tracking-wider mb-1">Tasks</span>
                            <span className="text-zinc-300 font-black block">
                              {project.completed_task_count || 0} / {project.task_count || 0} Done
                            </span>
                          </div>
                        </div>

                        {/* Tags */}
                        {tagArray.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-4">
                            {tagArray.slice(0, 3).map((tag, tIdx) => (
                              <span key={tIdx} className="bg-white/5 text-zinc-400 px-2 py-0.5 rounded text-[9px] font-semibold border border-white/5">
                                #{tag}
                              </span>
                            ))}
                            {tagArray.length > 3 && (
                              <span className="text-zinc-600 text-[9px] font-bold self-center">+{tagArray.length - 3} more</span>
                            )}
                          </div>
                        )}

                        {/* Footer Card */}
                        <div className="mt-6 pt-4 border-t border-white/5 flex justify-between items-center text-zinc-600 group-hover:text-zinc-400 transition-colors">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5" />
                            <span className="text-[9px] font-black uppercase tracking-wider">
                              {project.deadline ? new Date(project.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'No Deadline'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-xs font-bold text-indigo-400 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
                            Workspace <ChevronRight className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Modal Dialog */}
        <AnimatePresence>
          {showModal && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-[#0f111a] border border-white/10 rounded-3xl p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto"
              >
                <div className="flex justify-between items-start mb-6">
                  <h2 className="text-2xl font-black tracking-tight uppercase">Deploy Initiative.</h2>
                  <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 px-2 py-0.5 rounded uppercase font-black">Admin Panel</span>
                </div>
                
                <form onSubmit={handleCreateProject} className="space-y-5">
                  <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 px-1 block">Project Identifier</label>
                    <input
                      required
                      type="text"
                      value={newProject.name}
                      onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                      className="w-full h-12 bg-white/[0.02] border border-white/5 rounded-xl px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all"
                      placeholder="e.g. PROJECT ACCORD"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 px-1 block">Mission Parameters</label>
                    <textarea
                      value={newProject.description}
                      onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                      className="w-full bg-white/[0.02] border border-white/5 rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all resize-none h-20"
                      placeholder="Describe the initiative goals and alignment metrics..."
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 px-1 block">Deadline Horizon</label>
                      <input
                        type="date"
                        min={todayStr}
                        value={newProject.deadline}
                        onChange={(e) => setNewProject({ ...newProject, deadline: e.target.value })}
                        className="w-full h-12 bg-white/[0.02] border border-white/5 rounded-xl px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all [color-scheme:dark]"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 px-1 block">Priority Level</label>
                      <select
                        value={newProject.priority}
                        onChange={(e) => setNewProject({ ...newProject, priority: e.target.value })}
                        className="w-full h-12 bg-[#0f111a] border border-white/5 rounded-xl px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all cursor-pointer"
                      >
                        <option value="low">Low Priority</option>
                        <option value="medium">Medium Priority</option>
                        <option value="high">High Priority</option>
                        <option value="critical">Critical Priority</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 px-1 block">Project Manager</label>
                      <select
                        value={newProject.manager_id}
                        onChange={(e) => setNewProject({ ...newProject, manager_id: e.target.value })}
                        className="w-full h-12 bg-[#0f111a] border border-white/5 rounded-xl px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all cursor-pointer"
                      >
                        <option value="">Unassigned</option>
                        {employees.filter(emp => {
                          if (emp.id === Number(newProject.manager_id)) return true;
                          const role = (emp.user?.role || emp.role || '').toLowerCase();
                          if (role === 'superadmin' || role === 'admin') return false;
                          if (newProject.department_id) {
                            return emp.department?.id === Number(newProject.department_id);
                          }
                          return true;
                        }).map(emp => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name || emp.employee_code} ({emp.designation || emp.role || emp.user?.role || 'Employee'})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 px-1 block">Department</label>
                      <select
                        value={newProject.department_id}
                        onChange={(e) => {
                          const val = e.target.value;
                          const selectedEmp = employees.find(emp => emp.id === Number(newProject.manager_id));
                          const newManagerId = val && selectedEmp && selectedEmp.department?.id !== Number(val) ? '' : newProject.manager_id;
                          setNewProject({ ...newProject, department_id: val, manager_id: newManagerId });
                        }}
                        className="w-full h-12 bg-[#0f111a] border border-white/5 rounded-xl px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all cursor-pointer"
                      >
                        <option value="">None</option>
                        {departments.map(dept => (
                          <option key={dept.id} value={dept.id}>{dept.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 px-1 block">Initial Progress ({newProject.progress_percent}%)</label>
                      <div className="flex items-center h-12 px-2 bg-white/[0.02] border border-white/5 rounded-xl">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={newProject.progress_percent}
                          onChange={(e) => setNewProject({ ...newProject, progress_percent: parseInt(e.target.value) })}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-wider text-zinc-500 px-1 block">Tags (Comma separated)</label>
                      <input
                        type="text"
                        value={newProject.tags}
                        onChange={(e) => setNewProject({ ...newProject, tags: e.target.value })}
                        className="w-full h-12 bg-white/[0.02] border border-white/5 rounded-xl px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all"
                        placeholder="e.g. Q3, ERP, Odoo"
                      />
                    </div>
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button 
                      type="button" 
                      onClick={() => setShowModal(false)} 
                      className="flex-1 h-12 rounded-xl border border-white/5 text-zinc-500 font-bold text-[10px] uppercase tracking-widest hover:text-white transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      className="flex-1 h-12 bg-indigo-600 text-white rounded-xl font-bold text-[10px] uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-lg cursor-pointer"
                    >
                      Deploy Node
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
