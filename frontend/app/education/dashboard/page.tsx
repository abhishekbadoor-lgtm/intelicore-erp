"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  Plus, Settings, School, GraduationCap, Copy, Check, ChevronDown, ChevronUp, Users, BookOpen, UserCheck, AlertCircle 
} from "lucide-react";
import api from "@/lib/api";

export default function EducationDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // School Data State
  const [classes, setClasses] = useState<any[]>([]);
  const [expandedClasses, setExpandedClasses] = useState<Record<number, boolean>>({});
  const [classSubjects, setClassSubjects] = useState<Record<number, any[]>>({});

  // College Data State
  const [departments, setDepartments] = useState<any[]>([]);
  const [expandedDepts, setExpandedDepts] = useState<Record<number, boolean>>({});
  const [deptSemesters, setDeptSemesters] = useState<Record<number, any[]>>({});

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const profileRes = await api.get("/education/profile");
      if (profileRes.data && profileRes.data.configured) {
        const prof = profileRes.data;
        setProfile(prof);
        
        if (prof.institution_type === "school") {
          const classesRes = await api.get("/education/school/classes");
          setClasses(classesRes.data);
        } else {
          const deptsRes = await api.get("/education/college/departments");
          setDepartments(deptsRes.data);
        }
      } else {
        router.push("/education/setup");
      }
    } catch (err) {
      console.error("Dashboard: Error fetching data", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // School Row Expand Handler
  const toggleClassExpand = async (classId: number) => {
    const isExpanded = !!expandedClasses[classId];
    setExpandedClasses(prev => ({ ...prev, [classId]: !isExpanded }));
    
    if (!isExpanded && !classSubjects[classId]) {
      try {
        const subjsRes = await api.get(`/education/school/classes/${classId}/subjects`);
        setClassSubjects(prev => ({ ...prev, [classId]: subjsRes.data }));
      } catch (err) {
        console.error("Failed to load subjects for class", classId, err);
      }
    }
  };

  // College Row Expand Handler
  const toggleDeptExpand = async (deptId: number) => {
    const isExpanded = !!expandedDepts[deptId];
    setExpandedDepts(prev => ({ ...prev, [deptId]: !isExpanded }));
    
    if (!isExpanded && !deptSemesters[deptId]) {
      try {
        const semsRes = await api.get(`/education/college/departments/${deptId}/semesters`);
        setDeptSemesters(prev => ({ ...prev, [deptId]: semsRes.data }));
      } catch (err) {
        console.error("Failed to load semesters for dept", deptId, err);
      }
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '80vh', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const instType = profile?.institution_type || "school";
  const instName = profile?.institution_name || "Educational Institution";
  const isSchool = instType === "school";

  // Compute school KPIs
  const totalClasses = classes.length;
  const totalSubjectsCount = classes.reduce((sum, c) => sum + (c.subject_count || 0), 0);
  const classesWithoutTeacher = classes.filter(c => !c.class_teacher_id).length;
  const activeClassesCount = classes.filter(c => c.is_active).length;

  // Compute college KPIs
  const totalDepts = departments.length;
  const totalSemsCount = departments.reduce((sum, d) => sum + (d.semester_count || 0), 0);
  const totalCollegeSubjects = departments.reduce((sum, d) => sum + (d.subject_count || 0), 0);
  const activeDeptsCount = departments.filter(d => d.is_active).length;

  return (
    <div style={{ fontFamily: "Inter, sans-serif" }}>
      {/* Header section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-1px' }}>
              {instName}
            </h1>
            <span style={{ 
              padding: '4px 12px', 
              borderRadius: 20, 
              background: isSchool ? 'rgba(99,102,241,0.1)' : 'rgba(16,185,129,0.1)', 
              color: isSchool ? '#818cf8' : '#34d399', 
              fontSize: 11, 
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '1px',
              border: isSchool ? '1px solid rgba(99,102,241,0.2)' : '1px solid rgba(16,185,129,0.2)'
            }}>
              {isSchool ? "School Archetype" : "College Archetype"}
            </span>
          </div>
          <p style={{ color: '#52525b', margin: '4px 0 0', fontSize: 14 }}>
            System Core Dashboard for Education vertical
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <span style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: 8, 
            padding: '10px 16px', 
            borderRadius: 12, 
            background: 'rgba(255,255,255,0.02)', 
            border: '1px solid rgba(255,255,255,0.05)', 
            fontSize: 13,
            color: '#a1a1aa',
            fontWeight: 600
          }}>
            📅 Year: {profile?.established_year || "2025-2026"}
          </span>
          <Link href="/education/settings" style={{ textDecoration: 'none' }}>
            <button style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 8, 
              padding: '10px 16px', 
              borderRadius: 12, 
              background: 'rgba(255,255,255,0.02)', 
              border: '1px solid rgba(255,255,255,0.05)', 
              color: '#fff', 
              cursor: 'pointer', 
              fontSize: 13,
              fontWeight: 600
            }}>
              <Settings size={15} /> Configure Profile
            </button>
          </Link>
        </div>
      </div>

      {isSchool ? (
        /* SCHOOL DASHBOARD LAYOUT */
        <div>
          {/* Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 24, marginBottom: 40 }}>
            <KPICard label="Total Classes" value={totalClasses} subtext={`${activeClassesCount} Active`} icon="🏫" />
            <KPICard label="Total Subjects" value={totalSubjectsCount} subtext="Across all grades" icon="📚" />
            <KPICard label="Active Classrooms" value={activeClassesCount} subtext="nominal deployment" icon="📋" />
            <KPICard label="Unassigned Teachers" value={classesWithoutTeacher} subtext="requires attention" icon="⚠️" color={classesWithoutTeacher > 0 ? "#f87171" : "#10b981"} />
          </div>

          {/* Quick Actions */}
          <div style={{ display: 'flex', gap: 16, marginBottom: 40 }}>
            <Link href="/education/school/classes" style={{ textDecoration: 'none' }}>
              <button style={{ padding: '12px 20px', borderRadius: 12, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Plus size={16} /> Manage Classes
              </button>
            </Link>
            <Link href="/education/school/teachers" style={{ textDecoration: 'none' }}>
              <button style={{ padding: '12px 20px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                Assign Teachers
              </button>
            </Link>
          </div>

          {/* Classes Table */}
          <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
            <h3 style={{ margin: '0 0 24px', fontSize: 18, fontWeight: 800, color: '#fff' }}>Classes Overview</h3>

            {classes.length === 0 ? (
              <div style={{ padding: '80px 20px', textAlign: 'center', color: '#52525b', border: '1px dashed rgba(255,255,255,0.05)', borderRadius: 16 }}>
                <School size={40} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
                <div style={{ fontSize: 16, fontWeight: 600 }}>No classes deployed.</div>
                <div style={{ fontSize: 14, marginTop: 8 }}>Click "+ Manage Classes" to get started.</div>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#52525b', fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 800 }}>
                      <th style={{ padding: '12px 16px' }}>Code</th>
                      <th style={{ padding: '12px 16px' }}>Class</th>
                      <th style={{ padding: '12px 16px' }}>Section</th>
                      <th style={{ padding: '12px 16px' }}>Academic Year</th>
                      <th style={{ padding: '12px 16px' }}>Class Teacher</th>
                      <th style={{ padding: '12px 16px' }}>Subjects</th>
                      <th style={{ padding: '12px 16px' }}>Status</th>
                      <th style={{ padding: '12px 16px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classes.map((cls) => {
                      const isExpanded = !!expandedClasses[cls.id];
                      return (
                        <>
                          <tr key={cls.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)', fontSize: 14, color: '#e2e8f0' }}>
                            {/* Code Badge */}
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
                            <td style={{ padding: '16px', fontWeight: 600 }}>{cls.class_name}</td>
                            <td style={{ padding: '16px' }}>{cls.section || "N/A"}</td>
                            <td style={{ padding: '16px', color: '#71717a' }}>{cls.academic_year}</td>
                            <td style={{ padding: '16px' }}>
                              {cls.teacher_name ? (
                                <span style={{ color: '#fff', fontWeight: 500 }}>{cls.teacher_name}</span>
                              ) : (
                                <span style={{ color: '#f59e0b', fontSize: 12, fontWeight: 600 }}>⚠️ Not Assigned</span>
                              )}
                            </td>
                            <td style={{ padding: '16px', fontWeight: 700 }}>{cls.subject_count}</td>
                            <td style={{ padding: '16px' }}>
                              <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: cls.is_active ? '#34d399' : '#f87171' }}>
                                {cls.is_active ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td style={{ padding: '16px' }}>
                              <button 
                                onClick={() => toggleClassExpand(cls.id)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#818cf8', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600 }}
                              >
                                {isExpanded ? (
                                  <>Hide Subjects <ChevronUp size={14} /></>
                                ) : (
                                  <>View Subjects <ChevronDown size={14} /></>
                                )}
                              </button>
                            </td>
                          </tr>

                          {/* Expanded row details */}
                          {isExpanded && (
                            <tr>
                              <td colSpan={8} style={{ padding: '12px 24px', background: 'rgba(255,255,255,0.01)' }}>
                                <div style={{ borderLeft: '2px solid #6366f1', paddingLeft: 20, margin: '8px 0' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                    <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', color: '#71717a' }}>Curriculum List</div>
                                    <Link href={`/education/school/classes/${cls.id}/subjects`} style={{ textDecoration: 'none' }}>
                                      <button style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(99,102,241,0.1)', color: '#818cf8', border: '1px solid rgba(99,102,241,0.2)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                                        + Manage Subjects
                                      </button>
                                    </Link>
                                  </div>

                                  {!classSubjects[cls.id] ? (
                                    <div style={{ color: '#71717a', fontSize: 12 }}>Loading subjects...</div>
                                  ) : classSubjects[cls.id].length === 0 ? (
                                    <div style={{ color: '#71717a', fontSize: 12 }}>No subjects assigned to this class.</div>
                                  ) : (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
                                      {classSubjects[cls.id].map(sub => (
                                        <div key={sub.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', padding: 12, borderRadius: 12 }}>
                                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                            <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#c084fc' }}>{sub.entity_code}</span>
                                            <span style={{ fontSize: 10, background: sub.is_mandatory ? 'rgba(99,102,241,0.1)' : 'rgba(255,255,255,0.05)', color: sub.is_mandatory ? '#818cf8' : '#71717a', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>
                                              {sub.is_mandatory ? "MANDATORY" : "ELECTIVE"}
                                            </span>
                                          </div>
                                          <div style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>{sub.subject_name}</div>
                                          <div style={{ fontSize: 11, color: '#71717a', marginTop: 4 }}>
                                            Teachers: {sub.teachers?.length || 0} assigned
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* COLLEGE DASHBOARD LAYOUT */
        <div>
          {/* Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 24, marginBottom: 40 }}>
            <KPICard label="Departments" value={totalDepts} subtext={`${activeDeptsCount} Active`} icon="🏛️" />
            <KPICard label="Semesters" value={totalSemsCount} subtext="Tracked terms" icon="🗓️" />
            <KPICard label="College Subjects" value={totalCollegeSubjects} subtext="Credit courses" icon="📚" />
            <KPICard label="Operational Status" value="Nominal" subtext="All systems active" icon="✓" color="#10b981" />
          </div>

          {/* Quick Actions */}
          <div style={{ display: 'flex', gap: 16, marginBottom: 40 }}>
            <Link href="/education/college/departments" style={{ textDecoration: 'none' }}>
              <button style={{ padding: '12px 20px', borderRadius: 12, background: '#10b981', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Plus size={16} /> Manage Departments
              </button>
            </Link>
            <Link href="/education/college/faculty" style={{ textDecoration: 'none' }}>
              <button style={{ padding: '12px 20px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                Faculty Workspace
              </button>
            </Link>
          </div>

          {/* Departments Overview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>Academic Departments</h3>

            {departments.length === 0 ? (
              <div style={{ padding: '80px 20px', textAlign: 'center', color: '#52525b', border: '1px dashed rgba(255,255,255,0.05)', borderRadius: 16 }}>
                <GraduationCap size={40} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
                <div style={{ fontSize: 16, fontWeight: 600 }}>No departments configured.</div>
                <div style={{ fontSize: 14, marginTop: 8 }}>Click "+ Manage Departments" to start building your college tree.</div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 20 }}>
                {departments.map((dept) => {
                  const isExpanded = !!expandedDepts[dept.id];
                  return (
                    <div key={dept.id} style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 24 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                          <span style={{ fontFamily: 'monospace', padding: '2px 8px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', fontSize: 12, fontWeight: 600, color: '#34d399' }}>
                            {dept.entity_code}
                          </span>
                          <div>
                            <h4 style={{ fontSize: 18, fontWeight: 800, color: '#fff', margin: 0 }}>{dept.department_name}</h4>
                            <span style={{ fontSize: 12, color: '#71717a' }}>
                              HOD: {dept.hod_name || "Unassigned"} | Students: {dept.total_students}
                            </span>
                          </div>
                        </div>
                        
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                          <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 600 }}>
                            {dept.semester_count} Semesters
                          </span>
                          <button 
                            onClick={() => toggleDeptExpand(dept.id)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#34d399', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600 }}
                          >
                            {isExpanded ? (
                              <>Hide Details <ChevronUp size={14} /></>
                            ) : (
                              <>View Semesters <ChevronDown size={14} /></>
                            )}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', marginTop: 20, paddingTop: 20 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#71717a' }}>Semesters & Term Config</div>
                            <Link href={`/education/college/departments/${dept.id}/semesters`} style={{ textDecoration: 'none' }}>
                              <button style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(16,185,129,0.1)', color: '#34d399', border: '1px solid rgba(16,185,129,0.2)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                                + Manage Semesters
                              </button>
                            </Link>
                          </div>

                          {!deptSemesters[dept.id] ? (
                            <div style={{ color: '#71717a', fontSize: 12 }}>Loading semesters...</div>
                          ) : deptSemesters[dept.id].length === 0 ? (
                            <div style={{ color: '#71717a', fontSize: 12 }}>No semesters configured for this department.</div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                              {deptSemesters[dept.id].map(sem => (
                                <div key={sem.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '12px 18px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.03)' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#34d399' }}>{sem.entity_code}</span>
                                    <span style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>{sem.semester_name}</span>
                                    <span style={{ fontSize: 11, color: '#71717a' }}>({sem.academic_year})</span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                                    <span style={{ fontSize: 12, color: '#71717a' }}>{sem.subject_count} Subjects</span>
                                    <Link href={`/education/college/semesters/${sem.id}/subjects`} style={{ textDecoration: 'none' }}>
                                      <span style={{ fontSize: 12, color: '#34d399', fontWeight: 600, cursor: 'pointer' }}>View subjects →</span>
                                    </Link>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function KPICard({ label, value, subtext, icon, color = '#6366f1' }: { label: string; value: number | string; subtext: string; icon: string; color?: string }) {
  return (
    <div style={{ 
      background: 'rgba(255,255,255,0.02)', 
      border: '1px solid rgba(255,255,255,0.05)', 
      borderRadius: 20, 
      padding: '24px', 
      display: 'flex', 
      flexDirection: 'column', 
      gap: 12 
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ width: 40, height: 40, background: `${color}15`, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{icon}</div>
        <div style={{ fontSize: 11, color: '#71717a', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{subtext}</div>
      </div>
      <div>
        <div style={{ fontSize: 28, fontWeight: 900, color: '#fff', letterSpacing: '-0.5px' }}>{value}</div>
        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 500, marginTop: 4 }}>{label}</div>
      </div>
    </div>
  );
}
