"use client";

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import OnboardingWizard from '@/components/OnboardingWizard';
import api from '@/lib/api';
import LogoutButton from "@/components/LogoutButton";
import EmployeeDashboard from '@/components/EmployeeDashboard';
import { commApi } from '@/lib/commApi';
import { Circle, Send, MessageSquare, Hash } from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: string;
  desc: string;
  permission?: string;
  moduleId?: string;
  isHodOnly?: boolean;
}

const ALL_MODULES: NavItem[] = [
  // HR Module
  { href: '/hr/employees', label: 'Employees', icon: '👥', desc: 'Staff management', permission: 'hr.view_employees', moduleId: 'hr' },
  { href: '/hr/attendance', label: 'Attendance', icon: '📋', desc: 'Time tracking', permission: 'hr.manage_attendance', moduleId: 'hr' },
  { href: '/hr/leaves', label: 'Leaves', icon: '📅', desc: 'Leave requests', permission: 'hr.manage_leaves', moduleId: 'hr' },
  
  // Finance Module
  { href: '/finance/payroll', label: 'Payroll', icon: '💰', desc: 'Salary & Payouts', permission: 'finance.view_payroll', moduleId: 'finance' },
  { href: '/finance/expenses', label: 'Expenses', icon: '💸', desc: 'Spend tracking', permission: 'finance.manage_expenses', moduleId: 'finance' },
  { href: '/finance/budget', label: 'Budget', icon: '🎯', desc: 'Budget boundaries', permission: 'finance.manage_expenses', moduleId: 'finance' },
  { href: '/reports', label: 'Reports & Analytics', icon: '📊', desc: 'Business insights', permission: 'finance.view_reports', moduleId: 'finance' },
  { href: '/ai', label: 'AI Insights', icon: '🧠', desc: 'Predictive analytics & forecasting', permission: 'self.view_profile', moduleId: 'ai' },
  
  // Inventory & Operations
  { href: '/inventory', label: 'Inventory', icon: '📦', desc: 'Stock & Products', permission: 'inventory.manage_stock', moduleId: 'inventory' },
  { href: '/sales', label: 'Sales & Orders', icon: '🛒', desc: 'Order management', permission: 'inventory.manage_orders', moduleId: 'sales' },
  
  // Projects & Collaboration
  { href: '/projects', label: 'Projects', icon: '🚀', desc: 'Task management', permission: 'projects.manage_projects', moduleId: 'projects' },
  { href: '/documents', label: 'Document Vault', icon: '📁', desc: 'Company files', permission: 'self.view_profile', moduleId: 'documents' }, 
  { href: '/communication/announcements', label: 'Notice Board', icon: '📢', desc: 'Company notices and updates', permission: 'self.view_profile', moduleId: 'communication' },
  { href: '/communication/chat', label: 'Chat Room', icon: '💬', desc: 'Real-time messaging & chat channels', permission: 'self.view_profile', moduleId: 'communication' },

  // Education Sub-Modules
  { href: '/student-management?tab=students', label: 'Student Management', icon: '🎓', desc: 'Student profile & directory', moduleId: 'student_management' },
  { href: '/student-management?tab=attendance', label: 'Student Attendance', icon: '📋', desc: 'Mark and review attendance', moduleId: 'student_management' },
  { href: '/student-management?tab=exams', label: 'Exams & Results', icon: '📄', desc: 'Schedule exams & record marks', moduleId: 'exam_management' },
  { href: '/student-management?tab=fees', label: 'Fee Collection', icon: '💳', desc: 'Manage invoices & payments', moduleId: 'fee_management' },
  { href: '/student-management?tab=timetable', label: 'Timetable', icon: '📅', desc: 'Class and semester schedules', moduleId: 'timetable' },
  { href: '/education/college/departments', label: 'College Departments', icon: '🏛️', desc: 'Manage departments, batches & semesters', moduleId: 'education', isHodOnly: true },
  { href: '/education/college/faculty', label: 'Faculty Assignments', icon: '👨‍🏫', desc: 'Assign faculty to college subjects', moduleId: 'education', isHodOnly: true },
  { href: '/healthcare/patients', label: 'Patients', icon: '🏥', desc: 'Patient records', moduleId: 'healthcare' },
  { href: '/manufacturing/production', label: 'Production', icon: '🏭', desc: 'Manufacturing line', moduleId: 'manufacturing' },

  // SuperAdmin Only
  { href: '/admin/companies', label: 'Companies & Requests', icon: '🏢', desc: 'Manage Tenants', permission: 'platform.admin' },
  { href: '/admin/subscriptions', label: 'Subscriptions & Billing', icon: '💳', desc: 'Manage Plans', permission: 'platform.admin' },
  { href: '/admin/subscriptions?tab=modules', label: 'Module Settings', icon: '⚙️', desc: 'Configure global module plans', permission: 'platform.admin' },
  
  // Settings (Admins only)
  { href: '/dashboard/admin/settings', label: 'System Settings', icon: '⚙️', desc: 'Manage modules & configuration', permission: 'system.manage_settings' },

  // Employee Self-Service
  { href: '/dashboard/employee/leaves', label: 'My Leaves', icon: '🗓️', desc: 'Apply & track leaves', permission: 'self.view_profile' },
  { href: '/dashboard/employee/profile', label: 'My Profile', icon: '👤', desc: 'Personal information', permission: 'self.view_profile' },
  { href: '/dashboard/employee/notifications', label: 'My Notifications', icon: '🔔', desc: 'Alerts and updates', permission: 'self.view_profile' },
];


function QuickChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [rooms, setRooms] = useState<any[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [wsStatus, setWsStatus] = useState<"connected" | "connecting" | "disconnected">("disconnected");
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  
  const socketRef = useRef<WebSocket | null>(null);
  const messageEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const storedId = localStorage.getItem("userId");
    if (storedId) setCurrentUserId(parseInt(storedId, 10));
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    try {
      const data = await commApi.getRooms();
      setRooms(data);
      if (data.length > 0 && activeRoomId === null) {
        setActiveRoomId(data[0].id);
      }
    } catch (err) {
      console.error("QuickChat: Failed to fetch rooms", err);
    }
  };

  useEffect(() => {
    if (activeRoomId === null) return;
    if (socketRef.current) {
      socketRef.current.close();
    }
    setWsStatus("connecting");
    setMessages([]);
    loadMessages(activeRoomId);

    const token = localStorage.getItem("token") || "";
    const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
    const wsBase = apiBase.replace(/^http/, 'ws');
    const ws = new WebSocket(`${wsBase}/ws/chat/${activeRoomId}?token=${encodeURIComponent(token)}`);
    socketRef.current = ws;

    ws.onopen = () => {
      setWsStatus("connected");
      setRooms((prev: any) => prev.map((r: any) => r.id === activeRoomId ? { ...r, unread_count: 0 } : r));
    };

    ws.onmessage = (event: any) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.room_id === activeRoomId) {
          setMessages((prev: any) => {
            if (prev.some((m: any) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
        }
      } catch (err) {
        console.error(err);
      }
    };

    ws.onerror = () => setWsStatus("disconnected");
    ws.onclose = () => setWsStatus("disconnected");

    return () => ws.close();
  }, [activeRoomId]);

  const loadMessages = async (roomId: number) => {
    try {
      const res = await commApi.getRoomMessages(roomId);
      if (res && res.messages) {
        setMessages(res.messages);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || activeRoomId === null || !socketRef.current) return;
    if (socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ content: newMessage.trim() }));
      setNewMessage("");
    }
  };

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const activeRoom = rooms.find((r: any) => r.id === activeRoomId) || null;

  return (
    <>
      {isOpen && (
        <div style={{
          position: "fixed",
          bottom: 96,
          right: 24,
          width: 360,
          height: 500,
          background: "#18181b",
          border: "1px solid #27272a",
          borderRadius: 24,
          padding: 20,
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.5)",
          zIndex: 9999,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, borderBottom: "1px solid #27272a", paddingBottom: 10 }}>
            <h3 style={{ fontSize: 14, fontWeight: 800, color: "#fff", display: "flex", alignItems: "center", gap: 6, margin: 0 }}>
              <span>💬</span> Quick Chat
            </h3>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {activeRoom && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10 }}>
                  <span style={{ color: "#818cf8", fontWeight: 700 }}>
                    {activeRoom.room_type === "channel" ? `#${activeRoom.name}` : activeRoom.name}
                  </span>
                  <Circle size={6} fill={wsStatus === "connected" ? "#10b981" : "#ef4444"} stroke="none" />
                </div>
              )}
              <button 
                onClick={() => setIsOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#a1a1aa",
                  cursor: "pointer",
                  fontSize: 14,
                  padding: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
                title="Close"
              >
                ✕
              </button>
            </div>
          </div>

          {rooms.length === 0 ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#a1a1aa" }}>
              No active chat rooms.
            </div>
          ) : (
            <div style={{ display: "flex", flex: 1, gap: 12, overflow: "hidden" }}>
              {/* Left: Rooms list */}
              <div style={{ width: 85, borderRight: "1px solid #27272a", paddingRight: 8, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
                {rooms.map((room: any) => {
                  const active = room.id === activeRoomId;
                  return (
                    <button
                      key={room.id}
                      onClick={() => setActiveRoomId(room.id)}
                      style={{
                        padding: "8px 6px", borderRadius: 8, background: active ? "rgba(99,102,241,0.15)" : "transparent",
                        border: "none", color: active ? "#818cf8" : "#a1a1aa", cursor: "pointer", fontSize: 10,
                        textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                        display: "flex", alignItems: "center", gap: 4,
                        transition: "background 0.2s, color 0.2s"
                      }}
                      onMouseEnter={(e) => {
                        if (!active) {
                          e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                          e.currentTarget.style.color = "#d4d4d8";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!active) {
                          e.currentTarget.style.background = "transparent";
                          e.currentTarget.style.color = "#a1a1aa";
                        }
                      }}
                      title={room.name}
                    >
                      {room.room_type === "channel" ? <Hash size={10} /> : <MessageSquare size={10} />}
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{room.name.split(" ")[0]}</span>
                      {room.unread_count > 0 && <span style={{ width: 4, height: 4, borderRadius: "50%", background: "#6366f1", display: "inline-block" }} />}
                    </button>
                  );
                })}
              </div>

              {/* Right: Message Window */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingRight: 4 }}>
                  {messages.map((m: any) => {
                    const isOwn = m.sender_id === currentUserId;
                    return (
                      <div key={m.id} style={{ display: "flex", flexDirection: "column", alignSelf: isOwn ? "flex-end" : "flex-start", maxWidth: "85%" }}>
                        {!isOwn && <span style={{ fontSize: 9, color: "#a1a1aa", marginBottom: 2, paddingLeft: 4 }}>{m.sender_name}</span>}
                        <div style={{
                          background: isOwn ? "linear-gradient(to tr, #2563eb, #6366f1)" : "#27272a",
                          border: isOwn ? "none" : "1px solid rgba(255,255,255,0.05)",
                          borderRadius: 12, padding: "8px 12px", fontSize: 11, color: "#fff", wordBreak: "break-word"
                        }}>
                          {m.content}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messageEndRef} />
                </div>

                {/* Input */}
                <form onSubmit={handleSend} style={{ display: "flex", gap: 6, marginTop: 12 }}>
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e: any) => setNewMessage(e.target.value)}
                    placeholder="Message..."
                    style={{
                      flex: 1, background: "#09090b", color: "#fff",
                      border: "1px solid #3f3f46", borderRadius: 8, padding: "8px 12px",
                      fontSize: 11, outline: "none",
                      transition: "border-color 0.2s"
                    }}
                    onFocus={(e) => e.currentTarget.style.borderColor = "#6366f1"}
                    onBlur={(e) => e.currentTarget.style.borderColor = "#3f3f46"}
                  />
                  <button
                    type="submit"
                    disabled={!newMessage.trim()}
                    style={{
                      padding: "0 12px", borderRadius: 8, background: "#6366f1", border: "none",
                      color: "white", cursor: "pointer", opacity: newMessage.trim() ? 1 : 0.5,
                      transition: "background-color 0.2s"
                    }}
                    onMouseEnter={(e) => {
                      if (newMessage.trim()) e.currentTarget.style.background = "#4f46e5";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "#6366f1";
                    }}
                  >
                    <Send size={10} />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          width: 56,
          height: 56,
          borderRadius: "50%",
          background: "linear-gradient(135deg, #2563eb, #6366f1)",
          color: "#fff",
          border: "none",
          cursor: "pointer",
          boxShadow: "0 10px 25px -5px rgba(99, 102, 241, 0.4), 0 8px 10px -6px rgba(99, 102, 241, 0.4)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          transition: "transform 0.2s, background-color 0.2s",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "scale(1.08)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "scale(1)";
        }}
        title={isOpen ? "Close Quick Chat" : "Open Quick Chat"}
      >
        {isOpen ? (
          <span style={{ fontSize: 20, fontWeight: 300 }}>✕</span>
        ) : (
          <MessageSquare size={24} />
        )}
      </button>
    </>
  );
}

export default function Dashboard() {
  const [role, setRole] = useState<string | null>(null);
  const [name, setName] = useState<string>('User');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [enabledModules, setEnabledModules] = useState<string[]>([]);
  const [industry, setIndustry] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [eduProfile, setEduProfile] = useState<any>(null);
  const [eduStats, setEduStats] = useState<any>(null);
  const [isHod, setIsHod] = useState(false);
  const [quickStats, setQuickStats] = useState<any>(null);
  const [subWidgetData, setSubWidgetData] = useState<{
    status: string;
    days_remaining: number;
    total_paid_modules: number;
  } | null>(null);
  const [institutionType, setInstitutionType] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const initDashboard = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        router.push('/login');
        return;
      }

      try {
        const profileRes = await api.get('/auth/profile');
        const user = profileRes.data;
        
        setName(user.name);
        setRole(user.role);
        
        // Extract permission names
        const userPerms = user.role_obj?.permissions?.map((p: any) => p.name) || [];
        setPermissions(userPerms);
        
        localStorage.setItem('role', user.role);
        localStorage.setItem('name', user.name);
        
        const userRoleLower = user.role ? user.role.toLowerCase() : "";
        if (userRoleLower === 'superadmin') {
          router.push('/admin/companies');
          return;
        }
        if (userRoleLower === 'finance') {
          router.push('/finance/dashboard');
          return;
        }
        if (userRoleLower === 'viewer') {
          router.push('/viewer/dashboard');
          return;
        }

        let configData: any = null;
        try {
          const configRes = await api.get('/employee/dashboard/config');
          configData = configRes.data;
          setIsHod(configData?.education_role?.is_hod || false);
          setQuickStats(configData?.quick_stats || null);
        } catch (err) {
          console.error("Failed to load dashboard config", err);
        }

        if (user.company) {
          localStorage.setItem('company_name', user.company.name);
          localStorage.setItem('onboarding_completed', user.company.onboarding_completed.toString());
          const modules = configData?.enabled_modules || user.company.enabled_modules || [];
          setEnabledModules(modules);
          const indType = configData?.company?.industry_type || user.company.industry;
          setIndustry(indType);
          if (configData?.company?.institution_type) {
            setInstitutionType(configData.company.institution_type);
          }
          
          if (user.role === 'Admin' && !user.company.onboarding_completed) {
            setShowOnboarding(true);
          }

          if (user.role === 'Admin') {
            try {
              const subRes = await api.get('/subscription/status');
              setSubWidgetData({
                status: subRes.data.subscription.status,
                days_remaining: subRes.data.subscription.days_remaining,
                total_paid_modules: subRes.data.total_paid_modules
              });
            } catch (subErr) {
              console.error("Failed to load subscription status for widget", subErr);
            }
          }

          if (indType === 'Education') {
            try {
              const eduProfileRes = await api.get('/education/profile');
              setEduProfile(eduProfileRes.data);
              if (eduProfileRes.data?.institution_type) {
                setInstitutionType(eduProfileRes.data.institution_type);
              }
            } catch (eduErr) {
              console.error("Failed to load education profile", eduErr);
            }
            try {
              const statsRes = await api.get('/employee/education/dashboard-stats');
              setEduStats(statsRes.data);
            } catch (statsErr) {
              console.error("Failed to load education dashboard stats", statsErr);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load profile", err);
        // If profile fails, redirect to login
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };

    initDashboard();
  }, [router]);

  const getBadgeCount = (label: string) => {
    if (!quickStats) return 0;
    switch (label) {
      case 'Leaves':
      case 'My Leaves':
        return quickStats.pending_leaves || 0;
      case 'Expenses':
        return quickStats.pending_expenses || 0;
      case 'Projects':
        return quickStats.assigned_tasks || 0;
      case 'My Notifications':
        return quickStats.unread_notifications || 0;
      case 'Chat Room':
        return quickStats.unread_messages || 0;
      default:
        return 0;
    }
  };

  // Filter modules based on permissions AND industry modules
  const navItems = ALL_MODULES.map(item => {
    if (institutionType === 'school') {
      if (item.href === '/education/college/departments') {
        return {
          ...item,
          href: '/education/school/classes',
          label: 'School Classes',
          icon: '🏫',
          desc: 'Manage classes, subjects & sections',
        };
      }
      if (item.href === '/education/college/faculty') {
        return {
          ...item,
          href: '/education/school/teachers',
          label: 'Teacher Assignments',
          icon: '👨‍🏫',
          desc: 'Assign teachers to school subjects',
        };
      }
    }
    return item;
  }).filter(item => {
    if (role === 'SuperAdmin') return true; // SuperAdmin sees everything
    
    // Explicitly hide SuperAdmin-only features from non-SuperAdmins
    if (item.permission === 'platform.admin') return false;
    
    // Filter out My Leaves and My Notifications for Admin
    if (role === 'Admin') {
      if (item.label === 'My Leaves' || item.label === 'My Notifications') {
        return false;
      }
    }

    // Restrict AI Insights to HR and Admins only
    if (item.label === 'AI Insights') {
      const allowedRoles = ['Admin', 'SuperAdmin', 'HR'];
      if (!allowedRoles.includes(role || '')) {
        return false;
      }
    }

    // Custom check for HOD-only menu items
    if (item.isHodOnly) {
      const isAdmin = role === 'Admin';
      if (!isHod && !isAdmin) return false;
    }
    
    // Check Industry Modules first
    if (item.moduleId && !enabledModules.includes(item.moduleId)) {
      return false;
    }

    if (!item.permission) return true; // Default modules within allowed industry modules
    return permissions.includes(item.permission);
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#050505', color: '#e2e8f0', fontFamily: 'Inter, sans-serif' }}>
      {showOnboarding && <OnboardingWizard onComplete={() => setShowOnboarding(false)} />}
      
      {/* Sidebar */}
      <aside style={{ width: 260, background: '#09090b', borderRight: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', padding: 0, flexShrink: 0 }}>
        <div style={{ padding: '32px 24px 24px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', letterSpacing: '-1px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 32, height: 32, background: 'linear-gradient(to tr, #2563eb, #6366f1)', borderRadius: 8 }}></div>
            InteliCore
          </div>
          <div style={{ fontSize: 10, color: '#52525b', marginTop: 4, letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 700 }}>Workspace</div>
        </div>

        <nav style={{ flex: 1, padding: '24px 16px', overflowY: 'auto' }}>
          <div style={{ padding: '12px 16px', borderRadius: 12, marginBottom: 8, fontSize: 14, fontWeight: 600, color: '#fff', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>🏠 Dashboard</div>
          
          {navItems.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <div style={{ fontSize: 10, color: '#3f3f46', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase', padding: '0 16px', marginBottom: 12 }}>Available Modules</div>
              {navItems.map((item) => {
                const count = getBadgeCount(item.label);
                return (
                  <Link key={item.href} href={item.href} style={{ textDecoration: 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 12, marginBottom: 4, fontSize: 14, color: '#71717a', transition: 'all 0.2s', cursor: 'pointer' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.color = '#fff'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#71717a'; }}>
                      <span style={{ fontSize: 18 }}>{item.icon}</span>
                      <span>{item.label}</span>
                      {count > 0 && (
                        <span style={{
                          marginLeft: 'auto',
                          background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                          color: '#fff',
                          borderRadius: '9999px',
                          fontSize: '10px',
                          fontWeight: '800',
                          padding: '2px 8px',
                          boxShadow: '0 2px 4px rgba(239, 68, 68, 0.4)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          minWidth: '18px',
                          height: '18px'
                        }}>
                          {count}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        <div style={{ padding: '24px', borderTop: '1px solid rgba(255,255,255,0.03)' }}>
          {role === 'Admin' && subWidgetData && (
            <div style={{
              marginBottom: 16,
              padding: '12px 16px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.01)',
              border: '1px solid',
              borderColor: subWidgetData.status === 'active' ? 'rgba(16,185,129,0.3)' : subWidgetData.status === 'trial' ? 'rgba(59,130,246,0.3)' : 'rgba(217,119,6,0.3)',
              fontSize: 12
            }}>
              {subWidgetData.status === 'active' && (
                <>
                  <div style={{ fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: 6 }}>
                    ✓ Subscription Active
                  </div>
                  <div style={{ color: '#a1a1aa', marginTop: 4, fontSize: 11 }}>
                    {subWidgetData.days_remaining} days remaining · {subWidgetData.total_paid_modules} modules active
                  </div>
                  <Link href="/dashboard/admin/settings" style={{ display: 'inline-block', marginTop: 8, color: '#818cf8', fontWeight: 600, textDecoration: 'none' }}>
                    Manage →
                  </Link>
                </>
              )}
              {subWidgetData.status === 'trial' && (
                <>
                  <div style={{ fontWeight: 700, color: '#3b82f6', display: 'flex', alignItems: 'center', gap: 6 }}>
                    🎉 Free Trial
                  </div>
                  <div style={{ color: '#a1a1aa', marginTop: 4, fontSize: 11 }}>
                    {subWidgetData.days_remaining} days remaining
                  </div>
                  <Link href="/dashboard/admin/settings" style={{ display: 'inline-block', marginTop: 8, color: '#818cf8', fontWeight: 600, textDecoration: 'none' }}>
                    Subscribe to continue →
                  </Link>
                </>
              )}
              {(subWidgetData.status === 'none' || subWidgetData.status === 'expired') && (
                <>
                  <div style={{ fontWeight: 700, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 6 }}>
                    ⚠️ Subscription Expired
                  </div>
                  <div style={{ color: '#a1a1aa', marginTop: 4, fontSize: 11 }}>
                    Upgrade to restore access
                  </div>
                  <Link href="/dashboard/admin/settings" style={{ display: 'inline-block', marginTop: 8, color: '#f59e0b', fontWeight: 600, textDecoration: 'none' }}>
                    Subscribe Now →
                  </Link>
                </>
              )}
            </div>
          )}

          <div style={{ marginBottom: 16, padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.05)' }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>{name}</div>
            <div style={{ fontSize: 11, color: '#52525b', marginTop: 2 }}>{role}</div>
          </div>
          <LogoutButton />
        </div>
      </aside>

      {/* Main */}
      <main style={{ flex: 1, height: '100vh', overflow: 'auto', background: '#050505' }}>
        <Navbar name={name} />
        
        <div style={{ padding: '48px 64px' }}>
          <div style={{ marginBottom: 48 }}>
            <h1 style={{ fontSize: 36, fontWeight: 900, color: '#fff', marginBottom: 8, letterSpacing: '-1.5px' }}>Welcome back, {name} 👋</h1>
            <p style={{ fontSize: 16, color: '#52525b', fontWeight: 300 }}>
              {role} Dashboard {localStorage.getItem('company_name') ? `· ${localStorage.getItem('company_name')}` : '· InteliCore System'}
              {industry && <span style={{ marginLeft: 12, padding: '2px 8px', background: 'rgba(37,99,235,0.1)', color: '#2563eb', borderRadius: 4, fontSize: 12, fontWeight: 600 }}>{industry}</span>}
            </p>
          </div>

        {navItems.length > 0 ? (
          <div style={{ display: "flex", gap: 32, flexWrap: "wrap", alignItems: "flex-start" }}>
            
            {/* Main Area */}
            <div style={{ flex: 1, minWidth: 350 }}>
              {/* Industry Insights Section */}
              {industry && industry !== 'Other' && (
                <div style={{ marginBottom: 48 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: 24 }}>{industry} Insights</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 24 }}>
                    {industry === 'Technology' && (
                      <>
                        <KPICard label="Project Completion" value="84%" trend="+5%" icon="📈" />
                        <KPICard label="Resource Utilization" value="92%" trend="-2%" icon="👤" />
                        <KPICard label="Active Sprints" value="12" trend="0" icon="🏃" />
                      </>
                    )}
                    {industry === 'Education' && (
                      <>
                        <KPICard 
                          label={eduStats?.role === 'teacher' ? "Attendance Today" : "Total Students"} 
                          value={eduStats?.role === 'teacher' ? `${eduStats.attendance_percentage_today}%` : (eduStats?.total_students?.toString() || "...")} 
                          trend={eduStats?.role === 'teacher' ? ((eduStats.pending_attendance_classes || 0) > 0 ? `${eduStats.pending_attendance_classes} Pending` : "Completed") : "Active"} 
                          trendColor={eduStats?.role === 'teacher' && (eduStats.pending_attendance_classes || 0) > 0 ? "#f87171" : "#10b981"}
                          icon="📝" 
                        />
                        <KPICard 
                          label={eduStats?.role === 'teacher' ? "Students Assigned" : "Total Teachers"} 
                          value={eduStats?.role === 'teacher' ? (eduStats.total_students_across_subjects?.toString() || "...") : (eduStats?.total_teachers?.toString() || "...")} 
                          trend={eduStats?.role === 'teacher' ? `${eduStats.assigned_subjects_count || 0} Subjects` : "Active Staff"} 
                          icon="👥" 
                        />
                        <KPICard 
                          label="Active Exams" 
                          value={eduStats?.active_exams_count?.toString() || "..."} 
                          trend={eduStats?.role === 'teacher' && eduStats.upcoming_exam ? `Next: ${eduStats.upcoming_exam.name}` : "Ongoing"} 
                          icon="📄" 
                        />
                      </>
                    )}
                    {industry === 'Healthcare' && (
                      <>
                        <KPICard label="Patient Admittance" value="42" trend="+12" icon="🏥" />
                        <KPICard label="Bed Occupancy" value="78%" trend="+5%" icon="🛏️" />
                        <KPICard label="Critical Alerts" value="3" trend="High" icon="⚠️" color="#f87171" />
                      </>
                    )}
                    {industry === 'Construction' && (
                      <>
                        <KPICard label="Site Progress" value="68%" trend="+4%" icon="🏗️" />
                        <KPICard label="Material Stock" value="82%" trend="-5%" icon="🧱" />
                        <KPICard label="Safety Score" value="9.8" trend="+0.2" icon="🦺" />
                      </>
                    )}
                    {industry === 'Manufacturing' && (
                      <>
                        <KPICard label="Production Yield" value="98.5%" trend="+0.4%" icon="⚙️" />
                        <KPICard label="Inventory Turnover" value="4.2x" trend="+0.1" icon="📦" />
                        <KPICard label="Active Orders" value="156" trend="+12" icon="🛒" />
                      </>
                    )}
                    {industry === 'Finance' && (
                      <>
                        <KPICard label="Revenue Growth" value="24.5%" trend="+3.2%" icon="📈" />
                        <KPICard label="Operating Margin" value="18.2%" trend="+0.8%" icon="📊" />
                        <KPICard label="Outstanding Invoices" value="₹15.4L" trend="-5%" icon="💳" />
                      </>
                    )}
                  </div>
                </div>
              )}

              <div style={{ fontSize: 12, fontWeight: 800, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: 24 }}>System Overview</div>
              
              {role === 'Employee' ? (
                <EmployeeDashboard />
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 24 }}>
                  {industry === 'Education' && (
                    <Link href={eduProfile?.configured ? "/education/dashboard" : "/education/setup"} style={{ textDecoration: 'none' }}>
                      <div style={{ 
                        background: 'rgba(255,255,255,0.02)', 
                        border: eduProfile?.configured 
                          ? (eduProfile.institution_type === 'school' ? '1px solid rgba(99,102,241,0.3)' : '1px solid rgba(16,185,129,0.3)')
                          : '1px solid rgba(245,158,11,0.3)', 
                        borderRadius: 24, 
                        padding: 32, 
                        cursor: 'pointer', 
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        position: 'relative'
                      }}
                        onMouseEnter={(e) => { 
                          e.currentTarget.style.borderColor = eduProfile?.configured 
                            ? (eduProfile.institution_type === 'school' ? 'rgba(99,102,241,0.6)' : 'rgba(16,185,129,0.6)')
                            : 'rgba(245,158,11,0.6)'; 
                          e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; 
                          e.currentTarget.style.transform = 'translateY(-4px)'; 
                        }}
                        onMouseLeave={(e) => { 
                          e.currentTarget.style.borderColor = eduProfile?.configured 
                            ? (eduProfile.institution_type === 'school' ? 'rgba(99,102,241,0.3)' : 'rgba(16,185,129,0.3)')
                            : 'rgba(245,158,11,0.3)'; 
                          e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; 
                          e.currentTarget.style.transform = 'translateY(0)'; 
                        }}>
                        
                        {/* Status Badge */}
                        <div style={{ position: 'absolute', top: 20, right: 20 }}>
                          {eduProfile?.configured ? (
                            <span style={{ 
                              padding: '4px 10px', 
                              borderRadius: 12, 
                              background: eduProfile.institution_type === 'school' ? 'rgba(99,102,241,0.1)' : 'rgba(16,185,129,0.1)', 
                              color: eduProfile.institution_type === 'school' ? '#818cf8' : '#34d399', 
                              fontSize: 10, 
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px'
                            }}>
                              {eduProfile.institution_type}
                            </span>
                          ) : (
                            <span style={{ 
                              padding: '4px 10px', 
                              borderRadius: 12, 
                              background: 'rgba(245,158,11,0.1)', 
                              color: '#f59e0b', 
                              fontSize: 10, 
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px'
                            }}>
                              Setup Required
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: 40, marginBottom: 16 }}>🏫</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', marginBottom: 6 }}>Education Management</div>
                        <div style={{ fontSize: 14, color: '#71717a', lineHeight: 1.5 }}>
                          {eduProfile?.configured ? (
                            `Manage classrooms, curriculum, teachers, and student profiles for your ${eduProfile.institution_type === 'school' ? 'School' : 'College'}.`
                          ) : (
                            "Start setting up academic structures, classes, departments, and course assignments."
                          )}
                        </div>
                      </div>
                    </Link>
                  )}

                  {navItems.map((item) => {
                    const count = getBadgeCount(item.label);
                    return (
                      <Link key={item.href} href={item.href} style={{ textDecoration: 'none' }}>
                        <div style={{ 
                          background: 'rgba(255,255,255,0.02)', 
                          border: '1px solid rgba(255,255,255,0.05)', 
                          borderRadius: 24, 
                          padding: 32, 
                          cursor: 'pointer', 
                          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          position: 'relative'
                        }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.transform = 'translateY(-4px)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'; e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; e.currentTarget.style.transform = 'translateY(0)'; }}>
                          
                          {count > 0 && (
                            <div style={{
                              position: 'absolute',
                              top: 20,
                              right: 20,
                              background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                              color: '#fff',
                              borderRadius: '9999px',
                              fontSize: '11px',
                              fontWeight: '800',
                              padding: '4px 10px',
                              boxShadow: '0 4px 6px rgba(239, 68, 68, 0.3)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: '22px',
                              height: '22px'
                            }}>
                              {count}
                            </div>
                          )}

                          <div style={{ fontSize: 40, marginBottom: 16 }}>{item.icon}</div>
                          <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', marginBottom: 6 }}>{item.label}</div>
                          <div style={{ fontSize: 14, color: '#52525b', lineHeight: 1.5 }}>{item.desc}</div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        ) : (
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 32, padding: 80, textAlign: 'center', color: '#52525b' }}>
            <div style={{ fontSize: 64, marginBottom: 24 }}>🚧</div>
            <div style={{ fontSize: 18, fontWeight: 600 }}>Your workspace is being prepared.</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>Permissions for your account are still being configured.</div>
          </div>
        )}
        </div>
        <QuickChat />
      </main>
    </div>
  );
}

function KPICard({ label, value, trend, icon, color = '#2563eb', trendColor }: { label: string; value: string; trend: string; icon: string; color?: string; trendColor?: string }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: '24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ width: 40, height: 40, background: `${color}15`, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{icon}</div>
        <div style={{ fontSize: 12, color: trendColor || (trend.startsWith('+') ? '#10b981' : trend.startsWith('-') ? '#f87171' : '#71717a'), fontWeight: 700 }}>{trend}</div>
      </div>
      <div>
        <div style={{ fontSize: 28, fontWeight: 900, color: '#fff' }}>{value}</div>
        <div style={{ fontSize: 12, color: '#52525b', fontWeight: 500, marginTop: 4 }}>{label}</div>
      </div>
    </div>
  );
}
