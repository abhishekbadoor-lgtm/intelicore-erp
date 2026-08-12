"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Settings, Save, AlertTriangle, ShieldCheck } from "lucide-react";
import api from "@/lib/api";

export default function EducationSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<any>(null);

  // Form states
  const [formData, setFormData] = useState({
    institution_name: "",
    affiliation_board: "",
    established_year: 2026,
    address: "",
    phone: "",
    email: "",
    website: ""
  });

  useEffect(() => {
    const role = typeof window !== 'undefined' ? localStorage.getItem('role')?.toLowerCase() : null;
    if (role !== 'admin' && role !== 'superadmin') {
      router.push("/education/dashboard");
      return;
    }
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await api.get("/education/profile");
      if (res.data && res.data.configured) {
        setProfile(res.data);
        setFormData({
          institution_name: res.data.institution_name || "",
          affiliation_board: res.data.affiliation_board || "",
          established_year: res.data.established_year || new Date().getFullYear(),
          address: res.data.address || "",
          phone: res.data.phone || "",
          email: res.data.email || "",
          website: res.data.website || ""
        });
      }
    } catch (err) {
      console.error("Failed to load institution profile", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.patch("/education/profile", {
        institution_name: formData.institution_name || null,
        affiliation_board: formData.affiliation_board || null,
        established_year: formData.established_year ? Number(formData.established_year) : null,
        address: formData.address || null,
        phone: formData.phone || null,
        email: formData.email || null,
        website: formData.website || null
      });
      setProfile(res.data);
      alert("Settings saved successfully!");
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div style={{ color: "#94a3b8" }}>Loading settings configuration...</div>;
  }

  const isSchool = profile?.institution_type === "school";
  const brandColor = isSchool ? "#6366f1" : "#10b981";

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', fontFamily: 'Inter, sans-serif' }}>
      <style>{`
        input, select, textarea {
          width: 100%; padding: 12px 14px; border-radius: 10px; background: #0f172a;
          border: 1px solid #334155; color: white; font-size: 14px; outline: none; box-sizing: border-box;
        }
        input:focus, select:focus, textarea:focus { border-color: ${brandColor} !important; }
        label { display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 6px; letter-spacing: 0.5px; }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 32 }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Settings size={22} style={{ color: brandColor }} />
        </div>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1px' }}>Institution Settings</h1>
          <p style={{ color: '#64748b', margin: '2px 0 0', fontSize: 13 }}>Configure profile metadata and organizational attributes</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        
        {/* Read-only status block */}
        <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#fff' }}>Institution Archetype</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>This property is locked at database layer and cannot be modified.</div>
            </div>
            <span style={{ 
              padding: '6px 16px', 
              borderRadius: 20, 
              background: isSchool ? 'rgba(99,102,241,0.1)' : 'rgba(16,185,129,0.1)', 
              color: isSchool ? '#818cf8' : '#34d399', 
              fontSize: 11, 
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '1px',
              border: isSchool ? '1px solid rgba(99,102,241,0.2)' : '1px solid rgba(16,185,129,0.2)'
            }}>
              {isSchool ? "School Module" : "College Module"}
            </span>
          </div>
        </div>

        {/* Configuration fields */}
        <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
          
          <div>
            <label>Institution Name</label>
            <input type="text" placeholder="e.g. Oakridge High School, Stanford University" value={formData.institution_name} onChange={e => setFormData({...formData, institution_name: e.target.value})} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <label>Affiliation Board / Body</label>
              <input type="text" placeholder="e.g. CBSE, State Board, Ivy League" value={formData.affiliation_board} onChange={e => setFormData({...formData, affiliation_board: e.target.value})} />
            </div>
            <div>
              <label>Established Year</label>
              <input type="number" placeholder="e.g. 1998" value={formData.established_year} onChange={e => setFormData({...formData, established_year: Number(e.target.value)})} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <label>Contact Phone</label>
              <input type="text" placeholder="+1 (555) 019-2834" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
            </div>
            <div>
              <label>Contact Email</label>
              <input type="email" placeholder="admin@academy.edu" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
            </div>
          </div>

          <div>
            <label>Website URL</label>
            <input type="url" placeholder="https://academy.edu" value={formData.website} onChange={e => setFormData({...formData, website: e.target.value})} />
          </div>

          <div>
            <label>Physical Address</label>
            <textarea rows={3} placeholder="Street, City, Zip Code" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} />
          </div>

        </div>

        {/* Info Block */}
        <div style={{ padding: 16, background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <ShieldCheck size={18} style={{ color: brandColor, marginTop: 2 }} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Tenant Configuration Verified</div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, lineHeight: '1.4' }}>
              These metadata properties are exposed to core analytics reports, billing formats, and standard tenant headers across the Intelicore ERP platform.
            </div>
          </div>
        </div>

        <button 
          type="submit" 
          disabled={saving}
          style={{ 
            width: '100%', 
            padding: '16px', 
            borderRadius: 12, 
            background: brandColor, 
            color: 'white', 
            border: 'none', 
            fontWeight: 700, 
            cursor: saving ? 'default' : 'pointer', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            gap: 8,
            fontSize: 14
          }}
        >
          <Save size={16} /> {saving ? "Saving Changes..." : "Save Settings"}
        </button>

      </form>
    </div>
  );
}
