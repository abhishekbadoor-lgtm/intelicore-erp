"use client";

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';
import Navbar from '@/components/Navbar';
import { 
  Search, Plus, Edit2, Trash2, Calendar, Check, X, AlertCircle, 
  Filter, ArrowLeft, BookOpen, User, DollarSign, Clock, CheckCircle2, AlertTriangle
} from 'lucide-react';

function StudentManagementContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') || 'students';
  const initialSubj = searchParams.get('subject_id') || '';
  const initialCollSubj = searchParams.get('college_subject_id') || '';

  // App state
  const [tab, setTab] = useState(initialTab);
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Institution lists
  const [classes, setClasses] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [semestersMap, setSemestersMap] = useState<{ [key: number]: any[] }>({});
  const [batchesMap, setBatchesMap] = useState<{ [key: number]: any[] }>({});
  const [subjectsMap, setSubjectsMap] = useState<{ [key: string]: any[] }>({}); // classId or semId to subjects

  // Tab 1: Students States
  const [students, setStudents] = useState<any[]>([]);
  const [studentsCount, setStudentsCount] = useState(0);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('');
  const [studentBatchFilter, setStudentBatchFilter] = useState('');
  const [studentSemFilter, setStudentSemFilter] = useState('');
  const [studentFormBatch, setStudentFormBatch] = useState('');
  const [examFormBatch, setExamFormBatch] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentEditingId, setStudentEditingId] = useState<number | null>(null);
  const [studentForm, setStudentForm] = useState({
    full_name: '',
    date_of_birth: '',
    gender: '',
    class_id: '',
    semester_id: '',
    guardian_name: '',
    guardian_phone: '',
    guardian_email: '',
    roll_number: '',
    address: '',
    blood_group: 'A+',
    admission_date: '',
    is_active: true
  });

  // Custom System Alert / Confirm States
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
  });

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm,
    });
  };

  const showAlert = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setAlertModal({
      isOpen: true,
      title,
      message,
      type,
    });
  };

  // Tab 2: Attendance States
  const [attSubject, setAttSubject] = useState(initialSubj ? `school_${initialSubj}` : (initialCollSubj ? `college_${initialCollSubj}` : ''));
  const [attDate, setAttDate] = useState(new Date().toISOString().split('T')[0]);
  const [attStudents, setAttStudents] = useState<any[]>([]);
  const [attRecords, setAttRecords] = useState<{ [studentId: number]: { status: string; remarks: string } }>({});
  const [attendanceStep, setAttendanceStep] = useState<'form' | 'review'>('form');

  // Tab 3: Exams States
  const [exams, setExams] = useState<any[]>([]);
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [examForm, setExamForm] = useState({
    exam_name: '',
    exam_type: 'Midterm',
    subject_id: '',
    college_subject_id: '',
    class_id: '',
    semester_id: '',
    exam_date: '',
    start_time: '',
    duration_minutes: 90,
    total_marks: 100,
    passing_marks: 40,
    instructions: ''
  });
  const [resultsExamId, setResultsExamId] = useState<number | null>(null);
  const [resultsStudents, setResultsStudents] = useState<any[]>([]);
  const [resultsEntries, setResultsEntries] = useState<{ [studentId: number]: { marks: number | ''; is_absent: boolean; remarks: string } }>({});
  const [examSummary, setExamSummary] = useState<any>(null);

  // Tab 4: Fees States
  const [fees, setFees] = useState<any[]>([]);
  const [feeSummary, setFeeSummary] = useState<any>(null);
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [collectModalOpen, setCollectModalOpen] = useState(false);
  const [selectedFeeId, setSelectedFeeId] = useState<number | null>(null);
  const [feeForm, setFeeForm] = useState({
    student_id: '',
    fee_type: 'Tuition Fee',
    amount: '',
    due_date: '',
    academic_period: '',
    notes: ''
  });
  const [collectForm, setCollectForm] = useState({
    paid_date: new Date().toISOString().split('T')[0],
    payment_method: 'Cash',
    notes: ''
  });

  // Tab 5: Timetable States
  const [timetable, setTimetable] = useState<any>(null);

  // Bootstrap data
  useEffect(() => {
    const bootstrap = async () => {
      setLoading(true);
      try {
        const configRes = await api.get('/employee/dashboard/config');
        setConfig(configRes.data);
        const instType = configRes.data.company?.institution_type;
        const enabled = configRes.data.enabled_modules || [];

        // Fetch support dropdowns based on institution type
        if (instType === 'school') {
          const classesRes = await api.get('/education/school/classes');
          setClasses(classesRes.data);
          
          // Preload subjects mapping for school classes
          const subjectsData: { [key: string]: any[] } = {};
          for (const cls of classesRes.data) {
            try {
              const subRes = await api.get(`/education/school/classes/${cls.id}/subjects`);
              subjectsData[`school_${cls.id}`] = subRes.data;
            } catch (err) {
              console.error(`Error loading subjects for class ${cls.id}`, err);
            }
          }
          setSubjectsMap(subjectsData);
        } else if (instType === 'college') {
          const deptsRes = await api.get('/education/college/departments');
          setDepartments(deptsRes.data);

          // Preload semesters & batches per department
          const semsData: { [key: number]: any[] } = {};
          const batchesData: { [key: number]: any[] } = {};
          const subjectsData: { [key: string]: any[] } = {};
          for (const dept of deptsRes.data) {
            try {
              const semRes = await api.get(`/education/college/departments/${dept.id}/semesters`);
              semsData[dept.id] = semRes.data;

              const batchRes = await api.get(`/education/college/departments/${dept.id}/batches`);
              batchesData[dept.id] = batchRes.data;
              
              for (const sem of semRes.data) {
                try {
                  const subRes = await api.get(`/education/college/semesters/${sem.id}/subjects`);
                  subjectsData[`college_${sem.id}`] = subRes.data;
                } catch (e) {
                  console.error(e);
                }
              }
            } catch (err) {
              console.error(err);
            }
          }
          setSemestersMap(semsData);
          setBatchesMap(batchesData);
          setSubjectsMap(subjectsData);
        }
      } catch (err) {
        console.error("Error bootstrapping", err);
      } finally {
        setLoading(false);
      }
    };
    bootstrap();
  }, []);

  // Fetch page tab data based on tab switches
  useEffect(() => {
    if (!config) return;
    if (tab === 'students') {
      fetchStudents();
    } else if (tab === 'exams') {
      fetchExams();
    } else if (tab === 'fees') {
      fetchFees();
    } else if (tab === 'timetable') {
      fetchTimetable();
    }
  }, [tab, studentSearch, studentClassFilter, studentBatchFilter, studentSemFilter, studentPage, config]);

  // Load attendance students list when subject is chosen
  useEffect(() => {
    if (!attSubject) {
      setAttStudents([]);
      return;
    }
    const loadAttStudents = async () => {
      try {
        const isSchool = attSubject.startsWith('school_');
        const entityId = attSubject.replace('school_', '').replace('college_', '');
        
        let url = `/edu/students?limit=100`;
        if (isSchool) {
          // In school model, find the class matching this subject
          const classId = findClassIdForSubject(parseInt(entityId, 10));
          if (classId) url += `&class_id=${classId}`;
        } else {
          const semId = findSemIdForCollegeSubject(parseInt(entityId, 10));
          if (semId) url += `&semester_id=${semId}`;
        }
        
        const res = await api.get(url);
        setAttStudents(res.data.students || []);

        // Prepopulate records to "Present"
        const recordsObj: any = {};
        res.data.students?.forEach((s: any) => {
          recordsObj[s.id] = { status: 'present', remarks: '' };
        });
        setAttRecords(recordsObj);
      } catch (err) {
        console.error(err);
      }
    };
    loadAttStudents();
  }, [attSubject]);

  // Search helpers to find Class/Sem ID for attendance mappings
  const findClassIdForSubject = (subjId: number): number | null => {
    for (const key in subjectsMap) {
      if (key.startsWith('school_')) {
        const classId = parseInt(key.replace('school_', ''), 10);
        if (subjectsMap[key].some(s => s.id === subjId)) {
          return classId;
        }
      }
    }
    return null;
  };

  const findSemIdForCollegeSubject = (subjId: number): number | null => {
    for (const key in subjectsMap) {
      if (key.startsWith('college_')) {
        const semId = parseInt(key.replace('college_', ''), 10);
        if (subjectsMap[key].some(s => s.id === subjId)) {
          return semId;
        }
      }
    }
    return null;
  };

  const findBatchIdForSemester = (semId: number): string => {
    if (!semId) return '';
    for (const key in semestersMap) {
      const list = semestersMap[key] || [];
      const matched = list.find((s: any) => s.id === semId);
      if (matched && matched.batch_id) {
        return matched.batch_id.toString();
      }
    }
    return '';
  };

  // CRUD Students
  const fetchStudents = async () => {
    try {
      let url = `/edu/students?page=${studentPage}&limit=10&search=${encodeURIComponent(studentSearch)}`;
      if (studentClassFilter) url += `&class_id=${studentClassFilter}`;
      if (studentSemFilter) url += `&semester_id=${studentSemFilter}`;
      else if (studentBatchFilter) url += `&batch_id=${studentBatchFilter}`;
      const res = await api.get(url);
      setStudents(res.data.students || []);
      setStudentsCount(res.data.total || 0);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...studentForm,
        class_id: studentForm.class_id ? parseInt(studentForm.class_id, 10) : null,
        semester_id: studentForm.semester_id ? parseInt(studentForm.semester_id, 10) : null,
      };

      if (studentEditingId) {
        await api.patch(`/edu/students/${studentEditingId}`, payload);
      } else {
        await api.post('/edu/students', payload);
      }
      setStudentModalOpen(false);
      fetchStudents();
      resetStudentForm();
      showAlert("Success", "Student record saved successfully.", "success");
    } catch (err: any) {
      console.error(err);
      showAlert("Error", err.response?.data?.detail || "Failed to save student record.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditStudent = (student: any) => {
    setStudentEditingId(student.id);
    if (student.semester_id) {
      setStudentFormBatch(findBatchIdForSemester(student.semester_id));
    } else {
      setStudentFormBatch('');
    }
    setStudentForm({
      full_name: student.full_name || '',
      date_of_birth: student.date_of_birth || '',
      gender: student.gender || 'Male',
      class_id: student.class_id ? student.class_id.toString() : '',
      semester_id: student.semester_id ? student.semester_id.toString() : '',
      guardian_name: student.guardian_name || '',
      guardian_phone: student.guardian_phone || '',
      guardian_email: student.guardian_email || '',
      roll_number: student.roll_number || '',
      address: student.address || '',
      blood_group: student.blood_group || 'A+',
      admission_date: student.admission_date || '',
      is_active: student.is_active !== false
    });
    setStudentModalOpen(true);
  };

  const handleDeleteStudent = (id: number) => {
    showConfirm(
      "Delete Student",
      "Are you sure you want to delete this student permanently? This will also delete their attendance logs, exam scores, and fee records.",
      async () => {
        try {
          await api.delete(`/edu/students/${id}`);
          fetchStudents();
          showAlert("Success", "Student deleted successfully.", "success");
        } catch (err: any) {
          console.error(err);
          showAlert("Error", err.response?.data?.detail || "Deletion failed.", "error");
        }
      }
    );
  };

  const resetStudentForm = () => {
    setStudentEditingId(null);
    setStudentFormBatch('');
    setStudentForm({
      full_name: '',
      date_of_birth: '',
      gender: '',
      class_id: '',
      semester_id: '',
      guardian_name: '',
      guardian_phone: '',
      guardian_email: '',
      roll_number: '',
      address: '',
      blood_group: 'A+',
      admission_date: '',
      is_active: true
    });
  };

  // CRUD Attendance
  const submitAttendance = async () => {
    setSubmitting(true);
    try {
      const isSchool = attSubject.startsWith('school_');
      const subjectId = parseInt(attSubject.replace('school_', '').replace('college_', ''), 10);
      
      const recordsList = Object.keys(attRecords).map(idStr => ({
        student_id: parseInt(idStr, 10),
        status: attRecords[parseInt(idStr, 10)].status,
        remarks: attRecords[parseInt(idStr, 10)].remarks || null
      }));

      const payload = {
        subject_id: isSchool ? subjectId : null,
        college_subject_id: !isSchool ? subjectId : null,
        attendance_date: attDate,
        records: recordsList
      };

      const res = await api.post('/edu/attendance/mark', payload);
      showAlert(
        "Success",
        `Attendance recorded successfully!\nMarked: ${res.data.marked}\nUpdated: ${res.data.updated}\nErrors: ${res.data.failed}`,
        "success"
      );
      setAttendanceStep('form');
    } catch (err: any) {
      console.error(err);
      showAlert("Error", err.response?.data?.detail || "Failed to submit attendance.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // CRUD Exams
  const fetchExams = async () => {
    try {
      const res = await api.get('/edu/exams');
      setExams(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...examForm,
        subject_id: examForm.subject_id ? parseInt(examForm.subject_id, 10) : null,
        college_subject_id: examForm.college_subject_id ? parseInt(examForm.college_subject_id, 10) : null,
        class_id: examForm.class_id ? parseInt(examForm.class_id, 10) : null,
        semester_id: examForm.semester_id ? parseInt(examForm.semester_id, 10) : null,
        total_marks: parseFloat(examForm.total_marks.toString()),
        passing_marks: parseFloat(examForm.passing_marks.toString()),
        duration_minutes: parseInt(examForm.duration_minutes.toString(), 10),
      };

      await api.post('/edu/exams', payload);
      setExamModalOpen(false);
      fetchExams();
      setExamFormBatch('');
      setExamForm({
        exam_name: '',
        exam_type: 'Midterm',
        subject_id: '',
        college_subject_id: '',
        class_id: '',
        semester_id: '',
        exam_date: '',
        start_time: '',
        duration_minutes: 90,
        total_marks: 100,
        passing_marks: 40,
        instructions: ''
      });
      showAlert("Success", "Exam scheduled successfully.", "success");
    } catch (err: any) {
      console.error(err);
      showAlert("Error", err.response?.data?.detail || "Failed to schedule exam.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadResultsPanel = async (exam: any) => {
    setResultsExamId(exam.id);
    try {
      // Fetch stats summary
      const summaryRes = await api.get(`/edu/exams/${exam.id}/results/summary`);
      setExamSummary(summaryRes.data);

      // Load enrolled students
      let url = `/edu/students?limit=100`;
      if (exam.class_name) {
        // Find class id
        const matchedClass = classes.find(c => c.class_name === exam.class_name);
        if (matchedClass) url += `&class_id=${matchedClass.id}`;
      } else if (exam.semester_name) {
        // Find semester id
        let semId = null;
        for (const deptId in semestersMap) {
          const matched = semestersMap[deptId].find(s => s.semester_name === exam.semester_name);
          if (matched) semId = matched.id;
        }
        if (semId) url += `&semester_id=${semId}`;
      }
      
      const studentsRes = await api.get(url);
      setResultsStudents(studentsRes.data.students || []);

      // Fetch existing results to prefill
      const existingRes = await api.get(`/edu/exams/${exam.id}/results`);
      const existingMap: any = {};
      existingRes.data.forEach((r: any) => {
        existingMap[r.student_id] = {
          marks: r.marks_obtained !== null ? r.marks_obtained : '',
          is_absent: r.is_absent || false,
          remarks: r.remarks || ''
        };
      });

      // Populate draft map
      const initialMap: any = {};
      studentsRes.data.students?.forEach((s: any) => {
        initialMap[s.id] = existingMap[s.id] || { marks: '', is_absent: false, remarks: '' };
      });
      setResultsEntries(initialMap);
    } catch (err) {
      console.error(err);
    }
  };

  const getLiveGrade = (marksStr: number | '', total: number, isAbsent: boolean) => {
    if (isAbsent) return 'AB';
    if (marksStr === '') return 'Draft';
    const marks = parseFloat(marksStr.toString());
    const ratio = marks / total;
    if (ratio >= 0.9) return 'A+';
    if (ratio >= 0.8) return 'A';
    if (ratio >= 0.7) return 'B';
    if (ratio >= 0.6) return 'C';
    if (ratio >= 0.5) return 'D';
    return 'F';
  };

  const submitExamResults = async () => {
    if (!resultsExamId) return;
    setSubmitting(true);
    try {
      const resultsList = Object.keys(resultsEntries).map(idStr => {
        const entry = resultsEntries[parseInt(idStr, 10)];
        return {
          student_id: parseInt(idStr, 10),
          marks_obtained: entry.is_absent || entry.marks === '' ? null : parseFloat(entry.marks.toString()),
          is_absent: entry.is_absent,
          remarks: entry.remarks || null
        };
      });

      await api.post(`/edu/exams/${resultsExamId}/results`, { results: resultsList });
      showAlert("Success", "Exam marks saved successfully!", "success");
      
      // Reload details
      const exam = exams.find(e => e.id === resultsExamId);
      if (exam) handleLoadResultsPanel(exam);
    } catch (err: any) {
      console.error(err);
      showAlert("Error", err.response?.data?.detail || "Failed to save exam results.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // CRUD Fees
  const fetchFees = async () => {
    try {
      const [listRes, summaryRes] = await Promise.all([
        api.get('/edu/fees'),
        api.get('/edu/fees/summary')
      ]);
      setFees(listRes.data || []);
      setFeeSummary(summaryRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...feeForm,
        student_id: parseInt(feeForm.student_id, 10),
        amount: parseFloat(feeForm.amount),
      };
      await api.post('/edu/fees', payload);
      setFeeModalOpen(false);
      fetchFees();
      setFeeForm({
        student_id: '',
        fee_type: 'Tuition Fee',
        amount: '',
        due_date: '',
        academic_period: '',
        notes: ''
      });
      showAlert("Success", "Fee record created successfully.", "success");
    } catch (err: any) {
      console.error(err);
      showAlert("Error", err.response?.data?.detail || "Failed to create fee record.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFeeId) return;
    setSubmitting(true);
    try {
      await api.patch(`/edu/fees/${selectedFeeId}/collect`, collectForm);
      setCollectModalOpen(false);
      fetchFees();
      setCollectForm({
        paid_date: new Date().toISOString().split('T')[0],
        payment_method: 'Cash',
        notes: ''
      });
      showAlert("Success", "Payment collected successfully.", "success");
    } catch (err: any) {
      console.error(err);
      showAlert("Error", err.response?.data?.detail || "Payment collection failed.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Timetable
  const fetchTimetable = async () => {
    try {
      const res = await api.get('/edu/timetable/my-schedule');
      setTimetable(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#050505', alignItems: 'center', justifyContent: 'center' }}>
        <div className="animate-spin" style={{ width: 48, height: 48, border: '4px solid #3b82f6', borderTopColor: 'transparent', borderRadius: '50%' }}></div>
      </div>
    );
  }

  const instType = config?.company?.institution_type || 'school';
  const enabled = config?.enabled_modules || [];
  const assignedSubjects = config?.education_role?.assigned_subjects || [];
  const canManageStudents = config?.education_role?.is_hod || config?.employee?.role === "Admin" || config?.employee?.role === "SuperAdmin";
  const todayStr = new Date().toISOString().split('T')[0];

  const userRole = config?.employee?.role || (typeof window !== 'undefined' ? localStorage.getItem("role") : null) || 'Employee';
  const roleLower = userRole.toLowerCase();

  const getAllowedDepartments = () => {
    const isAdmin = roleLower === "admin" || roleLower === "superadmin";
    if (isAdmin) return departments;

    const hodDeptIds = config?.education_role?.hod_departments || [];
    const teacherSubjectIds = assignedSubjects.map((s: any) => s.subject_id);

    return departments.filter(d => {
      if (hodDeptIds.includes(d.id)) return true;

      const sems = semestersMap[d.id] || [];
      for (const sem of sems) {
        const subs = subjectsMap[`college_${sem.id}`] || [];
        if (subs.some((s: any) => teacherSubjectIds.includes(s.id))) {
          return true;
        }
      }
      return false;
    });
  };
  const dashboardUrl = 
    roleLower === 'superadmin' ? '/admin/companies' :
    roleLower === 'finance' ? '/finance/dashboard' :
    roleLower === 'viewer' ? '/viewer/dashboard' :
    `/dashboard/${roleLower}`;

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#050505', color: '#e2e8f0', fontFamily: 'Inter, sans-serif' }}>
      <style>{`
        select, input[type="date"] {
          color-scheme: dark;
        }
        select option {
          background-color: #09090b !important;
          color: #ffffff !important;
        }
        input[type="date"]::-webkit-calendar-picker-indicator {
          filter: invert(1);
          opacity: 0.5;
          cursor: pointer;
        }
        input[type="date"]::-webkit-calendar-picker-indicator:hover {
          opacity: 0.8;
        }
      `}</style>
      {/* Sidebar Space */}
      <aside style={{ width: 260, background: '#09090b', borderRight: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', padding: 0, flexShrink: 0 }}>
        <div style={{ padding: '32px 24px 24px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', letterSpacing: '-1px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 32, height: 32, background: 'linear-gradient(to tr, #2563eb, #6366f1)', borderRadius: 8 }}></div>
            InteliCore
          </div>
          <div style={{ fontSize: 10, color: '#52525b', marginTop: 4, letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 700 }}>Workspace</div>
        </div>

        <nav style={{ flex: 1, padding: '24px 16px', overflowY: 'auto' }}>
          <Link href={dashboardUrl} style={{ textDecoration: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 12, marginBottom: 8, fontSize: 14, color: '#71717a', cursor: 'pointer' }}>
              🏠 Back to Home
            </div>
          </Link>
          <div style={{ padding: '12px 16px', borderRadius: 12, marginBottom: 8, fontSize: 14, fontWeight: 600, color: '#fff', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
            🎓 Student Portal
          </div>
        </nav>
      </aside>

      {/* Main Area */}
      <main style={{ flex: 1, height: '100vh', overflow: 'auto', background: '#050505' }}>
        <Navbar name={config?.employee?.full_name || 'User'} />

        <div style={{ padding: '48px 64px' }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 40 }}>
            <div>
              <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', marginBottom: 6, letterSpacing: '-1px' }}>Academic Center</h1>
              <p style={{ fontSize: 15, color: '#71717a', margin: 0 }}>
                Manage students, mark attendance records, log examination grades, collect fees, and review calendars.
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 12, marginBottom: 32 }}>
            {enabled.includes('student_management') && (
              <>
                <button onClick={() => setTab('students')} style={{ padding: '10px 20px', background: tab === 'students' ? 'rgba(99,102,241,0.1)' : 'transparent', border: tab === 'students' ? '1px solid rgba(99,102,241,0.3)' : 'none', borderRadius: 12, color: tab === 'students' ? '#a5b4fc' : '#71717a', fontWeight: 700, cursor: 'pointer', outline: 'none' }}>
                  Student Directory
                </button>
                <button onClick={() => setTab('attendance')} style={{ padding: '10px 20px', background: tab === 'attendance' ? 'rgba(99,102,241,0.1)' : 'transparent', border: tab === 'attendance' ? '1px solid rgba(99,102,241,0.3)' : 'none', borderRadius: 12, color: tab === 'attendance' ? '#a5b4fc' : '#71717a', fontWeight: 700, cursor: 'pointer', outline: 'none' }}>
                  Mark Attendance
                </button>
              </>
            )}
            {enabled.includes('exam_management') && (
              <button onClick={() => setTab('exams')} style={{ padding: '10px 20px', background: tab === 'exams' ? 'rgba(99,102,241,0.1)' : 'transparent', border: tab === 'exams' ? '1px solid rgba(99,102,241,0.3)' : 'none', borderRadius: 12, color: tab === 'exams' ? '#a5b4fc' : '#71717a', fontWeight: 700, cursor: 'pointer', outline: 'none' }}>
                Exams & Grading
              </button>
            )}
            {enabled.includes('fee_management') && (
              <button onClick={() => setTab('fees')} style={{ padding: '10px 20px', background: tab === 'fees' ? 'rgba(99,102,241,0.1)' : 'transparent', border: tab === 'fees' ? '1px solid rgba(99,102,241,0.3)' : 'none', borderRadius: 12, color: tab === 'fees' ? '#a5b4fc' : '#71717a', fontWeight: 700, cursor: 'pointer', outline: 'none' }}>
                Fees & Collections
              </button>
            )}
            {enabled.includes('timetable') && (
              <button onClick={() => setTab('timetable')} style={{ padding: '10px 20px', background: tab === 'timetable' ? 'rgba(99,102,241,0.1)' : 'transparent', border: tab === 'timetable' ? '1px solid rgba(99,102,241,0.3)' : 'none', borderRadius: 12, color: tab === 'timetable' ? '#a5b4fc' : '#71717a', fontWeight: 700, cursor: 'pointer', outline: 'none' }}>
                Class Timetable
              </button>
            )}
          </div>

          {/* ─────────────────────────────────────────────────────────────────────────────
              TAB 1 — STUDENTS DIRECTORY
              ───────────────────────────────────────────────────────────────────────────── */}
          {tab === 'students' && (
            <div>
              {/* Search & Actions bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 12, flex: 1, minWidth: 300 }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#52525b' }} />
                    <input 
                      type="text" 
                      placeholder="Search students name, roll number, code..." 
                      value={studentSearch} 
                      onChange={e => setStudentSearch(e.target.value)} 
                      style={{ width: '100%', padding: '12px 16px 12px 42px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, color: '#fff', fontSize: 13, outline: 'none' }}
                    />
                  </div>
                  {instType === 'school' ? (
                    <select 
                      value={studentClassFilter} 
                      onChange={e => setStudentClassFilter(e.target.value)}
                      style={{ padding: '0 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, color: '#fff', fontSize: 13, outline: 'none' }}
                    >
                      <option value="">All Classes</option>
                      {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
                    </select>
                  ) : (
                    <>
                      <select 
                        value={studentBatchFilter} 
                        onChange={e => {
                          setStudentBatchFilter(e.target.value);
                          setStudentSemFilter('');
                        }}
                        style={{ padding: '0 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, color: '#fff', fontSize: 13, outline: 'none' }}
                      >
                        <option value="">All Batches</option>
                        {getAllowedDepartments().flatMap(d => (batchesMap[d.id] || []).map(b => (
                          <option key={b.id} value={b.id}>{d.department_name} - {b.batch_name} ({b.academic_year})</option>
                        )))}
                      </select>

                      <select 
                        disabled={!studentBatchFilter}
                        value={studentSemFilter} 
                        onChange={e => setStudentSemFilter(e.target.value)}
                        style={{ padding: '0 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, color: '#fff', fontSize: 13, outline: 'none', opacity: studentBatchFilter ? 1 : 0.5 }}
                      >
                        <option value="">{studentBatchFilter ? 'All Semesters' : 'Select Batch First'}</option>
                        {studentBatchFilter && getAllowedDepartments().flatMap(d => semestersMap[d.id] || [])
                          .filter(s => s.batch_id === parseInt(studentBatchFilter, 10))
                          .map(s => (
                            <option key={s.id} value={s.id}>{s.semester_name}</option>
                          ))
                        }
                      </select>
                    </>
                  )}
                </div>
                {canManageStudents && (
                  <button 
                    onClick={() => { resetStudentForm(); setStudentModalOpen(true); }}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 24px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
                  >
                    <Plus size={16} /> Add Student
                  </button>
                )}
              </div>

              {/* Students grid table */}
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.01)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Code</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Full Name</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Roll Number</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Class / Sem</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Guardian info</th>
                       <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Attendance</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Fee Status</th>
                      {canManageStudents && <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600, textAlign: 'right' }}>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => (
                      <tr key={student.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.2s' }} className="hover:bg-white/[0.01]">
                        <td style={{ padding: '18px 24px', fontFamily: 'monospace', color: '#818cf8', fontWeight: 700 }}>{student.entity_code}</td>
                        <td style={{ padding: '18px 24px', fontWeight: 700 }}>
                          <Link href={`/student-management/${student.id}`} style={{ color: '#fff', textDecoration: 'none' }} className="hover:underline">
                            {student.full_name}
                          </Link>
                        </td>
                        <td style={{ padding: '18px 24px', color: '#cbd5e1' }}>{student.roll_number || 'N/A'}</td>
                        <td style={{ padding: '18px 24px', color: '#cbd5e1' }}>{student.class_name || student.semester_name || 'N/A'}</td>
                        <td style={{ padding: '18px 24px' }}>
                          <div style={{ color: '#fff', fontWeight: 600 }}>{student.guardian_name || 'N/A'}</div>
                          <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{student.guardian_phone || ''}</div>
                        </td>
                        <td style={{ padding: '18px 24px' }}>
                          <span style={{ color: student.attendance_percentage >= 75 ? '#34d399' : '#ef4444', fontWeight: 700 }}>
                            {student.attendance_percentage}%
                          </span>
                        </td>
                        <td style={{ padding: '18px 24px' }}>
                          <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 12, background: student.fee_status === 'Paid' ? 'rgba(52,211,153,0.1)' : (student.fee_status === 'Overdue' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)'), color: student.fee_status === 'Paid' ? '#34d399' : (student.fee_status === 'Overdue' ? '#f87171' : '#fbbf24'), fontWeight: 700, textTransform: 'uppercase' }}>
                            {student.fee_status}
                          </span>
                         </td>
                        {canManageStudents && (
                          <td style={{ padding: '18px 24px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                              <button onClick={() => handleEditStudent(student)} style={{ background: 'transparent', border: 'none', color: '#a1a1aa', cursor: 'pointer' }} title="Edit"><Edit2 size={14} /></button>
                              <button onClick={() => handleDeleteStudent(student.id)} style={{ background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer' }} title="Delete"><Trash2 size={14} /></button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                    {students.length === 0 && (
                      <tr>
                        <td colSpan={canManageStudents ? 8 : 7} style={{ padding: 48, textAlign: 'center', color: '#52525b', fontStyle: 'italic' }}>No student records found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {studentsCount > 10 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 }}>
                  <span style={{ fontSize: 13, color: '#71717a' }}>Showing {(studentPage - 1) * 10 + 1} - {Math.min(studentPage * 10, studentsCount)} of {studentsCount} students</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button disabled={studentPage === 1} onClick={() => setStudentPage(p => p - 1)} style={{ padding: '8px 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8, color: '#fff', cursor: 'pointer', opacity: studentPage === 1 ? 0.4 : 1 }}>Previous</button>
                    <button disabled={studentPage * 10 >= studentsCount} onClick={() => setStudentPage(p => p + 1)} style={{ padding: '8px 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8, color: '#fff', cursor: 'pointer', opacity: studentPage * 10 >= studentsCount ? 0.4 : 1 }}>Next</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────────────────────
              TAB 2 — ATTENDANCE MARKING (Radio buttons + remarks + review)
              ───────────────────────────────────────────────────────────────────────────── */}
          {tab === 'attendance' && (
            <div>
              {attendanceStep === 'form' ? (
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 32, padding: 32 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', marginBottom: 24 }}>Mark Student Attendance</h2>
                  
                  {/* Select class and date */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 32 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, color: '#a1a1aa', fontWeight: 600, marginBottom: 8, textTransform: 'uppercase' }}>Assigned Class Subject</label>
                      <select 
                        value={attSubject} 
                        onChange={e => setAttSubject(e.target.value)}
                        style={{ width: '100%', padding: 14, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, color: '#fff', fontSize: 14, outline: 'none' }}
                      >
                        <option value="">Select subject class...</option>
                        {assignedSubjects.map((sub: any) => (
                          <option key={`${sub.institution_type}_${sub.subject_id}`} value={`${sub.institution_type}_${sub.subject_id}`}>
                            {sub.subject_name} ({sub.class_name || sub.semester_name || 'Class'})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, color: '#a1a1aa', fontWeight: 600, marginBottom: 8, textTransform: 'uppercase' }}>Attendance Date</label>
                      <input 
                        type="date" 
                        value={attDate} 
                        onChange={e => setAttDate(e.target.value)}
                        max={new Date().toISOString().split('T')[0]}
                        style={{ width: '100%', padding: 14, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 12, color: '#fff', fontSize: 14, outline: 'none' }}
                      />
                    </div>
                  </div>

                  {attSubject && attStudents.length > 0 ? (
                    <div>
                      <h3 style={{ fontSize: 15, fontWeight: 700, color: '#fff', marginBottom: 16 }}>Class List ({attStudents.length} Students)</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 32 }}>
                        {attStudents.map((s) => {
                          const record = attRecords[s.id] || { status: 'present', remarks: '' };
                          return (
                            <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 16, flexWrap: 'wrap', gap: 16 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <span style={{ fontFamily: 'monospace', color: '#818cf8', fontSize: 12 }}>{s.roll_number || s.entity_code}</span>
                                <span style={{ fontWeight: 700, color: '#fff' }}>{s.full_name}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                                {/* Radio Status Options */}
                                <div style={{ display: 'flex', gap: 6 }}>
                                  {['present', 'absent', 'late', 'half_day'].map((statusOpt) => {
                                    const active = record.status === statusOpt;
                                    let bg = 'rgba(255,255,255,0.02)';
                                    let text = '#71717a';
                                    let border = 'rgba(255,255,255,0.05)';
                                    if (active) {
                                      if (statusOpt === 'present') { bg = 'rgba(52,211,153,0.1)'; text = '#34d399'; border = 'rgba(52,211,153,0.2)'; }
                                      if (statusOpt === 'absent') { bg = 'rgba(239,68,68,0.1)'; text = '#f87171'; border = 'rgba(239,68,68,0.2)'; }
                                      if (statusOpt === 'late') { bg = 'rgba(245,158,11,0.1)'; text = '#fbbf24'; border = 'rgba(245,158,11,0.2)'; }
                                      if (statusOpt === 'half_day') { bg = 'rgba(99,102,241,0.1)'; text = '#a5b4fc'; border = 'rgba(99,102,241,0.2)'; }
                                    }
                                    return (
                                      <button 
                                        key={statusOpt}
                                        onClick={() => setAttRecords(prev => ({ ...prev, [s.id]: { ...prev[s.id], status: statusOpt } }))}
                                        style={{ padding: '6px 12px', background: bg, border: `1px solid ${border}`, borderRadius: 8, color: text, fontSize: 11, fontWeight: 700, cursor: 'pointer', textTransform: 'capitalize' }}
                                      >
                                        {statusOpt.replace('_', ' ')}
                                      </button>
                                    );
                                  })}
                                </div>
                                <input 
                                  type="text" 
                                  placeholder="Remarks (optional)" 
                                  value={record.remarks}
                                  onChange={e => setAttRecords(prev => ({ ...prev, [s.id]: { ...prev[s.id], remarks: e.target.value } }))}
                                  style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8, color: '#fff', fontSize: 12, outline: 'none', width: 160 }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button 
                          onClick={() => setAttendanceStep('review')}
                          style={{ padding: '14px 32px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
                        >
                          Review & Confirm
                        </button>
                      </div>
                    </div>
                  ) : attSubject ? (
                    <div style={{ padding: 48, textAlign: 'center', color: '#52525b', fontStyle: 'italic' }}>No students found enrolled in this subject class.</div>
                  ) : (
                    <div style={{ padding: 48, textAlign: 'center', color: '#52525b', fontStyle: 'italic' }}>Please select a class subject to populate student roster.</div>
                  )}
                </div>
              ) : (
                /* Attendance Review step */
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 32, padding: 32 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
                    <CheckCircle2 size={24} style={{ color: '#34d399' }} />
                    <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: 0 }}>Review Attendance Entries</h2>
                  </div>
                  <p style={{ color: '#a1a1aa', fontSize: 14, marginBottom: 24 }}>
                    Confirm the attendance records below for date <strong>{attDate}</strong>. Submitting will register or update daily logs.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.8fr', gap: 24, marginBottom: 32 }}>
                    {/* Summary counts */}
                    <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 20, padding: 24, alignSelf: 'start' }}>
                      <h3 style={{ fontSize: 14, color: '#71717a', textTransform: 'uppercase', marginBottom: 16 }}>Status Summary</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span style={{ color: '#34d399', fontWeight: 700 }}>Present</span><span style={{ color: '#fff', fontWeight: 800 }}>{Object.values(attRecords).filter(r => r.status === 'present').length}</span></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span style={{ color: '#f87171', fontWeight: 700 }}>Absent</span><span style={{ color: '#fff', fontWeight: 800 }}>{Object.values(attRecords).filter(r => r.status === 'absent').length}</span></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span style={{ color: '#fbbf24', fontWeight: 700 }}>Late</span><span style={{ color: '#fff', fontWeight: 800 }}>{Object.values(attRecords).filter(r => r.status === 'late').length}</span></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span style={{ color: '#a5b4fc', fontWeight: 700 }}>Half Day</span><span style={{ color: '#fff', fontWeight: 800 }}>{Object.values(attRecords).filter(r => r.status === 'half_day').length}</span></div>
                      </div>
                    </div>

                    {/* Detailed Breakdown */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: 350, overflowY: 'auto', paddingRight: 8 }}>
                      <h3 style={{ fontSize: 14, color: '#71717a', textTransform: 'uppercase', margin: '0 0 4px' }}>Roster Breakdown</h3>
                      
                      {(() => {
                        const presentStudents = attStudents.filter(s => (attRecords[s.id]?.status || 'present') === 'present');
                        const absentStudents = attStudents.filter(s => attRecords[s.id]?.status === 'absent');
                        const lateStudents = attStudents.filter(s => attRecords[s.id]?.status === 'late');
                        const halfDayStudents = attStudents.filter(s => attRecords[s.id]?.status === 'half_day');

                        return (
                          <>
                            {/* Present Section */}
                            {presentStudents.length > 0 && (
                              <div style={{ background: 'rgba(52,211,153,0.02)', border: '1px solid rgba(52,211,153,0.08)', borderRadius: 16, padding: 16 }}>
                                <h4 style={{ fontSize: 12, color: '#34d399', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#34d399' }} />
                                  Present ({presentStudents.length})
                                </h4>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                  {presentStudents.map(s => (
                                    <span key={s.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 8, padding: '6px 12px', fontSize: 12, color: '#e2e8f0', fontWeight: 500 }}>
                                      {s.full_name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Absent Section */}
                            {absentStudents.length > 0 && (
                              <div style={{ background: 'rgba(239,68,68,0.02)', border: '1px solid rgba(239,68,68,0.08)', borderRadius: 16, padding: 16 }}>
                                <h4 style={{ fontSize: 12, color: '#f87171', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#f87171' }} />
                                  Absent ({absentStudents.length})
                                </h4>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                  {absentStudents.map(s => {
                                    const rec = attRecords[s.id];
                                    return (
                                      <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#e2e8f0' }}>
                                        <span style={{ fontWeight: 600 }}>{s.full_name}</span>
                                        {rec?.remarks && <span style={{ color: '#a1a1aa', fontSize: 11, fontStyle: 'italic' }}>Remarks: {rec.remarks}</span>}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Late Section */}
                            {lateStudents.length > 0 && (
                              <div style={{ background: 'rgba(245,158,11,0.02)', border: '1px solid rgba(245,158,11,0.08)', borderRadius: 16, padding: 16 }}>
                                <h4 style={{ fontSize: 12, color: '#fbbf24', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fbbf24' }} />
                                  Late ({lateStudents.length})
                                </h4>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                  {lateStudents.map(s => {
                                    const rec = attRecords[s.id];
                                    return (
                                      <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#e2e8f0' }}>
                                        <span style={{ fontWeight: 600 }}>{s.full_name}</span>
                                        {rec?.remarks && <span style={{ color: '#a1a1aa', fontSize: 11, fontStyle: 'italic' }}>Remarks: {rec.remarks}</span>}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Half Day Section */}
                            {halfDayStudents.length > 0 && (
                              <div style={{ background: 'rgba(99,102,241,0.02)', border: '1px solid rgba(99,102,241,0.08)', borderRadius: 16, padding: 16 }}>
                                <h4 style={{ fontSize: 12, color: '#a5b4fc', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1' }} />
                                  Half Day ({halfDayStudents.length})
                                </h4>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                  {halfDayStudents.map(s => {
                                    const rec = attRecords[s.id];
                                    return (
                                      <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#e2e8f0' }}>
                                        <span style={{ fontWeight: 600 }}>{s.full_name}</span>
                                        {rec?.remarks && <span style={{ color: '#a1a1aa', fontSize: 11, fontStyle: 'italic' }}>Remarks: {rec.remarks}</span>}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                    <button 
                      onClick={() => setAttendanceStep('form')}
                      style={{ padding: '14px 24px', background: 'rgba(255,255,255,0.03)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Back to Edit
                    </button>
                    <button 
                      onClick={submitAttendance}
                      disabled={submitting}
                      style={{ padding: '14px 32px', background: '#34d399', color: '#000', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.5 : 1 }}
                    >
                      {submitting ? 'Saving...' : 'Submit Logs'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────────────────────
              TAB 3 — EXAMS & GRADING (Create, log marks with live calculation)
              ───────────────────────────────────────────────────────────────────────────── */}
          {tab === 'exams' && (
            <div>
              {/* Layout splits between exams list and results panel */}
              <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                {/* Exams List column */}
                <div style={{ flex: '1 1 400px', display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: 0 }}>Scheduled Exams</h2>
                    <button 
                      onClick={() => setExamModalOpen(true)}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      <Plus size={14} /> Schedule Exam
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {exams.map((exam) => {
                      const active = resultsExamId === exam.id;
                      return (
                        <div 
                          key={exam.id} 
                          onClick={() => handleLoadResultsPanel(exam)}
                          style={{ padding: 20, background: active ? 'rgba(99,102,241,0.05)' : 'rgba(255,255,255,0.02)', border: '1px solid', borderColor: active ? '#6366f1' : 'rgba(255,255,255,0.05)', borderRadius: 16, cursor: 'pointer', transition: 'all 0.2s' }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                            <span style={{ fontSize: 11, background: 'rgba(99,102,241,0.1)', color: '#a5b4fc', padding: '3px 8px', borderRadius: 6, fontWeight: 700 }}>
                              {exam.subject_name}
                            </span>
                            <span style={{ fontSize: 10, textTransform: 'uppercase', fontWeight: 800, color: exam.status === 'completed' ? '#34d399' : (exam.status === 'ongoing' ? '#fbbf24' : '#71717a') }}>
                              {exam.status}
                            </span>
                          </div>
                          <h4 style={{ fontSize: 15, fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>{exam.exam_name}</h4>
                          <p style={{ fontSize: 12, color: '#a1a1aa', margin: 0 }}>Date: {exam.exam_date} • Total: {exam.total_marks} Marks</p>
                        </div>
                      );
                    })}
                    {exams.length === 0 && (
                      <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: 20, background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 16, textAlign: 'center' }}>No exams scheduled yet.</div>
                    )}
                  </div>
                </div>

                {/* Results input panel */}
                <div style={{ flex: '2 1 600px' }}>
                  {resultsExamId ? (
                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 32 }}>
                      {/* Summary card header */}
                      <div style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 20, marginBottom: 24 }}>
                        <h3 style={{ fontSize: 18, fontWeight: 800, color: '#fff', margin: 0 }}>Grading panel: {exams.find(e => e.id === resultsExamId)?.exam_name}</h3>
                        
                        {examSummary && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginTop: 16 }}>
                            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12, padding: 10, textAlign: 'center' }}>
                              <div style={{ fontSize: 9, color: '#71717a', textTransform: 'uppercase' }}>Appeared</div>
                              <div style={{ fontSize: 16, fontWeight: 800, color: '#fff', marginTop: 4 }}>{examSummary.appeared} / {examSummary.total_students}</div>
                            </div>
                            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12, padding: 10, textAlign: 'center' }}>
                              <div style={{ fontSize: 9, color: '#71717a', textTransform: 'uppercase' }}>Average</div>
                              <div style={{ fontSize: 16, fontWeight: 800, color: '#a5b4fc', marginTop: 4 }}>{examSummary.average_marks}</div>
                            </div>
                            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12, padding: 10, textAlign: 'center' }}>
                              <div style={{ fontSize: 9, color: '#71717a', textTransform: 'uppercase' }}>Highest</div>
                              <div style={{ fontSize: 16, fontWeight: 800, color: '#34d399', marginTop: 4 }}>{examSummary.highest_marks}</div>
                            </div>
                            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12, padding: 10, textAlign: 'center' }}>
                              <div style={{ fontSize: 9, color: '#71717a', textTransform: 'uppercase' }}>Pass %</div>
                              <div style={{ fontSize: 16, fontWeight: 800, color: '#fbbf24', marginTop: 4 }}>{examSummary.pass_percentage}%</div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Enrolled Students Result Inputs */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24, maxHeight: 400, overflowY: 'auto', paddingRight: 4 }}>
                        {resultsStudents.map((s) => {
                          const entry = resultsEntries[s.id] || { marks: '', is_absent: false, remarks: '' };
                          const examTotal = exams.find(e => e.id === resultsExamId)?.total_marks || 100;
                          const grade = getLiveGrade(entry.marks, examTotal, entry.is_absent);

                          return (
                            <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 14, background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12, flexWrap: 'wrap', gap: 12 }}>
                              <div>
                                <div style={{ fontWeight: 700, color: '#fff', fontSize: 13 }}>{s.full_name}</div>
                                <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>Roll: {s.roll_number || 'N/A'}</div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#cbd5e1', cursor: 'pointer' }}>
                                  <input 
                                    type="checkbox" 
                                    checked={entry.is_absent} 
                                    onChange={e => setResultsEntries(prev => ({ ...prev, [s.id]: { ...prev[s.id], is_absent: e.target.checked, marks: e.target.checked ? '' : prev[s.id].marks } }))}
                                  /> Absent
                                </label>

                                <input 
                                  type="number" 
                                  placeholder="Marks"
                                  disabled={entry.is_absent}
                                  value={entry.marks}
                                  onChange={e => {
                                    const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                                    if (val === '' || (val >= 0 && val <= examTotal)) {
                                      setResultsEntries(prev => ({ ...prev, [s.id]: { ...prev[s.id], marks: val } }));
                                    }
                                  }}
                                  style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8, color: '#fff', fontSize: 12, width: 70, outline: 'none', textAlign: 'center' }}
                                />

                                <span style={{ fontSize: 11, color: '#52525b' }}>/ {examTotal}</span>

                                {/* Live grade badge */}
                                <span style={{ width: 42, textAlign: 'center', fontSize: 11, fontWeight: 800, padding: '4px 6px', borderRadius: 6, background: grade === 'AB' || grade === 'F' ? 'rgba(239,68,68,0.1)' : grade === 'Draft' ? 'rgba(255,255,255,0.02)' : 'rgba(52,211,153,0.1)', color: grade === 'AB' || grade === 'F' ? '#f87171' : grade === 'Draft' ? '#52525b' : '#34d399' }}>
                                  {grade}
                                </span>

                                <input 
                                  type="text" 
                                  placeholder="Comment" 
                                  value={entry.remarks}
                                  onChange={e => setResultsEntries(prev => ({ ...prev, [s.id]: { ...prev[s.id], remarks: e.target.value } }))}
                                  style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8, color: '#fff', fontSize: 12, width: 120, outline: 'none' }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                        <button 
                          onClick={submitExamResults}
                          disabled={submitting}
                          style={{ padding: '12px 24px', background: '#34d399', color: '#000', border: 'none', borderRadius: 10, fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.5 : 1 }}
                        >
                          {submitting ? 'Saving...' : 'Save Student Results'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 48, textAlign: 'center', color: '#52525b', fontStyle: 'italic' }}>
                      Please select an exam from the left column to enter grades and review performance diagnostics.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────────────────────
              TAB 4 — FEE COLLECTION
              ───────────────────────────────────────────────────────────────────────────── */}
          {tab === 'fees' && (
            <div>
              {/* Summary analytics cards */}
              {feeSummary && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 32 }}>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase' }}>Expected Fees</span>
                      <span style={{ fontSize: 18 }}>📋</span>
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: '#fff' }}>
                      {feeSummary.total_expected.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase' }}>Collected</span>
                      <span style={{ fontSize: 18 }}>✓</span>
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: '#34d399' }}>
                      {feeSummary.total_collected.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase' }}>Pending</span>
                      <span style={{ fontSize: 18 }}>⏳</span>
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: '#fbbf24' }}>
                      {feeSummary.total_pending.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 600, textTransform: 'uppercase' }}>Overdue Invoices</span>
                      <span style={{ fontSize: 18, color: '#f87171' }}>⚠️</span>
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: '#f87171' }}>{feeSummary.overdue_count}</div>
                  </div>
                </div>
              )}

              {/* Actions & Fees list */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginBottom: 20 }}>
                <button 
                  onClick={() => setFeeModalOpen(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '12px 24px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  <Plus size={16} /> Create Fee Invoice
                </button>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.01)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Code</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Student</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Fee Category</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Period</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Amount</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Due Date</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Paid Date</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '18px 24px', color: '#71717a', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fees.map((fee) => (
                      <tr key={fee.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                        <td style={{ padding: '18px 24px', fontFamily: 'monospace', color: '#818cf8', fontWeight: 700 }}>{fee.entity_code}</td>
                        <td style={{ padding: '18px 24px' }}>
                          <div style={{ color: '#fff', fontWeight: 700 }}>{fee.student_name}</div>
                          <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{fee.student_code}</div>
                        </td>
                        <td style={{ padding: '18px 24px', color: '#fff', fontWeight: 600 }}>{fee.fee_type}</td>
                        <td style={{ padding: '18px 24px', color: '#cbd5e1' }}>{fee.academic_period || 'N/A'}</td>
                        <td style={{ padding: '18px 24px', color: '#fff', fontWeight: 800 }}>
                          {fee.amount.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                        </td>
                        <td style={{ padding: '18px 24px', color: '#cbd5e1' }}>{fee.due_date || 'N/A'}</td>
                        <td style={{ padding: '18px 24px', color: '#34d399' }}>{fee.paid_date || '-'}</td>
                        <td style={{ padding: '18px 24px' }}>
                          <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 12, background: fee.status === 'paid' ? 'rgba(52,211,153,0.1)' : (fee.status === 'overdue' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)'), color: fee.status === 'paid' ? '#34d399' : (fee.status === 'overdue' ? '#f87171' : '#fbbf24'), fontWeight: 700, textTransform: 'uppercase' }}>
                            {fee.status}
                          </span>
                        </td>
                        <td style={{ padding: '18px 24px', textAlign: 'right' }}>
                          {fee.status !== 'paid' && (
                            <button 
                              onClick={() => { setSelectedFeeId(fee.id); setCollectModalOpen(true); }}
                              style={{ padding: '6px 12px', background: '#34d399', color: '#000', border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                            >
                              Collect Fee
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {fees.length === 0 && (
                      <tr>
                        <td colSpan={9} style={{ padding: 48, textAlign: 'center', color: '#52525b', fontStyle: 'italic' }}>No fee records found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────────────────────
              TAB 5 — TIMETABLE
              ───────────────────────────────────────────────────────────────────────────── */}
          {tab === 'timetable' && (
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', marginBottom: 24 }}>Weekly Class Schedule</h2>
              {timetable ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 20 }}>
                  {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map((day) => {
                    const slots = timetable[day] || [];
                    return (
                      <div key={day} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 24, padding: 20 }}>
                        <h3 style={{ fontSize: 14, color: '#a5b4fc', textTransform: 'uppercase', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 8, marginBottom: 16, fontWeight: 800 }}>{day}</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                          {slots.map((s: any) => (
                            <div key={s.id} style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 12, padding: 12 }}>
                              <div style={{ fontWeight: 700, color: '#fff', fontSize: 12 }}>{s.subject_name}</div>
                              <div style={{ fontSize: 10, color: '#71717a', marginTop: 4 }}>
                                {s.class_name ? `Class: ${s.class_name}` : `Sem: ${s.semester_name}`}
                              </div>
                              <div style={{ fontSize: 11, color: '#818cf8', fontWeight: 700, marginTop: 8 }}>{s.start_time} - {s.end_time}</div>
                              {s.room_number && <div style={{ fontSize: 9, color: '#71717a', marginTop: 2 }}>Room {s.room_number}</div>}
                            </div>
                          ))}
                          {slots.length === 0 && <div style={{ color: '#52525b', fontSize: 11, fontStyle: 'italic' }}>No classes.</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ color: '#52525b', fontSize: 13, fontStyle: 'italic', padding: 48, background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: 24, textAlign: 'center' }}>No schedule loaded.</div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODALS
          ───────────────────────────────────────────────────────────────────────────── */}

      {/* 1. Add/Edit Student Modal */}
      {studentModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
          <div style={{ background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 32, width: '100%', maxWidth: 700, maxHeight: '90vh', overflowY: 'auto', padding: 40 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 900, color: '#fff', margin: 0 }}>{studentEditingId ? 'Edit Student Details' : 'Register New Student'}</h2>
              <button onClick={() => setStudentModalOpen(false)} style={{ background: 'transparent', border: 'none', color: '#71717a', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleSaveStudent}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>FULL NAME *</label>
                  <input required type="text" value={studentForm.full_name} onChange={e => setStudentForm(p => ({ ...p, full_name: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>ROLL NUMBER</label>
                  <input 
                    disabled={instType === 'college' || !!studentEditingId} 
                    type="text" 
                    placeholder={instType === 'college' ? "Auto-generated based on batch" : "e.g. ROLL-001"}
                    value={instType === 'college' && !studentEditingId ? "" : studentForm.roll_number} 
                    onChange={e => setStudentForm(p => ({ ...p, roll_number: e.target.value }))} 
                    style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', opacity: (instType === 'college' || !!studentEditingId) ? 0.5 : 1 }} 
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>DATE OF BIRTH *</label>
                  <input required type="date" max={todayStr} value={studentForm.date_of_birth} onChange={e => setStudentForm(p => ({ ...p, date_of_birth: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>GENDER *</label>
                  <select required value={studentForm.gender} onChange={e => setStudentForm(p => ({ ...p, gender: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}>
                    <option value="">Select Gender...</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                
                {instType === 'school' ? (
                  <div>
                    <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>CLASS *</label>
                    <select required={instType === 'school'} value={studentForm.class_id} onChange={e => setStudentForm(p => ({ ...p, class_id: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}>
                      <option value="">Select Class...</option>
                      {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
                    </select>
                  </div>
                ) : (
                  <>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>BATCH *</label>
                      <select 
                        required={instType === 'college'} 
                        value={studentFormBatch} 
                        onChange={e => {
                          setStudentFormBatch(e.target.value);
                          setStudentForm(p => ({ ...p, semester_id: '' }));
                        }} 
                        style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}
                      >
                        <option value="">Select Batch...</option>
                        {getAllowedDepartments().flatMap(d => (batchesMap[d.id] || []).map(b => (
                          <option key={b.id} value={b.id}>{d.department_name} - {b.batch_name} ({b.academic_year})</option>
                        )))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>SEMESTER *</label>
                      <select 
                        disabled={!studentFormBatch}
                        required={instType === 'college'} 
                        value={studentForm.semester_id} 
                        onChange={e => setStudentForm(p => ({ ...p, semester_id: e.target.value }))} 
                        style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', opacity: studentFormBatch ? 1 : 0.5 }}
                      >
                        <option value="">{studentFormBatch ? 'Select Semester...' : 'Select Batch First'}</option>
                        {studentFormBatch && getAllowedDepartments().flatMap(d => semestersMap[d.id] || [])
                          .filter(s => s.batch_id === parseInt(studentFormBatch, 10))
                          .map(s => (
                            <option key={s.id} value={s.id}>{s.semester_name}</option>
                          ))
                        }
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>BLOOD GROUP</label>
                  <select value={studentForm.blood_group} onChange={e => setStudentForm(p => ({ ...p, blood_group: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}>
                    <option value="A+">A+</option><option value="A-">A-</option>
                    <option value="B+">B+</option><option value="B-">B-</option>
                    <option value="AB+">AB+</option><option value="AB-">AB-</option>
                    <option value="O+">O+</option><option value="O-">O-</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>GUARDIAN NAME *</label>
                  <input required type="text" value={studentForm.guardian_name} onChange={e => setStudentForm(p => ({ ...p, guardian_name: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>GUARDIAN PHONE *</label>
                  <input required type="text" value={studentForm.guardian_phone} onChange={e => setStudentForm(p => ({ ...p, guardian_phone: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>GUARDIAN EMAIL</label>
                  <input type="email" value={studentForm.guardian_email} onChange={e => setStudentForm(p => ({ ...p, guardian_email: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>ADMISSION DATE *</label>
                  <input required type="date" max={todayStr} value={studentForm.admission_date} onChange={e => setStudentForm(p => ({ ...p, admission_date: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
              </div>

              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>RESIDENTIAL ADDRESS</label>
                <textarea rows={2} value={studentForm.address} onChange={e => setStudentForm(p => ({ ...p, address: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', resize: 'none' }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 24 }}>
                <button type="button" onClick={() => setStudentModalOpen(false)} style={{ padding: '12px 24px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={submitting} style={{ padding: '12px 32px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.5 : 1 }}>
                  {submitting ? 'Saving...' : 'Register Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Create Exam Modal */}
      {examModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
          <div style={{ background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 32, width: '100%', maxWidth: 650, maxHeight: '90vh', overflowY: 'auto', padding: 40 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: 0 }}>Schedule New Exam</h2>
              <button onClick={() => setExamModalOpen(false)} style={{ background: 'transparent', border: 'none', color: '#71717a', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleSaveExam}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>EXAM TITLE *</label>
                  <input required type="text" value={examForm.exam_name} onChange={e => setExamForm(p => ({ ...p, exam_name: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>EXAM TYPE</label>
                  <select value={examForm.exam_type} onChange={e => setExamForm(p => ({ ...p, exam_type: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}>
                    <option value="Midterm">Midterm</option>
                    <option value="Final">Final</option>
                    <option value="Unit Test">Unit Test</option>
                    <option value="Practical">Practical</option>
                  </select>
                </div>

                {instType === 'school' ? (
                  <>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>CLASS *</label>
                      <select required={instType === 'school'} value={examForm.class_id} onChange={e => setExamForm(p => ({ ...p, class_id: e.target.value, subject_id: '' }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}>
                        <option value="">Select Class...</option>
                        {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>SUBJECT *</label>
                      <select required={instType === 'school'} value={examForm.subject_id} onChange={e => setExamForm(p => ({ ...p, subject_id: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}>
                        <option value="">Select Subject...</option>
                        {(subjectsMap[`school_${examForm.class_id}`] || []).map(s => <option key={s.id} value={s.id}>{s.subject_name}</option>)}
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>BATCH *</label>
                      <select 
                        required={instType === 'college'} 
                        value={examFormBatch} 
                        onChange={e => {
                          setExamFormBatch(e.target.value);
                          setExamForm(p => ({ ...p, semester_id: '', college_subject_id: '' }));
                        }} 
                        style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}
                      >
                        <option value="">Select Batch...</option>
                        {getAllowedDepartments().flatMap(d => (batchesMap[d.id] || []).map(b => (
                          <option key={b.id} value={b.id}>{d.department_name} - {b.batch_name} ({b.academic_year})</option>
                        )))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>SEMESTER *</label>
                      <select 
                        disabled={!examFormBatch}
                        required={instType === 'college'} 
                        value={examForm.semester_id} 
                        onChange={e => setExamForm(p => ({ ...p, semester_id: e.target.value, college_subject_id: '' }))} 
                        style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', opacity: examFormBatch ? 1 : 0.5 }}
                      >
                        <option value="">{examFormBatch ? 'Select Semester...' : 'Select Batch First'}</option>
                        {examFormBatch && getAllowedDepartments().flatMap(d => semestersMap[d.id] || [])
                          .filter(s => s.batch_id === parseInt(examFormBatch, 10))
                          .map(s => (
                            <option key={s.id} value={s.id}>{s.semester_name}</option>
                          ))
                        }
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>COLLEGE SUBJECT *</label>
                      <select 
                        disabled={!examForm.semester_id}
                        required={instType === 'college'} 
                        value={examForm.college_subject_id} 
                        onChange={e => setExamForm(p => ({ ...p, college_subject_id: e.target.value }))} 
                        style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', opacity: examForm.semester_id ? 1 : 0.5 }}
                      >
                        <option value="">{examForm.semester_id ? 'Select Subject...' : 'Select Semester First'}</option>
                        {examForm.semester_id && (subjectsMap[`college_${examForm.semester_id}`] || []).map(s => (
                          <option key={s.id} value={s.id}>{s.subject_name}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>EXAM DATE *</label>
                  <input required type="date" value={examForm.exam_date} onChange={e => setExamForm(p => ({ ...p, exam_date: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>START TIME</label>
                  <input type="time" value={examForm.start_time} onChange={e => setExamForm(p => ({ ...p, start_time: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>TOTAL MARKS *</label>
                  <input required type="number" step="0.5" value={examForm.total_marks} onChange={e => setExamForm(p => ({ ...p, total_marks: parseFloat(e.target.value) }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>PASSING MARKS *</label>
                  <input required type="number" step="0.5" value={examForm.passing_marks} onChange={e => setExamForm(p => ({ ...p, passing_marks: parseFloat(e.target.value) }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>DURATION (MINUTES)</label>
                  <input type="number" value={examForm.duration_minutes} onChange={e => setExamForm(p => ({ ...p, duration_minutes: parseInt(e.target.value, 10) }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
              </div>

              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>SPECIAL INSTRUCTIONS</label>
                <textarea rows={2} value={examForm.instructions} onChange={e => setExamForm(p => ({ ...p, instructions: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', resize: 'none' }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 24 }}>
                <button type="button" onClick={() => setExamModalOpen(false)} style={{ padding: '12px 24px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={submitting} style={{ padding: '12px 32px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.5 : 1 }}>
                  {submitting ? 'Scheduling...' : 'Schedule Exam'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Create Fee Invoice Modal */}
      {feeModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
          <div style={{ background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 32, width: '100%', maxWidth: 550, padding: 40 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: 0 }}>Create Fee Record</h2>
              <button onClick={() => setFeeModalOpen(false)} style={{ background: 'transparent', border: 'none', color: '#71717a', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleSaveFee}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 24 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>STUDENT ID *</label>
                  <input required placeholder="E.g. Student DB ID (Number)" type="number" value={feeForm.student_id} onChange={e => setFeeForm(p => ({ ...p, student_id: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>FEE TYPE</label>
                    <select value={feeForm.fee_type} onChange={e => setFeeForm(p => ({ ...p, fee_type: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}>
                      <option value="Tuition Fee">Tuition Fee</option>
                      <option value="Exam Fee">Exam Fee</option>
                      <option value="Hostel Fee">Hostel Fee</option>
                      <option value="Library Fee">Library Fee</option>
                      <option value="Activity Fee">Activity Fee</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>AMOUNT *</label>
                    <input required type="number" step="0.01" value={feeForm.amount} onChange={e => setFeeForm(p => ({ ...p, amount: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>DUE DATE *</label>
                    <input required type="date" value={feeForm.due_date} onChange={e => setFeeForm(p => ({ ...p, due_date: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>ACADEMIC PERIOD</label>
                    <input type="text" placeholder="E.g. Term 1, Sem 2" value={feeForm.academic_period} onChange={e => setFeeForm(p => ({ ...p, academic_period: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>NOTES</label>
                  <textarea rows={2} value={feeForm.notes} onChange={e => setFeeForm(p => ({ ...p, notes: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', resize: 'none' }} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 24 }}>
                <button type="button" onClick={() => setFeeModalOpen(false)} style={{ padding: '12px 24px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={submitting} style={{ padding: '12px 32px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.5 : 1 }}>
                  {submitting ? 'Saving...' : 'Generate Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Collect Payment Modal */}
      {collectModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
          <div style={{ background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 32, width: '100%', maxWidth: 500, padding: 40 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: 0 }}>Record Fee Collection</h2>
              <button onClick={() => setCollectModalOpen(false)} style={{ background: 'transparent', border: 'none', color: '#71717a', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleCollectPayment}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 24 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>COLLECTION DATE</label>
                  <input required type="date" value={collectForm.paid_date} onChange={e => setCollectForm(p => ({ ...p, paid_date: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>PAYMENT METHOD</label>
                  <select value={collectForm.payment_method} onChange={e => setCollectForm(p => ({ ...p, payment_method: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' }}>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                    <option value="UPI">UPI / Digital</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, color: '#a1a1aa', fontWeight: 600, marginBottom: 6 }}>PAYMENT NOTES</label>
                  <textarea rows={2} placeholder="Transaction ID, reference notes..." value={collectForm.notes} onChange={e => setCollectForm(p => ({ ...p, notes: e.target.value }))} style={{ width: '100%', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', resize: 'none' }} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 24 }}>
                <button type="button" onClick={() => setCollectModalOpen(false)} style={{ padding: '12px 24px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={submitting} style={{ padding: '12px 32px', background: '#34d399', color: '#000', border: 'none', borderRadius: 10, fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.5 : 1 }}>
                  {submitting ? 'Recording...' : 'Collect Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Custom Confirm Modal */}
      {confirmModal.isOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: 16 }}>
          <div style={{ background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 400, padding: 32, position: 'relative' }}>
            <button onClick={() => setConfirmModal(p => ({ ...p, isOpen: false }))} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={18} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                <AlertTriangle size={18} />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#fff', margin: 0 }}>{confirmModal.title}</h3>
            </div>
            <p style={{ fontSize: 14, color: '#a1a1aa', margin: '0 0 24px', lineHeight: 1.5 }}>{confirmModal.message}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button onClick={() => setConfirmModal(p => ({ ...p, isOpen: false }))} style={{ padding: '10px 18px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                Cancel
              </button>
              <button 
                onClick={() => {
                  setConfirmModal(p => ({ ...p, isOpen: false }));
                  confirmModal.onConfirm();
                }} 
                style={{ padding: '10px 22px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: 700 }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Alert Modal */}
      {alertModal.isOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: 16 }}>
          <div style={{ background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, width: '100%', maxWidth: 400, padding: 32, position: 'relative' }}>
            <button onClick={() => setAlertModal(p => ({ ...p, isOpen: false }))} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: '#71717a' }}>
              <X size={18} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              {alertModal.type === 'error' ? (
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                  <AlertCircle size={18} />
                </div>
              ) : alertModal.type === 'success' ? (
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(16,185,129,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
                  <CheckCircle2 size={18} />
                </div>
              ) : (
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(59,130,246,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6' }}>
                  <AlertCircle size={18} />
                </div>
              )}
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#fff', margin: 0 }}>{alertModal.title}</h3>
            </div>
            <p style={{ fontSize: 14, color: '#a1a1aa', margin: '0 0 24px', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{alertModal.message}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => setAlertModal(p => ({ ...p, isOpen: false }))} style={{ padding: '10px 24px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudentManagementPage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', minHeight: '100vh', background: '#050505', alignItems: 'center', justifyContent: 'center' }}>
        <div className="animate-spin" style={{ width: 48, height: 48, border: '4px solid #3b82f6', borderTopColor: 'transparent', borderRadius: '50%' }}></div>
      </div>
    }>
      <StudentManagementContent />
    </Suspense>
  );
}
