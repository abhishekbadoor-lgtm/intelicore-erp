"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { User, BookOpen, AlertTriangle } from "lucide-react";
import api from "@/lib/api";

export default function CollegeFacultyPage() {
  const [loading, setLoading] = useState(true);
  const [faculty, setFaculty] = useState<any[]>([]);

  useEffect(() => {
    fetchFaculty();
  }, []);

  const fetchFaculty = async () => {
    try {
      const res = await api.get("/education/college/faculty/available");
      setFaculty(res.data);
    } catch (err) {
      console.error("Failed to load college faculty workload", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div style={{ color: "#94a3b8" }}>Loading faculty workload...</div>;
  }

  return (
    <div>
      {/* Title Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1.5px' }}>Faculty Assignments</h1>
        <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: 14 }}>Track subject workloads, assignment counts, and teaching staff deployment across departments</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 24 }}>
        {faculty.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', padding: '80px 20px', textAlign: 'center', color: '#52525b', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24 }}>
            <User size={40} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
            <div style={{ fontSize: 16, fontWeight: 600 }}>No faculty registered.</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>Please add employees in the HR Module first.</div>
          </div>
        ) : (
          faculty.map(f => (
            <div key={f.id} style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                    👨‍🏫
                  </div>
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', margin: 0 }}>{f.name}</h3>
                    <span style={{ fontSize: 11, color: '#64748b' }}>{f.employee_code}</span>
                  </div>
                </div>
                
                <span style={{ 
                   padding: '4px 10px', 
                   borderRadius: 6, 
                   background: f.subject_count > 4 ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)', 
                   color: f.subject_count > 4 ? '#f87171' : '#34d399', 
                   fontSize: 11, 
                   fontWeight: 800 
                }}>
                  {f.subject_count} Courses
                </span>
              </div>

              <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 16 }}>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>Role & Focus</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#e2e8f0' }}>
                  <span>Designation</span>
                  <span style={{ color: '#fff', fontWeight: 600 }}>{f.designation || "Faculty Member"}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#e2e8f0', marginTop: 6 }}>
                  <span>Department</span>
                  <span style={{ color: '#10b981', fontWeight: 600 }}>{f.department_name || "General Staff"}</span>
                </div>
              </div>

              <div style={{ marginTop: 16 }}>
                {f.subject_count === 0 ? (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', color: '#f59e0b', fontSize: 11, fontWeight: 600 }}>
                    <AlertTriangle size={14} /> Standby status (no course load assigned)
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', color: '#34d399', fontSize: 11, fontWeight: 600 }}>
                    <BookOpen size={14} /> Active deployment
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
