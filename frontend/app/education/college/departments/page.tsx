"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Copy, Check, Edit2, Trash2, X, AlertTriangle, User, ArrowRight, Search, Clock, Layers, Shield, HelpCircle } from "lucide-react";
import api from "@/lib/api";

export default function CollegeDepartmentsPage() {
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<any[]>([]);
  const [faculty, setFaculty] = useState<any[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [currentUserInfo, setCurrentUserInfo] = useState<any>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Permanent deletion modal state
  const [showPermanentDeleteModal, setShowPermanentDeleteModal] = useState(false);
  const [deptToPermanentDelete, setDeptToPermanentDelete] = useState<any | null>(null);
  const [confirmDeleteName, setConfirmDeleteName] = useState("");

  // Semesters/years state for new department creation
  const [numYears, setNumYears] = useState(3);

  const handleNumYearsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(1, Math.min(6, Number(e.target.value)));
    setNumYears(val);
  };

  // Semesters/years state for editing department
  const [editNumYears, setEditNumYears] = useState(3);

  const handleEditNumYearsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(1, Math.min(6, Number(e.target.value)));
    setEditNumYears(val);
  };

  // Department-specific faculty state for Edit Modal
  const [editingFaculty, setEditingFaculty] = useState<any[]>([]);

  // Deactivation confirmation modal state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [deptToDeactivate, setDeptToDeactivate] = useState<number | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingDept, setEditingDept] = useState<any>(null);

  // Form states
  const [formData, setFormData] = useState({
    department_name: "",
    department_short: "",
    hod_employee_id: "",
    total_students: 0,
    description: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [deptsRes, facultyRes, userRes] = await Promise.all([
        api.get("/education/college/departments"),
        api.get("/education/college/faculty/available"),
        api.get("/education/college/current-employee")
      ]);
      setDepartments(deptsRes.data);
      setFaculty(facultyRes.data);
      setCurrentUserInfo(userRes.data);
    } catch (err) {
      console.error("Failed to load college departments or faculty", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (code: string) => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.department_name) {
      alert("Please fill in the department name.");
      return;
    }

    try {
      await api.post("/education/college/departments", {
        department_name: formData.department_name,
        department_short: formData.department_short || null,
        hod_employee_id: formData.hod_employee_id ? Number(formData.hod_employee_id) : null,
        total_students: 0,
        number_of_years: numYears,
        description: formData.description || null
      });
      setShowAddModal(false);
      resetForm();
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to create department.");
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept) return;

    try {
      const payload: any = {
        department_name: editingDept.department_name,
        department_short: editingDept.department_short || null,
        hod_employee_id: editingDept.hod_employee_id ? Number(editingDept.hod_employee_id) : null,
        description: editingDept.description || null,
        number_of_years: editNumYears
      };

      await api.patch(`/education/college/departments/${editingDept.id}`, payload);
      setShowEditModal(false);
      setEditingDept(null);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update department.");
    }
  };

  const handleOpenEditModal = async (dept: any) => {
    const years = dept.number_of_years || 3;
    setEditNumYears(years);

    setEditingDept({
      id: dept.id,
      department_name: dept.department_name,
      department_short: dept.department_short || "",
      hod_employee_id: dept.hod_employee_id || "",
      number_of_years: dept.number_of_years || 0,
      batch_count: dept.batch_count || 0,
      description: dept.description || ""
    });
    setEditingFaculty([]);
    try {
      const res = await api.get(`/education/college/faculty/available?department_id=${dept.id}`);
      setEditingFaculty(res.data);
    } catch (err) {
      console.error("Failed to load department-specific faculty", err);
    }
    setShowEditModal(true);
  };

  const handlePermanentDelete = async (deptId: number) => {
    try {
      await api.delete(`/education/college/departments/${deptId}/permanent`);
      setShowPermanentDeleteModal(false);
      setDeptToPermanentDelete(null);
      setConfirmDeleteName("");
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to delete department permanently.");
    }
  };

  const handleToggleStatus = async (dept: any) => {
    if (dept.is_active) {
      setDeptToDeactivate(dept.id);
      setShowConfirmModal(true);
    } else {
      // Activating department directly
      try {
        await api.patch(`/education/college/departments/${dept.id}`, { is_active: true });
        fetchData();
      } catch (err: any) {
        alert(err.response?.data?.detail || "Failed to activate department.");
      }
    }
  };

  const resetForm = () => {
    setFormData({
      department_name: "",
      department_short: "",
      hod_employee_id: "",
      total_students: 0,
      description: ""
    });
    setNumYears(3);
  };

  if (loading) {
    return (
      <div>
        <style>{`
          @keyframes pulse {
            0%, 100% { opacity: 0.6; }
            50% { opacity: 0.3; }
          }
          .skeleton {
            background: rgba(255, 255, 255, 0.05);
            animation: pulse 1.5s infinite ease-in-out;
          }
        `}</style>
        {/* Title Header Skeleton */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
          <div>
            <div className="skeleton" style={{ width: 220, height: 38, borderRadius: 8, marginBottom: 8 }} />
            <div className="skeleton" style={{ width: 400, height: 16, borderRadius: 6 }} />
          </div>
          <div className="skeleton" style={{ width: 150, height: 44, borderRadius: 12 }} />
        </div>
        
        {/* Search & Filter Skeleton */}
        <div style={{ display: 'flex', gap: 16, marginBottom: 28, alignItems: 'center' }}>
          <div className="skeleton" style={{ flexGrow: 1, height: 46, borderRadius: 10 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="skeleton" style={{ width: 70, height: 38, borderRadius: 8 }} />
            <div className="skeleton" style={{ width: 80, height: 38, borderRadius: 8 }} />
            <div className="skeleton" style={{ width: 90, height: 38, borderRadius: 8 }} />
          </div>
        </div>

        {/* Cards Skeleton Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 24 }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 24, padding: 24, minHeight: 280, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
                  <div className="skeleton" style={{ width: 80, height: 20, borderRadius: 4 }} />
                  <div className="skeleton" style={{ width: 60, height: 20, borderRadius: 10 }} />
                </div>
                <div className="skeleton" style={{ width: '80%', height: 24, borderRadius: 6, marginBottom: 12 }} />
                <div className="skeleton" style={{ width: '40%', height: 16, borderRadius: 4, marginBottom: 20 }} />
                <div className="skeleton" style={{ width: '100%', height: 40, borderRadius: 8 }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: 16 }}>
                <div className="skeleton" style={{ width: 100, height: 20, borderRadius: 6 }} />
                <div className="skeleton" style={{ width: 50, height: 20, borderRadius: 6 }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const filteredDepartments = departments.filter((dept) => {
    const matchesSearch = 
      dept.department_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (dept.department_short && dept.department_short.toLowerCase().includes(searchQuery.toLowerCase())) ||
      dept.entity_code.toLowerCase().includes(searchQuery.toLowerCase());
      
    const matchesStatus = 
      statusFilter === "all" ||
      (statusFilter === "active" && dept.is_active) ||
      (statusFilter === "inactive" && !dept.is_active);
      
    const isAdmin = currentUserInfo?.role === "Admin" || currentUserInfo?.role === "SuperAdmin";
    const matchesHOD = isAdmin || currentUserInfo?.employee_id === dept.hod_employee_id;
      
    return matchesSearch && matchesStatus && matchesHOD;
  });

  return (
    <div>
      <style>{`
        input, select, textarea {
          width: 100%; padding: 12px 14px; border-radius: 10px; background: #0f172a;
          border: 1px solid #334155; color: white; font-size: 14px; outline: none; box-sizing: border-box;
          color-scheme: dark;
        }
        input:focus, select:focus, textarea:focus { 
          border-color: #10b981 !important; 
          box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.15);
        }
        label { display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 6px; letter-spacing: 0.5px; }

        /* Card Hover Effects */
        .dept-card {
          background: rgba(30, 41, 59, 0.2);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.04);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
        }
        .dept-card:hover {
          transform: translateY(-4px);
          background: rgba(30, 41, 59, 0.35);
          border-color: rgba(16, 185, 129, 0.3);
          box-shadow: 0 20px 40px -15px rgba(0,0,0,0.5), 0 0 24px rgba(16, 185, 129, 0.06);
        }
        .dept-card.inactive:hover {
          border-color: rgba(248, 113, 113, 0.3);
          box-shadow: 0 20px 40px -15px rgba(0,0,0,0.5), 0 0 24px rgba(248, 113, 113, 0.06);
        }

        /* Toggle Switch CSS */
        .switch {
          position: relative;
          display: inline-block;
          width: 44px;
          height: 24px;
          margin-bottom: 0; /* Override default label margin */
        }
        .switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }
        .slider {
          position: absolute;
          cursor: pointer;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: rgba(255, 255, 255, 0.06);
          transition: .3s;
          border-radius: 24px;
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .slider:before {
          position: absolute;
          content: "";
          height: 16px;
          width: 16px;
          left: 3px;
          bottom: 3px;
          background-color: #71717a;
          transition: .3s;
          border-radius: 50%;
        }
        .switch input:checked + .slider {
          background-color: rgba(16, 185, 129, 0.15);
          border-color: rgba(16, 185, 129, 0.3);
        }
        .switch input:checked + .slider:before {
          transform: translateX(20px);
          background-color: #10b981;
          box-shadow: 0 0 8px rgba(16, 185, 129, 0.4);
        }
        .switch-disabled .slider {
          cursor: not-allowed;
          opacity: 0.4;
        }

        /* Search input styling */
        .search-container {
          position: relative;
          flex-grow: 1;
        }
        .search-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: #64748b;
        }
        .search-input {
          padding-left: 44px !important;
        }

        /* Filter Tabs */
        .filter-btn {
          padding: 10px 18px;
          border-radius: 10px;
          font-size: 13px;
          font-weight: 600;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.05);
          color: #94a3b8;
          cursor: pointer;
          transition: all 0.2s;
        }
        .filter-btn:hover {
          color: #fff;
          background: rgba(255, 255, 255, 0.05);
        }
        .filter-btn.active {
          color: #fff;
          background: rgba(16, 185, 129, 0.15);
          border-color: rgba(16, 185, 129, 0.3);
        }
      `}</style>

      {/* Title Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1.5px' }}>Departments</h1>
          <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: 14 }}>Manage all college departments, HODs, and student capacities</p>
        </div>
        {(currentUserInfo?.role === "Admin" || currentUserInfo?.role === "SuperAdmin") && (
          <button
            onClick={() => setShowAddModal(true)}
            style={{ padding: '12px 20px', borderRadius: 12, background: '#10b981', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.2s' }}
          >
            <Plus size={16} /> Add Department
          </button>
        )}
      </div>

      {/* Search & Filter Section */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 28, flexWrap: 'wrap' }}>
        <div className="search-container">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search departments by name, short code or entity code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={`filter-btn ${statusFilter === "all" ? "active" : ""}`}
            onClick={() => setStatusFilter("all")}
          >
            All
          </button>
          <button
            className={`filter-btn ${statusFilter === "active" ? "active" : ""}`}
            onClick={() => setStatusFilter("active")}
          >
            Active
          </button>
          <button
            className={`filter-btn ${statusFilter === "inactive" ? "active" : ""}`}
            onClick={() => setStatusFilter("inactive")}
          >
            Inactive
          </button>
        </div>
      </div>

      {/* Grid List of Departments */}
      {filteredDepartments.length === 0 ? (
        <div style={{ padding: '80px 20px', textAlign: 'center', color: '#52525b', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24 }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>🏛️</div>
          <div style={{ fontSize: 16, fontWeight: 600 }}>No departments found.</div>
          <div style={{ fontSize: 14, marginTop: 8, color: '#71717a' }}>Try refining your search query or filter.</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 24 }}>
          {filteredDepartments.map((dept) => (
            <div key={dept.id} className={`dept-card ${dept.is_active ? 'active' : 'inactive'}`} style={{ borderRadius: 24, padding: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontFamily: 'monospace', padding: '2px 8px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', fontSize: 12, fontWeight: 600, color: '#34d399' }}>
                      {dept.entity_code}
                    </span>
                    <button onClick={() => handleCopy(dept.entity_code)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', color: '#71717a' }}>
                      {copiedCode === dept.entity_code ? <Check size={12} style={{ color: '#10b981' }} /> : <Copy size={12} />}
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: dept.is_active ? '#34d399' : '#f87171', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: dept.is_active ? '#34d399' : '#f87171', display: 'inline-block', boxShadow: dept.is_active ? '0 0 6px #34d399' : '0 0 6px #f87171' }} />
                      {dept.is_active ? "Active" : "Inactive"}
                    </span>
                    {(currentUserInfo?.role === "Admin" || currentUserInfo?.role === "SuperAdmin") ? (
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={dept.is_active}
                          onChange={() => handleToggleStatus(dept)}
                        />
                        <span className="slider"></span>
                      </label>
                    ) : (
                      <label className="switch switch-disabled" title="Only administrators can toggle status">
                        <input
                          type="checkbox"
                          checked={dept.is_active}
                          disabled
                        />
                        <span className="slider"></span>
                      </label>
                    )}
                  </div>
                </div>

                <h3 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: '0 0 4px' }}>{dept.department_name}</h3>
                {dept.department_short && (
                  <span style={{ fontSize: 11, background: dept.is_active ? 'rgba(16, 185, 129, 0.1)' : 'rgba(255,255,255,0.04)', color: dept.is_active ? '#34d399' : '#a1a1aa', padding: '2px 8px', borderRadius: 6, fontWeight: 700, textTransform: 'uppercase', display: 'inline-block', border: dept.is_active ? '1px solid rgba(16, 185, 129, 0.15)' : '1px solid rgba(255,255,255,0.05)' }}>{dept.department_short}</span>
                )}
                
                <p style={{ color: '#a1a1aa', fontSize: 13, marginTop: 12, minHeight: 40, lineHeight: 1.5 }}>{dept.description || "No description provided."}</p>

                <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 16, marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>
                      <User size={10} /> HOD
                    </span>
                    <span style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>{dept.hod_name || "Unassigned"}</span>
                  </div>
                  <div>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>
                      <Clock size={10} /> Duration
                    </span>
                    <span style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>{dept.number_of_years || 0} Years</span>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 16 }}>
                <Link href={`/education/college/departments/${dept.id}/batches`} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6, color: '#34d399', fontSize: 13, fontWeight: 700 }}>
                  <Layers size={14} /> {dept.batch_count || 0} Batches <ArrowRight size={14} />
                </Link>

                {(currentUserInfo?.role === "Admin" || currentUserInfo?.role === "SuperAdmin") && (
                  <div style={{ display: 'flex', gap: 14 }}>
                    <button 
                      onClick={() => handleOpenEditModal(dept)} 
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#60a5fa', display: 'flex', alignItems: 'center', padding: 4, borderRadius: 6, transition: 'all 0.2s' }}
                      title="Edit Department"
                    >
                      <Edit2 size={15} />
                    </button>
                    <button 
                      onClick={() => {
                        setDeptToPermanentDelete(dept);
                        setShowPermanentDeleteModal(true);
                      }} 
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f43f5e', display: 'flex', alignItems: 'center', padding: 4, borderRadius: 6, transition: 'all 0.2s' }}
                      title="Delete Permanently"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Department Modal */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowAddModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Add Department</h3>
            
            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Department Name *</label>
                <input type="text" required placeholder="e.g. Computer Science & Engineering" value={formData.department_name} onChange={e => setFormData({...formData, department_name: e.target.value})} />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Short Code</label>
                  <input type="text" placeholder="e.g. CSE, ECE" value={formData.department_short} onChange={e => setFormData({...formData, department_short: e.target.value})} />
                </div>
                <div>
                  <label>Number of Years *</label>
                  <input type="number" min="1" max="6" required value={numYears} onChange={handleNumYearsChange} />
                </div>
              </div>

              {/* Semesters configuration has been moved to batch level */}



              <div>
                <label>Description</label>
                <textarea rows={3} placeholder="Notes..." value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
              </div>

              {/* Code preview block */}
              <div style={{ padding: 16, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={16} style={{ color: '#a1a1aa', marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>System Code (Auto-generated)</div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 4, lineHeight: '1.4' }}>
                    ℹ️ This code is automatically assigned by the system and is unique to this record. Format: DEPT-[company]-[number]
                  </div>
                </div>
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#10b981', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Create Department
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Department Modal */}
      {showEditModal && editingDept && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowEditModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Edit Department</h3>
            
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Department Name *</label>
                <input type="text" required placeholder="e.g. Computer Science & Engineering" value={editingDept.department_name} onChange={e => setEditingDept({...editingDept, department_name: e.target.value})} />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Short Code</label>
                  <input type="text" placeholder="e.g. CSE, ECE" value={editingDept.department_short} onChange={e => setEditingDept({...editingDept, department_short: e.target.value})} />
                </div>
                <div>
                  <label>Number of Years *</label>
                  <input 
                    type="number" 
                    min="1" 
                    max="6" 
                    required 
                    value={editNumYears} 
                    onChange={handleEditNumYearsChange} 
                  />
                </div>
              </div>

              <div>
                <label>Head of Department (HOD)</label>
                <select value={editingDept.hod_employee_id} onChange={e => setEditingDept({...editingDept, hod_employee_id: e.target.value})}>
                  <option value="">-- Select HOD --</option>
                  {editingFaculty.map(f => <option key={f.id} value={f.id}>{f.name} (designation: {f.designation || "Faculty"})</option>)}
                </select>
              </div>

              <div>
                <label>Description</label>
                <textarea rows={3} placeholder="Notes..." value={editingDept.description} onChange={e => setEditingDept({...editingDept, description: e.target.value})} />
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#10b981', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Update Student Count Modal removed */}

      {/* Custom Deactivate Confirmation Modal */}
      {showConfirmModal && deptToDeactivate !== null && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(244,63,94,0.2)', borderRadius: 24, width: '100%', maxWidth: 400, overflow: 'hidden', padding: 32, position: 'relative', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(244, 63, 94, 0.1)' }}>
            <button onClick={() => { setShowConfirmModal(false); setDeptToDeactivate(null); }} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(244,63,94,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
                <AlertTriangle size={28} style={{ color: '#f43f5e' }} />
              </div>
              <h3 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Deactivate Department</h3>
              <p style={{ color: '#a1a1aa', fontSize: 14, margin: '0 0 24px', lineHeight: '1.5' }}>
                Are you sure you want to deactivate this department? This will set its status to inactive.
              </p>
              
              <div style={{ display: 'flex', gap: 12, width: '100%' }}>
                <button 
                  onClick={() => { setShowConfirmModal(false); setDeptToDeactivate(null); }}
                  style={{ flex: 1, padding: '12px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', color: '#a1a1aa', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button 
                  onClick={async () => {
                    const id = deptToDeactivate;
                    setShowConfirmModal(false);
                    setDeptToDeactivate(null);
                    try {
                      await api.delete(`/education/college/departments/${id}`);
                      fetchData();
                    } catch (err: any) {
                      alert(err.response?.data?.detail || "Failed to deactivate department.");
                    }
                  }}
                  style={{ flex: 1, padding: '12px', borderRadius: 12, background: '#f43f5e', border: 'none', color: 'white', fontWeight: 700, cursor: 'pointer' }}
                >
                  Deactivate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Permanent Delete Confirmation Modal */}
      {showPermanentDeleteModal && deptToPermanentDelete !== null && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(244,63,94,0.3)', borderRadius: 24, width: '100%', maxWidth: 450, overflow: 'hidden', padding: 32, position: 'relative', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(244, 63, 94, 0.15)' }}>
            <button onClick={() => { setShowPermanentDeleteModal(false); setDeptToPermanentDelete(null); setConfirmDeleteName(""); }} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(244,63,94,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
                <Trash2 size={28} style={{ color: '#f43f5e' }} />
              </div>
              <h3 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Delete Department Permanently</h3>
              <p style={{ color: '#a1a1aa', fontSize: 14, margin: '0 0 16px', lineHeight: '1.5' }}>
                Are you sure you want to permanently delete <strong>{deptToPermanentDelete.department_name}</strong>?
              </p>
              
              <div style={{ padding: 14, background: 'rgba(244,63,94,0.05)', border: '1px solid rgba(244,63,94,0.15)', borderRadius: 12, display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 20, textAlign: 'left' }}>
                <AlertTriangle size={24} style={{ color: '#f43f5e', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Warning: Irreversible Action</div>
                  <div style={{ fontSize: 12, color: '#e2e8f0', marginTop: 4, lineHeight: '1.4' }}>
                    This will permanently delete all associated <strong>batches</strong>, <strong>semesters</strong>, and related course allocations. This action cannot be undone.
                  </div>
                </div>
              </div>

              <div style={{ width: '100%', marginBottom: 24, textAlign: 'left' }}>
                <label style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#94a3b8', display: 'block', marginBottom: 8 }}>
                  Type the Short Code <span style={{ color: '#f43f5e', fontFamily: 'monospace' }}>"{deptToPermanentDelete.department_short || deptToPermanentDelete.entity_code}"</span> to confirm:
                </label>
                <input 
                  type="text" 
                  placeholder="Type short code here..." 
                  value={confirmDeleteName} 
                  onChange={e => setConfirmDeleteName(e.target.value)}
                  style={{ width: '100%', padding: '12px 14px', borderRadius: 10, background: '#09090b', border: '1px solid #27272a', color: 'white', fontSize: 14, outline: 'none' }}
                />
              </div>
              
              <div style={{ display: 'flex', gap: 12, width: '100%' }}>
                <button 
                  onClick={() => { setShowPermanentDeleteModal(false); setDeptToPermanentDelete(null); setConfirmDeleteName(""); }}
                  style={{ flex: 1, padding: '12px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', color: '#a1a1aa', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button 
                  onClick={() => handlePermanentDelete(deptToPermanentDelete.id)}
                  disabled={confirmDeleteName.trim().toLowerCase() !== (deptToPermanentDelete.department_short || deptToPermanentDelete.entity_code).toLowerCase()}
                  style={{ 
                    flex: 1, 
                    padding: '12px', 
                    borderRadius: 12, 
                    background: '#f43f5e', 
                    border: 'none', 
                    color: 'white', 
                    fontWeight: 700, 
                    cursor: 'pointer',
                    opacity: confirmDeleteName.trim().toLowerCase() === (deptToPermanentDelete.department_short || deptToPermanentDelete.entity_code).toLowerCase() ? 1 : 0.4 
                  }}
                >
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
