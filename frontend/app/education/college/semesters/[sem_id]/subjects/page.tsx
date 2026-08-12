"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Plus, Copy, Check, Edit2, Trash2, X, AlertTriangle, User, Search } from "lucide-react";
import api from "@/lib/api";

export default function CollegeSemesterSubjectsPage({ params }: { params: Promise<{ sem_id: string }> }) {
  const { sem_id } = use(params);

  const [loading, setLoading] = useState(true);
  const [departmentObj, setDepartmentObj] = useState<any>(null);
  const [semesterObj, setSemesterObj] = useState<any>(null);
  const [batchObj, setBatchObj] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [availableFaculty, setAvailableFaculty] = useState<any[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [currentUserInfo, setCurrentUserInfo] = useState<any>(null);

  const isHod = currentUserInfo?.employee_id === departmentObj?.hod_employee_id || currentUserInfo?.role === "SuperAdmin" || currentUserInfo?.role === "Admin";

  // Search filter for faculty assignments
  const [searchFaculty, setSearchFaculty] = useState("");

  // Modals / Drawer
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<any>(null);
  
  // Faculty Assignment state
  const [showAssignPanel, setShowAssignPanel] = useState(false);
  const [activeSubject, setActiveSubject] = useState<any>(null);
  const [assignmentIsPrimary, setAssignmentIsPrimary] = useState(true);
  const [activeSubjectFaculty, setActiveSubjectFaculty] = useState<any[]>([]);

  // Form states
  const [formData, setFormData] = useState({
    subject_name: "",
    subject_code_short: "",
    credits: 4,
    hours_per_week: 4,
    is_mandatory: true,
    description: ""
  });

  useEffect(() => {
    fetchData();
  }, [sem_id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch departments first to find parent department and semester details
      const deptsRes = await api.get("/education/college/departments");
      let foundSem: any = null;
      let foundDept: any = null;
      let foundBatch: any = null;

      // Find which department and batch contains this semester
      for (const dept of deptsRes.data) {
        const semsRes = await api.get(`/education/college/departments/${dept.id}/semesters`);
        const sem = semsRes.data.find((s: any) => s.id === Number(sem_id));
        if (sem) {
          foundSem = sem;
          foundDept = dept;
          
          if (sem.batch_id) {
            const batchesRes = await api.get(`/education/college/departments/${dept.id}/batches`);
            foundBatch = batchesRes.data.find((b: any) => b.id === sem.batch_id);
          }
          break;
        }
      }

      setDepartmentObj(foundDept);
      setSemesterObj(foundSem);
      setBatchObj(foundBatch);

      const [subjRes, facultyRes, userRes] = await Promise.all([
        api.get(`/education/college/semesters/${sem_id}/subjects`),
        api.get(`/education/college/faculty/available?department_id=${foundDept.id}`),
        api.get("/education/college/current-employee")
      ]);

      setSubjects(subjRes.data);
      setAvailableFaculty(facultyRes.data);
      setCurrentUserInfo(userRes.data);
    } catch (err) {
      console.error("Failed to load college semester subject details", err);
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
      await api.post(`/education/college/semesters/${sem_id}/subjects`, {
        subject_name: formData.subject_name,
        subject_code_short: formData.subject_code_short || null,
        credits: formData.credits ? Number(formData.credits) : null,
        hours_per_week: formData.hours_per_week ? Number(formData.hours_per_week) : null,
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
      await api.patch(`/education/college/subjects/${editingSubject.id}`, {
        subject_name: editingSubject.subject_name,
        subject_code_short: editingSubject.subject_code_short || null,
        credits: editingSubject.credits ? Number(editingSubject.credits) : null,
        hours_per_week: editingSubject.hours_per_week ? Number(editingSubject.hours_per_week) : null,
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
      await api.delete(`/education/college/subjects/${subjectId}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to deactivate subject.");
    }
  };

  // Assign panel triggers
  const openAssignPanel = async (subj: any) => {
    setActiveSubject(subj);
    setSearchFaculty("");
    setAssignmentIsPrimary(true);
    setShowAssignPanel(true);
    
    // Fetch currently assigned faculty for this subject
    try {
      const res = await api.get(`/education/college/subjects/${subj.id}/faculty`);
      setActiveSubjectFaculty(res.data);
    } catch (err) {
      console.error("Failed to load subject faculty", err);
    }
  };

  const handleAssignFaculty = async (employeeId: number) => {
    if (!activeSubject) return;
    try {
      await api.post(`/education/college/subjects/${activeSubject.id}/faculty`, {
        employee_id: employeeId,
        is_primary: assignmentIsPrimary
      });
      
      // Refresh active subject faculty list
      const res = await api.get(`/education/college/subjects/${activeSubject.id}/faculty`);
      setActiveSubjectFaculty(res.data);
      
      // Refresh flat workload lists
      const facultyRes = await api.get(`/education/college/faculty/available?department_id=${departmentObj.id}`);
      setAvailableFaculty(facultyRes.data);
      
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to assign faculty member.");
    }
  };

  const handleRemoveAssignment = async (employeeId: number) => {
    if (!activeSubject) return;
    try {
      await api.delete(`/education/college/subjects/${activeSubject.id}/faculty/${employeeId}`);
      
      // Refresh list
      const res = await api.get(`/education/college/subjects/${activeSubject.id}/faculty`);
      setActiveSubjectFaculty(res.data);
      
      // Refresh workload
      const facultyRes = await api.get(`/education/college/faculty/available?department_id=${departmentObj.id}`);
      setAvailableFaculty(facultyRes.data);
      
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to remove faculty assignment.");
    }
  };

  const resetForm = () => {
    setFormData({
      subject_name: "",
      subject_code_short: "",
      credits: 4,
      hours_per_week: 4,
      is_mandatory: true,
      description: ""
    });
  };

  // Filter list of available faculty by search
  const filteredAvailableFaculty = availableFaculty.filter(f => 
    f.name.toLowerCase().includes(searchFaculty.toLowerCase()) || 
    f.employee_code.toLowerCase().includes(searchFaculty.toLowerCase())
  );

  if (loading || !semesterObj || !departmentObj) {
    return <div style={{ color: "#94a3b8" }}>Loading curriculum details...</div>;
  }

  return (
    <div>
      <style>{`
        input, select, textarea {
          width: 100%; padding: 12px 14px; border-radius: 10px; background: #0f172a;
          border: 1px solid #334155; color: white; font-size: 14px; outline: none; box-sizing: border-box;
        }
        input:focus, select:focus, textarea:focus { border-color: #10b981 !important; }
        label { display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 6px; letter-spacing: 0.5px; }
        .toggle-switch { position: relative; display: inline-block; width: 44px; height: 24px; }
        .toggle-switch input { opacity: 0; width: 0; height: 0; }
        .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #334155; transition: .4s; border-radius: 24px; }
        .slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .4s; border-radius: 50%; }
        input:checked + .slider { background-color: #10b981; }
        input:checked + .slider:before { transform: translateX(20px); }
      `}</style>

      {/* Breadcrumb Navigation */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b' }}>
        <Link href="/education/college/departments" style={{ color: '#64748b', textDecoration: 'none' }}>Departments</Link>
        <span>/</span>
        {batchObj ? (
          <>
            <Link href={`/education/college/departments/${departmentObj.id}/batches`} style={{ color: '#64748b', textDecoration: 'none' }}>
              {departmentObj.department_short || departmentObj.department_name}
            </Link>
            <span>/</span>
            <Link href={`/education/college/batches/${batchObj.id}/semesters`} style={{ color: '#64748b', textDecoration: 'none' }}>
              {batchObj.batch_name}
            </Link>
          </>
        ) : (
          <Link href={`/education/college/departments/${departmentObj.id}/semesters`} style={{ color: '#64748b', textDecoration: 'none' }}>
            {departmentObj.department_short || departmentObj.department_name}
          </Link>
        )}
        <span>/</span>
        <span style={{ color: '#10b981' }}>{semesterObj.semester_name}</span>
        <span>/</span>
        <span style={{ color: '#fff' }}>Subjects</span>
      </div>

      {/* Header section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1.5px' }}>
            {semesterObj.semester_name} — Subjects
          </h1>
          <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: 14 }}>
            Semester Code: <span style={{ fontFamily: 'monospace', color: '#34d399', padding: '2px 6px', background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>{semesterObj.entity_code}</span> | Department: {departmentObj.department_name} ({semesterObj.academic_year})
          </p>
        </div>
        {isHod && (
          <button
            onClick={() => setShowAddModal(true)}
            style={{ padding: '12px 20px', borderRadius: 12, background: '#10b981', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <Plus size={16} /> Add Subject
          </button>
        )}
      </div>

      {/* Subjects Table */}
      <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
        {subjects.length === 0 ? (
          <div style={{ padding: '80px 20px', textAlign: 'center', color: '#52525b' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>📚</div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>No subjects configured for this semester.</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>Click "+ Add Subject" to build semester curriculum.</div>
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
                  <th style={{ padding: '12px 16px' }}>Hours/Week</th>
                  <th style={{ padding: '12px 16px' }}>Mandatory</th>
                  <th style={{ padding: '12px 16px' }}>Primary Faculty</th>
                  <th style={{ padding: '12px 16px' }}>Co-Faculty</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  {isHod && <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {subjects.map((sub) => {
                  const primaryFacultyObj = sub.faculty?.find((f: any) => f.is_primary);
                  const coFacultyList = sub.faculty?.filter((f: any) => !f.is_primary) || [];

                  return (
                    <tr key={sub.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)', fontSize: 14, color: '#e2e8f0' }}>
                      <td style={{ padding: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontFamily: 'monospace', padding: '2px 8px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', fontSize: 12, fontWeight: 600, color: '#34d399' }}>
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
                      <td style={{ padding: '16px' }}>{sub.hours_per_week || "—"}</td>
                      <td style={{ padding: '16px' }}>
                        <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 4, background: sub.is_mandatory ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.05)', color: sub.is_mandatory ? '#34d399' : '#71717a', fontWeight: 700 }}>
                          {sub.is_mandatory ? "YES" : "NO"}
                        </span>
                      </td>
                      <td style={{ padding: '16px' }}>
                        {primaryFacultyObj ? (
                          <span style={{ fontWeight: 500 }}>{primaryFacultyObj.employee?.name}</span>
                        ) : (
                          isHod ? (
                            <button onClick={() => openAssignPanel(sub)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f59e0b', fontSize: 12, fontWeight: 700, padding: 0 }}>
                              + Assign Faculty
                            </button>
                          ) : (
                            <span style={{ color: '#71717a', fontSize: 12 }}>Unassigned</span>
                          )
                        )}
                      </td>
                      <td style={{ padding: '16px', color: '#71717a' }}>
                        {coFacultyList.length > 0 ? (
                          <span>{coFacultyList.map((f: any) => f.employee?.name).join(", ")}</span>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td style={{ padding: '16px' }}>
                        <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: sub.is_active ? '#34d399' : '#f87171' }}>
                          {sub.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      {isHod && (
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
                                  hours_per_week: sub.hours_per_week || 0,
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
                      )}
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
                <input type="text" required placeholder="e.g. Distributed Systems, Microprocessors" value={formData.subject_name} onChange={e => setFormData({...formData, subject_name: e.target.value})} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Short Code</label>
                  <input type="text" placeholder="e.g. CS-401, EC-302" value={formData.subject_code_short} onChange={e => setFormData({...formData, subject_code_short: e.target.value})} />
                </div>
                <div>
                  <label>Credits</label>
                  <input type="number" min="0" value={formData.credits} onChange={e => setFormData({...formData, credits: Number(e.target.value)})} />
                </div>
              </div>

              <div>
                <label>Hours Per Week</label>
                <input type="number" min="0" value={formData.hours_per_week} onChange={e => setFormData({...formData, hours_per_week: Number(e.target.value)})} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifySelf: 'stretch', justifyContent: 'space-between', padding: '10px 0' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>Mandatory Subject</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Is this subject core to semester curriculum?</div>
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
                    ℹ️ The code is generated sequentially under this semester. Format: SUB-[semester_code]-[number]
                  </div>
                </div>
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#10b981', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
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
                <input type="text" required placeholder="Subject name..." value={editingSubject.subject_name} onChange={e => setEditingSubject({...editingSubject, subject_name: e.target.value})} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label>Short Code</label>
                  <input type="text" placeholder="Short code..." value={editingSubject.subject_code_short} onChange={e => setEditingSubject({...editingSubject, subject_code_short: e.target.value})} />
                </div>
                <div>
                  <label>Credits</label>
                  <input type="number" min="0" value={editingSubject.credits} onChange={e => setEditingSubject({...editingSubject, credits: Number(e.target.value)})} />
                </div>
              </div>

              <div>
                <label>Hours Per Week</label>
                <input type="number" min="0" value={editingSubject.hours_per_week} onChange={e => setEditingSubject({...editingSubject, hours_per_week: Number(e.target.value)})} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifySelf: 'stretch', justifyContent: 'space-between', padding: '10px 0' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>Mandatory Subject</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Is this subject core to semester curriculum?</div>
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

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#10b981', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Faculty Assignment Side Panel / Drawer */}
      {showAssignPanel && activeSubject && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: '#0f0f13', borderLeft: '1px solid rgba(255,255,255,0.08)', width: '100%', maxWidth: 450, height: '100vh', display: 'flex', flexDirection: 'column', padding: 32, boxSizing: 'border-box', position: 'relative' }}>
            <button onClick={() => setShowAssignPanel(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            
            <h3 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: '0 0 4px' }}>Assign Faculty</h3>
            <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 24px' }}>Subject: <strong>{activeSubject.subject_name}</strong></p>

            {/* Toggle primary / secondary */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
              <button 
                onClick={() => setAssignmentIsPrimary(true)}
                style={{ flex: 1, padding: '10px', borderRadius: 8, background: assignmentIsPrimary ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.02)', border: assignmentIsPrimary ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.05)', color: assignmentIsPrimary ? '#34d399' : '#71717a', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', cursor: 'pointer' }}
              >
                Primary Faculty
              </button>
              <button 
                onClick={() => setAssignmentIsPrimary(false)}
                style={{ flex: 1, padding: '10px', borderRadius: 8, background: !assignmentIsPrimary ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.02)', border: !assignmentIsPrimary ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.05)', color: !assignmentIsPrimary ? '#34d399' : '#71717a', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', cursor: 'pointer' }}
              >
                Co-Faculty
              </button>
            </div>

            {/* Search Box */}
            <div style={{ position: 'relative', marginBottom: 20 }}>
              <Search size={16} style={{ position: 'absolute', left: 14, top: 14, color: '#71717a' }} />
              <input type="text" placeholder="Search faculty by name/code..." value={searchFaculty} onChange={e => setSearchFaculty(e.target.value)} style={{ paddingLeft: 42, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }} />
            </div>

            {/* Available faculty list */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
              <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', color: '#52525b', letterSpacing: '0.5px', marginBottom: 4 }}>Available Staff</div>
              {filteredAvailableFaculty.length === 0 ? (
                <div style={{ color: '#71717a', fontSize: 12, padding: 8 }}>No matching faculty members.</div>
              ) : (
                filteredAvailableFaculty.map(f => {
                  const isAlreadyAssigned = activeSubjectFaculty.some(a => a.employee_id === f.id);
                  return (
                    <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)', padding: 12, border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12 }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{f.name}</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          {f.designation || "Faculty"} · {f.employee_code}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 10, background: 'rgba(52,211,153,0.1)', color: '#34d399', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>
                          {f.subject_count} Load
                        </span>
                        <button
                          disabled={isAlreadyAssigned}
                          onClick={() => handleAssignFaculty(f.id)}
                          style={{
                            padding: '6px 12px', borderRadius: 8, background: isAlreadyAssigned ? 'rgba(255,255,255,0.02)' : '#10b981',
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
              {activeSubjectFaculty.length === 0 ? (
                <div style={{ color: '#71717a', fontSize: 12 }}>No faculty members assigned yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {activeSubjectFaculty.map(a => (
                    <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: 12, borderRadius: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <User size={14} style={{ color: '#a1a1aa' }} />
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{a.employee?.name}</div>
                          <span style={{ fontSize: 9, background: a.is_primary ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.05)', color: a.is_primary ? '#34d399' : '#71717a', padding: '1px 4px', borderRadius: 4, fontWeight: 800, textTransform: 'uppercase' }}>
                            {a.is_primary ? "PRIMARY" : "CO-FACULTY"}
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
