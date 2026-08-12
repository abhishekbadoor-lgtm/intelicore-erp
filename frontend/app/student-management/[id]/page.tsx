"use client";

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';
import Navbar from '@/components/Navbar';
import { 
  ArrowLeft, User, Phone, Mail, Calendar, MapPin, 
  Award, FileText, CheckCircle, Clock, AlertTriangle, BookOpen 
} from 'lucide-react';

export default function StudentProfilePage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const studentId = params.id;
  const router = useRouter();
  
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('attendance');

  useEffect(() => {
    const fetchStudentProfile = async () => {
      try {
        const res = await api.get(`/edu/students/${studentId}`);
        setProfile(res.data);
      } catch (err) {
        console.error("Failed to load student profile", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStudentProfile();
  }, [studentId]);

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#050505', alignItems: 'center', justifyContent: 'center' }}>
        <div className="animate-spin" style={{ width: 48, height: 48, border: '4px solid #3b82f6', borderTopColor: 'transparent', borderRadius: '50%' }}></div>
      </div>
    );
  }

  if (!profile || !profile.student) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#050505', color: '#fff', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
        <AlertTriangle size={48} style={{ color: '#ef4444' }} />
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Student Profile Not Found</h2>
        <Link href="/student-management" style={{ color: '#6366f1', textDecoration: 'none' }}>Back to Directory</Link>
      </div>
    );
  }

  const { student, attendance_summary, exam_results, fee_records, timetable } = profile;

  // Calculate overall attendance
  const totalClasses = attendance_summary.reduce((acc: number, item: any) => acc + item.total_classes, 0);
  const presentClasses = attendance_summary.reduce((acc: number, item: any) => acc + item.present_classes, 0);
  const overallAttendance = totalClasses > 0 ? Math.round((presentClasses / totalClasses) * 1000) / 10 : 100;

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#050505', color: '#e2e8f0', fontFamily: 'Inter, sans-serif' }}>
      {/* Sidebar spacer */}
      <aside style={{ width: 260, background: '#09090b', borderRight: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', padding: 0, flexShrink: 0 }}>
        <div style={{ padding: '32px 24px 24px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', letterSpacing: '-1px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 32, height: 32, background: 'linear-gradient(to tr, #2563eb, #6366f1)', borderRadius: 8 }}></div>
            InteliCore
          </div>
          <div style={{ fontSize: 10, color: '#52525b', marginTop: 4, letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 700 }}>Workspace</div>
        </div>

        <nav style={{ flex: 1, padding: '24px 16px', overflowY: 'auto' }}>
          <Link href="/student-management" style={{ textDecoration: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 12, marginBottom: 8, fontSize: 14, color: '#71717a', cursor: 'pointer' }}>
              <ArrowLeft size={16} /> Back to Directory
            </div>
          </Link>
        </nav>
      </aside>

      {/* Main Container */}
      <main style={{ flex: 1, height: '100vh', overflow: 'auto', background: '#050505' }}>
        <Navbar name="Teacher Portal" />

        <div style={{ padding: '48px 64px' }}>
          {/* Back Action Bar */}
          <div style={{ marginBottom: 32 }}>
            <Link href="/student-management" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#71717a', textDecoration: 'none', fontSize: 14, fontWeight: 600 }} className="hover:text-white">
              <ArrowLeft size={16} /> Student Directory
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 40, alignItems: 'flex-start' }}>
            {/* Left Card: Personal Card details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 32, padding: 32, textAlign: 'center' }}>
                {/* Initial Avatar */}
                <div style={{ width: 88, height: 88, borderRadius: '50%', background: 'linear-gradient(135deg, #6366f1, #4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', fontSize: 32, fontWeight: 900, color: '#fff' }}>
                  {student.full_name.charAt(0)}
                </div>
                
                <h2 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: '0 0 6px' }}>{student.full_name}</h2>
                <div style={{ fontSize: 13, color: '#818cf8', fontWeight: 700, fontFamily: 'monospace', marginBottom: 16 }}>{student.entity_code}</div>
                <div style={{ fontSize: 13, padding: '4px 12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, display: 'inline-block', color: '#cbd5e1' }}>
                  {student.class_name || student.semester_name || 'Unassigned'}
                </div>

                {/* Quick Info List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'left', marginTop: 32, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 24 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13 }}>
                    <Calendar size={15} style={{ color: '#71717a' }} />
                    <span style={{ color: '#cbd5e1' }}>Admission: {student.admission_date || 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13 }}>
                    <User size={15} style={{ color: '#71717a' }} />
                    <span style={{ color: '#cbd5e1' }}>Roll Number: {student.roll_number || 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13 }}>
                    <MapPin size={15} style={{ color: '#71717a' }} />
                    <span style={{ color: '#cbd5e1', lineHeight: '1.4' }}>{student.address || 'No address logged.'}</span>
                  </div>
                </div>
              </div>

              {/* Guardian Info Box */}
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 24 }}>
                <h3 style={{ fontSize: 12, color: '#71717a', textTransform: 'uppercase', letterSpacing: '1px', margin: '0 0 16px', fontWeight: 800 }}>Guardian Info</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                  <div style={{ fontWeight: 700, color: '#fff' }}>{student.guardian_name || 'N/A'}</div>
                  {student.guardian_phone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#cbd5e1' }}>
                      <Phone size={13} style={{ color: '#71717a' }} /> {student.guardian_phone}
                    </div>
                  )}
                  {student.guardian_email && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#cbd5e1' }}>
                      <Mail size={13} style={{ color: '#71717a' }} /> {student.guardian_email}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Panel: Academic History Tab layout */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {/* Overall stats header widgets */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 24, display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ width: 44, height: 44, background: 'rgba(52,211,153,0.1)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>📊</div>
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: '#34d399' }}>{overallAttendance}%</div>
                    <div style={{ fontSize: 11, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', marginTop: 2 }}>Overall Attendance</div>
                  </div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 24, display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ width: 44, height: 44, background: 'rgba(99,102,241,0.1)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>📄</div>
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: '#a5b4fc' }}>{exam_results.length}</div>
                    <div style={{ fontSize: 11, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', marginTop: 2 }}>Exams Enrolled</div>
                  </div>
                </div>
              </div>

              {/* Sub navigation tabs */}
              <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 10 }}>
                <button onClick={() => setActiveTab('attendance')} style={{ padding: '8px 16px', background: activeTab === 'attendance' ? 'rgba(255,255,255,0.03)' : 'transparent', border: 'none', color: activeTab === 'attendance' ? '#fff' : '#71717a', fontWeight: 700, borderRadius: 8, cursor: 'pointer', outline: 'none' }}>Attendance</button>
                <button onClick={() => setActiveTab('results')} style={{ padding: '8px 16px', background: activeTab === 'results' ? 'rgba(255,255,255,0.03)' : 'transparent', border: 'none', color: activeTab === 'results' ? '#fff' : '#71717a', fontWeight: 700, borderRadius: 8, cursor: 'pointer', outline: 'none' }}>Exams Results</button>
                <button onClick={() => setActiveTab('fees')} style={{ padding: '8px 16px', background: activeTab === 'fees' ? 'rgba(255,255,255,0.03)' : 'transparent', border: 'none', color: activeTab === 'fees' ? '#fff' : '#71717a', fontWeight: 700, borderRadius: 8, cursor: 'pointer', outline: 'none' }}>Fees Invoices</button>
                <button onClick={() => setActiveTab('timetable')} style={{ padding: '8px 16px', background: activeTab === 'timetable' ? 'rgba(255,255,255,0.03)' : 'transparent', border: 'none', color: activeTab === 'timetable' ? '#fff' : '#71717a', fontWeight: 700, borderRadius: 8, cursor: 'pointer', outline: 'none' }}>Class Timetable</button>
              </div>

              {/* ─────────────────────────────────────────────────────────────────────────────
                  TAB 1 — ATTENDANCE STATS
                  ───────────────────────────────────────────────────────────────────────────── */}
              {activeTab === 'attendance' && (
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', marginBottom: 20 }}>Attendance by Subject (Last 30 Days)</h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {attendance_summary.map((item: any, index: number) => (
                      <div key={index}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                          <span style={{ color: '#fff' }}>{item.subject_name}</span>
                          <span style={{ color: item.percentage >= 75 ? '#34d399' : '#f87171' }}>{item.percentage}% ({item.present_classes}/{item.total_classes})</span>
                        </div>
                        {/* Custom progress bar */}
                        <div style={{ height: 6, background: 'rgba(255,255,255,0.03)', borderRadius: 3, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${item.percentage}%`, background: item.percentage >= 75 ? '#34d399' : '#f87171', borderRadius: 3 }} />
                        </div>
                      </div>
                    ))}
                    {attendance_summary.length === 0 && (
                      <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: '12px 0' }}>No attendance logs entered for this student.</div>
                    )}
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────────────────────
                  TAB 2 — EXAM RESULTS
                  ───────────────────────────────────────────────────────────────────────────── */}
              {activeTab === 'results' && (
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', marginBottom: 20 }}>Academic Transcript</h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {exam_results.map((res: any, index: number) => (
                      <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 16 }}>
                        <div>
                          <span style={{ fontSize: 10, background: 'rgba(99,102,241,0.1)', color: '#a5b4fc', padding: '3px 8px', borderRadius: 6, fontWeight: 700 }}>
                            {res.subject_name}
                          </span>
                          <h4 style={{ fontSize: 14, fontWeight: 800, color: '#fff', margin: '8px 0 2px' }}>{res.exam_name}</h4>
                          {res.remarks && <p style={{ fontSize: 12, color: '#71717a', margin: 0 }}>Comment: {res.remarks}</p>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: 16, fontWeight: 900, color: '#fff' }}>
                              {res.is_absent ? 'A' : res.marks_obtained} <span style={{ fontSize: 12, color: '#52525b' }}>/ {res.total_marks}</span>
                            </div>
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 800, padding: '4px 8px', borderRadius: 6, background: res.grade === 'AB' || res.grade === 'F' ? 'rgba(239,68,68,0.1)' : 'rgba(52,211,153,0.1)', color: res.grade === 'AB' || res.grade === 'F' ? '#f87171' : '#34d399', width: 32, textAlign: 'center' }}>
                            {res.grade}
                          </span>
                        </div>
                      </div>
                    ))}
                    {exam_results.length === 0 && (
                      <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: '12px 0' }}>No examination results logged.</div>
                    )}
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────────────────────
                  TAB 3 — FEE INVOICES
                  ───────────────────────────────────────────────────────────────────────────── */}
              {activeTab === 'fees' && (
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', marginBottom: 20 }}>Financial Ledger</h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {fee_records.map((fee: any) => (
                      <div key={fee.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 16 }}>
                        <div>
                          <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#71717a' }}>{fee.entity_code}</div>
                          <h4 style={{ fontSize: 14, fontWeight: 800, color: '#fff', margin: '4px 0 2px' }}>{fee.fee_type}</h4>
                          <p style={{ fontSize: 12, color: '#71717a', margin: 0 }}>Due: {fee.due_date} {fee.paid_date ? `• Paid: ${fee.paid_date}` : ''}</p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                          <span style={{ fontSize: 15, fontWeight: 900, color: '#fff' }}>
                            {fee.amount.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                          </span>
                          <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 12, background: fee.status === 'paid' ? 'rgba(52,211,153,0.1)' : (fee.status === 'overdue' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)'), color: fee.status === 'paid' ? '#34d399' : (fee.status === 'overdue' ? '#f87171' : '#fbbf24'), fontWeight: 700, textTransform: 'uppercase' }}>
                            {fee.status}
                          </span>
                        </div>
                      </div>
                    ))}
                    {fee_records.length === 0 && (
                      <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: '12px 0' }}>No invoice ledger details available.</div>
                    )}
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────────────────────
                  TAB 4 — CLASS TIMETABLE
                  ───────────────────────────────────────────────────────────────────────────── */}
              {activeTab === 'timetable' && (
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', marginBottom: 20 }}>Class Schedule Calendar</h3>
                  
                  {timetable && timetable.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {timetable.map((slot: any, index: number) => (
                        <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 16 }}>
                          <div>
                            <div style={{ fontWeight: 700, color: '#fff', fontSize: 13 }}>{slot.subject_name}</div>
                            <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>Faculty: {slot.teacher_name || 'Staff'}</div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: 11, color: '#71717a', textTransform: 'capitalize' }}>{slot.day_of_week}</div>
                            <div style={{ fontWeight: 700, color: '#818cf8', fontSize: 12, marginTop: 4 }}>{slot.start_time} - {slot.end_time}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: '12px 0' }}>No schedule timetable mapped.</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
