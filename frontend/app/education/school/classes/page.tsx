"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Copy, Check, Edit2, Trash2, X, AlertTriangle } from "lucide-react";
import api from "@/lib/api";

export default function SchoolClassesPage() {
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [currentUserInfo, setCurrentUserInfo] = useState<any>(null);

  // Student count update state
  const [showStudentsModal, setShowStudentsModal] = useState(false);
  const [selectedClassForStudents, setSelectedClassForStudents] = useState<any>(null);
  const [newStudentCount, setNewStudentCount] = useState<number>(0);

  // Filters
  const [selectedYear, setSelectedYear] = useState<string>("");
  const [academicYears, setAcademicYears] = useState<string[]>([]);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingClass, setEditingClass] = useState<any>(null);

  // Form states
  const [formData, setFormData] = useState({
    class_name: "",
    class_number: 1,
    section: "",
    academic_year: new Date().getFullYear().toString() + "-" + (new Date().getFullYear() + 1).toString(),
    class_teacher_id: "",
    total_students: 0,
    description: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [clsRes, teachersRes, userRes] = await Promise.all([
        api.get("/education/school/classes"),
        api.get("/education/school/teachers/available"),
        api.get("/education/college/current-employee")
      ]);
      setClasses(clsRes.data);
      setTeachers(teachersRes.data);
      setCurrentUserInfo(userRes.data);

      // Extract unique academic years
      const years: string[] = Array.from(new Set(clsRes.data.map((c: any) => c.academic_year)));
      setAcademicYears(years);
      if (years.length > 0 && !selectedYear) {
        setSelectedYear(years[0]);
      }
    } catch (err) {
      console.error("Failed to load school classes/teachers", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.class_name || !formData.academic_year) {
      alert("Please fill in all required fields.");
      return;
    }

    try {
      await api.post("/education/school/classes", {
        class_name: formData.class_name,
        class_number: formData.class_number ? Number(formData.class_number) : null,
        section: formData.section || null,
        academic_year: formData.academic_year,
        class_teacher_id: formData.class_teacher_id ? Number(formData.class_teacher_id) : null,
        total_students: Number(formData.total_students) || 0,
        description: formData.description || null
      });
      setShowAddModal(false);
      resetForm();
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to create class.");
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass) return;

    try {
      await api.patch(`/education/school/classes/${editingClass.id}`, {
        class_name: editingClass.class_name,
        section: editingClass.section || null,
        class_teacher_id: editingClass.class_teacher_id ? Number(editingClass.class_teacher_id) : null,
        total_students: Number(editingClass.total_students) || 0,
        description: editingClass.description || null
      });
      setShowEditModal(false);
      setEditingClass(null);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update class.");
    }
  };

  const handleDeactivate = async (classId: number) => {
    if (!confirm("Are you sure you want to deactivate this class? It will set status to inactive.")) return;

    try {
      await api.delete(`/education/school/classes/${classId}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to deactivate class.");
    }
  };

  const resetForm = () => {
    setFormData({
      class_name: "",
      class_number: 1,
      section: "",
      academic_year: new Date().getFullYear().toString() + "-" + (new Date().getFullYear() + 1).toString(),
      class_teacher_id: "",
      total_students: 0,
      description: ""
    });
  };

  const handleStudentsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassForStudents) return;

    try {
      await api.patch(`/education/school/classes/${selectedClassForStudents.id}/students`, {
        total_students: Number(newStudentCount) || 0
      });
      setShowStudentsModal(false);
      setSelectedClassForStudents(null);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update student count.");
    }
  };

  const filteredClasses = classes.filter(c => !selectedYear || c.academic_year === selectedYear);

  if (loading) {
    return <div style={{ color: "#94a3b8" }}>Loading classes list...</div>;
  }

  return (
    <div>
      <style>{`
        input, select, textarea {
          width: 100%; padding: 12px 14px; border-radius: 10px; background: #0f172a;
          border: 1px solid #334155; color: white; font-size: 14px; outline: none; box-sizing: border-box;
        }
        input:focus, select:focus, textarea:focus { border-color: #6366f1 !important; }
        label { display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 6px; letter-spacing: 0.5px; }
      `}</style>

      {/* Title Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1.5px' }}>Classes</h1>
          <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: 14 }}>Manage all classes, sections, and class teacher assignments</p>
        </div>
        {(currentUserInfo?.role === "Admin" || currentUserInfo?.role === "SuperAdmin") && (
          <button
            onClick={() => setShowAddModal(true)}
            style={{ padding: '12px 20px', borderRadius: 12, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <Plus size={16} /> Add Class
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: '16px 24px', display: 'flex', gap: 16, alignItems: 'center', marginBottom: 24 }}>
        <div style={{ width: 200 }}>
          <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)} style={{ padding: '8px 12px', background: '#09090b', border: '1px solid rgba(255,255,255,0.05)' }}>
            <option value="">All Academic Years</option>
            {academicYears.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
        {filteredClasses.length === 0 ? (
          <div style={{ padding: '80px 20px', textAlign: 'center', color: '#52525b' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>🏫</div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>No classrooms registered.</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>Get started by adding your first class configuration.</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#52525b', fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 800 }}>
                  <th style={{ padding: '12px 16px' }}>Code</th>
                  <th style={{ padding: '12px 16px' }}>Class Name</th>
                  <th style={{ padding: '12px 16px' }}>Section</th>
                  <th style={{ padding: '12px 16px' }}>Academic Year</th>
                  <th style={{ padding: '12px 16px' }}>Class Teacher</th>
                  <th style={{ padding: '12px 16px' }}>Subjects</th>
                  <th style={{ padding: '12px 16px' }}>Students</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  {((currentUserInfo?.role === "Admin" || currentUserInfo?.role === "SuperAdmin")) && <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredClasses.map((cls) => (
                  <tr key={cls.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)', fontSize: 14, color: '#e2e8f0' }}>
                    <td style={{ padding: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontFamily: 'monospace', padding: '2px 8px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', fontSize: 12, fontWeight: 600, color: '#c084fc' }}>
                          {cls.entity_code}
                        </span>
                        <button onClick={() => handleCopy(cls.entity_code)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', color: '#71717a' }}>
                          {copiedCode === cls.entity_code ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </td>
                    <td style={{ padding: '16px', fontWeight: 700 }}>{cls.class_name}</td>
                    <td style={{ padding: '16px' }}>{cls.section || "N/A"}</td>
                    <td style={{ padding: '16px', color: '#71717a' }}>{cls.academic_year}</td>
                    <td style={{ padding: '16px' }}>
                      {cls.teacher_name ? (
                        <span style={{ color: '#fff', fontWeight: 500 }}>{cls.teacher_name}</span>
                      ) : (
                        <span style={{ color: '#f59e0b', fontSize: 12, fontWeight: 600 }}>⚠️ Not Assigned</span>
                      )}
                    </td>
                    <td style={{ padding: '16px', fontWeight: 700 }}>
                      <Link href={`/education/school/classes/${cls.id}/subjects`} style={{ color: '#818cf8', textDecoration: 'none' }}>
                        {cls.subject_count} Subjects →
                      </Link>
                    </td>
                    <td style={{ padding: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>{cls.total_students}</span>
                        <button 
                          onClick={() => {
                            setSelectedClassForStudents(cls);
                            setNewStudentCount(cls.total_students || 0);
                            setShowStudentsModal(true);
                          }}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#6366f1', display: 'flex', alignItems: 'center' }}
                          title="Update Student Count"
                        >
                          <Edit2 size={12} />
                        </button>
                      </div>
                    </td>
                    <td style={{ padding: '16px' }}>
                      <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: cls.is_active ? '#34d399' : '#f87171' }}>
                        {cls.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {(currentUserInfo?.role === "Admin" || currentUserInfo?.role === "SuperAdmin") && (
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                          <button 
                            onClick={() => {
                              setEditingClass({
                                id: cls.id,
                                class_name: cls.class_name,
                                section: cls.section || "",
                                class_teacher_id: cls.class_teacher_id || "",
                                total_students: cls.total_students,
                                description: cls.description || ""
                              });
                              setShowEditModal(true);
                            }} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#60a5fa', display: 'flex', alignItems: 'center' }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button 
                            onClick={() => handleDeactivate(cls.id)} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', display: 'flex', alignItems: 'center' }}
                            disabled={!cls.is_active}
                          >
                            <Trash2 size={14} style={{ opacity: cls.is_active ? 1 : 0.3 }} />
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

      {/* Add Class Modal */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowAddModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Add Class</h3>
            
            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Class Name *</label>
                <input type="text" required placeholder="e.g. Class 10, Grade 5" value={formData.class_name} onChange={e => setFormData({...formData, class_name: e.target.value})} />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Class Number (sorting)</label>
                  <input type="number" min="1" value={formData.class_number} onChange={e => setFormData({...formData, class_number: Number(e.target.value)})} />
                </div>
                <div>
                  <label>Section</label>
                  <input type="text" placeholder="e.g. A, B" value={formData.section} onChange={e => setFormData({...formData, section: e.target.value})} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Academic Year *</label>
                  <input type="text" required value={formData.academic_year} onChange={e => setFormData({...formData, academic_year: e.target.value})} />
                </div>
                <div>
                  <label>Total Students</label>
                  <input type="number" min="0" value={formData.total_students} onChange={e => setFormData({...formData, total_students: Number(e.target.value)})} />
                </div>
              </div>

              <div>
                <label>Class Teacher</label>
                <select value={formData.class_teacher_id} onChange={e => setFormData({...formData, class_teacher_id: e.target.value})}>
                  <option value="">-- Select Teacher --</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.name} (assigned: {t.subject_count})</option>)}
                </select>
              </div>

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
                    ℹ️ This code is automatically assigned by the system and is unique to this record. It cannot be changed. Format: CLS-[company]-[number]
                  </div>
                </div>
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#6366f1', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Create Class
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Class Modal */}
      {showEditModal && editingClass && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowEditModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Edit Class</h3>
            
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Class Name *</label>
                <input type="text" required placeholder="e.g. Class 10, Grade 5" value={editingClass.class_name} onChange={e => setEditingClass({...editingClass, class_name: e.target.value})} />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Section</label>
                  <input type="text" placeholder="e.g. A, B" value={editingClass.section} onChange={e => setEditingClass({...editingClass, section: e.target.value})} />
                </div>
                <div>
                  <label>Total Students</label>
                  <input type="number" min="0" value={editingClass.total_students} onChange={e => setEditingClass({...editingClass, total_students: Number(e.target.value)})} />
                </div>
              </div>

              <div>
                <label>Class Teacher</label>
                <select value={editingClass.class_teacher_id} onChange={e => setEditingClass({...editingClass, class_teacher_id: e.target.value})}>
                  <option value="">-- Select Teacher --</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.name} (assigned: {t.subject_count})</option>)}
                </select>
              </div>

              <div>
                <label>Description</label>
                <textarea rows={3} placeholder="Notes..." value={editingClass.description} onChange={e => setEditingClass({...editingClass, description: e.target.value})} />
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#6366f1', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Update Student Count Modal */}
      {showStudentsModal && selectedClassForStudents && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 400, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowStudentsModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 12px' }}>Update Student Count</h3>
            <p style={{ color: '#64748b', fontSize: 14, margin: '0 0 24px' }}>Class: <strong>{selectedClassForStudents.class_name} ({selectedClassForStudents.section || "No Section"})</strong></p>
            
            <form onSubmit={handleStudentsSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Total Students</label>
                <input type="number" min="0" required value={newStudentCount} onChange={e => setNewStudentCount(Number(e.target.value))} />
              </div>
              
              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#6366f1', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Save Student Count
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
