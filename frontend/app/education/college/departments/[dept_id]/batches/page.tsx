"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Plus, Copy, Check, Edit2, Trash2, X, AlertTriangle, ArrowRight, Power } from "lucide-react";
import api from "@/lib/api";

export default function DepartmentBatchesPage({ params }: { params: Promise<{ dept_id: string }> }) {
  const { dept_id } = use(params);

  const [loading, setLoading] = useState(true);
  const [department, setDepartment] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [currentUserInfo, setCurrentUserInfo] = useState<any>(null);

  const isHod = currentUserInfo?.employee_id === department?.hod_employee_id || currentUserInfo?.role === "SuperAdmin" || currentUserInfo?.role === "Admin";

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingBatch, setEditingBatch] = useState<any>(null);
  const [showPermanentDeleteModal, setShowPermanentDeleteModal] = useState(false);
  const [batchToPermanentDelete, setBatchToPermanentDelete] = useState<any | null>(null);
  const [confirmDeleteName, setConfirmDeleteName] = useState("");

  // Form states
  const [formData, setFormData] = useState({
    academic_year: new Date().getFullYear().toString() + "-" + (new Date().getFullYear() + 2).toString(),
    number_of_semesters: 4
  });

  useEffect(() => {
    fetchData();
  }, [dept_id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [deptListRes, batchesRes, userRes] = await Promise.all([
        api.get("/education/college/departments"),
        api.get(`/education/college/departments/${dept_id}/batches`),
        api.get("/education/college/current-employee")
      ]);
      const currentDept = deptListRes.data.find((d: any) => d.id === Number(dept_id));
      setDepartment(currentDept);
      setBatches(batchesRes.data);
      setCurrentUserInfo(userRes.data);
    } catch (err) {
      console.error("Failed to load department or batches", err);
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
    if (!formData.academic_year) {
      alert("Please fill in all required fields.");
      return;
    }

    try {
      await api.post(`/education/college/departments/${dept_id}/batches`, {
        academic_year: formData.academic_year,
        number_of_semesters: Number(formData.number_of_semesters)
      });
      setShowAddModal(false);
      resetForm();
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to add batch.");
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBatch) return;

    try {
      await api.patch(`/education/college/batches/${editingBatch.id}`, {
        academic_year: editingBatch.academic_year,
        number_of_semesters: Number(editingBatch.number_of_semesters)
      });
      setShowEditModal(false);
      setEditingBatch(null);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update batch.");
    }
  };

  const handleDeactivate = async (batchId: number) => {
    if (!confirm("Are you sure you want to deactivate this batch? This will deactivate the batch and all its semesters.")) return;

    try {
      await api.delete(`/education/college/batches/${batchId}`);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to deactivate batch.");
    }
  };

  const handleToggleActive = async (batchId: number, currentStatus: boolean) => {
    try {
      await api.patch(`/education/college/batches/${batchId}`, {
        is_active: !currentStatus
      });
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update batch status.");
    }
  };

  const handlePermanentDelete = async (batchId: number) => {
    try {
      await api.delete(`/education/college/batches/${batchId}/permanent`);
      setShowPermanentDeleteModal(false);
      setBatchToPermanentDelete(null);
      setConfirmDeleteName("");
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to delete batch permanently.");
    }
  };

  const resetForm = () => {
    setFormData({
      academic_year: new Date().getFullYear().toString() + "-" + (new Date().getFullYear() + 2).toString(),
      number_of_semesters: 4
    });
  };

  if (loading || !department) {
    return <div style={{ color: "#94a3b8" }}>Loading batches...</div>;
  }

  return (
    <div>
      <style>{`
        input, select {
          width: 100%; padding: 12px 14px; border-radius: 10px; background: #0f172a;
          border: 1px solid #334155; color: white; font-size: 14px; outline: none; box-sizing: border-box;
          color-scheme: dark;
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
        <span style={{ color: '#fff' }}>Batches</span>
      </div>

      {/* Title Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1.5px' }}>
            {department.department_name} — Batches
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
            <Plus size={16} /> Add Batch
          </button>
        )}
      </div>

      {/* Batches Data Table */}
      <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
        {batches.length === 0 ? (
          <div style={{ padding: '80px 20px', textAlign: 'center', color: '#52525b' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>🎓</div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>No batches registered for this department.</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>Click "+ Add Batch" to start defining batches (e.g. MCA Junior Batch).</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#52525b', fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 800 }}>
                  <th style={{ padding: '12px 16px' }}>Code</th>
                  <th style={{ padding: '12px 16px' }}>Batch Name</th>
                  <th style={{ padding: '12px 16px' }}>Academic Year</th>
                  <th style={{ padding: '12px 16px' }}>Semesters</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  {isHod && <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)', fontSize: 14, color: '#e2e8f0' }}>
                    <td style={{ padding: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontFamily: 'monospace', padding: '2px 8px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', fontSize: 12, fontWeight: 600, color: '#34d399' }}>
                          {batch.entity_code}
                        </span>
                        <button onClick={() => handleCopy(batch.entity_code)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', color: '#71717a' }}>
                          {copiedCode === batch.entity_code ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </td>
                    <td style={{ padding: '16px', fontWeight: 700 }}>
                      {batch.batch_name}
                    </td>
                    <td style={{ padding: '16px', color: '#71717a' }}>{batch.academic_year}</td>
                    <td style={{ padding: '16px', fontWeight: 700 }}>
                      <Link href={`/education/college/batches/${batch.id}/semesters`} style={{ color: '#10b981', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {batch.semester_count || 0} Semesters <ArrowRight size={14} />
                      </Link>
                    </td>
                    <td style={{ padding: '16px' }}>
                      <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: batch.is_active ? '#34d399' : '#f87171' }}>
                        {batch.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {isHod && (
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 14, justifyContent: 'flex-end', alignItems: 'center' }}>
                          {/* Toggle Active status */}
                          <button 
                            onClick={() => handleToggleActive(batch.id, batch.is_active)} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: batch.is_active ? '#10b981' : '#64748b', display: 'flex', alignItems: 'center', padding: 4, transition: 'all 0.2s' }}
                            title={batch.is_active ? "Deactivate Batch" : "Activate Batch"}
                          >
                            <Power size={14} />
                          </button>

                          {/* Edit batch */}
                          <button 
                            onClick={() => {
                              setEditingBatch({
                                id: batch.id,
                                batch_name: batch.batch_name,
                                academic_year: batch.academic_year,
                                number_of_semesters: batch.number_of_semesters
                              });
                              setShowEditModal(true);
                            }} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#60a5fa', display: 'flex', alignItems: 'center', padding: 4 }}
                            title="Edit Batch"
                          >
                            <Edit2 size={14} />
                          </button>

                          {/* Delete permanently */}
                          <button 
                            onClick={() => {
                              setBatchToPermanentDelete(batch);
                              setShowPermanentDeleteModal(true);
                            }} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f43f5e', display: 'flex', alignItems: 'center', padding: 4 }}
                            title="Delete Permanently"
                          >
                            <Trash2 size={14} />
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

      {/* Add Batch Modal */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowAddModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Add Batch</h3>
            
            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              <div>
                <label>Academic Year *</label>
                <input type="text" required placeholder="e.g. 2026-2028" value={formData.academic_year} onChange={e => setFormData({...formData, academic_year: e.target.value})} />
              </div>

              <div>
                <label>Number of Semesters *</label>
                <select value={formData.number_of_semesters} onChange={e => setFormData({...formData, number_of_semesters: Number(e.target.value)})}>
                  {[1, 2, 3, 4, 5, 6, 8, 10].map(n => (
                    <option key={n} value={n}>{n} Semesters</option>
                  ))}
                </select>
              </div>

              {/* Info block */}
              <div style={{ padding: 16, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={16} style={{ color: '#a1a1aa', marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Semesters Auto-Generation</div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 4, lineHeight: '1.4' }}>
                    ℹ️ Creating a batch will automatically generate the specified number of semesters sequentially (e.g. Semester 1 to Semester 4) under this batch.
                  </div>
                </div>
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#10b981', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Create Batch
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Batch Modal */}
      {showEditModal && editingBatch && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 500, overflow: 'hidden', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowEditModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: '0 0 24px' }}>Edit Batch</h3>
            
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              <div>
                <label>Academic Year *</label>
                <input type="text" required placeholder="e.g. 2026-2028" value={editingBatch.academic_year} onChange={e => setEditingBatch({...editingBatch, academic_year: e.target.value})} />
              </div>

              <div>
                <label>Number of Semesters *</label>
                <select value={editingBatch.number_of_semesters} onChange={e => setEditingBatch({...editingBatch, number_of_semesters: Number(e.target.value)})}>
                  {[1, 2, 3, 4, 5, 6, 8, 10].map(n => (
                    <option key={n} value={n}>{n} Semesters</option>
                  ))}
                </select>
              </div>

              {/* Warning block */}
              <div style={{ padding: 16, background: 'rgba(244,63,94,0.02)', border: '1px solid rgba(244,63,94,0.1)', borderRadius: 12, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={16} style={{ color: '#f43f5e', marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Important Warning</div>
                  <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 4, lineHeight: '1.4' }}>
                    ⚠️ Reducing the number of semesters will attempt to delete the extra semesters. It will fail if any of those semesters have active subjects, students, exams, or timetables.
                  </div>
                </div>
              </div>

              <button type="submit" style={{ width: '100%', padding: '14px', borderRadius: 12, background: '#10b981', color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Custom Permanent Delete Confirmation Modal */}
      {showPermanentDeleteModal && batchToPermanentDelete !== null && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(244,63,94,0.3)', borderRadius: 24, width: '100%', maxWidth: 450, overflow: 'hidden', padding: 32, position: 'relative', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(244, 63, 94, 0.15)' }}>
            <button onClick={() => { setShowPermanentDeleteModal(false); setBatchToPermanentDelete(null); setConfirmDeleteName(""); }} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={20} />
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(244,63,94,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
                <Trash2 size={28} style={{ color: '#f43f5e' }} />
              </div>
              <h3 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Delete Batch Permanently</h3>
              <p style={{ color: '#a1a1aa', fontSize: 14, margin: '0 0 16px', lineHeight: '1.5' }}>
                Are you sure you want to permanently delete <strong>{batchToPermanentDelete.batch_name} ({batchToPermanentDelete.academic_year})</strong>?
              </p>
              
              <div style={{ padding: 14, background: 'rgba(244,63,94,0.05)', border: '1px solid rgba(244,63,94,0.15)', borderRadius: 12, display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 20, textAlign: 'left' }}>
                <AlertTriangle size={24} style={{ color: '#f43f5e', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Warning: Irreversible Action</div>
                  <div style={{ fontSize: 12, color: '#e2e8f0', marginTop: 4, lineHeight: '1.4' }}>
                    This will permanently delete the batch and all its <strong>semesters</strong>. This action cannot be undone and will fail if semesters have active assignments, students, or exams.
                  </div>
                </div>
              </div>

              <div style={{ width: '100%', marginBottom: 24, textAlign: 'left' }}>
                <label style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#94a3b8', display: 'block', marginBottom: 8 }}>
                  Type the Batch Name <span style={{ color: '#f43f5e', fontFamily: 'monospace' }}>"{batchToPermanentDelete.batch_name}"</span> to confirm:
                </label>
                <input 
                  type="text" 
                  placeholder="Type batch name here..." 
                  value={confirmDeleteName} 
                  onChange={e => setConfirmDeleteName(e.target.value)}
                  style={{ width: '100%', padding: '12px 14px', borderRadius: 10, background: '#09090b', border: '1px solid #27272a', color: 'white', fontSize: 14, outline: 'none' }}
                />
              </div>
              
              <div style={{ display: 'flex', gap: 12, width: '100%' }}>
                <button 
                  onClick={() => { setShowPermanentDeleteModal(false); setBatchToPermanentDelete(null); setConfirmDeleteName(""); }}
                  style={{ flex: 1, padding: '12px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', color: '#a1a1aa', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button 
                  onClick={() => handlePermanentDelete(batchToPermanentDelete.id)}
                  disabled={confirmDeleteName.trim().toLowerCase() !== batchToPermanentDelete.batch_name.toLowerCase()}
                  style={{ 
                    flex: 1, 
                    padding: '12px', 
                    borderRadius: 12, 
                    background: '#f43f5e', 
                    border: 'none', 
                    color: 'white', 
                    fontWeight: 700, 
                    cursor: 'pointer',
                    opacity: confirmDeleteName.trim().toLowerCase() === batchToPermanentDelete.batch_name.toLowerCase() ? 1 : 0.4 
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
