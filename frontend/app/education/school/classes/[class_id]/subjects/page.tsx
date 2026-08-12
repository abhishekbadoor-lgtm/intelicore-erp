"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Plus, Copy, Check, Edit2, Trash2, X, AlertTriangle, User, Search } from "lucide-react";
import api from "@/lib/api";

export default function ClassSubjectsPage({ params }: { params: Promise<{ class_id: string }> }) {
  const { class_id } = use(params);
  
  const [loading, setLoading] = useState(true);
  const [classObj, setClassObj] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [availableTeachers, setAvailableTeachers] = useState<any[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Search filter for teacher assignments
  const [searchTeacher, setSearchTeacher] = useState("");

  // Modals / Drawer
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<any>(null);
  
  // Teacher Assignment state
  const [showAssignPanel, setShowAssignPanel] = useState(false);
  const [activeSubject, setActiveSubject] = useState<any>(null);
  const [assignmentIsPrimary, setAssignmentIsPrimary] = useState(true);
  const [activeSubjectTeachers, setActiveSubjectTeachers] = useState<any[]>([]);

  // Form states
  const [formData, setFormData] = useState({
    subject_name: "",
    subject_code_short: "",
    credits: 4,
    is_mandatory: true,
    description: ""
  });

  useEffect(() => {
    fetchData();
  }, [class_id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [clsListRes, subjRes, teachersRes] = await Promise.all([
        api.get("/education/school/classes"),
        api.get(`/education/school/classes/${class_id}/subjects`),
        api.get("/education/school/teachers/available")
      ]);
      
      const currentCls = clsListRes.data.find((c: any) => c.id === Number(class_id));
      setClassObj(currentCls);
      setSubjects(subjRes.data);
      setAvailableTeachers(teachersRes.data);
    } catch (err) {
      console.error("Failed to load class subjects details", err);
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
    if (!formData.subject_name) {
      alert("Please enter subject name.");
      return;
    }

    try {
      await api.post(`/education/school/classes/${class_id}/subjects`, {
        subject_name: formData.subject_name,
        subject_code_short: formData.subject_code_short || null,
        credits: formData.credits ? Number(formData.credits) : null,
        is_mandatory: formData.is_mandatory,
        description: formData.description || null
      });
      setShowAddModal(false);
      resetForm();
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to add subject.");
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;

    try {
      await api.patch(`/education/school/subjects/${editingSubject.id}`, {
        subject_name: editingSubject.subject_name,
        subject_code_short: editingSubject.subject_code_short || null,
        credits: editingSubject.credits ? Number(editingSubject.credits) : null,
        is_mandatory: editingSubject.is_mandatory,
        description: editingSubject.description || null
      });
      setShowEditModal(false);
      setEditingSubject(null);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update subject.");
    }
  };

  const handleDeactivate = async (subjectId: number) => {
    if (!confirm("Are you sure you want to deactivate this subject?")) return;

    try {
      await api.delete(`/education/school/subjects/${subjectId}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to deactivate subject.");
    }
  };

  // Assign panel triggers
  const openAssignPanel = async (subj: any) => {
    setActiveSubject(subj);
    setSearchTeacher("");
    setAssignmentIsPrimary(true);
    setShowAssignPanel(true);
    
    // Fetch currently assigned teachers for this subject
    try {
      const res = await api.get(`/education/school/subjects/${subj.id}/teachers`);
      setActiveSubjectTeachers(res.data);
    } catch (err) {
      console.error("Failed to load subject teachers", err);
    }
  };

  const handleAssignTeacher = async (employeeId: number) => {
    if (!activeSubject) return;
    try {
      await api.post(`/education/school/subjects/${activeSubject.id}/teachers`, {
        employee_id: employeeId,
        is_primary: assignmentIsPrimary
      });
      
      // Refresh active subject teachers list
      const res = await api.get(`/education/school/subjects/${activeSubject.id}/teachers`);
      setActiveSubjectTeachers(res.data);
      
      // Refresh flat workload lists
      const teachersRes = await api.get("/education/school/teachers/available");
      setAvailableTeachers(teachersRes.data);
      
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to assign teacher.");
    }
  };

  const handleRemoveAssignment = async (employeeId: number) => {
    if (!activeSubject) return;
    try {
      await api.delete(`/education/school/subjects/${activeSubject.id}/teachers/${employeeId}`);
      
      // Refresh list
      const res = await api.get(`/education/school/subjects/${activeSubject.id}/teachers`);
      setActiveSubjectTeachers(res.data);
      
      // Refresh workload
      const teachersRes = await api.get("/education/school/teachers/available");
      setAvailableTeachers(teachersRes.data);
      
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to remove teacher assignment.");
    }
  };

  const resetForm = () => {
    setFormData({
      subject_name: "",
      subject_code_short: "",
      credits: 4,
      is_mandatory: true,
      description: ""
    });
  };

  // Filter list of available teachers by search
  const filteredAvailableTeachers = availableTeachers.filter(t => 
    t.name.toLowerCase().includes(searchTeacher.toLowerCase()) || 
    t.employee_code.toLowerCase().includes(searchTeacher.toLowerCase())
  );

  if (loading || !classObj) {
    return <div style={{ color: "#94a3b8" }}>Loading curriculum details...</div>;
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
        .toggle-switch { position: relative; display: inline-block; width: 44px; height: 24px; }
        .toggle-switch input { opacity: 0; width: 0; height: 0; }
        .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #334155; transition: .4s; border-radius: 24px; }
        .slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .4s; border-radius: 50%; }
        input:checked + .slider { background-color: #6366f1; }
        input:checked + .slider:before { transform: translateX(20px); }
      `}</style>

      {/* Breadcrumb Navigation */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b' }}>
        <Link href="/education/school/classes" style={{ color: '#64748b', textDecoration: 'none' }}>Classes</Link>
        <span>/</span>
        <span style={{ color: '#818cf8' }}>{classObj.class_name} {classObj.section ? `(${classObj.section})` : ""}</span>
        <span>/</span>
        <span style={{ color: '#fff' }}>Subjects</span>
      </div>

      {/* Header section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1.5px' }}>
            {classObj.class_name} {classObj.section ? `(${classObj.section})` : ""} — Subjects
          </h1>
          <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: 14 }}>
            Class Code: <span style={{ fontFamily: 'monospace', color: '#c084fc', padding: '2px 6px', background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>{classObj.entity_code}</span> | Teacher: {classObj.teacher_name || "Unassigned"}
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          style={{ padding: '12px 20px', borderRadius: 12, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <Plus size={16} /> Add Subject
        </button>
      </div>

      {/* Subjects Table */}
      <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
        {subjects.length === 0 ? (
          <div style={{ padding: '80px 20px', textAlign: 'center', color: '#52525b' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>📚</div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>No subjects configured for this class.</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>Click "+ Add Subject" to build class curriculum.</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#52525b', fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 800 }}>
                  <th style={{ padding: '12px 16px' }}>Code</th>
                  <th style={{ padding: '12px 16px' }}>Subject Name</th>
                  <th style={{ padding: '12px 16px' }}>Short Code</th>
                  <th style={{ padding: '12px 16px' }}>Credits</th>
                  <th style={{ padding: '12px 16px' }}>Mandatory</th>
                  <th style={{ padding: '12px 16px' }}>Primary Teacher</th>
                  <th style={{ padding: '12px 16px' }}>Co-Teachers</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((sub) => {
                  const primaryTeacherObj = sub.teachers?.find((t: any) => t.is_primary);
                  const coTeachersList = sub.teachers?.filter((t: any) => !t.is_primary) || [];

                  return (
                    <tr key={sub.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)', fontSize: 14, color: '#e2e8f0' }}>
                      <td style={{ padding: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontFamily: 'monospace', padding: '2px 8px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', fontSize: 12, fontWeight: 600, color: '#c084fc' }}>
                            {sub.entity_code}
                          </span>
                          <button onClick={() => handleCopy(sub.entity_code)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', color: '#71717a' }}>
                            {copiedCode === sub.entity_code ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: '16px', fontWeight: 700 }}>{sub.subject_name}</td>
                      <td style={{ padding: '16px', color: '#71717a' }}>{sub.subject_code_short || "—"}</td>
                      <td style={{ padding: '16px' }}>{sub.credits || "—"}</td>
                      <td style={{ padding: '16px' }}>
                        <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 4, background: sub.is_mandatory ? 'rgba(99,102,241,0.1)' : 'rgba(255,255,255,0.05)', color: sub.is_mandatory ? '#818cf8' : '#71717a', fontWeight: 700 }}>
                          {sub.is_mandatory ? "YES" : "NO"}
                        </span>
                      </td>
                      <td style={{ padding: '16px' }}>
                        {primaryTeacherObj ? (
                          <span style={{ fontWeight: 500 }}>{primaryTeacherObj.employee?.name}</span>
                        ) : (
                          <button onClick={() => openAssignPanel(sub)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f59e0b', fontSize: 12, fontWeight: 700, padding: 0 }}>
                            + Assign Teacher
                          </button>
                        )}
                      </td>
                      <td style={{ padding: '16px', color: '#71717a' }}>
                        {coTeachersList.length > 0 ? (
                          <span>{coTeachersList.map((t: any) => t.employee?.name).join(", ")}</span>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td style={{ padding: '16px' }}>
                        <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: sub.is_active ? '#34d399' : '#f87171' }}>
                          {sub.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                          <button 
                            onClick={() => openAssignPanel(sub)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#34d399', fontSize: 12, fontWeight: 700 }}
                          >
                            Assign
                          </button>
                          <button 
                            onClick={() => {
                              setEditingSubject({
                                id: sub.id,
                                subject_name: sub.subject_name,
                                subject_code_short: sub.subject_code_short || "",
                                credits: sub.credits || 0,
                                is_mandatory: sub.is_mandatory,
                                description: sub.description || ""
                              });
                              setShowEditModal(true);
                            }}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#60a5fa' }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button 
                            onClick={() => handleDeactivate(sub.id)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171' }}
                            disabled={!sub.is_active}
                          >
                            <Trash2 size={14} style={{ opacity: sub.is_active ? 1 : 0.3 }} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Subject Modal */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowAddModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Add Subject</h3>
            
            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Subject Name *</label>
                <input type="text" required placeholder="e.g. Mathematics, English Literature" value={formData.subject_name} onChange={e => setFormData({...formData, subject_name: e.target.value})} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Short Code (admin usage)</label>
                  <input type="text" placeholder="e.g. MATH, ENG" value={formData.subject_code_short} onChange={e => setFormData({...formData, subject_code_short: e.target.value})} />
                </div>
                <div>
                  <label>Credits</label>
                  <input type="number" min="0" value={formData.credits} onChange={e => setFormData({...formData, credits: Number(e.target.value)})} />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifySelf: 'stretch', justifyContent: 'space-between', padding: '10px 0' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>Mandatory Subject</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Is this subject core to class curriculum?</div>
                </div>
                <label className="toggle-switch">
                  <input type="checkbox" checked={formData.is_mandatory} onChange={e => setFormData({...formData, is_mandatory: e.target.checked})} />
                  <span className="slider"></span>
                </label>
              </div>

              <div>
                <label>Description</label>
                <textarea rows={3} placeholder="Syllabus notes..." value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
              </div>

              {/* Code Preview */}
              <div style={{ padding: 16, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={16} style={{ color: '#a1a1aa', marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Subject Code (Auto-generated)</div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 4, lineHeight: '1.4' }}>
                    ℹ️ This code is automatically assigned by the system and is unique to this record. It cannot be changed. Format: SUB-[class_code]-[number]
                  </div>
                </div>
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#6366f1', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Create Subject
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Subject Modal */}
      {showEditModal && editingSubject && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowEditModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Edit Subject</h3>
            
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label>Subject Name *</label>
                <input type="text" required placeholder="e.g. Mathematics, English Literature" value={editingSubject.subject_name} onChange={e => setEditingSubject({...editingSubject, subject_name: e.target.value})} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Short Code</label>
                  <input type="text" placeholder="e.g. MATH, ENG" value={editingSubject.subject_code_short} onChange={e => setEditingSubject({...editingSubject, subject_code_short: e.target.value})} />
                </div>
                <div>
                  <label>Credits</label>
                  <input type="number" min="0" value={editingSubject.credits} onChange={e => setEditingSubject({...editingSubject, credits: Number(e.target.value)})} />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifySelf: 'stretch', justifyContent: 'space-between', padding: '10px 0' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>Mandatory Subject</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Is this subject core to class curriculum?</div>
                </div>
                <label className="toggle-switch">
                  <input type="checkbox" checked={editingSubject.is_mandatory} onChange={e => setEditingSubject({...editingSubject, is_mandatory: e.target.checked})} />
                  <span className="slider"></span>
                </label>
              </div>

              <div>
                <label>Description</label>
                <textarea rows={3} placeholder="Syllabus notes..." value={editingSubject.description} onChange={e => setEditingSubject({...editingSubject, description: e.target.value})} />
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#6366f1', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Teacher Assignment Side Panel / Modal */}
      {showAssignPanel && activeSubject && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: '#0f0f13', borderLeft: '1px solid rgba(255,255,255,0.08)', width: '100%', maxWidth: 450, height: '100vh', display: 'flex', flexDirection: 'column', padding: 32, boxSizing: 'border-box', position: 'relative' }}>
            <button onClick={() => setShowAssignPanel(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            
            <h3 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: '0 0 4px' }}>Assign Teacher</h3>
            <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 24px' }}>Subject: <strong>{activeSubject.subject_name}</strong></p>

            {/* Toggle primary / secondary */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
              <button 
                onClick={() => setAssignmentIsPrimary(true)}
                style={{ flex: 1, padding: '10px', borderRadius: 8, background: assignmentIsPrimary ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.02)', border: assignmentIsPrimary ? '1px solid #6366f1' : '1px solid rgba(255,255,255,0.05)', color: assignmentIsPrimary ? '#818cf8' : '#71717a', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', cursor: 'pointer' }}
              >
                Primary Teacher
              </button>
              <button 
                onClick={() => setAssignmentIsPrimary(false)}
                style={{ flex: 1, padding: '10px', borderRadius: 8, background: !assignmentIsPrimary ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.02)', border: !assignmentIsPrimary ? '1px solid #6366f1' : '1px solid rgba(255,255,255,0.05)', color: !assignmentIsPrimary ? '#818cf8' : '#71717a', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', cursor: 'pointer' }}
              >
                Co-Teacher
              </button>
            </div>

            {/* Search Box */}
            <div style={{ position: 'relative', marginBottom: 20 }}>
              <Search size={16} style={{ position: 'absolute', left: 14, top: 14, color: '#71717a' }} />
              <input type="text" placeholder="Search teacher by name/code..." value={searchTeacher} onChange={e => setSearchTeacher(e.target.value)} style={{ paddingLeft: 42, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }} />
            </div>

            {/* Available teachers list */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
              <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', color: '#52525b', letterSpacing: '0.5px', marginBottom: 4 }}>Available Staff</div>
              {filteredAvailableTeachers.length === 0 ? (
                <div style={{ color: '#71717a', fontSize: 12, padding: 8 }}>No matching teachers.</div>
              ) : (
                filteredAvailableTeachers.map(t => {
                  const isAlreadyAssigned = activeSubjectTeachers.some(a => a.employee_id === t.id);
                  return (
                    <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)', padding: 12, border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12 }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{t.name}</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          {t.designation || "Faculty"} · {t.employee_code}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 10, background: 'rgba(192,132,252,0.1)', color: '#c084fc', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>
                          {t.subject_count} Load
                        </span>
                        <button
                          disabled={isAlreadyAssigned}
                          onClick={() => handleAssignTeacher(t.id)}
                          style={{
                            padding: '6px 12px', borderRadius: 8, background: isAlreadyAssigned ? 'rgba(255,255,255,0.02)' : '#6366f1',
                            color: isAlreadyAssigned ? '#52525b' : 'white', border: 'none', fontSize: 11, fontWeight: 700, cursor: isAlreadyAssigned ? 'default' : 'pointer'
                          }}
                        >
                          {isAlreadyAssigned ? "Assigned" : "Assign"}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Currently assigned list */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 20 }}>
              <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', color: '#52525b', letterSpacing: '0.5px', marginBottom: 12 }}>Currently Assigned</div>
              {activeSubjectTeachers.length === 0 ? (
                <div style={{ color: '#71717a', fontSize: 12 }}>No teachers assigned yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {activeSubjectTeachers.map(a => (
                    <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: 12, borderRadius: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <User size={14} style={{ color: '#a1a1aa' }} />
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{a.employee?.name}</div>
                          <span style={{ fontSize: 9, background: a.is_primary ? 'rgba(99,102,241,0.1)' : 'rgba(255,255,255,0.05)', color: a.is_primary ? '#818cf8' : '#71717a', padding: '1px 4px', borderRadius: 4, fontWeight: 800, textTransform: 'uppercase' }}>
                            {a.is_primary ? "PRIMARY" : "CO-TEACHER"}
                          </span>
                        </div>
                      </div>
                      <button onClick={() => handleRemoveAssignment(a.employee_id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', fontSize: 12, fontWeight: 700 }}>
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
