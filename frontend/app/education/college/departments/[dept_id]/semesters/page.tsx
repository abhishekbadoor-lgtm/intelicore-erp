"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Plus, Copy, Check, Edit2, Trash2, X, AlertTriangle } from "lucide-react";
import api from "@/lib/api";

export default function DepartmentSemestersPage({ params }: { params: Promise<{ dept_id: string }> }) {
  const { dept_id } = use(params);

  const [loading, setLoading] = useState(true);
  const [department, setDepartment] = useState<any>(null);
  const [semesters, setSemesters] = useState<any[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [currentUserInfo, setCurrentUserInfo] = useState<any>(null);

  const isHod = currentUserInfo?.employee_id === department?.hod_employee_id || currentUserInfo?.role === "SuperAdmin" || currentUserInfo?.role === "Admin";

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingSemester, setEditingSemester] = useState<any>(null);

  // Form states
  const [formData, setFormData] = useState({
    semester_number: 1,
    academic_year: new Date().getFullYear().toString() + "-" + (new Date().getFullYear() + 1).toString()
  });

  useEffect(() => {
    fetchData();
  }, [dept_id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [deptListRes, semsRes, userRes] = await Promise.all([
        api.get("/education/college/departments"),
        api.get(`/education/college/departments/${dept_id}/semesters`),
        api.get("/education/college/current-employee")
      ]);
      const currentDept = deptListRes.data.find((d: any) => d.id === Number(dept_id));
      setDepartment(currentDept);
      setSemesters(semsRes.data);
      setCurrentUserInfo(userRes.data);
    } catch (err) {
      console.error("Failed to load department or semesters", err);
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
    if (!formData.semester_number || !formData.academic_year) {
      alert("Please fill in all required fields.");
      return;
    }

    try {
      await api.post(`/education/college/departments/${dept_id}/semesters`, {
        semester_number: Number(formData.semester_number),
        academic_year: formData.academic_year
      });
      setShowAddModal(false);
      resetForm();
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to add semester.");
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSemester) return;

    try {
      await api.patch(`/education/college/semesters/${editingSemester.id}`, {
        academic_year: editingSemester.academic_year
      });
      setShowEditModal(false);
      setEditingSemester(null);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update semester.");
    }
  };

  const handleDeactivate = async (semId: number) => {
    if (!confirm("Are you sure you want to deactivate this semester? This will set status to inactive.")) return;

    try {
      await api.delete(`/education/college/semesters/${semId}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to deactivate semester.");
    }
  };

  const resetForm = () => {
    setFormData({
      semester_number: 1,
      academic_year: new Date().getFullYear().toString() + "-" + (new Date().getFullYear() + 1).toString()
    });
  };

  if (loading || !department) {
    return <div style={{ color: "#94a3b8" }}>Loading semesters...</div>;
  }

  return (
    <div>
      <style>{`
        input, select {
          width: 100%; padding: 12px 14px; border-radius: 10px; background: #0f172a;
          border: 1px solid #334155; color: white; font-size: 14px; outline: none; box-sizing: border-box;
        }
        input:focus, select:focus { border-color: #10b981 !important; }
        label { display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 6px; letter-spacing: 0.5px; }
      `}</style>

      {/* Breadcrumbs */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b' }}>
        <Link href="/education/college/departments" style={{ color: '#64748b', textDecoration: 'none' }}>Departments</Link>
        <span>/</span>
        <span style={{ color: '#10b981' }}>{department.department_name}</span>
        <span>/</span>
        <span style={{ color: '#fff' }}>Semesters</span>
      </div>

      {/* Title Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1.5px' }}>
            {department.department_name} — Semesters
          </h1>
          <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: 14 }}>
            Department Code: <span style={{ fontFamily: 'monospace', color: '#34d399', padding: '2px 6px', background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>{department.entity_code}</span> | HOD: {department.hod_name || "Unassigned"}
          </p>
        </div>
        {isHod && (
          <button
            onClick={() => setShowAddModal(true)}
            style={{ padding: '12px 20px', borderRadius: 12, background: '#10b981', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <Plus size={16} /> Add Semester
          </button>
        )}
      </div>

      {/* Semesters Data Table */}
      <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
        {semesters.length === 0 ? (
          <div style={{ padding: '80px 20px', textAlign: 'center', color: '#52525b' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>🗓️</div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>No semesters configured for this department.</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>Click "+ Add Semester" to start adding semesters.</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#52525b', fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 800 }}>
                  <th style={{ padding: '12px 16px' }}>Code</th>
                  <th style={{ padding: '12px 16px' }}>Semester</th>
                  <th style={{ padding: '12px 16px' }}>Academic Year</th>
                  <th style={{ padding: '12px 16px' }}>Subjects</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  {isHod && <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {semesters.map((sem) => (
                  <tr key={sem.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)', fontSize: 14, color: '#e2e8f0' }}>
                    <td style={{ padding: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontFamily: 'monospace', padding: '2px 8px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', fontSize: 12, fontWeight: 600, color: '#34d399' }}>
                          {sem.entity_code}
                        </span>
                        <button onClick={() => handleCopy(sem.entity_code)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', color: '#71717a' }}>
                          {copiedCode === sem.entity_code ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </td>
                    <td style={{ padding: '16px', fontWeight: 700 }}>
                      {sem.semester_name}
                      <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500, marginLeft: 8 }}>
                        ({Math.ceil(sem.semester_number / 2) === 1 ? "Junior Batch" : Math.ceil(sem.semester_number / 2) === 2 ? "Senior Batch" : Math.ceil(sem.semester_number / 2) === 3 ? "Super Senior Batch" : `Year ${Math.ceil(sem.semester_number / 2)} Batch`})
                      </span>
                    </td>
                    <td style={{ padding: '16px', color: '#71717a' }}>{sem.academic_year}</td>
                    <td style={{ padding: '16px', fontWeight: 700 }}>
                      <Link href={`/education/college/semesters/${sem.id}/subjects`} style={{ color: '#10b981', textDecoration: 'none' }}>
                        {sem.subject_count} Subjects →
                      </Link>
                    </td>
                    <td style={{ padding: '16px' }}>
                      <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: sem.is_active ? '#34d399' : '#f87171' }}>
                        {sem.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {isHod && (
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                          <button 
                            onClick={() => {
                              setEditingSemester({
                                id: sem.id,
                                academic_year: sem.academic_year
                              });
                              setShowEditModal(true);
                            }} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#60a5fa', display: 'flex', alignItems: 'center' }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button 
                            onClick={() => handleDeactivate(sem.id)} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', display: 'flex', alignItems: 'center' }}
                            disabled={!sem.is_active}
                          >
                            <Trash2 size={14} style={{ opacity: sem.is_active ? 1 : 0.3 }} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Semester Modal */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowAddModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Add Semester</h3>
            
            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Semester Number *</label>
                <select value={formData.semester_number} onChange={e => setFormData({...formData, semester_number: Number(e.target.value)})}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => (
                    <option key={n} value={n}>Semester {n}</option>
                  ))}
                </select>
              </div>

              <div>
                <label>Academic Year *</label>
                <input type="text" required placeholder="e.g. 2025-2026" value={formData.academic_year} onChange={e => setFormData({...formData, academic_year: e.target.value})} />
              </div>

              {/* Code preview block */}
              <div style={{ padding: 16, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={16} style={{ color: '#a1a1aa', marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Semester Code (Auto-generated)</div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 4, lineHeight: '1.4' }}>
                    ℹ️ The code is generated sequentially under this department. Example: SEM-DEPT12001-01
                  </div>
                </div>
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#10b981', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Create Semester
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Semester Modal */}
      {showEditModal && editingSemester && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowEditModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Edit Semester</h3>
            
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Academic Year *</label>
                <input type="text" required placeholder="e.g. 2025-2026" value={editingSemester.academic_year} onChange={e => setEditingSemester({...editingSemester, academic_year: e.target.value})} />
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#10b981', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
