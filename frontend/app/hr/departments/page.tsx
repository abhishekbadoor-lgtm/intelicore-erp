"use client";

import { useEffect, useState, useCallback } from "react";
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  Department,
} from "@/lib/hrApi";

const S = {
  page: { padding: "32px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 },
  title: { fontSize: 26, fontWeight: 700, color: "#e2e8f0", marginBottom: 4 },
  subtitle: { fontSize: 14, color: "#64748b" },
  btn: (variant: "primary" | "ghost" | "danger") => ({
    padding: "9px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", border: "none",
    background: variant === "primary" ? "linear-gradient(135deg,#6366f1,#818cf8)"
      : variant === "danger" ? "rgba(239,68,68,0.12)"
      : "rgba(99,102,241,0.1)",
    color: variant === "danger" ? "#f87171" : variant === "primary" ? "#fff" : "#818cf8",
  }),
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 16 },
  card: {
    background: "rgba(255,255,255,0.03)", border: "1px solid rgba(99,102,241,0.15)",
    borderRadius: 12, padding: 20, transition: "border-color 0.2s",
  },
  cardTitle: { fontSize: 17, fontWeight: 700, color: "#e2e8f0", marginBottom: 6 },
  cardDesc: { fontSize: 13, color: "#64748b", lineHeight: 1.5, minHeight: 36 },
  cardActions: { display: "flex", gap: 8, marginTop: 16 },
  modal: { position: "fixed" as const, inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 },
  modalBox: { background: "#1a1d2e", border: "1px solid rgba(99,102,241,0.3)", borderRadius: 14, padding: 28, width: 420, maxWidth: "95vw" },
  formGroup: { marginBottom: 16 },
  label: { display: "block", fontSize: 12, color: "#94a3b8", marginBottom: 6, fontWeight: 600 },
  formInput: { width: "100%", padding: "9px 12px", borderRadius: 8, border: "1px solid rgba(99,102,241,0.25)", background: "rgba(15,17,23,0.8)", color: "#e2e8f0", fontSize: 14, outline: "none", boxSizing: "border-box" as const },
};

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState({ name: "", description: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Department | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setDepartments(await getDepartments()); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setEditing(null); setForm({ name: "", description: "" }); setError(""); setShowModal(true); };
  const openEdit = (d: Department) => { setEditing(d); setForm({ name: d.name, description: d.description ?? "" }); setError(""); setShowModal(true); };

  const save = async () => {
    if (!form.name.trim()) { setError("Department name is required"); return; }
    setSaving(true); setError("");
    try {
      if (editing) { await updateDepartment(editing.id, form); }
      else { await createDepartment(form); }
      setShowModal(false); load();
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Save failed"); }
    finally { setSaving(false); }
  };

  const doDelete = async (d: Department) => {
    try { await deleteDepartment(d.id); load(); }
    catch (e: unknown) { alert(e instanceof Error ? e.message : "Delete failed"); }
    finally { setConfirmDelete(null); }
  };

  return (
    <div style={S.page}>
      <div style={S.header}>
        <div>
          <h1 style={S.title}>Departments</h1>
          <p style={S.subtitle}>{departments.length} departments configured</p>
        </div>
        <button style={S.btn("primary")} onClick={openAdd}>+ New Department</button>
      </div>

      {loading ? (
        <div style={{ color: "#64748b", textAlign: "center", padding: 60 }}>Loading…</div>
      ) : departments.length === 0 ? (
        <div style={{ color: "#64748b", textAlign: "center", padding: 60 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🏢</div>
          <div>No departments yet. Create your first one!</div>
        </div>
      ) : (
        <div style={S.grid}>
          {departments.map((dept) => (
            <div key={dept.id} style={S.card}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = "rgba(99,102,241,0.4)")}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = "rgba(99,102,241,0.15)")}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🏢</div>
              <div style={S.cardTitle}>{dept.name}</div>
              <div style={S.cardDesc}>{dept.description || <span style={{ fontStyle: "italic", opacity: 0.5 }}>No description</span>}</div>
              <div style={S.cardActions}>
                <button style={{ ...S.btn("ghost"), padding: "6px 14px", fontSize: 12 }} onClick={() => openEdit(dept)}>Edit</button>
                <button style={{ ...S.btn("danger"), padding: "6px 14px", fontSize: 12 }} onClick={() => setConfirmDelete(dept)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div style={S.modal} onClick={() => setShowModal(false)}>
          <div style={S.modalBox} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#e2e8f0", marginBottom: 20 }}>
              {editing ? "Edit Department" : "New Department"}
            </h2>
            {error && <div style={{ background: "rgba(239,68,68,0.1)", color: "#f87171", padding: "10px 14px", borderRadius: 8, marginBottom: 16, fontSize: 13 }}>{error}</div>}
            <div style={S.formGroup}>
              <label style={S.label}>Name *</label>
              <input style={S.formInput} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Engineering" />
            </div>
            <div style={S.formGroup}>
              <label style={S.label}>Description</label>
              <textarea style={{ ...S.formInput, minHeight: 80, resize: "vertical" }} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief description of this department…" />
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button style={S.btn("ghost")} onClick={() => setShowModal(false)}>Cancel</button>
              <button style={S.btn("primary")} onClick={save} disabled={saving}>{saving ? "Saving…" : editing ? "Update" : "Create"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDelete && (
        <div style={S.modal} onClick={() => setConfirmDelete(null)}>
          <div style={{ ...S.modalBox, width: 360 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 36, textAlign: "center", marginBottom: 12 }}>⚠️</div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#e2e8f0", textAlign: "center", marginBottom: 8 }}>Delete Department?</h2>
            <p style={{ color: "#94a3b8", textAlign: "center", marginBottom: 24, fontSize: 14 }}>
              Are you sure you want to delete <strong style={{ color: "#e2e8f0" }}>{confirmDelete.name}</strong>? This cannot be undone.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <button style={S.btn("ghost")} onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button style={S.btn("danger")} onClick={() => doDelete(confirmDelete)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
