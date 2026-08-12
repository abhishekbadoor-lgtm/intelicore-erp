"use client";

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import Link from 'next/link';
import { notifyApi, Notification } from '@/lib/notifyApi';
import { Announcement } from '@/lib/commApi';

interface Summary {
  attendance_today: any;
  leave_balance: number;
  casual_balance: number;
  sick_balance: number;
  annual_balance: number;
  automatic_cuts: number;
  total_deficit_hours: number;
  working_hours_required: number;
  upcoming_tasks: number;
  notifications_count: number;
  recent_announcements: Announcement[];
  total_sales_today?: number;
  active_orders_count?: number;
  recent_orders?: any[];
}

export default function EmployeeDashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [recentNotifications, setRecentNotifications] = useState<Notification[]>([]);
  const [config, setConfig] = useState<any>(null);
  const [eduStats, setEduStats] = useState<any>(null);
  const [todaySchedule, setTodaySchedule] = useState<any[]>([]);
  const [mySubjectsToday, setMySubjectsToday] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchConfig = async () => {
    try {
      const configRes = await api.get('/employee/dashboard/config');
      return configRes.data;
    } catch (err) {
      console.error("Failed to fetch dashboard config", err);
      return null;
    }
  };

  const fetchSummary = async () => {
    try {
      const res = await api.get('/employee/dashboard-summary');
      setSummary(res.data);
    } catch (err) {
      console.error("Failed to fetch employee summary", err);
    }
  };

  const fetchNotifications = async () => {
    try {
      const data = await notifyApi.getNotifications(4);
      setRecentNotifications(data);
    } catch (err) {
      console.error("Failed to fetch employee notifications", err);
    }
  };

  const loadAllData = async () => {
    setLoading(true);
    try {
      const configData = await fetchConfig();
      if (configData) {
        setConfig(configData);
        const enabled = configData.enabled_modules || [];
        const isTeacher = configData.education_role?.is_teacher || false;

        // Fetch basic HR/portal summary if HR or general settings are enabled
        if (enabled.includes('hr') || enabled.includes('communication') || enabled.includes('projects') || enabled.includes('sales')) {
          await fetchSummary();
        }

        if (enabled.includes('communication')) {
          await fetchNotifications();
        }

        // Fetch teacher specific details if education is enabled and user is a teacher
        if (enabled.includes('education') && isTeacher) {
          try {
            const statsRes = await api.get('/employee/education/dashboard-stats');
            setEduStats(statsRes.data);
          } catch (err) {
            console.error("Failed to load education stats", err);
          }

          if (enabled.includes('timetable')) {
            try {
              const scheduleRes = await api.get('/edu/timetable/my-schedule');
              const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
              const todayDayName = days[new Date().getDay()];
              setTodaySchedule(scheduleRes.data[todayDayName] || []);
            } catch (err) {
              console.error("Failed to load today timetable schedule", err);
            }
          }

          if (enabled.includes('student_management')) {
            try {
              const subjectsRes = await api.get('/edu/attendance/my-subjects-today');
              setMySubjectsToday(subjectsRes.data);
            } catch (err) {
              console.error("Failed to load today subjects attendance state", err);
            }
          }
        }
      }
    } catch (err) {
      console.error("Failed loading portal data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleCheckIn = async () => {
    setActionLoading(true);
    try {
      await api.post('/employee/check-in');
      await loadAllData();
    } catch (err: any) {
      console.error("Attendance Error:", err);
      const msg = err.response?.data?.detail || err.message || "Action failed";
      alert(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setActionLoading(true);
    try {
      await api.post('/employee/check-out');
      await loadAllData();
    } catch (err: any) {
      console.error("Attendance Error:", err);
      const msg = err.response?.data?.detail || err.message || "Check-out failed";
      alert(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
        <div style={{ width: 32, height: 32, border: '4px border-indigo-500 border-t-transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} className="animate-spin" />
        <span style={{ marginLeft: 12, color: '#a1a1aa' }}>Loading employee portal...</span>
      </div>
    );
  }

  const enabled = config?.enabled_modules || [];
  const isTeacher = config?.education_role?.is_teacher || false;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      {/* ─────────────────────────────────────────────────────────────────────────────
          HOD PORTAL SECTION
          ───────────────────────────────────────────────────────────────────────────── */}
      {enabled.includes('education') && config?.education_role?.is_hod && (
        <div style={{ gridColumn: 'span 2', background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.05) 0%, rgba(16, 185, 129, 0.05) 100%)', border: '1px solid rgba(99, 102, 241, 0.15)', borderRadius: 24, padding: 32, marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <div style={{ fontSize: 11, color: '#10b981', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: 6 }}>HOD Portal</div>
              <h2 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: 0 }}>Department & Academic Administration</h2>
              <p style={{ fontSize: 13, color: '#a1a1aa', margin: '4px 0 0' }}>
                As Head of Department, manage batches, configure semester curriculums, register subjects, and assign faculty.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <Link href="/education/college/departments" style={{ textDecoration: 'none' }}>
                <button style={{ padding: '12px 24px', background: 'rgba(99, 102, 241, 0.1)', border: '1px solid rgba(99, 102, 241, 0.3)', borderRadius: 12, color: '#a5b4fc', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                  🏛️ Departments & Batches
                </button>
              </Link>
              <Link href="/education/college/faculty" style={{ textDecoration: 'none' }}>
                <button style={{ padding: '12px 24px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 12, color: '#34d399', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                  👨‍🏫 Assign Faculty
                </button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          PART A — TEACHER PORTAL WIDGETS
          ───────────────────────────────────────────────────────────────────────────── */}
      {enabled.includes('education') && isTeacher && (
        <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: 24, marginBottom: 12 }}>
          {/* Section Header */}
          <div style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 12 }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>🎓</span> Academic & Teacher Center
            </h2>
            <p style={{ fontSize: 13, color: '#71717a', margin: '4px 0 0' }}>
              Manage your classrooms, timetables, active exams, and pending student attendances.
            </p>
          </div>

          {/* Teacher KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase' }}>Assigned Subjects</span>
                <span style={{ fontSize: 20 }}>📚</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, color: '#fff' }}>{eduStats?.assigned_subjects_count || 0}</div>
              <div style={{ fontSize: 12, color: '#71717a', marginTop: 4 }}>Across classes & semesters</div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase' }}>Total Students</span>
                <span style={{ fontSize: 20 }}>👥</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, color: '#fff' }}>{eduStats?.total_students_across_subjects || 0}</div>
              <div style={{ fontSize: 12, color: '#71717a', marginTop: 4 }}>In your class lists</div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase' }}>Class Attendance</span>
                <span style={{ fontSize: 20 }}>📝</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, color: '#34d399' }}>{eduStats?.attendance_percentage_today || 100}%</div>
              <div style={{ fontSize: 12, color: (eduStats?.pending_attendance_classes || 0) > 0 ? '#f87171' : '#71717a', marginTop: 4, fontWeight: (eduStats?.pending_attendance_classes || 0) > 0 ? 700 : 400 }}>
                {eduStats?.pending_attendance_classes || 0} classes pending mark
              </div>
            </div>

            {enabled.includes('fee_management') && (
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase' }}>Recent Collections</span>
                  <span style={{ fontSize: 20 }}>💳</span>
                </div>
                <div style={{ fontSize: 28, fontWeight: 900, color: '#fbbf24' }}>
                  {(eduStats?.recent_fee_collections || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}
                </div>
                <div style={{ fontSize: 12, color: '#71717a', marginTop: 4 }}>Institution total collections</div>
              </div>
            )}
          </div>

          {/* Academic Portal Widgets Detail */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            {/* Timetable schedule */}
            {enabled.includes('timetable') && (
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', margin: 0 }}>Today's Classes</h3>
                  <Link href="/student-management?tab=timetable" style={{ fontSize: 12, color: '#818cf8', fontWeight: 600, textDecoration: 'none' }}>Full Timetable</Link>
                </div>
                {todaySchedule.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {todaySchedule.map((slot: any) => (
                      <div key={slot.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 16 }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#fff', fontSize: 14 }}>{slot.subject_name}</div>
                          <div style={{ fontSize: 12, color: '#71717a', marginTop: 2 }}>
                            {slot.class_name ? `Class: ${slot.class_name}` : `Semester: ${slot.semester_name}`}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, color: '#818cf8', fontSize: 13 }}>{slot.start_time} - {slot.end_time}</div>
                          {slot.room_number && (
                            <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>Room {slot.room_number}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: '16px 0' }}>No classes scheduled for today.</div>
                )}
              </div>
            )}

            {/* Attendance mark options */}
            {enabled.includes('student_management') && (
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', margin: 0 }}>Mark Attendance</h3>
                  <span style={{ fontSize: 12, fontWeight: 700, padding: '2px 8px', borderRadius: 12, background: (eduStats?.pending_attendance_classes || 0) > 0 ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)', color: (eduStats?.pending_attendance_classes || 0) > 0 ? '#ef4444' : '#10b981' }}>
                    {(eduStats?.pending_attendance_classes || 0) > 0 ? 'Pending Action' : 'Completed'}
                  </span>
                </div>
                {mySubjectsToday.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {mySubjectsToday.map((subj: any, index: number) => (
                      <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', background: subj.attendance_marked ? 'rgba(16, 185, 129, 0.02)' : 'rgba(239, 68, 68, 0.02)', border: '1px solid', borderColor: subj.attendance_marked ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', borderRadius: 16 }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#fff', fontSize: 14 }}>{subj.subject_name}</div>
                          <div style={{ fontSize: 12, color: '#71717a', marginTop: 2 }}>
                            {subj.class_name ? `Class: ${subj.class_name}` : `Semester: ${subj.semester_name}`} • {subj.student_count} Students
                          </div>
                        </div>
                        <div>
                          {subj.attendance_marked ? (
                            <span style={{ color: '#10b981', fontSize: 13, fontWeight: 700 }}>✓ Marked</span>
                          ) : (
                            <Link href={`/student-management?tab=attendance&subject_id=${subj.subject_id || ''}&college_subject_id=${subj.college_subject_id || ''}`}>
                              <button style={{ padding: '6px 12px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                                Mark Attendance
                              </button>
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: '16px 0' }}>No subjects assigned for today's attendance marking.</div>
                )}
              </div>
            )}

            {/* Upcoming exams */}
            {enabled.includes('exam_management') && (
              <div style={{ gridColumn: 'span 2', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#fff', margin: 0 }}>Upcoming Exams</h3>
                  <Link href="/student-management?tab=exams" style={{ fontSize: 12, color: '#818cf8', fontWeight: 600, textDecoration: 'none' }}>Exams Directory</Link>
                </div>
                {eduStats?.upcoming_exam ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 20, background: 'rgba(99,102,241,0.03)', border: '1px solid rgba(99,102,241,0.15)', borderRadius: 16 }}>
                    <div>
                      <span style={{ fontSize: 11, background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', padding: '4px 10px', borderRadius: 6, fontWeight: 700 }}>
                        {eduStats.upcoming_exam.subject_name}
                      </span>
                      <h4 style={{ fontSize: 16, fontWeight: 800, color: '#fff', margin: '12px 0 4px' }}>{eduStats.upcoming_exam.name}</h4>
                      <p style={{ fontSize: 13, color: '#a1a1aa', margin: 0 }}>Date: {new Date(eduStats.upcoming_exam.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 24, fontWeight: 900, color: '#fff' }}>{eduStats.active_exams_count || 0}</div>
                      <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>Active Scheduled Exams</div>
                    </div>
                  </div>
                ) : (
                  <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: '16px 0' }}>No upcoming exams scheduled.</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          PART B — HR & OPERATIONS WIDGETS
          ───────────────────────────────────────────────────────────────────────────── */}

      {/* Attendance Section (HR Module) */}
      {enabled.includes('hr') && (
        <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: 0 }}>Attendance</h2>
            <span style={{ fontSize: 24 }}>🕒</span>
          </div>
          
          {summary?.attendance_today ? (
            <div>
              <div style={{ fontSize: 14, color: '#52525b', marginBottom: 8 }}>Checked in at:</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#fff', marginBottom: 24 }}>
                {new Date(summary.attendance_today.check_in).toLocaleTimeString()}
              </div>
              {summary.attendance_today.check_out ? (
                <>
                  <div style={{ fontSize: 14, color: '#52525b', marginBottom: 8 }}>Checked out at:</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: '#fff' }}>
                    {new Date(summary.attendance_today.check_out).toLocaleTimeString()}
                  </div>
                </>
              ) : (
                <button 
                  onClick={handleCheckOut}
                  disabled={actionLoading}
                  style={{ width: '100%', padding: '12px', background: '#f87171', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  Check Out
                </button>
              )}
            </div>
          ) : (
            <button 
              onClick={handleCheckIn}
              disabled={actionLoading}
              style={{ width: '100%', padding: '12px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
            >
              Check In
            </button>
          )}
        </div>
      )}

      {/* Leave Section (HR Module) */}
      {enabled.includes('hr') && (
        <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: 0 }}>Leave Balances</h2>
            <span style={{ fontSize: 24 }}>📅</span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 48, fontWeight: 900, color: '#fff' }}>{summary?.leave_balance}</span>
            <span style={{ fontSize: 14, color: '#a1a1aa' }}>Total days remaining</span>
          </div>

          {/* Leave Type Breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 16, padding: 12, textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Casual</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#818cf8', marginTop: 4 }}>{summary?.casual_balance}</div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 16, padding: 12, textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sick</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#34d399', marginTop: 4 }}>{summary?.sick_balance}</div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 16, padding: 12, textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Annual</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#fbbf24', marginTop: 4 }}>{summary?.annual_balance}</div>
            </div>
          </div>

          {/* Deficit Tracker */}
          <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 16, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#a1a1aa', marginBottom: 6 }}>
              <span>Required Daily Hours:</span>
              <span style={{ color: '#fff', fontWeight: 700 }}>{summary?.working_hours_required} hrs</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#a1a1aa' }}>
              <span>Accumulated Deficit:</span>
              <span style={{ color: (summary?.total_deficit_hours || 0) > 0 ? '#f87171' : '#34d399', fontWeight: 700 }}>
                {summary?.total_deficit_hours} hrs
              </span>
            </div>
          </div>

          {/* Auto-cut Alert */}
          {summary && summary.automatic_cuts > 0 && (
            <div style={{ 
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(239, 68, 68, 0.04) 100%)', 
              border: '1px solid rgba(239, 68, 68, 0.2)', 
              borderRadius: 16, 
              padding: 16,
              color: '#fca5a5'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#ef4444', marginBottom: 4 }}>
                <span>⚠️ Deficit Alert</span>
              </div>
              <div style={{ fontSize: 12, lineHeight: '1.4' }}>
                <strong>{summary.automatic_cuts} day(s)</strong> deducted from <strong>Casual Leave</strong> due to accumulated work hour deficits ({summary.total_deficit_hours} hrs deficit).
              </div>
            </div>
          )}

          <Link href="/dashboard/employee/leaves" style={{ display: 'block', textDecoration: 'none', marginTop: 'auto' }}>
            <button style={{ width: '100%', padding: '12px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontWeight: 700, cursor: 'pointer', transition: 'background 0.2s' }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}>
              Apply for Leave
            </button>
          </Link>
        </div>
      )}

      {/* Operations & Sales Overview Widget (requires sales or inventory) */}
      {(enabled.includes('sales') || enabled.includes('inventory')) && summary?.recent_orders !== undefined && (
        <div style={{ gridColumn: 'span 2', background: 'rgba(99,102,241,0.03)', border: '1px solid rgba(99,102,241,0.15)', borderRadius: 24, padding: 32, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 24 }}>🛒</span>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: 0 }}>Operations & Sales Overview</h2>
            </div>
            {enabled.includes('sales') && (
              <Link href="/sales/new">
                <button style={{
                  background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white', border: 'none',
                  padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  transition: 'all 0.2s', boxShadow: '0 4px 12px rgba(99,102,241,0.3)'
                }}
                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
                onMouseLeave={e => e.currentTarget.style.transform = 'none'}>
                  + New Sales Order
                </button>
              </Link>
            )}
          </div>

          {/* KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 16, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Today's Sales Revenue</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#10b981', marginTop: 4 }}>
                {((summary.total_sales_today || 0) / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
              </div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 16, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Company Orders</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#818cf8', marginTop: 4 }}>
                {summary.active_orders_count || 0} active
              </div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 16, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Quick Link</div>
              <Link href="/sales" style={{ display: 'inline-block', color: '#a5b4fc', fontSize: 13, fontWeight: 700, marginTop: 8, textDecoration: 'none' }}>
                View all sales orders →
              </Link>
            </div>
          </div>

          {/* Recent Orders List */}
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#cbd5e1', margin: '0 0 12px' }}>Recent Company Orders</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {summary.recent_orders && summary.recent_orders.length > 0 ? (
                summary.recent_orders.map((order: any) => (
                  <div key={order.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12 }}>
                    <div>
                      <span style={{ fontFamily: 'monospace', color: '#818cf8', fontWeight: 700, fontSize: 12 }}>#{order.id.toString().padStart(5, '0')}</span>
                      <span style={{ margin: '0 8px', color: '#334155' }}>|</span>
                      <span style={{ fontWeight: 600, color: '#fff', fontSize: 13 }}>{order.customer?.name}</span>
                      <span style={{ fontSize: 11, color: '#52525b', marginLeft: 8 }}>({order.items?.length || 0} items)</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontWeight: 700, color: '#fff', fontSize: 13 }}>{((order.total_amount || 0) / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}</span>
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 12,
                        background: order.status === 'Paid' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                        color: order.status === 'Paid' ? '#34d399' : '#fbbf24', textTransform: 'uppercase'
                      }}>
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic' }}>No company orders processed yet today.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Notices Section (requires communication) */}
      {enabled.includes('communication') && (
        <div style={{ gridColumn: 'span 2', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: 0 }}>Recent Notices</h2>
            <Link href="/communication/announcements" style={{ fontSize: 13, color: '#818cf8', textDecoration: 'none' }}>
              Open notice board
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {summary?.recent_announcements.map((ann) => (
              <div key={ann.id} style={{ padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, color: '#fff' }}>{ann.title}</span>
                  <span style={{ fontSize: 12, color: '#52525b' }}>Expires {new Date(ann.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div style={{ fontSize: 14, color: '#71717a' }}>{ann.content}</div>
              </div>
            ))}
            {summary?.recent_announcements.length === 0 && <div style={{ color: '#52525b' }}>No active notices.</div>}
          </div>
        </div>
      )}

      {/* Notifications Section (requires communication) */}
      {enabled.includes('communication') && (
        <div style={{ gridColumn: 'span 2', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: 0 }}>Notifications</h2>
              {config?.quick_stats?.unread_notifications > 0 && (
                <span style={{
                  background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                  color: '#fff',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '2px 8px',
                  boxShadow: '0 2px 4px rgba(239, 68, 68, 0.4)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: '20px',
                  height: '20px'
                }}>
                  {config.quick_stats.unread_notifications}
                </span>
              )}
            </div>
            <Link href="/dashboard/employee/notifications" style={{ fontSize: 13, color: '#818cf8', textDecoration: 'none' }}>
              View all
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {recentNotifications.map((notification) => (
              <div key={notification.id} style={{ padding: 16, background: notification.is_read ? 'rgba(255,255,255,0.02)' : 'rgba(99,102,241,0.08)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, color: '#fff' }}>{notification.title}</span>
                  <span style={{ fontSize: 12, color: '#52525b' }}>{new Date(notification.created_at).toLocaleString()}</span>
                </div>
                <div style={{ fontSize: 14, color: '#71717a' }}>{notification.message || 'No details provided.'}</div>
              </div>
            ))}
            {recentNotifications.length === 0 && <div style={{ color: '#52525b' }}>No notifications yet.</div>}
          </div>
        </div>
      )}
    </div>
  );
}
