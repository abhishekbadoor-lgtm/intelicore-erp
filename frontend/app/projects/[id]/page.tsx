"use client";

import { useEffect, useState, use } from 'react';
import { projectApi, Project, Task } from '@/lib/projectApi';
import { getEmployees, getDepartments, Employee, Department } from '@/lib/hrApi';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  Calendar, CheckCircle, Clock, Trash2, X, User, ArrowLeft, 
  BarChart2, CheckSquare, Users, Edit3, Save, Info, AlertTriangle, 
  Tag, Percent, Play, FileText, ChevronRight, Plus, LayoutGrid, Search,
  RotateCcw, MessageSquare, Send, Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_COLUMNS = ["To Do", "In Progress", "Review", "Done"];

export default function ProjectWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const projectId = parseInt(resolvedParams.id);
  const router = useRouter();
  
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<Employee[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'board' | 'list' | 'members' | 'overview'>('board');
  
  // Current logged in user info
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);

  const todayStr = (() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  })();

  // Filters for Task List tab
  const [listSearch, setListSearch] = useState('');
  const [listStatus, setListStatus] = useState('All');
  const [listPriority, setListPriority] = useState('All');
  const [listAssignee, setListAssignee] = useState('All');

  // Edit Project Mode
  const [editProjectMode, setEditProjectMode] = useState(false);
  const [editedProject, setEditedProject] = useState<Partial<Project>>({});

  // Task Drawer State
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showTaskDrawer, setShowTaskDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  
  // Task Drawer Form values
  const [taskForm, setTaskForm] = useState({
    id: 0,
    title: '',
    description: '',
    assigned_to: '',
    priority: 'Medium',
    status: 'To Do',
    due_date: '',
    estimated_hours: '',
    actual_hours: '',
    completion_note: '',
    order_index: '0'
  });

  // Task communication states
  const [hrMessage, setHrMessage] = useState('');
  const [hodMessage, setHodMessage] = useState('');
  const [sendingHR, setSendingHR] = useState(false);
  const [sendingHOD, setSendingHOD] = useState(false);

  useEffect(() => {
    setUserRole(localStorage.getItem('role'));
    setUserEmail(localStorage.getItem('email'));
    loadProjectData();
  }, [projectId]);

  const loadProjectData = async () => {
    setLoading(true);
    try {
      const proj = await projectApi.getProject(projectId);
      setProject(proj);
      setEditedProject(proj);

      const tList = await projectApi.getTasks(projectId);
      setTasks(tList || []);

      const mList = await projectApi.getProjectMembers(projectId);
      setMembers(mList || []);

      const emps = await getEmployees();
      setEmployees(emps || []);

      const depts = await getDepartments();
      setDepartments(depts || []);

      // Find current employee profile matching the logged in user email
      const email = localStorage.getItem('email');
      if (email && emps) {
        const found = emps.find(e => e.user?.email === email);
        if (found) setCurrentEmployee(found);
      }
    } catch (error) {
      console.error('Failed to load project workspace data', error);
    } finally {
      setLoading(false);
    }
  };

  const reloadTasksAndMembers = async () => {
    try {
      const tList = await projectApi.getTasks(projectId);
      setTasks(tList || []);
      const mList = await projectApi.getProjectMembers(projectId);
      setMembers(mList || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editedProject.deadline && editedProject.deadline !== project?.deadline && editedProject.deadline < todayStr) {
      alert("Deadline cannot be in the past");
      return;
    }
    try {
      const payload = {
        ...editedProject,
        manager_id: editedProject.manager_id ? parseInt(String(editedProject.manager_id)) : null,
        department_id: editedProject.department_id ? parseInt(String(editedProject.department_id)) : null,
        progress_percent: editedProject.progress_percent !== undefined ? Number(editedProject.progress_percent) : 0
      };
      const updated = await projectApi.updateProject(projectId, payload);
      setProject(updated);
      setEditProjectMode(false);
      loadProjectData();
    } catch (error) {
      console.error('Failed to update project', error);
    }
  };

  const handleArchiveProject = async () => {
    if (!confirm('Are you sure you want to archive this project? It will be soft-deleted.')) return;
    try {
      await projectApi.deleteProject(projectId);
      router.push('/projects');
    } catch (error) {
      console.error('Failed to archive project', error);
    }
  };

  // Check role authorization details
  const isSuperAdmin = userRole?.toLowerCase() === 'superadmin';
  const isAdmin = userRole?.toLowerCase() === 'admin' || isSuperAdmin;
  const isProjectManager = project && currentEmployee && project.manager_id === currentEmployee.id;
  const isFullTaskPrivilege = isAdmin || isProjectManager;

  // Open drawer for creating task
  const openCreateTaskDrawer = (initialStatus: string = 'To Do') => {
    setDrawerMode('create');
    setHrMessage('');
    setHodMessage('');
    setTaskForm({
      id: 0,
      title: '',
      description: '',
      assigned_to: '',
      priority: 'Medium',
      status: initialStatus,
      due_date: '',
      estimated_hours: '',
      actual_hours: '',
      completion_note: '',
      order_index: '0'
    });
    setSelectedTask(null);
    setShowTaskDrawer(true);
  };

  // Open drawer for editing task
  const openEditTaskDrawer = (task: Task) => {
    setDrawerMode('edit');
    setSelectedTask(task);
    setHrMessage('');
    setHodMessage('');
    setTaskForm({
      id: task.id,
      title: task.title || '',
      description: task.description || '',
      assigned_to: task.assigned_to ? String(task.assigned_to) : '',
      priority: task.priority || 'Medium',
      status: task.status || 'To Do',
      due_date: task.due_date ? String(task.due_date) : '',
      estimated_hours: task.estimated_hours !== undefined && task.estimated_hours !== null ? String(task.estimated_hours) : '',
      actual_hours: task.actual_hours !== undefined && task.actual_hours !== null ? String(task.actual_hours) : '',
      completion_note: task.completion_note || '',
      order_index: task.order_index !== undefined && task.order_index !== null ? String(task.order_index) : '0'
    });
    setShowTaskDrawer(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskForm.assigned_to) {
      alert("Assignee is required");
      return;
    }
    if (!taskForm.due_date) {
      alert("Timeline Horizon (due date) is required");
      return;
    }
    const originalTask = tasks.find(t => t.id === taskForm.id);
    const originalDueDate = originalTask?.due_date;
    if (taskForm.due_date && taskForm.due_date !== originalDueDate && taskForm.due_date < todayStr) {
      alert("Due date cannot be in the past");
      return;
    }
    try {
      const payload: any = {
        title: taskForm.title,
        description: taskForm.description || null,
        assigned_to: taskForm.assigned_to ? parseInt(taskForm.assigned_to) : null,
        priority: taskForm.priority,
        status: taskForm.status,
        due_date: taskForm.due_date || null,
        estimated_hours: taskForm.estimated_hours ? parseFloat(taskForm.estimated_hours) : null,
        actual_hours: taskForm.actual_hours ? parseFloat(taskForm.actual_hours) : null,
        completion_note: taskForm.completion_note || null,
        order_index: parseInt(taskForm.order_index) || 0
      };

      if (drawerMode === 'create') {
        payload.project_id = projectId;
        await projectApi.createTask(projectId, payload);
      } else {
        // If employee role, filter out full updates and only keep employee-allowed fields
        const isUserAssignee = currentEmployee && selectedTask && selectedTask.assigned_to === currentEmployee.id;
        if (!isFullTaskPrivilege && isUserAssignee) {
          // Strictly limit keys
          const empPayload = {
            status: payload.status,
            actual_hours: payload.actual_hours,
            completion_note: payload.completion_note
          };
          await projectApi.updateTask(taskForm.id, empPayload);
        } else {
          await projectApi.updateTask(taskForm.id, payload);
        }
      }
      setShowTaskDrawer(false);
      reloadTasksAndMembers();
    } catch (error) {
      console.error('Failed to save task', error);
      alert(error instanceof Error ? error.message : 'Failed to save task parameters');
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await projectApi.deleteTask(taskId);
      setShowTaskDrawer(false);
      reloadTasksAndMembers();
    } catch (error) {
      console.error('Failed to delete task', error);
    }
  };

  const handleSendHRReport = async () => {
    if (!hrMessage.trim()) {
      alert("Please enter a report message for HR");
      return;
    }
    setSendingHR(true);
    try {
      const response = await fetch(`/api/projects/tasks/${taskForm.id}/hr-report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          content: hrMessage,
          status: taskForm.status,
          actual_hours: taskForm.actual_hours ? parseFloat(taskForm.actual_hours) : null,
          completion_note: taskForm.completion_note || null
        })
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || "Failed to report to HR");
      }
      alert("Report successfully sent to HR");
      setHrMessage('');
      reloadTasksAndMembers();
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Error sending HR report");
    } finally {
      setSendingHR(false);
    }
  };

  const handleSendHODEnquiry = async () => {
    if (!hodMessage.trim()) {
      alert("Please enter an enquiry message for HOD");
      return;
    }
    setSendingHOD(true);
    try {
      const response = await fetch(`/api/projects/tasks/${taskForm.id}/hod-enquiry`, {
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
      reloadTasksAndMembers();
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Error sending HOD enquiry");
    } finally {
      setSendingHOD(false);
    }
  };

  // Quick move status inside board columns
  const handleQuickMoveStatus = async (task: Task, newStatus: string) => {
    try {
      // Check if employee has permission or is assignee
      const isUserAssignee = currentEmployee && task.assigned_to === currentEmployee.id;
      if (!isFullTaskPrivilege && !isUserAssignee) {
        alert('You are not authorized to update tasks in this project.');
        return;
      }
      await projectApi.updateTask(task.id, { status: newStatus });
      reloadTasksAndMembers();
    } catch (error) {
      console.error('Failed to quick move status', error);
    }
  };

  // Task filters application
  const filteredTasks = tasks.filter(t => {
    const matchesSearch = t.title.toLowerCase().includes(listSearch.toLowerCase()) || 
                          (t.description && t.description.toLowerCase().includes(listSearch.toLowerCase()));
    const matchesStatus = listStatus === 'All' || t.status === listStatus;
    const matchesPriority = listPriority === 'All' || t.priority.toLowerCase() === listPriority.toLowerCase();
    const matchesAssignee = listAssignee === 'All' || String(t.assigned_to) === listAssignee;
    return matchesSearch && matchesStatus && matchesPriority && matchesAssignee;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020203] text-white flex flex-col items-center justify-center opacity-40">
        <div className="w-12 h-12 border-2 border-white border-t-transparent rounded-full animate-spin mb-4" />
        <span className="text-[10px] font-black uppercase tracking-widest">Resolving Workspace Node...</span>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-[#020203] text-white flex flex-col items-center justify-center p-8">
        <AlertTriangle className="w-12 h-12 text-red-500 mb-4" />
        <h2 className="text-2xl font-black uppercase mb-2">Project Node Off-Grid</h2>
        <p className="text-zinc-500 text-xs mb-8">The requested initiative is either archived or unavailable in this cluster.</p>
        <Link href="/projects" className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-white/10">
          Back to Cluster
        </Link>
      </div>
    );
  }

  // Statistics for Overview tab chart
  const todoCount = tasks.filter(t => t.status === 'To Do').length;
  const inProgressCount = tasks.filter(t => t.status === 'In Progress').length;
  const reviewCount = tasks.filter(t => t.status === 'Review').length;
  const doneCount = tasks.filter(t => t.status === 'Done').length;
  const totalTasksCount = tasks.length;
  const percentCompleted = totalTasksCount > 0 ? Math.round((doneCount / totalTasksCount) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#020203] text-white flex flex-col relative overflow-x-hidden">
      
      {/* Upper navigation header */}
      <div className="border-b border-white/5 bg-[#08080c] px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/projects" className="p-2.5 bg-white/5 border border-white/5 rounded-xl text-zinc-400 hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-black uppercase tracking-tight">{project.name}</h1>
              <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${
                project.status === 'Active' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : 'bg-zinc-800 text-zinc-500 border-white/5'
              }`}>
                {project.status}
              </span>
            </div>
            <p className="text-[10px] text-zinc-500 mt-0.5">Manager: {project.manager?.name || 'Unassigned'} • Progress: {project.progress_percent || 0}%</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isFullTaskPrivilege && (
            <button
              onClick={() => openCreateTaskDrawer()}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/15"
            >
              <Plus className="w-3.5 h-3.5" /> Deploy Task
            </button>
          )}
        </div>
      </div>

      {/* Tabs list navigation */}
      <div className="bg-[#050508] border-b border-white/5 px-8 flex justify-between items-center h-14">
        <div className="flex gap-2">
          {[
            { id: 'board', label: 'Kanban Board', icon: LayoutGrid },
            { id: 'list', label: 'Task List', icon: CheckSquare },
            { id: 'members', label: 'Project Members', icon: Users },
            { id: 'overview', label: 'Overview & Settings', icon: FileText },
          ].map(tab => {
            const ActiveIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`h-14 px-5 flex items-center gap-2 text-xs font-bold tracking-tight border-b-2 transition-all cursor-pointer ${
                  isActive 
                    ? 'border-indigo-500 text-indigo-400 bg-indigo-500/[0.02]' 
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <ActiveIcon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="text-[10px] text-zinc-600 uppercase font-black tracking-widest hidden md:block">
          Task Synchronization Active
        </div>
      </div>

      {/* Main Container Workspace */}
      <div className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-[1400px] mx-auto h-full">

          {/* ──── TAB 1: KANBAN BOARD ──── */}
          {activeTab === 'board' && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
              {STATUS_COLUMNS.map(col => {
                const columnTasks = tasks.filter(t => t.status === col);
                const colTitleColors: Record<string, string> = {
                  "To Do": "text-zinc-500",
                  "In Progress": "text-indigo-400",
                  "Review": "text-yellow-400",
                  "Done": "text-emerald-400"
                };
                return (
                  <div key={col} className="bg-white/[0.01] border border-white/5 rounded-2xl p-5 flex flex-col min-h-[500px]">
                    <div className="flex justify-between items-center mb-5 pb-3 border-b border-white/5">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${
                          col === 'To Do' ? 'bg-zinc-500' :
                          col === 'In Progress' ? 'bg-indigo-500' :
                          col === 'Review' ? 'bg-yellow-500' : 'bg-emerald-500'
                        }`} />
                        <h3 className={`text-xs font-black uppercase tracking-wider ${colTitleColors[col]}`}>
                          {col}
                        </h3>
                      </div>
                      <span className="bg-white/5 text-[9px] font-black text-zinc-500 px-2 py-0.5 rounded-full border border-white/5">
                        {columnTasks.length}
                      </span>
                    </div>

                    <div className="flex flex-col gap-4">
                      {columnTasks.map(task => {
                        const prioColors: Record<string, string> = {
                          Critical: "bg-red-500/10 text-red-400 border-red-500/20",
                          High: "bg-amber-500/10 text-amber-400 border-amber-500/20",
                          Medium: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
                          Low: "bg-zinc-800 text-zinc-500 border-white/5"
                        };

                        const isOverdue = task.is_overdue;

                        return (
                          <div 
                            key={task.id}
                            onClick={() => openEditTaskDrawer(task)}
                            className="bg-[#09090c] border border-white/5 hover:border-indigo-500/20 rounded-xl p-5 cursor-pointer hover:shadow-xl transition-all group flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex justify-between items-start mb-3 gap-2">
                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${prioColors[task.priority] || prioColors['Medium']}`}>
                                  {task.priority}
                                </span>
                                
                                {task.due_date && (
                                  <span className={`text-[8px] font-bold flex items-center gap-1 ${isOverdue ? 'text-red-400' : 'text-zinc-600'}`}>
                                    <Clock className="w-2.5 h-2.5" />
                                    {isOverdue ? 'Overdue' : new Date(task.due_date).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}
                                  </span>
                                )}
                              </div>
                              <h4 className="text-sm font-semibold tracking-tight text-white group-hover:text-indigo-400 transition-colors mb-2 uppercase line-clamp-2">
                                {task.title}
                              </h4>
                              {task.description && (
                                <p className="text-[11px] text-zinc-500 line-clamp-2 mb-4">
                                  {task.description}
                                </p>
                              )}
                            </div>

                            <div className="pt-3 border-t border-white/5 flex justify-between items-center">
                              {/* Assignee */}
                              <div className="flex items-center gap-1.5 min-w-0">
                                <div className="w-5 h-5 bg-white/5 border border-white/10 rounded-full flex items-center justify-center flex-shrink-0">
                                  {task.assignee?.profile_picture ? (
                                    <img src={task.assignee.profile_picture} alt="" className="w-full h-full rounded-full object-cover" />
                                  ) : (
                                    <User className="w-2.5 h-2.5 text-zinc-500" />
                                  )}
                                </div>
                                <span className="text-[9px] text-zinc-400 truncate font-semibold">
                                  {task.assignee?.name || 'Unassigned'}
                                </span>
                              </div>

                              {/* Time values */}
                              {(task.estimated_hours || task.actual_hours) && (
                                <span className="text-[8px] font-bold text-zinc-600 uppercase">
                                  {task.actual_hours || 0}/{task.estimated_hours || 0} hrs
                                </span>
                              )}
                            </div>

                             {/* Actions / Quick Move */}
                             <div className="mt-3 pt-3 border-t border-white/5" onClick={(e) => e.stopPropagation()}>
                               {isFullTaskPrivilege ? (
                                 <div className="flex justify-between items-center">
                                   <span className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">Quick Move</span>
                                   <select
                                     value={task.status}
                                     onChange={(e) => handleQuickMoveStatus(task, e.target.value)}
                                     className="bg-[#050508] border border-white/5 text-[9px] font-semibold text-zinc-400 rounded-md px-1.5 py-0.5 cursor-pointer focus:outline-none"
                                   >
                                     {STATUS_COLUMNS.map(sc => (
                                       <option key={sc} value={sc}>{sc}</option>
                                     ))}
                                   </select>
                                 </div>
                               ) : (currentEmployee && task.assigned_to === currentEmployee.id) ? (
                                 <div className="space-y-1.5">
                                   <span className="text-[8px] font-black text-indigo-400 uppercase tracking-widest block mb-1">Operational Action</span>
                                   {task.status === 'To Do' && (
                                     <button
                                       onClick={() => handleQuickMoveStatus(task, 'In Progress')}
                                       className="w-full py-1.5 bg-indigo-600/10 border border-indigo-500/20 hover:bg-indigo-600 text-indigo-400 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                                     >
                                       <Play className="w-3 h-3" /> Start Task
                                     </button>
                                   )}
                                   {task.status === 'In Progress' && (
                                     <div className="flex gap-2">
                                       <button
                                         onClick={() => handleQuickMoveStatus(task, 'Review')}
                                         className="flex-1 py-1.5 bg-yellow-500/10 border border-yellow-500/20 hover:bg-yellow-500 text-yellow-400 hover:text-black font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                                       >
                                         Submit Review
                                       </button>
                                       <button
                                         onClick={() => handleQuickMoveStatus(task, 'Done')}
                                         className="py-1.5 px-2 bg-emerald-600/10 border border-emerald-500/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-lg transition-all cursor-pointer flex items-center justify-center"
                                         title="Mark Done"
                                       >
                                         <Check className="w-3.5 h-3.5" />
                                       </button>
                                     </div>
                                   )}
                                   {task.status === 'Review' && (
                                     <div className="flex gap-2">
                                       <button
                                         onClick={() => handleQuickMoveStatus(task, 'In Progress')}
                                         className="flex-1 py-1.5 bg-white/5 border border-white/5 hover:border-zinc-500 text-zinc-400 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                                       >
                                         <RotateCcw className="w-3 h-3" /> Replay Task
                                       </button>
                                       <button
                                         onClick={() => handleQuickMoveStatus(task, 'Done')}
                                         className="py-1.5 px-2 bg-emerald-600/10 border border-emerald-500/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-lg transition-all cursor-pointer flex items-center justify-center"
                                         title="Mark Done"
                                       >
                                         <Check className="w-3.5 h-3.5" />
                                       </button>
                                     </div>
                                   )}
                                   {task.status === 'Done' && (
                                     <button
                                       onClick={() => handleQuickMoveStatus(task, 'In Progress')}
                                       className="w-full py-1.5 bg-indigo-600/10 border border-indigo-500/20 hover:bg-indigo-600 text-indigo-400 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                                     >
                                       <RotateCcw className="w-3.5 h-3.5" /> Replay Task
                                     </button>
                                   )}
                                 </div>
                               ) : null}
                             </div>
                          </div>
                        );
                      })}

                      {isFullTaskPrivilege && (
                        <button
                          onClick={() => openCreateTaskDrawer(col)}
                          className="py-3 border border-dashed border-white/5 hover:border-indigo-500/20 rounded-xl text-[10px] text-zinc-500 hover:text-indigo-400 transition-colors uppercase font-bold flex items-center justify-center gap-2 cursor-pointer bg-white/[0.005]"
                        >
                          <Plus className="w-3.5 h-3.5" /> Deploy task
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ──── TAB 2: TASK LIST TABLE ──── */}
          {activeTab === 'list' && (
            <div className="bg-[#060608] border border-white/5 rounded-2xl p-6">
              
              {/* List Filters */}
              <div className="flex flex-col md:flex-row gap-4 justify-between mb-6">
                <div className="relative w-full md:w-72">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    placeholder="Filter list by title, details..."
                    className="w-full h-10 bg-white/[0.02] border border-white/5 rounded-lg pl-9 pr-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 transition-all"
                  />
                </div>
                
                <div className="flex flex-wrap gap-3">
                  <select
                    value={listStatus}
                    onChange={(e) => setListStatus(e.target.value)}
                    className="h-10 bg-[#0f111a] border border-white/5 text-xs rounded-lg px-3 cursor-pointer focus:outline-none"
                  >
                    <option value="All">All Statuses</option>
                    {STATUS_COLUMNS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>

                  <select
                    value={listPriority}
                    onChange={(e) => setListPriority(e.target.value)}
                    className="h-10 bg-[#0f111a] border border-white/5 text-xs rounded-lg px-3 cursor-pointer focus:outline-none"
                  >
                    <option value="All">All Priorities</option>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>

                  <select
                    value={listAssignee}
                    onChange={(e) => setListAssignee(e.target.value)}
                    className="h-10 bg-[#0f111a] border border-white/5 text-xs rounded-lg px-3 cursor-pointer focus:outline-none w-44"
                  >
                    <option value="All">All Assignees</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name || emp.employee_code} ({emp.designation || emp.role || emp.user?.role || 'Employee'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 text-[9px] uppercase tracking-wider font-black text-zinc-500">
                      <th className="py-4 px-4">Task Name</th>
                      <th className="py-4 px-4">Priority</th>
                      <th className="py-4 px-4">Status</th>
                      <th className="py-4 px-4">Assignee</th>
                      <th className="py-4 px-4">Due Date</th>
                      <th className="py-4 px-4">Est. Hours</th>
                      <th className="py-4 px-4">Act. Hours</th>
                      <th className="py-4 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.02]">
                    {filteredTasks.map(t => {
                      const prioBadge: Record<string, string> = {
                        Critical: "bg-red-500/10 text-red-400 border-red-500/25",
                        High: "bg-amber-500/10 text-amber-400 border-amber-500/25",
                        Medium: "bg-indigo-500/10 text-indigo-400 border-indigo-500/25",
                        Low: "bg-zinc-800 text-zinc-500 border-white/5"
                      };
                      const statusBadge: Record<string, string> = {
                        "To Do": "bg-zinc-800 text-zinc-400 border-white/5",
                        "In Progress": "bg-indigo-500/10 text-indigo-400 border-indigo-500/25",
                        "Review": "bg-yellow-500/10 text-yellow-400 border-yellow-500/25",
                        "Done": "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                      };
                      return (
                        <tr 
                          key={t.id}
                          onClick={() => openEditTaskDrawer(t)}
                          className="hover:bg-white/[0.01] cursor-pointer text-xs transition-colors"
                        >
                          <td className="py-4 px-4 font-semibold text-white uppercase tracking-tight max-w-xs truncate">{t.title}</td>
                          <td className="py-4 px-4">
                            <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${prioBadge[t.priority] || prioBadge['Medium']}`}>
                              {t.priority}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${statusBadge[t.status] || statusBadge['To Do']}`}>
                              {t.status}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-zinc-400 font-semibold">{t.assignee?.name || 'Unassigned'}</td>
                          <td className="py-4 px-4 text-zinc-500 font-bold">
                            {t.due_date ? new Date(t.due_date).toLocaleDateString() : '—'}
                          </td>
                          <td className="py-4 px-4 text-zinc-400 font-bold">{t.estimated_hours || '—'}</td>
                          <td className="py-4 px-4 text-indigo-400 font-bold">{t.actual_hours || '—'}</td>
                          <td className="py-4 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-2">
                              {!isFullTaskPrivilege && currentEmployee && t.assigned_to === currentEmployee.id && (
                                <>
                                  {t.status === 'To Do' && (
                                    <button
                                      onClick={() => handleQuickMoveStatus(t, 'In Progress')}
                                      className="text-indigo-400 hover:text-indigo-300 p-1 hover:bg-indigo-500/10 rounded transition-colors cursor-pointer"
                                      title="Start Task"
                                    >
                                      <Play className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {t.status === 'In Progress' && (
                                    <>
                                      <button
                                        onClick={() => handleQuickMoveStatus(t, 'Review')}
                                        className="text-yellow-400 hover:text-yellow-300 p-1 hover:bg-yellow-500/10 rounded transition-colors cursor-pointer"
                                        title="Submit Review"
                                      >
                                        <Clock className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => handleQuickMoveStatus(t, 'Done')}
                                        className="text-emerald-400 hover:text-emerald-300 p-1 hover:bg-emerald-500/10 rounded transition-colors cursor-pointer"
                                        title="Mark Done"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  {t.status === 'Review' && (
                                    <>
                                      <button
                                        onClick={() => handleQuickMoveStatus(t, 'In Progress')}
                                        className="text-zinc-400 hover:text-zinc-200 p-1 hover:bg-white/5 rounded transition-colors cursor-pointer"
                                        title="Replay Task"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => handleQuickMoveStatus(t, 'Done')}
                                        className="text-emerald-400 hover:text-emerald-300 p-1 hover:bg-emerald-500/10 rounded transition-colors cursor-pointer"
                                        title="Mark Done"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  {t.status === 'Done' && (
                                    <button
                                      onClick={() => handleQuickMoveStatus(t, 'In Progress')}
                                      className="text-indigo-400 hover:text-indigo-300 p-1 hover:bg-indigo-500/10 rounded transition-colors cursor-pointer"
                                      title="Replay Task"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                              <button
                                onClick={() => openEditTaskDrawer(t)}
                                className="text-zinc-500 hover:text-white p-1 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredTasks.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-zinc-600 font-semibold uppercase tracking-wider text-[10px]">
                          No Tasks Syncs Found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ──── TAB 3: PROJECT MEMBERS GRID ──── */}
          {activeTab === 'members' && (
            <div className="space-y-8">
              
              {/* Manager Card */}
              {project.manager && (
                <div className="bg-gradient-to-r from-indigo-900/20 to-zinc-900/10 border border-indigo-500/20 rounded-2xl p-6 max-w-md">
                  <span className="text-[8px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 px-2 py-0.5 rounded uppercase font-black mb-3 inline-block">Project Director</span>
                  <div className="flex gap-4 items-center">
                    <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/20 rounded-full flex items-center justify-center flex-shrink-0 text-indigo-400 text-lg font-black">
                      {project.manager.name?.charAt(0) || 'M'}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white uppercase">{project.manager.name}</h4>
                      <p className="text-[10px] text-zinc-400 font-semibold">{project.manager.designation || 'Initiative Manager'}</p>
                      <p className="text-[9px] text-zinc-500 mt-1">{project.manager.phone || 'No communications configured'}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Members grid list */}
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500 mb-5">Workspace Contributors ({members.length})</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {members.map(member => {
                    const memberTasksCount = tasks.filter(t => t.assigned_to === member.id).length;
                    const memberTasksDone = tasks.filter(t => t.assigned_to === member.id && t.status === 'Done').length;
                    
                    return (
                      <div key={member.id} className="bg-white/[0.01] border border-white/5 rounded-2xl p-6 hover:border-zinc-500/20 transition-all">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="w-10 h-10 bg-white/5 border border-white/5 rounded-full flex items-center justify-center text-zinc-400 text-sm font-bold">
                            {member.name?.charAt(0) || 'E'}
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white uppercase truncate max-w-[150px]">{member.name}</h4>
                            <p className="text-[9px] text-zinc-500 font-bold truncate max-w-[150px]">{member.designation || 'Associate Employee'}</p>
                          </div>
                        </div>

                        <div className="border-t border-white/5 pt-3 text-[10px] flex justify-between text-zinc-500">
                          <span>Task Allocation</span>
                          <span className="font-bold text-zinc-300">{memberTasksDone}/{memberTasksCount} Completed</span>
                        </div>
                      </div>
                    );
                  })}
                  {members.length === 0 && (
                    <div className="col-span-4 bg-white/[0.005] border border-dashed border-white/5 p-12 text-center rounded-2xl text-zinc-600 font-semibold text-[10px] uppercase tracking-wider">
                      No active assignees linked to project tasks
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ──── TAB 4: OVERVIEW & SETTINGS ──── */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              
              {/* Details & Statistics */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* Visual statistics */}
                <div className="bg-white/[0.01] border border-white/5 rounded-2xl p-6 grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div className="bg-white/[0.01] border border-white/5 p-4 rounded-xl text-center">
                    <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">To Do</span>
                    <span className="text-2xl font-black">{todoCount}</span>
                  </div>
                  <div className="bg-indigo-500/[0.02] border border-indigo-500/10 p-4 rounded-xl text-center">
                    <span className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider block mb-1">In Progress</span>
                    <span className="text-2xl font-black text-indigo-400">{inProgressCount}</span>
                  </div>
                  <div className="bg-yellow-500/[0.02] border border-yellow-500/10 p-4 rounded-xl text-center">
                    <span className="text-[9px] text-yellow-400 font-bold uppercase tracking-wider block mb-1">Review</span>
                    <span className="text-2xl font-black text-yellow-400">{reviewCount}</span>
                  </div>
                  <div className="bg-emerald-500/[0.02] border border-emerald-500/10 p-4 rounded-xl text-center">
                    <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-wider block mb-1">Done</span>
                    <span className="text-2xl font-black text-emerald-400">{doneCount}</span>
                  </div>
                </div>

                {/* Progress bar info */}
                <div className="bg-white/[0.01] border border-white/5 rounded-2xl p-6">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Task Completion Metrics</h3>
                    <span className="text-xs text-indigo-400 font-black">{percentCompleted}%</span>
                  </div>
                  <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden mb-6 border border-white/5">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-700" 
                      style={{ width: `${percentCompleted}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-zinc-500 leading-relaxed font-semibold">
                    This represents the proportion of tasks inside the project hierarchy that are in 'Done' status. Adjust task statuses inside the Kanban board to shift completion sync.
                  </div>
                </div>

                {/* Project parameter view or Edit Form */}
                <div className="bg-white/[0.01] border border-white/5 rounded-2xl p-8">
                  {!editProjectMode ? (
                    <div>
                      <div className="flex justify-between items-start mb-6">
                        <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">Initiative Parameter Specs</h3>
                        {isFullTaskPrivilege && (
                          <button 
                            onClick={() => setEditProjectMode(true)}
                            className="text-[10px] font-bold text-indigo-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit Parameters
                          </button>
                        )}
                      </div>
                      
                      <div className="space-y-5 text-sm">
                        <div className="grid grid-cols-3 gap-2 py-2 border-b border-white/[0.02]">
                          <span className="text-zinc-500 font-bold uppercase text-[10px]">Title Ident</span>
                          <span className="col-span-2 font-semibold text-zinc-200 uppercase">{project.name}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 py-2 border-b border-white/[0.02]">
                          <span className="text-zinc-500 font-bold uppercase text-[10px]">Description</span>
                          <span className="col-span-2 text-zinc-400 leading-relaxed font-semibold text-xs">{project.description || 'No description provided.'}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 py-2 border-b border-white/[0.02]">
                          <span className="text-zinc-500 font-bold uppercase text-[10px]">Deadline Horizon</span>
                          <span className="col-span-2 text-zinc-300 font-bold">{project.deadline ? new Date(project.deadline).toLocaleDateString(undefined, {weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'}) : 'No timeline threshold set'}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 py-2 border-b border-white/[0.02]">
                          <span className="text-zinc-500 font-bold uppercase text-[10px]">Priority Vector</span>
                          <span className="col-span-2 text-zinc-300 font-black uppercase">{project.priority || 'medium'}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 py-2 border-b border-white/[0.02]">
                          <span className="text-zinc-500 font-bold uppercase text-[10px]">Department Link</span>
                          <span className="col-span-2 text-zinc-300 font-semibold">{project.department?.name || 'None'}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 py-2">
                          <span className="text-zinc-500 font-bold uppercase text-[10px]">Tags</span>
                          <span className="col-span-2 text-indigo-400 font-semibold">
                            {project.tags ? project.tags.split(',').map(t => `#${t.trim()}`).join(' ') : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Edit Project Form
                    <form onSubmit={handleUpdateProject} className="space-y-5">
                      <div className="flex justify-between items-center mb-4">
                        <h3 className="text-xs font-black uppercase tracking-widest text-indigo-400">Edit Project Specs</h3>
                        <button 
                          type="button" 
                          onClick={() => setEditProjectMode(false)}
                          className="text-[10px] text-zinc-500 hover:text-white uppercase font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Project Name</label>
                          <input
                            required
                            type="text"
                            value={editedProject.name || ''}
                            onChange={(e) => setEditedProject({ ...editedProject, name: e.target.value })}
                            className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50"
                          />
                        </div>
                        
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Description</label>
                          <textarea
                            value={editedProject.description || ''}
                            onChange={(e) => setEditedProject({ ...editedProject, description: e.target.value })}
                            className="w-full bg-white/[0.02] border border-white/5 rounded-lg px-4 py-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 h-20 resize-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Deadline</label>
                            <input
                              type="date"
                              min={project?.deadline && project.deadline < todayStr ? project.deadline : todayStr}
                              value={editedProject.deadline || ''}
                              onChange={(e) => setEditedProject({ ...editedProject, deadline: e.target.value })}
                              className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 [color-scheme:dark]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Status</label>
                            <select
                              value={editedProject.status || 'Active'}
                              onChange={(e) => setEditedProject({ ...editedProject, status: e.target.value })}
                              className="w-full h-11 bg-[#0f111a] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                            >
                              <option value="Active">Active</option>
                              <option value="Completed">Completed</option>
                              <option value="On Hold">On Hold</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Priority Level</label>
                            <select
                              value={editedProject.priority || 'medium'}
                              onChange={(e) => setEditedProject({ ...editedProject, priority: e.target.value })}
                              className="w-full h-11 bg-[#0f111a] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                            >
                              <option value="low">Low</option>
                              <option value="medium">Medium</option>
                              <option value="high">High</option>
                              <option value="critical">Critical</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Progress ({editedProject.progress_percent || 0}%)</label>
                            <div className="flex items-center h-11 px-2 bg-white/[0.02] border border-white/5 rounded-lg">
                              <input
                                type="range"
                                min="0"
                                max="100"
                                value={editedProject.progress_percent || 0}
                                onChange={(e) => setEditedProject({ ...editedProject, progress_percent: parseInt(e.target.value) })}
                                className="w-full accent-indigo-500 cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Project Director</label>
                            <select
                              value={editedProject.manager_id || ''}
                              onChange={(e) => setEditedProject({ ...editedProject, manager_id: e.target.value ? parseInt(e.target.value) : undefined })}
                              className="w-full h-11 bg-[#0f111a] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                            >
                              <option value="">Unassigned</option>
                              {employees.filter(emp => {
                                if (emp.id === Number(editedProject.manager_id)) return true;
                                const role = (emp.user?.role || emp.role || '').toLowerCase();
                                if (role === 'superadmin' || role === 'admin') return false;
                                if (editedProject.department_id) {
                                  return emp.department?.id === Number(editedProject.department_id);
                                }
                                return true;
                              }).map(emp => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.name || emp.employee_code} ({emp.designation || emp.role || emp.user?.role || 'Employee'})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Department</label>
                            <select
                              value={editedProject.department_id || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const parsed = val ? parseInt(val) : undefined;
                                const selectedEmp = employees.find(emp => emp.id === Number(editedProject.manager_id));
                                const newManagerId = parsed && selectedEmp && selectedEmp.department?.id !== parsed ? undefined : editedProject.manager_id;
                                setEditedProject({ ...editedProject, department_id: parsed, manager_id: newManagerId });
                              }}
                              className="w-full h-11 bg-[#0f111a] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                            >
                              <option value="">None</option>
                              {departments.map(dept => (
                                <option key={dept.id} value={dept.id}>{dept.name}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black text-zinc-500 tracking-wider">Tags (Comma split)</label>
                          <input
                            type="text"
                            value={editedProject.tags || ''}
                            onChange={(e) => setEditedProject({ ...editedProject, tags: e.target.value })}
                            className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50"
                            placeholder="ERP, Q3, Sales"
                          />
                        </div>
                      </div>

                      <div className="flex gap-4 pt-2">
                        <button
                          type="submit"
                          className="flex-1 h-11 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" /> Save Specs
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>

              {/* Danger Zone / Soft Deletion */}
              <div className="space-y-6">
                
                {/* Meta details */}
                <div className="bg-white/[0.01] border border-white/5 rounded-2xl p-6">
                  <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500 mb-4">Sync Diagnostics</h3>
                  <div className="space-y-3 text-[10px] font-semibold text-zinc-500">
                    <div className="flex justify-between">
                      <span>Sync Identifier</span>
                      <span className="text-zinc-300">NODE-PROJ-{project.id}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Deployment Date</span>
                      <span className="text-zinc-300">{new Date(project.created_at).toLocaleDateString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Registered Tasks</span>
                      <span className="text-zinc-300 font-bold">{tasks.length} tasks</span>
                    </div>
                  </div>
                </div>

                {/* Archival panel */}
                {isAdmin && (
                  <div className="bg-red-900/10 border border-red-500/20 rounded-2xl p-6">
                    <h3 className="text-xs font-black uppercase tracking-widest text-red-400 mb-2 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" /> Danger Zone
                    </h3>
                    <p className="text-[10px] text-zinc-500 mb-4 leading-relaxed font-semibold">
                      Soft-deleting the project marks it as 'archived' in the cluster database. All project details and tasks remain persistent in records but disappear from operational list filters.
                    </p>
                    <button
                      onClick={handleArchiveProject}
                      className="w-full py-3 bg-red-600/10 border border-red-500/30 hover:bg-red-600 hover:text-white text-red-400 font-black text-[10px] uppercase tracking-widest rounded-xl transition-all cursor-pointer"
                    >
                      Archive Project Node
                    </button>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>
      </div>

      {/* ──── TASK DETAIL SIDE DRAWER (Fixed sliding right overlay) ──── */}
      <AnimatePresence>
        {showTaskDrawer && (
          <>
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowTaskDrawer(false)}
              className="fixed inset-0 bg-black z-[105]"
            />

            {/* Slide drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 h-full w-full max-w-[450px] bg-[#0b0c10] border-l border-white/10 z-[110] shadow-2xl p-8 flex flex-col justify-between overflow-y-auto"
            >
              <div>
                {/* Header */}
                <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/5">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-indigo-500" />
                    <h3 className="text-sm font-black uppercase tracking-wider text-white">
                      {drawerMode === 'create' ? 'Deploy New Task' : 'Task Settings'}
                    </h3>
                  </div>
                  <button 
                    onClick={() => setShowTaskDrawer(false)}
                    className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Form */}
                <form id="task-drawer-form" onSubmit={handleSaveTask} className="space-y-4">
                  {isFullTaskPrivilege || drawerMode === 'create' ? (
                    <div className="space-y-4">
                      {/* Title */}
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Task Title</label>
                        <input
                          required
                          type="text"
                          disabled={!isFullTaskPrivilege && drawerMode === 'edit'}
                          value={taskForm.title}
                          onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                          className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 disabled:opacity-50 text-white uppercase tracking-tight"
                          placeholder="Enter title description..."
                        />
                      </div>

                      {/* Description */}
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Description Details</label>
                        <textarea
                          disabled={!isFullTaskPrivilege && drawerMode === 'edit'}
                          value={taskForm.description}
                          onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                          className="w-full bg-white/[0.02] border border-white/5 rounded-lg px-4 py-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 h-20 resize-none disabled:opacity-50 text-zinc-300"
                          placeholder="Add parameters detail..."
                        />
                      </div>

                      {/* Assignee & Priority */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Assignee</label>
                          <select
                            required
                            disabled={!isFullTaskPrivilege && drawerMode === 'edit'}
                            value={taskForm.assigned_to}
                            onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}
                            className="w-full h-11 bg-[#0b0c10] border border-white/5 rounded-lg px-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 disabled:opacity-50 cursor-pointer text-zinc-300"
                          >
                            <option value="" disabled>Select Assignee...</option>
                            {employees.map(emp => (
                              <option key={emp.id} value={emp.id}>
                                {emp.name || emp.employee_code} ({emp.designation || emp.role || emp.user?.role || 'Employee'})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Priority Vector</label>
                          <select
                            disabled={!isFullTaskPrivilege && drawerMode === 'edit'}
                            value={taskForm.priority}
                            onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                            className="w-full h-11 bg-[#0b0c10] border border-white/5 rounded-lg px-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 disabled:opacity-50 cursor-pointer text-zinc-300"
                          >
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                            <option value="Critical">Critical</option>
                          </select>
                        </div>
                      </div>

                      {/* Status & Due Date */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Sync Status</label>
                          <select
                            value={taskForm.status}
                            onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}
                            className="w-full h-11 bg-[#0b0c10] border border-white/5 rounded-lg px-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 cursor-pointer text-zinc-300"
                          >
                            {STATUS_COLUMNS.map(s => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Timeline Horizon</label>
                          <input
                            required
                            disabled={!isFullTaskPrivilege && drawerMode === 'edit'}
                            type="date"
                            min={drawerMode === 'edit' && taskForm.due_date && taskForm.due_date < todayStr ? taskForm.due_date : todayStr}
                            value={taskForm.due_date}
                            onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                            className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 disabled:opacity-50 [color-scheme:dark] text-zinc-300"
                          />
                        </div>
                      </div>

                      {/* Hours tracker */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Est. Work Hours</label>
                          <input
                            disabled={!isFullTaskPrivilege && drawerMode === 'edit'}
                            type="number"
                            step="0.5"
                            value={taskForm.estimated_hours}
                            onChange={(e) => setTaskForm({ ...taskForm, estimated_hours: e.target.value })}
                            className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 disabled:opacity-50 text-white"
                            placeholder="e.g. 12"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Actual Logged Hours</label>
                          <input
                            type="number"
                            step="0.5"
                            value={taskForm.actual_hours}
                            onChange={(e) => setTaskForm({ ...taskForm, actual_hours: e.target.value })}
                            className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 text-indigo-400"
                            placeholder="e.g. 14.5"
                          />
                        </div>
                      </div>

                      {/* Order index */}
                      {isFullTaskPrivilege && (
                        <div className="space-y-1">
                          <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Board Order (Weight Index)</label>
                          <input
                            type="number"
                            value={taskForm.order_index}
                            onChange={(e) => setTaskForm({ ...taskForm, order_index: e.target.value })}
                            className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 text-white"
                            placeholder="0"
                          />
                        </div>
                      )}

                      {/* Completion Note */}
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Sync Completion Note</label>
                        <textarea
                          value={taskForm.completion_note}
                          onChange={(e) => setTaskForm({ ...taskForm, completion_note: e.target.value })}
                          className="w-full bg-white/[0.02] border border-white/5 rounded-lg px-4 py-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 h-16 resize-none text-zinc-300"
                          placeholder="Add status details, roadblocks, or notes..."
                        />
                      </div>
                    </div>
                  ) : (
                    /* ── EMPLOYEE VIEW / READ-ONLY & EDITABLE PROGRESS MODE ── */
                    <div className="space-y-6">
                      {/* Task Info Presentation */}
                      <div className="bg-white/[0.01] border border-white/5 rounded-2xl p-6 space-y-4">
                        <div className="flex justify-between items-start gap-3">
                          <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${
                            taskForm.priority === 'Critical' ? 'bg-red-500/10 text-red-400 border-red-500/25' :
                            taskForm.priority === 'High' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                            taskForm.priority === 'Medium' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                            'bg-zinc-800 text-zinc-500 border-white/5'
                          }`}>
                            {taskForm.priority} Priority
                          </span>
                          
                          {taskForm.due_date && (
                            <span className="text-[9px] font-bold text-zinc-400 flex items-center gap-1.5 bg-white/5 px-2.5 py-1 rounded-lg border border-white/5">
                              <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                              Due {new Date(taskForm.due_date).toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: 'numeric'})}
                            </span>
                          )}
                        </div>

                        <div>
                          <span className="text-[8px] font-black uppercase tracking-wider text-zinc-500 block mb-1">Task Assignment</span>
                          <h4 className="text-base font-black uppercase tracking-tight text-white">{taskForm.title}</h4>
                        </div>

                        {taskForm.description ? (
                          <div>
                            <span className="text-[8px] font-black uppercase tracking-wider text-zinc-500 block mb-1.5">Description details</span>
                            <p className="text-xs text-zinc-400 leading-relaxed bg-white/[0.01] border border-white/5 p-4 rounded-xl font-medium whitespace-pre-wrap">
                              {taskForm.description}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-zinc-600 italic">No description provided for this task.</p>
                        )}
                        
                        {taskForm.estimated_hours && (
                          <div className="flex justify-between text-xs font-bold text-zinc-500 border-t border-white/5 pt-3">
                            <span>Estimated Work Time</span>
                            <span className="text-zinc-300">{taskForm.estimated_hours} Hours</span>
                          </div>
                        )}
                      </div>

                      {/* Work Action Area */}
                      {(currentEmployee && selectedTask && selectedTask.assigned_to === currentEmployee.id) ? (
                        <div className="space-y-6 border-t border-white/5 pt-6">
                          <h4 className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Log Progress & Updates</h4>
                          
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Current Status</label>
                              <select
                                value={taskForm.status}
                                onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}
                                className="w-full h-11 bg-[#0b0c10] border border-white/5 rounded-lg px-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 cursor-pointer text-zinc-300"
                              >
                                {STATUS_COLUMNS.map(s => (
                                  <option key={s} value={s}>{s}</option>
                                ))}
                              </select>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Logged Hours</label>
                              <input
                                type="number"
                                step="0.5"
                                value={taskForm.actual_hours}
                                onChange={(e) => setTaskForm({ ...taskForm, actual_hours: e.target.value })}
                                className="w-full h-11 bg-white/[0.02] border border-white/5 rounded-lg px-4 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 text-indigo-400"
                                placeholder="e.g. 4.5"
                              />
                            </div>
                          </div>

                          {/* Quick Segment Actions */}
                          <div className="space-y-2">
                            <span className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Quick Status Mode</span>
                            <div className="grid grid-cols-4 gap-1.5 bg-[#050508] border border-white/5 p-1 rounded-lg">
                              {STATUS_COLUMNS.map(s => {
                                const active = taskForm.status === s;
                                return (
                                  <button
                                    key={s}
                                    type="button"
                                    onClick={() => setTaskForm({ ...taskForm, status: s })}
                                    className={`py-1.5 text-[9px] font-black rounded-md transition-all cursor-pointer ${
                                      active 
                                        ? 'bg-indigo-600 text-white shadow' 
                                        : 'text-zinc-500 hover:text-zinc-300'
                                    }`}
                                  >
                                    {s}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Progress Notes & Feedback</label>
                            <textarea
                              value={taskForm.completion_note}
                              onChange={(e) => setTaskForm({ ...taskForm, completion_note: e.target.value })}
                              className="w-full bg-white/[0.02] border border-white/5 rounded-lg px-4 py-3 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 h-20 resize-none text-zinc-300"
                              placeholder="Share progress updates, roadblocks, or notes for your manager..."
                            />
                          </div>

                          {/* Communications Channel Card */}
                          <div className="bg-white/[0.01] border border-white/5 rounded-2xl p-5 space-y-4 pt-5 mt-4">
                            <h4 className="text-[10px] font-black uppercase tracking-widest text-violet-400">Department & HR Channels</h4>

                            {/* Report to HR */}
                            <div className="space-y-2">
                              <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Report / Reply to HR</label>
                              <textarea
                                value={hrMessage}
                                onChange={(e) => setHrMessage(e.target.value)}
                                className="w-full bg-[#050508] border border-white/5 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:border-violet-500/50 h-16 resize-none text-zinc-300"
                                placeholder="Submit progress update message / reply to HR..."
                              />
                              <button
                                type="button"
                                onClick={handleSendHRReport}
                                disabled={sendingHR}
                                className="w-full py-2 bg-violet-600/20 border border-violet-500/30 hover:bg-violet-600 text-violet-300 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                              >
                                <Send className="w-3 h-3" /> {sendingHR ? 'Sending...' : 'Send Report to HR & Update'}
                              </button>
                            </div>

                            {/* Enquire to HOD */}
                            <div className="space-y-2 pt-3 border-t border-white/5">
                              <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Enquire to HOD</label>
                              <textarea
                                value={hodMessage}
                                onChange={(e) => setHodMessage(e.target.value)}
                                className="w-full bg-[#050508] border border-white/5 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 h-16 resize-none text-zinc-300"
                                placeholder="Send task roadblocks or queries to department HOD..."
                              />
                              <button
                                type="button"
                                onClick={handleSendHODEnquiry}
                                disabled={sendingHOD}
                                className="w-full py-2 bg-indigo-600/20 border border-indigo-500/30 hover:bg-indigo-600 text-indigo-300 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                              >
                                <MessageSquare className="w-3.5 h-3.5" /> {sendingHOD ? 'Sending...' : 'Send Enquiry to HOD'}
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4 border-t border-white/5 pt-6">
                          <div className="p-4 bg-white/[0.01] border border-white/5 rounded-xl space-y-3">
                            <div className="flex justify-between text-xs font-bold">
                              <span className="text-zinc-500">Status</span>
                              <span className="text-indigo-400">{taskForm.status}</span>
                            </div>
                            {taskForm.actual_hours && (
                              <div className="flex justify-between text-xs font-bold">
                                <span className="text-zinc-500">Logged Hours</span>
                                <span className="text-zinc-300">{taskForm.actual_hours} Hours</span>
                              </div>
                            )}
                            {taskForm.completion_note && (
                              <div className="space-y-1">
                                <span className="text-[9px] font-black uppercase text-zinc-500">Progress Notes</span>
                                <p className="text-xs text-zinc-400 whitespace-pre-wrap bg-[#050508] p-3 rounded-lg border border-white/5">
                                  {taskForm.completion_note}
                                </p>
                              </div>
                            )}
                          </div>
                          
                          {/* Enquire to HOD (For non-assigned employees viewing task) */}
                          {currentEmployee && (
                            <div className="bg-white/[0.01] border border-white/5 rounded-2xl p-5 space-y-3 mt-4">
                              <h4 className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Department Channel</h4>
                              <div className="space-y-2">
                                <label className="text-[9px] uppercase font-black tracking-wider text-zinc-500 block">Enquire to HOD</label>
                                <textarea
                                  value={hodMessage}
                                  onChange={(e) => setHodMessage(e.target.value)}
                                  className="w-full bg-[#050508] border border-white/5 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500/50 h-16 resize-none text-zinc-300"
                                  placeholder="Ask HOD any question or enquiry related to this task..."
                                />
                                <button
                                  type="button"
                                  onClick={handleSendHODEnquiry}
                                  disabled={sendingHOD}
                                  className="w-full py-2 bg-indigo-600/20 border border-indigo-500/30 hover:bg-indigo-600 text-indigo-300 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" /> {sendingHOD ? 'Sending...' : 'Send Enquiry to HOD'}
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-lg flex items-start gap-2 text-[10px] text-zinc-500">
                            <Info className="w-4 h-4 text-zinc-400 flex-shrink-0" />
                            <span>Viewing task details. Only the assignee or managers can modify progress parameters.</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </form>
              </div>

              {/* Drawer actions footer */}
              <div className="pt-4 border-t border-white/5 space-y-3">
                {(isFullTaskPrivilege || (drawerMode === 'edit' && currentEmployee && selectedTask && selectedTask.assigned_to === currentEmployee.id)) && (
                  <button
                    type="submit"
                    form="task-drawer-form"
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-lg shadow-indigo-600/15"
                  >
                    {isFullTaskPrivilege || drawerMode === 'create' ? 'Save Task Parameters' : 'Submit Progress Update'}
                  </button>
                )}
                
                {drawerMode === 'edit' && isFullTaskPrivilege && (
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(taskForm.id)}
                    className="w-full py-3 bg-red-600/10 hover:bg-red-600 text-red-400 hover:text-white font-bold text-xs uppercase tracking-wider rounded-xl border border-red-500/20 transition-all cursor-pointer"
                  >
                    Delete Task
                  </button>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </div>
  );
}
