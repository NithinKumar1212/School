import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BedDouble,
  CalendarCheck,
  CheckCircle2,
  FileText,
  Globe,
  GraduationCap,
  HeartPulse,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AdminAcademicsWorkspace } from './AdminAcademicsWorkspace';
import { AdminStructureManager } from './AdminStructureManager';
import type {
  AuthUser,
  ClassItem,
  GalleryItem,
  InquiryRecord,
  MedicalLogRecord,
  NoticeItem,
  ReportCardResponse,
  StudentRecord,
  SubjectItem,
  TeacherRecord,
  UserRole,
} from '../types';

interface AdminPortalProps {
  user: AuthUser;
  token: string;
  onViewPublicSite: () => void;
  onOpenTeacherWorkspace?: () => void;
  onSignOut: () => void;
}

type AdminTab =
  | 'overview'
  | 'students'
  | 'attendance_marks'
  | 'teachers'
  | 'hostel_medical'
  | 'academics'
  | 'cms';

interface AdminDashboardData {
  today: string;
  kpis: {
    totalStudents: number;
    totalTeachers: number;
    totalAdmins?: number;
    attendancePct: number;
    markedToday: number;
    pendingInquiries: number;
    totalHostelers: number;
    activeMedicalCases: number;
  };
  feeStats: {
    expected_total: number;
    collected_total: number;
    pending_count: number;
  };
  wingBreakdown: Array<{
    wing: string;
    cohorts: number;
    student_count: number;
    hosteler_count: number;
    present_today: number;
    marked_today: number;
  }>;
  classBreakdown: Array<{
    id: number;
    grade_name: string;
    section: string;
    wing: string;
    room_number: string;
    total_students: number;
    present_count: number;
    absent_count: number;
    late_count: number;
  }>;
  recentInquiries: InquiryRecord[];
}

const CAMPUS_IMAGE_PRESETS = [
  { label: 'Main Campus & Assembly Pavilion', url: '/assets/aistudio/unnamed_bfb6bd61.jpg' },
  { label: 'Residential Hostel Complex', url: '/src/assets/images/facility_hostel_campus_1797581140781.jpg' },
  { label: '24/7 Campus Hospital & Clinic', url: '/src/assets/images/facility_campus_hospital_1797581142200.jpg' },
  { label: 'DIET Teachers Training Hall', url: '/src/assets/images/facility_diet_training_1797581142242.jpg' },
  { label: 'Physics & Chemistry Lab', url: '/src/assets/images/facility_science_lab_1797580481866.jpg' },
  { label: 'Central Reference Library', url: '/src/assets/images/facility_library_hall_1797580482623.jpg' },
  { label: 'STEM & Computing Wing', url: '/src/assets/images/facility_computer_lab_1797580481921.jpg' },
  { label: 'Annual Convocation & Symposium', url: '/src/assets/images/gallery_annual_day_1797580482959.jpg' },
  { label: 'Athletics Track & Courts', url: '/src/assets/images/gallery_sports_ground_1797580483467.jpg' },
];

const WING_LABELS: Record<string, string> = {
  School: 'School Wing (Nursery – 10th)',
  Intermediate: 'Intermediate (MPC / BiPC / CEC / HEC)',
  Degree: 'Degree College (All Streams)',
  DIET: 'DIET (Teachers Training)',
};

export const AdminPortal: React.FC<AdminPortalProps> = ({
  user,
  token,
  onViewPublicSite,
  onOpenTeacherWorkspace,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Core Data
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [hostelResidents, setHostelResidents] = useState<
    Array<{
      id: number;
      roll_number: string;
      full_name: string;
      hostel_block: string;
      guardian_phone: string;
      medical_notes: string;
      grade_name: string;
      section: string;
      wing: string;
    }>
  >([]);
  const [medicalLogs, setMedicalLogs] = useState<MedicalLogRecord[]>([]);

  // Student Filters & Modals
  const [studentSearch, setStudentSearch] = useState('');
  const [studentWingFilter, setStudentWingFilter] = useState<string>('all');
  const [studentClassFilter, setStudentClassFilter] = useState<string>('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [promoteTargetClassId, setPromoteTargetClassId] = useState<number>(0);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [reportCard, setReportCard] = useState<ReportCardResponse | null>(null);
  const [reportExam, setReportExam] = useState('Mid-Term 2026');

  // Add Student Form
  const [newRoll, setNewRoll] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentClassId, setNewStudentClassId] = useState<number>(0);
  const [newGuardianName, setNewGuardianName] = useState('');
  const [newGuardianPhone, setNewGuardianPhone] = useState('');
  const [newPaidFee, setNewPaidFee] = useState('0');
  const [newIsHosteler, setNewIsHosteler] = useState(false);
  const [newHostelBlock, setNewHostelBlock] = useState('Boys Hostel · Block A');
  const [newMedicalNotes, setNewMedicalNotes] = useState('');

  // Hostel & Medical State
  const [hmSubTab, setHmSubTab] = useState<'hostel' | 'hospital'>('hostel');
  const [medStudentId, setMedStudentId] = useState<number>(0);
  const [medComplaint, setMedComplaint] = useState('');
  const [medTreatment, setMedTreatment] = useState('');
  const [medStaff, setMedStaff] = useState('Dr. Kavitha (Campus Medical Officer)');
  const [medStatus, setMedStatus] = useState<'Under Observation' | 'Discharged' | 'Referred'>('Under Observation');

  // Users (Admins & Teachers) Modals
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');
  const [showAddTeacher, setShowAddTeacher] = useState(false);
  const [tUsername, setTUsername] = useState('');
  const [tName, setTName] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tPassword, setTPassword] = useState('');
  const [tRole, setTRole] = useState<UserRole>('teacher');
  const [tSpecialty, setTSpecialty] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [editingUser, setEditingUser] = useState<TeacherRecord | null>(null);

  const [assignTeacher, setAssignTeacher] = useState<TeacherRecord | null>(null);
  const [assignClassId, setAssignClassId] = useState<number>(0);
  const [assignSubjectId, setAssignSubjectId] = useState<number>(0);
  const [assignSlot, setAssignSlot] = useState('Mon / Wed / Fri · 09:00 AM');

  const [resetTeacher, setResetTeacher] = useState<TeacherRecord | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');

  // Academics, Cohorts, Fees & Analytics
  const [academicsSubTab, setAcademicsSubTab] = useState<'fees' | 'structure' | 'analytics'>('fees');
  const [analyticsDate, setAnalyticsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [analyticsData, setAnalyticsData] = useState<{
    classWise: Array<{
      id: number;
      grade_name: string;
      section: string;
      wing: string;
      enrolled: number;
      present: number;
      absent: number;
      late: number;
    }>;
    absences: Array<{
      roll_number: string;
      full_name: string;
      grade_name: string;
      section: string;
      wing: string;
      status: string;
      remarks: string;
    }>;
  } | null>(null);
  const [feeEditingStudent, setFeeEditingStudent] = useState<StudentRecord | null>(null);
  const [feeAmountInput, setFeeAmountInput] = useState('');
  const [editingFeeClass, setEditingFeeClass] = useState<ClassItem | null>(null);
  const [feeTuition, setFeeTuition] = useState('');
  const [feeLab, setFeeLab] = useState('');
  const [feeSports, setFeeSports] = useState('');

  // CMS State
  const [cmsSubTab, setCmsSubTab] = useState<'notices' | 'gallery' | 'inquiries'>('notices');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCat, setNoticeCat] = useState<'Academic' | 'Examination' | 'Event' | 'Holiday'>('Academic');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticePinned, setNoticePinned] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);

  const [galTitle, setGalTitle] = useState('');
  const [galCat, setGalCat] = useState<'Campus' | 'Academics' | 'Athletics' | 'Events'>('Campus');
  const [galUrl, setGalUrl] = useState(CAMPUS_IMAGE_PRESETS[0].url);
  const [galCaption, setGalCaption] = useState('');

  const notify = (msg: string) => {
    setBannerError(null);
    setBannerMessage(msg);
    setTimeout(() => setBannerMessage(null), 4500);
  };

  const fail = (err: unknown) => {
    setBannerMessage(null);
    setBannerError(err instanceof Error ? err.message : 'Operation failed.');
  };

  const loadAllAdminData = useCallback(async () => {
    try {
      const [dash, acad, studs, usrRes, pub, inqs, hm] = await Promise.all([
        apiFetch<AdminDashboardData>('/api/admin/dashboard', {}, token),
        apiFetch<{ classes: ClassItem[]; subjects: SubjectItem[] }>('/api/admin/academics', {}, token),
        apiFetch<{ students: StudentRecord[] }>('/api/admin/students', {}, token),
        apiFetch<{ users: TeacherRecord[] }>('/api/admin/users', {}, token),
        apiFetch<{ notices: NoticeItem[]; gallery: GalleryItem[] }>('/api/public/overview'),
        apiFetch<{ inquiries: InquiryRecord[] }>('/api/admin/inquiries', {}, token),
        apiFetch<{
          hostelResidents: Array<{
            id: number;
            roll_number: string;
            full_name: string;
            hostel_block: string;
            guardian_phone: string;
            medical_notes: string;
            grade_name: string;
            section: string;
            wing: string;
          }>;
          medicalLogs: MedicalLogRecord[];
        }>('/api/admin/hostel-medical', {}, token),
      ]);
      setDashboard(dash);
      setClasses(acad.classes);
      setSubjects(acad.subjects);
      setStudents(studs.students);
      setTeachers(usrRes.users);
      setNotices(pub.notices);
      setGallery(pub.gallery);
      setInquiries(inqs.inquiries);
      setHostelResidents(hm.hostelResidents);
      setMedicalLogs(hm.medicalLogs);

      if (acad.classes.length > 0) {
        setNewStudentClassId((prev) => prev || acad.classes[0].id);
        setPromoteTargetClassId((prev) => prev || acad.classes[acad.classes.length - 1].id);
        setAssignClassId((prev) => prev || acad.classes[0].id);
      }
      if (acad.subjects.length > 0) {
        setAssignSubjectId((prev) => prev || acad.subjects[0].id);
      }
      if (studs.students.length > 0) {
        setMedStudentId((prev) => prev || studs.students[0].id);
      }
    } catch (err) {
      fail(err);
    }
  }, [token]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await apiFetch<{
        classWise: Array<{
          id: number;
          grade_name: string;
          section: string;
          wing: string;
          enrolled: number;
          present: number;
          absent: number;
          late: number;
        }>;
        absences: Array<{
          roll_number: string;
          full_name: string;
          grade_name: string;
          section: string;
          wing: string;
          status: string;
          remarks: string;
        }>;
      }>(`/api/admin/attendance-analytics?date=${encodeURIComponent(analyticsDate)}`, {}, token);
      setAnalyticsData(res);
    } catch (err) {
      fail(err);
    }
  }, [analyticsDate, token]);

  useEffect(() => {
    if (activeTab === 'academics' && academicsSubTab === 'analytics') {
      loadAnalytics();
    }
  }, [activeTab, academicsSubTab, loadAnalytics]);

  const filteredStudents = students.filter((s) => {
    if (studentWingFilter !== 'all' && s.wing !== studentWingFilter) return false;
    if (studentClassFilter !== 'all' && s.class_id !== Number(studentClassFilter)) return false;
    if (studentSearch.trim()) {
      const q = studentSearch.trim().toLowerCase();
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.roll_number.toLowerCase().includes(q) ||
        s.guardian_name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // --- STUDENT HANDLERS ---
  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/students',
        {
          method: 'POST',
          body: JSON.stringify({
            rollNumber: newRoll,
            fullName: newStudentName,
            classId: newStudentClassId,
            guardianName: newGuardianName,
            guardianPhone: newGuardianPhone,
            paidFee: Number(newPaidFee) || 0,
            isHosteler: newIsHosteler,
            hostelBlock: newIsHosteler ? newHostelBlock : '',
            medicalNotes: newMedicalNotes,
          }),
        },
        token
      );
      setShowAddStudent(false);
      setNewRoll('');
      setNewStudentName('');
      setNewGuardianName('');
      setNewGuardianPhone('');
      setNewPaidFee('0');
      setNewIsHosteler(false);
      setNewMedicalNotes('');
      notify('Student profile added successfully.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleUpdateStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent) return;
    try {
      await apiFetch(
        `/api/admin/students/${editingStudent.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            rollNumber: editingStudent.roll_number,
            fullName: editingStudent.full_name,
            classId: editingStudent.class_id,
            guardianName: editingStudent.guardian_name,
            guardianPhone: editingStudent.guardian_phone,
            status: editingStudent.status,
            isHosteler: editingStudent.is_hosteler === 1,
            hostelBlock: editingStudent.is_hosteler === 1 ? editingStudent.hostel_block : '',
            medicalNotes: editingStudent.medical_notes,
          }),
        },
        token
      );
      setEditingStudent(null);
      notify('Student profile updated.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handlePromoteSelected() {
    if (selectedStudentIds.length === 0 || !promoteTargetClassId) return;
    try {
      await apiFetch(
        '/api/admin/students/promote',
        {
          method: 'POST',
          body: JSON.stringify({
            studentIds: selectedStudentIds,
            targetClassId: promoteTargetClassId,
          }),
        },
        token
      );
      setSelectedStudentIds([]);
      notify(`Promoted ${selectedStudentIds.length} student(s) to the selected cohort.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteStudent(id: number, name: string) {
    try {
      await apiFetch(`/api/admin/students/${id}`, { method: 'DELETE' }, token);
      notify(`Removed student profile for ${name}.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function openReportCard(studentId: number, exam = reportExam) {
    try {
      const data = await apiFetch<ReportCardResponse>(
        `/api/admin/students/${studentId}/report-card?examName=${encodeURIComponent(exam)}`,
        {},
        token
      );
      setReportCard(data);
    } catch (err) {
      fail(err);
    }
  }

  // --- HOSTEL & MEDICAL HANDLERS ---
  async function handleCreateMedicalLog(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/medical-logs',
        {
          method: 'POST',
          body: JSON.stringify({
            studentId: medStudentId,
            complaint: medComplaint,
            treatment: medTreatment,
            attendingStaff: medStaff,
            status: medStatus,
          }),
        },
        token
      );
      setMedComplaint('');
      setMedTreatment('');
      notify('Campus hospital consultation recorded.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleUpdateMedicalStatus(log: MedicalLogRecord, nextStatus: MedicalLogRecord['status']) {
    try {
      await apiFetch(
        `/api/admin/medical-logs/${log.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus, treatment: log.treatment }),
        },
        token
      );
      notify(`Updated medical status for ${log.full_name} to ${nextStatus}.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteMedicalLog(id: number) {
    try {
      await apiFetch(`/api/admin/medical-logs/${id}`, { method: 'DELETE' }, token);
      notify('Medical log entry deleted.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  // --- USERS (ADMINS & FACULTY) HANDLERS ---
  async function handleCreateTeacher(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/users',
        {
          method: 'POST',
          body: JSON.stringify({
            username: tUsername,
            fullName: tName,
            email: tEmail,
            password: tPassword,
            role: tRole,
            subjectSpecialty: tSpecialty,
            phone: tPhone,
          }),
        },
        token
      );
      setShowAddTeacher(false);
      setTUsername('');
      setTName('');
      setTEmail('');
      setTPassword('');
      setTRole('teacher');
      setTSpecialty('');
      setTPhone('');
      notify(`${tRole === 'admin' ? 'Administrator' : 'Faculty'} account created.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleUpdateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await apiFetch(
        `/api/admin/users/${editingUser.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: editingUser.full_name,
            email: editingUser.email,
            role: editingUser.role,
            subjectSpecialty: editingUser.subject_specialty,
            phone: editingUser.phone,
          }),
        },
        token
      );
      setEditingUser(null);
      notify('User profile and permissions updated.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleToggleUserRole(u: TeacherRecord) {
    const nextRole: UserRole = u.role === 'admin' ? 'teacher' : 'admin';
    try {
      await apiFetch(
        `/api/admin/users/${u.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ role: nextRole }),
        },
        token
      );
      notify(`${u.full_name} is now ${nextRole === 'admin' ? 'Administrator (Full Access)' : 'Faculty / Teacher'}.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteUser(u: TeacherRecord) {
    try {
      await apiFetch(`/api/admin/users/${u.id}`, { method: 'DELETE' }, token);
      notify(`Removed portal account @${u.username}.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleAssignSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!assignTeacher) return;
    try {
      await apiFetch(
        `/api/admin/teachers/${assignTeacher.id}/assignments`,
        {
          method: 'POST',
          body: JSON.stringify({
            classId: assignClassId,
            subjectId: assignSubjectId,
            scheduleSlot: assignSlot,
          }),
        },
        token
      );
      setAssignTeacher(null);
      notify('Class and subject assigned.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleRemoveAssignment(assignmentId: number) {
    try {
      await apiFetch(`/api/admin/assignments/${assignmentId}`, { method: 'DELETE' }, token);
      notify('Assignment removed.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTeacher) return;
    try {
      await apiFetch(
        `/api/admin/users/${resetTeacher.id}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify({ newPassword: resetPassValue }),
        },
        token
      );
      setResetTeacher(null);
      setResetPassValue('');
      notify(`Password updated for ${resetTeacher.full_name}.`);
    } catch (err) {
      fail(err);
    }
  }

  async function handleToggleTeacherActive(t: TeacherRecord) {
    try {
      await apiFetch(
        `/api/admin/users/${t.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ active: t.active !== 1 }),
        },
        token
      );
      notify(`${t.full_name} marked ${t.active === 1 ? 'Inactive' : 'Active'}.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  // --- FEE HANDLERS ---
  async function handleUpdateStudentFee(e: React.FormEvent) {
    e.preventDefault();
    if (!feeEditingStudent) return;
    try {
      await apiFetch(
        `/api/admin/students/${feeEditingStudent.id}/fees`,
        {
          method: 'PATCH',
          body: JSON.stringify({ paidFee: Number(feeAmountInput) || 0 }),
        },
        token
      );
      setFeeEditingStudent(null);
      notify('Student fee payment updated.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleSaveClassFeeStructure(e: React.FormEvent) {
    e.preventDefault();
    if (!editingFeeClass) return;
    try {
      await apiFetch(
        `/api/admin/fee-structures/${editingFeeClass.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            tuitionFee: Number(feeTuition) || 0,
            labLibraryFee: Number(feeLab) || 0,
            sportsActivityFee: Number(feeSports) || 0,
          }),
        },
        token
      );
      setEditingFeeClass(null);
      notify('Class fee structure updated.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  // --- CMS HANDLERS ---
  async function handleCreateNotice(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/notices',
        {
          method: 'POST',
          body: JSON.stringify({
            title: noticeTitle,
            category: noticeCat,
            content: noticeContent,
            isPinned: noticePinned,
          }),
        },
        token
      );
      setNoticeTitle('');
      setNoticeContent('');
      setNoticePinned(false);
      notify('Public notice published.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleTogglePinNotice(n: NoticeItem) {
    try {
      await apiFetch(
        `/api/admin/notices/${n.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            title: n.title,
            category: n.category,
            content: n.content,
            isPinned: n.is_pinned !== 1,
          }),
        },
        token
      );
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteNotice(id: number) {
    try {
      await apiFetch(`/api/admin/notices/${id}`, { method: 'DELETE' }, token);
      notify('Notice removed.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleAddGallery(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/gallery',
        {
          method: 'POST',
          body: JSON.stringify({
            title: galTitle,
            category: galCat,
            imageUrl: galUrl,
            caption: galCaption,
          }),
        },
        token
      );
      setGalTitle('');
      setGalCaption('');
      notify('Photo added to public gallery.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteGallery(id: number) {
    try {
      await apiFetch(`/api/admin/gallery/${id}`, { method: 'DELETE' }, token);
      notify('Gallery photo removed.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleSaveEditedNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!editingNotice) return;
    try {
      await apiFetch(
        `/api/admin/notices/${editingNotice.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            title: editingNotice.title,
            category: editingNotice.category,
            content: editingNotice.content,
            isPinned: editingNotice.is_pinned === 1,
          }),
        },
        token
      );
      setEditingNotice(null);
      notify('Public notice updated.');
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleUpdateInquiry(inq: InquiryRecord, newStatus: InquiryRecord['status'], notes: string) {
    try {
      await apiFetch(
        `/api/admin/inquiries/${inq.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: newStatus, adminNotes: notes }),
        },
        token
      );
      notify(`Updated inquiry for ${inq.student_name}.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteInquiry(inq: InquiryRecord) {
    try {
      await apiFetch(`/api/admin/inquiries/${inq.id}`, { method: 'DELETE' }, token);
      notify(`Removed inquiry for ${inq.student_name}.`);
      loadAllAdminData();
    } catch (err) {
      fail(err);
    }
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Executive Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'students', label: 'Students & Report Cards', icon: <GraduationCap className="h-4 w-4" /> },
    { id: 'attendance_marks', label: 'Attendance & Marks', icon: <CalendarCheck className="h-4 w-4" /> },
    { id: 'teachers', label: 'Admins, Faculty & Roles', icon: <Users className="h-4 w-4" /> },
    { id: 'hostel_medical', label: 'Hostel & Campus Hospital', icon: <HeartPulse className="h-4 w-4" /> },
    { id: 'academics', label: 'Cohorts, Fees & Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'cms', label: 'Website CMS & Inquiries', icon: <FileText className="h-4 w-4" /> },
  ];

  const filteredUsers = teachers.filter((u) => userRoleFilter === 'all' || u.role === userRoleFilter);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-[#0b1f3a] text-slate-200 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
          <div>
            <p className="font-display text-base font-bold text-white">Sai Vineeth Institution</p>
            <p className="mt-0.5 text-xs text-amber-400">Super-Admin Portal · Full Access</p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === item.id
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-300 hover:bg-[#132d52] hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <p className="truncate text-sm font-semibold text-white">{user.full_name}</p>
          <p className="truncate text-xs text-slate-400">Super Administrator · All Access</p>
          <div className="mt-4 flex flex-col gap-2">
            {onOpenTeacherWorkspace && (
              <button
                type="button"
                onClick={onOpenTeacherWorkspace}
                className="flex items-center justify-center gap-2 rounded-lg bg-[#132d52] border border-amber-500/40 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-[#1c3f6e]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Faculty Workspace
              </button>
            )}
            <button
              type="button"
              onClick={onViewPublicSite}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-[#132d52]"
            >
              <Globe className="h-3.5 w-3.5" />
              Public Website
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="no-print flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-sm text-slate-500">
              <span>Administration</span>
              <span className="mx-2" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0b1f3a]">
                {navItems.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="text-xs font-mono text-slate-500 tabular-nums hidden sm:block">
            Pundi Campus · Session 2026–2027
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {bannerMessage && (
            <div className="no-print mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{bannerMessage}</span>
            </div>
          )}
          {bannerError && (
            <div className="no-print mb-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <span>{bannerError}</span>
              <button type="button" onClick={() => setBannerError(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && dashboard && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#0b1f3a]">
                  Institutional Proficiency Dashboard
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Unified command view across Nursery–10th, Intermediate (MPC/BiPC/CEC/HEC), Degree, DIET Teachers
                  Training, Hostel & Campus Hospital ({dashboard.today}).
                </p>
              </div>

              {/* 6-Column Executive KPI Strip */}
              <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x lg:grid-cols-6 lg:divide-y-0">
                <div className="p-5">
                  <p className="text-xs font-semibold text-slate-500">Total Students</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#0b1f3a] tabular-nums">
                    {dashboard.kpis.totalStudents}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{classes.length} cohorts</p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-semibold text-slate-500">Admins & Faculty</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#0b1f3a] tabular-nums">
                    {(dashboard.kpis.totalAdmins ?? 1) + dashboard.kpis.totalTeachers}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {dashboard.kpis.totalAdmins ?? 1} admin · {dashboard.kpis.totalTeachers} faculty
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-semibold text-slate-500">Attendance Today</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    {dashboard.kpis.attendancePct}%
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">{dashboard.kpis.markedToday} marked</p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-semibold text-slate-500">Hostel Residents</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#0b1f3a] tabular-nums">
                    {dashboard.kpis.totalHostelers}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Boys & Girls wings</p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-semibold text-slate-500">Campus Hospital</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                    {dashboard.kpis.activeMedicalCases}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Under observation</p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-semibold text-slate-500">New Inquiries</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                    {dashboard.kpis.pendingInquiries}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Pending follow-up</p>
                </div>
              </div>

              {/* Academic Wing Proficiency Summary */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                  <h2 className="font-semibold text-[#0b1f3a]">Academic Wing Performance & Occupancy</h2>
                  <span className="text-xs text-slate-500">Nursery–10th · Intermediate · Degree · DIET</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Institutional Wing</th>
                        <th className="px-4 py-3 text-right">Cohorts / Streams</th>
                        <th className="px-4 py-3 text-right">Enrolled Students</th>
                        <th className="px-4 py-3 text-right">Hostel Residents</th>
                        <th className="px-4 py-3 text-right">Today Attendance Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {dashboard.wingBreakdown.map((w) => {
                        const rate = w.marked_today > 0 ? Math.round((w.present_today / w.marked_today) * 100) : 0;
                        return (
                          <tr key={w.wing} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-semibold text-[#0b1f3a]">
                              {WING_LABELS[w.wing] ?? w.wing}
                            </td>
                            <td className="px-4 py-3 text-right font-mono">{w.cohorts}</td>
                            <td className="px-4 py-3 text-right font-mono font-semibold">{w.student_count}</td>
                            <td className="px-4 py-3 text-right font-mono">{w.hosteler_count}</td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700">
                              {rate}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Class-wise Attendance Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7">
                  <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                    <h2 className="font-semibold text-[#0b1f3a]">Today&apos;s Cohort Attendance</h2>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">{dashboard.today}</span>
                  </div>
                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Program / Class</th>
                          <th className="px-4 py-3">Wing</th>
                          <th className="px-4 py-3 text-right">Enrolled</th>
                          <th className="px-4 py-3 text-right">Present</th>
                          <th className="px-4 py-3 text-right">Absent</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 tabular-nums">
                        {dashboard.classBreakdown.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-medium text-slate-900">
                              {c.grade_name} · {c.section}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-slate-500">{c.wing}</td>
                            <td className="px-4 py-2.5 text-right font-mono">{c.total_students}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-emerald-700">{c.present_count}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-red-700">{c.absent_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Admission Inquiries */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-5">
                  <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                    <h2 className="font-semibold text-[#0b1f3a]">Recent Admission Inquiries</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('cms');
                        setCmsSubTab('inquiries');
                      }}
                      className="text-xs font-semibold text-amber-700 hover:underline"
                    >
                      Manage All
                    </button>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {dashboard.recentInquiries.length === 0 ? (
                      <p className="p-5 text-sm text-slate-500">No inquiries yet.</p>
                    ) : (
                      dashboard.recentInquiries.map((inq) => (
                        <div key={inq.id} className="p-4">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="font-semibold text-[#0b1f3a]">{inq.grade_applying}</span>
                            <span>{inq.status}</span>
                          </div>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {inq.student_name}{' '}
                            <span className="font-normal text-slate-500">(Guardian: {inq.parent_name})</span>
                          </p>
                          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">{inq.phone}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STUDENTS TAB */}
          {activeTab === 'students' && (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search roll no., name, guardian..."
                      className="w-60 rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-[#0b1f3a] focus:outline-none"
                    />
                  </div>
                  <select
                    value={studentWingFilter}
                    onChange={(e) => {
                      setStudentWingFilter(e.target.value);
                      setStudentClassFilter('all');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0b1f3a] focus:outline-none"
                  >
                    <option value="all">All Academic Wings</option>
                    <option value="School">School (Nursery–10th)</option>
                    <option value="Intermediate">Intermediate (MPC/BiPC/CEC/HEC)</option>
                    <option value="Degree">Degree College (All)</option>
                    <option value="DIET">DIET (Teachers Training)</option>
                  </select>
                  <select
                    value={studentClassFilter}
                    onChange={(e) => setStudentClassFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0b1f3a] focus:outline-none"
                  >
                    <option value="all">All Cohorts</option>
                    {classes
                      .filter((c) => studentWingFilter === 'all' || c.wing === studentWingFilter)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.grade_name} · {c.section}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedStudentIds.length > 0 && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5">
                      <span className="text-xs font-semibold text-amber-900">
                        {selectedStudentIds.length} selected →
                      </span>
                      <select
                        value={promoteTargetClassId}
                        onChange={(e) => setPromoteTargetClassId(Number(e.target.value))}
                        className="rounded border border-amber-300 bg-white px-2 py-1 text-xs"
                      >
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.grade_name} ({c.section})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handlePromoteSelected}
                        className="rounded bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Promote
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowAddStudent(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132d52] whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    Add Student
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3 w-10">
                          <input
                            type="checkbox"
                            checked={
                              filteredStudents.length > 0 &&
                              selectedStudentIds.length === filteredStudents.length
                            }
                            onChange={(e) =>
                              setSelectedStudentIds(
                                e.target.checked ? filteredStudents.map((s) => s.id) : []
                              )
                            }
                          />
                        </th>
                        <th className="px-4 py-3">Roll No.</th>
                        <th className="px-4 py-3">Student Name</th>
                        <th className="px-4 py-3">Wing & Cohort</th>
                        <th className="px-4 py-3">Hostel Status</th>
                        <th className="px-4 py-3">Fee Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredStudents.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={selectedStudentIds.includes(s.id)}
                              onChange={(e) =>
                                setSelectedStudentIds((prev) =>
                                  e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                                )
                              }
                            />
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                            {s.roll_number}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900 whitespace-nowrap">{s.full_name}</div>
                            <div className="text-xs text-slate-500">
                              {s.guardian_name} · <span className="font-mono">{s.guardian_phone}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-medium text-slate-800">{s.grade_name}</div>
                            <div className="text-xs text-slate-500">
                              {s.wing} · {s.section}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap">
                            {s.is_hosteler === 1 ? (
                              <span className="font-semibold text-[#0b1f3a]">{s.hostel_block || 'Hostel'}</span>
                            ) : (
                              <span className="text-slate-500">Day Scholar</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs tabular-nums whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                s.fee_status === 'Paid'
                                  ? 'text-emerald-700'
                                  : s.fee_status === 'Partial'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }`}
                            >
                              {s.fee_status}
                            </span>
                            <span className="ml-1.5 text-slate-500 font-mono">
                              (₹{s.paid_fee.toLocaleString()}/₹{s.total_fee.toLocaleString()})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openReportCard(s.id)}
                                className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-slate-100"
                              >
                                Report Card
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingStudent(s)}
                                className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStudent(s.id, s.full_name)}
                                className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
                                title="Remove student"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ATTENDANCE & MARKS DIRECT CONTROL TAB */}
          {activeTab === 'attendance_marks' && (
            <AdminAcademicsWorkspace
              token={token}
              classes={classes}
              subjects={subjects}
              onDataUpdated={loadAllAdminData}
            />
          )}

          {/* HOSTEL & CAMPUS HOSPITAL TAB */}
          {activeTab === 'hostel_medical' && (
            <div className="space-y-6">
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setHmSubTab('hostel')}
                  className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                    hmSubTab === 'hostel' ? 'bg-[#0b1f3a] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BedDouble className="h-3.5 w-3.5" />
                  Hostel Specialist Roster ({hostelResidents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHmSubTab('hospital')}
                  className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                    hmSubTab === 'hospital' ? 'bg-[#0b1f3a] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <HeartPulse className="h-3.5 w-3.5" />
                  24/7 Campus Hospital Logs ({medicalLogs.length})
                </button>
              </div>

              {hmSubTab === 'hostel' ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                    <div>
                      <h2 className="font-semibold text-[#0b1f3a]">Residential Hostel Residents</h2>
                      <p className="text-xs text-slate-500">
                        Manage hostel block allotments via the Students tab (Add or Edit Student).
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#0b1f3a] tabular-nums">
                      Total Occupants: {hostelResidents.length}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Roll No.</th>
                          <th className="px-4 py-3">Resident Name</th>
                          <th className="px-4 py-3">Program / Wing</th>
                          <th className="px-4 py-3">Hostel Block</th>
                          <th className="px-4 py-3">Emergency Contact</th>
                          <th className="px-4 py-3">Medical Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {hostelResidents.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-mono text-xs">{r.roll_number}</td>
                            <td className="px-4 py-3 font-medium text-slate-900">{r.full_name}</td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              {r.grade_name} ({r.wing})
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold text-[#0b1f3a]">
                              {r.hostel_block || 'Assigned Hostel'}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs tabular-nums">{r.guardian_phone}</td>
                            <td className="px-4 py-3 text-xs text-slate-600">{r.medical_notes || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleCreateMedicalLog}
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
                  >
                    <h2 className="font-semibold text-[#0b1f3a]">Log Campus Hospital Visit</h2>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Student / Patient</label>
                      <select
                        value={medStudentId}
                        onChange={(e) => setMedStudentId(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.roll_number} — {s.full_name} ({s.is_hosteler ? 'Hostel' : 'Day'})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Complaint / Symptoms *</label>
                      <input
                        type="text"
                        required
                        value={medComplaint}
                        onChange={(e) => setMedComplaint(e.target.value)}
                        placeholder="e.g., Mild fever, headache"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Treatment / Prescription</label>
                      <textarea
                        rows={2}
                        value={medTreatment}
                        onChange={(e) => setMedTreatment(e.target.value)}
                        placeholder="Medication administered or rest advised"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Attending Medical Staff</label>
                      <input
                        type="text"
                        value={medStaff}
                        onChange={(e) => setMedStaff(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Status</label>
                      <select
                        value={medStatus}
                        onChange={(e) =>
                          setMedStatus(e.target.value as 'Under Observation' | 'Discharged' | 'Referred')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Under Observation">Under Observation</option>
                        <option value="Discharged">Discharged</option>
                        <option value="Referred">Referred</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#0b1f3a] py-2.5 text-xs font-semibold text-white hover:bg-[#132d52]"
                    >
                      Save Medical Entry
                    </button>
                  </form>

                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white lg:col-span-8">
                    {medicalLogs.map((log) => (
                      <div key={log.id} className="p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono">{log.visit_date}</span> ·{' '}
                              <span className="font-mono font-semibold text-[#0b1f3a]">{log.roll_number}</span> ·{' '}
                              {log.is_hosteler ? log.hostel_block : 'Day Scholar'}
                            </p>
                            <h3 className="mt-1 text-base font-bold text-[#0b1f3a]">
                              {log.full_name} — <span className="font-medium text-slate-700">{log.complaint}</span>
                            </h3>
                            <p className="mt-1 text-sm text-slate-600">{log.treatment || 'No treatment notes'}</p>
                            <p className="mt-1 text-xs text-slate-500">Attended by: {log.attending_staff}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-semibold ${
                                log.status === 'Discharged'
                                  ? 'text-emerald-700'
                                  : log.status === 'Under Observation'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }`}
                            >
                              {log.status}
                            </span>
                            {log.status !== 'Discharged' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateMedicalStatus(log, 'Discharged')}
                                className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-slate-50"
                              >
                                Mark Discharged
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Delete medical log for ${log.full_name}`}
                              onClick={() => handleDeleteMedicalLog(log.id)}
                              className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ADMINS, FACULTY & ROLES TAB */}
          {activeTab === 'teachers' && (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0b1f3a]">
                    Administrators, Faculty & Access Control
                  </h2>
                  <p className="text-sm text-slate-600">
                    Create Administrator or Faculty accounts, grant or revoke Admin access, assign cohorts, or reset passwords.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                    {(['all', 'admin', 'teacher'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setUserRoleFilter(r)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          userRoleFilter === r ? 'bg-[#0b1f3a] text-white' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {r === 'all' ? 'All Accounts' : r === 'admin' ? 'Admins' : 'Faculty'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddTeacher(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#132d52] whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    Create Portal Account
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {filteredUsers.map((t) => {
                  const isSelf = t.id === user.id;
                  return (
                    <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-semibold text-[#0b1f3a]">@{t.username}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                t.role === 'admin' ? 'text-amber-700' : 'text-slate-700'
                              }`}
                            >
                              {t.role === 'admin' ? 'Administrator (All Access)' : 'Faculty'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={t.active === 1 ? 'font-semibold text-emerald-700' : 'text-red-700'}>
                              {t.active === 1 ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <h3 className="mt-1 text-lg font-bold text-[#0b1f3a]">
                            {t.full_name} {isSelf && <span className="text-xs font-normal text-slate-500">(You)</span>}
                          </h3>
                          <p className="text-xs text-slate-600">
                            {t.subject_specialty || 'General Staff'} · {t.email}
                          </p>
                        </div>

                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingUser(t)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setAssignTeacher(t)}
                            className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-slate-50"
                          >
                            Assign Class
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleUserRole(t)}
                            className="inline-flex items-center gap-1 rounded border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-40"
                            title={isSelf ? 'Cannot change your own role' : 'Switch between Admin and Faculty'}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            {t.role === 'admin' ? 'Set Faculty' : 'Grant Admin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetTeacher(t)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <KeyRound className="h-3 w-3" />
                            Password
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleTeacherActive(t)}
                            className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                          >
                            {t.active === 1 ? 'Deactivate' : 'Activate'}
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              aria-label={`Delete user ${t.username}`}
                              onClick={() => handleDeleteUser(t)}
                              className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
                              title="Delete account"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        <p className="text-xs font-semibold text-slate-500">
                          {t.role === 'admin'
                            ? 'Universal Access + Optional Teaching Assignments'
                            : 'Assigned Classes & Subjects'}
                        </p>
                        {t.assignments.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-400">
                            {t.role === 'admin'
                              ? 'Full access to all institution cohorts & subjects.'
                              : 'No classes assigned yet.'}
                          </p>
                        ) : (
                          <div className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50">
                            {t.assignments.map((a) => (
                              <div key={a.id} className="flex items-center justify-between px-3 py-2 text-xs">
                                <div>
                                  <span className="font-semibold text-[#0b1f3a]">
                                    {a.wing}: {a.grade_name} ({a.section}) — {a.subject_name}
                                  </span>
                                  <span className="ml-2 text-slate-500">{a.schedule_slot}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAssignment(a.id)}
                                  className="text-red-600 hover:text-red-800"
                                  title="Unassign"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ACADEMICS, COHORTS, FEES & ANALYTICS TAB */}
          {activeTab === 'academics' && (
            <div className="space-y-6">
              <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setAcademicsSubTab('fees')}
                  className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                    academicsSubTab === 'fees'
                      ? 'bg-[#0b1f3a] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fee Structures & Payment Ledger
                </button>
                <button
                  type="button"
                  onClick={() => setAcademicsSubTab('structure')}
                  className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                    academicsSubTab === 'structure'
                      ? 'bg-[#0b1f3a] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cohorts & Curriculum Subjects
                </button>
                <button
                  type="button"
                  onClick={() => setAcademicsSubTab('analytics')}
                  className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                    academicsSubTab === 'analytics'
                      ? 'bg-[#0b1f3a] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  School & College Attendance Analytics
                </button>
              </div>

              {academicsSubTab === 'structure' ? (
                <AdminStructureManager
                  token={token}
                  classes={classes}
                  subjects={subjects}
                  onNotify={notify}
                  onFail={fail}
                  onReload={loadAllAdminData}
                />
              ) : academicsSubTab === 'fees' ? (
                <div className="space-y-6">
                  {/* Class Fee Structures */}
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="border-b border-slate-200 px-5 py-4">
                      <h2 className="font-semibold text-[#0b1f3a]">Annual Fee Structures Across All Wings (INR)</h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-4 py-3">Program / Cohort</th>
                            <th className="px-4 py-3">Wing</th>
                            <th className="px-4 py-3 text-right">Tuition</th>
                            <th className="px-4 py-3 text-right">Lab & Library</th>
                            <th className="px-4 py-3 text-right">Sports & Activity</th>
                            <th className="px-4 py-3 text-right">Total Annual Fee</th>
                            <th className="px-4 py-3 text-right">Edit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 tabular-nums">
                          {classes.map((c) => (
                            <tr key={c.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-medium text-slate-900">
                                {c.grade_name} · {c.section}
                              </td>
                              <td className="px-4 py-3 text-xs text-slate-500">{c.wing}</td>
                              <td className="px-4 py-3 text-right font-mono">₹{c.tuition_fee.toLocaleString()}</td>
                              <td className="px-4 py-3 text-right font-mono">₹{c.lab_library_fee.toLocaleString()}</td>
                              <td className="px-4 py-3 text-right font-mono">₹{c.sports_activity_fee.toLocaleString()}</td>
                              <td className="px-4 py-3 text-right font-mono font-bold text-[#0b1f3a]">
                                ₹{c.total_fee.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingFeeClass(c);
                                    setFeeTuition(String(c.tuition_fee));
                                    setFeeLab(String(c.lab_library_fee));
                                    setFeeSports(String(c.sports_activity_fee));
                                  }}
                                  className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-slate-100"
                                >
                                  Adjust Fee
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Student Fee Ledger */}
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                      <h2 className="font-semibold text-[#0b1f3a]">Student Fee Payment Status</h2>
                      {dashboard && (
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          Collected: ₹{dashboard.feeStats.collected_total.toLocaleString()} / ₹
                          {dashboard.feeStats.expected_total.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-4 py-3">Roll No.</th>
                            <th className="px-4 py-3">Student</th>
                            <th className="px-4 py-3">Cohort</th>
                            <th className="px-4 py-3 text-right">Paid</th>
                            <th className="px-4 py-3 text-right">Total</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Update Payment</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 tabular-nums">
                          {students.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-mono text-xs">{s.roll_number}</td>
                              <td className="px-4 py-2.5 font-medium">{s.full_name}</td>
                              <td className="px-4 py-2.5 text-slate-600">
                                {s.grade_name} · {s.section}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono">₹{s.paid_fee.toLocaleString()}</td>
                              <td className="px-4 py-2.5 text-right font-mono">₹{s.total_fee.toLocaleString()}</td>
                              <td className="px-4 py-2.5 text-xs font-semibold">
                                <span
                                  className={
                                    s.fee_status === 'Paid'
                                      ? 'text-emerald-700'
                                      : s.fee_status === 'Partial'
                                        ? 'text-amber-700'
                                        : 'text-red-700'
                                  }
                                >
                                  {s.fee_status}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFeeEditingStudent(s);
                                    setFeeAmountInput(String(s.paid_fee));
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-slate-100"
                                >
                                  <IndianRupee className="h-3 w-3" />
                                  Record Payment
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
                    <div>
                      <h2 className="font-semibold text-[#0b1f3a]">Daily Institution Attendance Analytics</h2>
                      <p className="text-xs text-slate-600">Inspect turnout across School, Intermediate, Degree, and DIET cohorts.</p>
                    </div>
                    <input
                      type="date"
                      value={analyticsDate}
                      onChange={(e) => setAnalyticsDate(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>

                  {analyticsData && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7">
                        <div className="border-b border-slate-200 px-5 py-4 font-semibold text-[#0b1f3a]">
                          Cohort Turnout Breakdown
                        </div>
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                            <tr>
                              <th className="px-4 py-3">Cohort</th>
                              <th className="px-4 py-3">Wing</th>
                              <th className="px-4 py-3 text-right">Enrolled</th>
                              <th className="px-4 py-3 text-right">Present</th>
                              <th className="px-4 py-3 text-right">Absent</th>
                              <th className="px-4 py-3 text-right">Rate</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 tabular-nums">
                            {analyticsData.classWise.map((c) => {
                              const marked = c.present + c.absent + c.late;
                              const rate = marked > 0 ? Math.round(((c.present + c.late) / marked) * 100) : 0;
                              return (
                                <tr key={c.id}>
                                  <td className="px-4 py-3 font-medium">
                                    {c.grade_name} · {c.section}
                                  </td>
                                  <td className="px-4 py-3 text-xs text-slate-500">{c.wing}</td>
                                  <td className="px-4 py-3 text-right font-mono">{c.enrolled}</td>
                                  <td className="px-4 py-3 text-right font-mono text-emerald-700">{c.present}</td>
                                  <td className="px-4 py-3 text-right font-mono text-red-700">{c.absent}</td>
                                  <td className="px-4 py-3 text-right font-mono font-semibold">{rate}%</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-5">
                        <div className="border-b border-slate-200 px-5 py-4 font-semibold text-[#0b1f3a]">
                          Absences & Late Arrivals ({analyticsData.absences.length})
                        </div>
                        <div className="divide-y divide-slate-200">
                          {analyticsData.absences.length === 0 ? (
                            <p className="p-5 text-sm text-slate-500">No absences or late entries on {analyticsDate}.</p>
                          ) : (
                            analyticsData.absences.map((a, idx) => (
                              <div key={idx} className="p-4 text-sm">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-900">{a.full_name}</span>
                                  <span
                                    className={`text-xs font-semibold ${
                                      a.status === 'Absent' ? 'text-red-700' : 'text-amber-700'
                                    }`}
                                  >
                                    {a.status}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  <span className="font-mono">{a.roll_number}</span> · {a.grade_name} ({a.wing})
                                  {a.remarks ? ` · ${a.remarks}` : ''}
                                </p>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* WEBSITE CMS & INQUIRIES TAB */}
          {activeTab === 'cms' && (
            <div className="space-y-6">
              <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1">
                {(['notices', 'gallery', 'inquiries'] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setCmsSubTab(sub)}
                    className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                      cmsSubTab === sub
                        ? 'bg-[#0b1f3a] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sub === 'notices'
                      ? 'Public Notices & Events'
                      : sub === 'gallery'
                        ? 'Campus Photo Gallery'
                        : `Admission Inquiries (${inquiries.length})`}
                  </button>
                ))}
              </div>

              {cmsSubTab === 'notices' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleCreateNotice}
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
                  >
                    <h2 className="font-semibold text-[#0b1f3a]">Publish Public Notice / Event</h2>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Title</label>
                      <input
                        type="text"
                        required
                        value={noticeTitle}
                        onChange={(e) => setNoticeTitle(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Category</label>
                      <select
                        value={noticeCat}
                        onChange={(e) =>
                          setNoticeCat(e.target.value as 'Academic' | 'Examination' | 'Event' | 'Holiday')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Academic">Academic</option>
                        <option value="Examination">Examination</option>
                        <option value="Event">Event</option>
                        <option value="Holiday">Holiday</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Circular Content</label>
                      <textarea
                        rows={4}
                        required
                        value={noticeContent}
                        onChange={(e) => setNoticeContent(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={noticePinned}
                        onChange={(e) => setNoticePinned(e.target.checked)}
                      />
                      Pin notice to top of public Notice Board
                    </label>
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#0b1f3a] py-2.5 text-xs font-semibold text-white hover:bg-[#132d52]"
                    >
                      Publish Notice
                    </button>
                  </form>

                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white lg:col-span-7">
                    {notices.map((n) => (
                      <div key={n.id} className="p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono">{n.published_date}</span> · {n.category}
                              {n.is_pinned === 1 ? ' · Pinned' : ''}
                            </p>
                            <h3 className="mt-1 font-semibold text-[#0b1f3a]">{n.title}</h3>
                            <p className="mt-1 text-sm text-slate-600">{n.content}</p>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <button
                              type="button"
                              aria-label={`Edit notice ${n.title}`}
                              onClick={() => setEditingNotice(n)}
                              className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePinNotice(n)}
                              className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {n.is_pinned === 1 ? 'Unpin' : 'Pin'}
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete notice ${n.title}`}
                              onClick={() => handleDeleteNotice(n.id)}
                              className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {cmsSubTab === 'gallery' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleAddGallery}
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
                  >
                    <h2 className="font-semibold text-[#0b1f3a]">Add Gallery Photo</h2>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Photo Title</label>
                      <input
                        type="text"
                        required
                        value={galTitle}
                        onChange={(e) => setGalTitle(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Category</label>
                      <select
                        value={galCat}
                        onChange={(e) =>
                          setGalCat(e.target.value as 'Campus' | 'Academics' | 'Athletics' | 'Events')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Campus">Campus</option>
                        <option value="Academics">Academics</option>
                        <option value="Events">Events</option>
                        <option value="Athletics">Athletics</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Select Campus Asset or HTTPS URL</label>
                      <select
                        value={galUrl}
                        onChange={(e) => setGalUrl(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {CAMPUS_IMAGE_PRESETS.map((p) => (
                          <option key={p.url} value={p.url}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={galUrl}
                        onChange={(e) => setGalUrl(e.target.value)}
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Caption</label>
                      <textarea
                        rows={2}
                        value={galCaption}
                        onChange={(e) => setGalCaption(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#0b1f3a] py-2.5 text-xs font-semibold text-white hover:bg-[#132d52]"
                    >
                      Add to Gallery
                    </button>
                  </form>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
                    {gallery.map((g) => (
                      <div key={g.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <img
                          src={g.image_url}
                          alt={g.title}
                          referrerPolicy="no-referrer"
                          className="aspect-[16/10] w-full object-cover bg-slate-100"
                        />
                        <div className="flex items-start justify-between gap-2 p-4">
                          <div>
                            <p className="text-xs font-semibold text-amber-700">{g.category}</p>
                            <h3 className="text-sm font-bold text-[#0b1f3a]">{g.title}</h3>
                            <p className="mt-0.5 text-xs text-slate-600">{g.caption}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteGallery(g.id)}
                            className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {cmsSubTab === 'inquiries' && (
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                  {inquiries.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">No admission inquiries recorded.</p>
                  ) : (
                    inquiries.map((inq) => (
                      <InquiryRowEditor
                        key={inq.id}
                        inquiry={inq}
                        onSave={handleUpdateInquiry}
                        onDelete={handleDeleteInquiry}
                      />
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* MODAL: ADD STUDENT */}
      {showAddStudent && (
        <ModalShell title="Add New Student" onClose={() => setShowAddStudent(false)}>
          <form onSubmit={handleAddStudent} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Roll Number *</label>
                <input
                  type="text"
                  required
                  value={newRoll}
                  onChange={(e) => setNewRoll(e.target.value)}
                  placeholder="SV-26-1025"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Cohort / Program *</label>
                <select
                  value={newStudentClassId}
                  onChange={(e) => setNewStudentClassId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.wing}: {c.grade_name} · {c.section}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full Student Name *</label>
              <input
                type="text"
                required
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Guardian Name *</label>
                <input
                  type="text"
                  required
                  value={newGuardianName}
                  onChange={(e) => setNewGuardianName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Guardian Phone *</label>
                <input
                  type="tel"
                  required
                  value={newGuardianPhone}
                  onChange={(e) => setNewGuardianPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Initial Fee Paid (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={newPaidFee}
                  onChange={(e) => setNewPaidFee(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsHosteler}
                    onChange={(e) => setNewIsHosteler(e.target.checked)}
                  />
                  Residential Hostel Resident
                </label>
              </div>
            </div>
            {newIsHosteler && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">Hostel Block</label>
                <select
                  value={newHostelBlock}
                  onChange={(e) => setNewHostelBlock(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Boys Hostel · Block A">Boys Hostel · Block A</option>
                  <option value="Boys Hostel · Senior Wing">Boys Hostel · Senior Wing</option>
                  <option value="Girls Hostel · Block B">Girls Hostel · Block B</option>
                  <option value="Girls Hostel · Senior Wing">Girls Hostel · Senior Wing</option>
                  <option value="DIET Residential Wing">DIET Residential Wing</option>
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700">Medical / Allergy Notes</label>
              <input
                type="text"
                value={newMedicalNotes}
                onChange={(e) => setNewMedicalNotes(e.target.value)}
                placeholder="Optional notes for Campus Hospital"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddStudent(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Save Student
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: EDIT STUDENT */}
      {editingStudent && (
        <ModalShell title="Edit Student Profile" onClose={() => setEditingStudent(null)}>
          <form onSubmit={handleUpdateStudent} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Roll Number</label>
                <input
                  type="text"
                  required
                  value={editingStudent.roll_number}
                  onChange={(e) => setEditingStudent({ ...editingStudent, roll_number: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Student Name</label>
                <input
                  type="text"
                  required
                  value={editingStudent.full_name}
                  onChange={(e) => setEditingStudent({ ...editingStudent, full_name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Program / Cohort</label>
                <select
                  value={editingStudent.class_id}
                  onChange={(e) => setEditingStudent({ ...editingStudent, class_id: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.wing}: {c.grade_name} · {c.section}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={editingStudent.status}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      status: e.target.value as StudentRecord['status'],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Active">Active</option>
                  <option value="Promoted">Promoted</option>
                  <option value="Alumni">Alumni</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Guardian Name</label>
                <input
                  type="text"
                  required
                  value={editingStudent.guardian_name}
                  onChange={(e) => setEditingStudent({ ...editingStudent, guardian_name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Guardian Phone</label>
                <input
                  type="text"
                  required
                  value={editingStudent.guardian_phone}
                  onChange={(e) => setEditingStudent({ ...editingStudent, guardian_phone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingStudent.is_hosteler === 1}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        is_hosteler: e.target.checked ? 1 : 0,
                        hostel_block: e.target.checked
                          ? editingStudent.hostel_block || 'Boys Hostel · Block A'
                          : '',
                      })
                    }
                  />
                  Residential Hostel Resident
                </label>
              </div>
              {editingStudent.is_hosteler === 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Hostel Block</label>
                  <input
                    type="text"
                    value={editingStudent.hostel_block}
                    onChange={(e) => setEditingStudent({ ...editingStudent, hostel_block: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Medical / Campus Hospital Notes</label>
              <input
                type="text"
                value={editingStudent.medical_notes}
                onChange={(e) => setEditingStudent({ ...editingStudent, medical_notes: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: CREATE PORTAL USER (ADMIN OR FACULTY) */}
      {showAddTeacher && (
        <ModalShell title="Create Portal Account" onClose={() => setShowAddTeacher(false)}>
          <form onSubmit={handleCreateTeacher} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Username *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={tUsername}
                  onChange={(e) => setTUsername(e.target.value)}
                  placeholder="priya.nair"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Account Role *</label>
                <select
                  value={tRole}
                  onChange={(e) => setTRole(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="teacher">Faculty / Teacher</option>
                  <option value="admin">Administrator (Full Access)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  placeholder="Ms. Priya Nair"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Initial Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={tPassword}
                  onChange={(e) => setTPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email *</label>
                <input
                  type="email"
                  required
                  value={tEmail}
                  onChange={(e) => setTEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Phone</label>
                <input
                  type="tel"
                  value={tPhone}
                  onChange={(e) => setTPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Designation / Subject Specialty</label>
              <input
                type="text"
                value={tSpecialty}
                onChange={(e) => setTSpecialty(e.target.value)}
                placeholder="e.g., Vice Principal or Biology (Intermediate BiPC)"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddTeacher(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Create Account
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: EDIT PORTAL USER */}
      {editingUser && (
        <ModalShell title={`Edit Account — @${editingUser.username}`} onClose={() => setEditingUser(null)}>
          <form onSubmit={handleUpdateUser} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={editingUser.full_name}
                  onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Role</label>
                <select
                  value={editingUser.role}
                  disabled={editingUser.id === user.id}
                  onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value as UserRole })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60"
                >
                  <option value="teacher">Faculty / Teacher</option>
                  <option value="admin">Administrator (Full Access)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={editingUser.email}
                  onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Phone</label>
                <input
                  type="tel"
                  value={editingUser.phone}
                  onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Designation / Subject Specialty</label>
              <input
                type="text"
                value={editingUser.subject_specialty}
                onChange={(e) => setEditingUser({ ...editingUser, subject_specialty: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Save Account
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: EDIT NOTICE */}
      {editingNotice && (
        <ModalShell title="Edit Public Notice" onClose={() => setEditingNotice(null)}>
          <form onSubmit={handleSaveEditedNotice} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Title</label>
              <input
                type="text"
                required
                value={editingNotice.title}
                onChange={(e) => setEditingNotice({ ...editingNotice, title: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={editingNotice.category}
                onChange={(e) =>
                  setEditingNotice({
                    ...editingNotice,
                    category: e.target.value as NoticeItem['category'],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Academic">Academic</option>
                <option value="Examination">Examination</option>
                <option value="Event">Event</option>
                <option value="Holiday">Holiday</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Content</label>
              <textarea
                rows={4}
                required
                value={editingNotice.content}
                onChange={(e) => setEditingNotice({ ...editingNotice, content: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editingNotice.is_pinned === 1}
                onChange={(e) => setEditingNotice({ ...editingNotice, is_pinned: e.target.checked ? 1 : 0 })}
              />
              Pin notice to top of public Notice Board
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingNotice(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Save Notice
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: ASSIGN CLASS & SUBJECT TO TEACHER */}
      {assignTeacher && (
        <ModalShell title={`Assign Cohort to ${assignTeacher.full_name}`} onClose={() => setAssignTeacher(null)}>
          <form onSubmit={handleAssignSubject} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Cohort / Program</label>
              <select
                value={assignClassId}
                onChange={(e) => setAssignClassId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.wing}: {c.grade_name} · {c.section}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Subject</label>
              <select
                value={assignSubjectId}
                onChange={(e) => setAssignSubjectId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name} ({sub.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Schedule Slot</label>
              <input
                type="text"
                required
                value={assignSlot}
                onChange={(e) => setAssignSlot(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignTeacher(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Assign Cohort
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: RESET TEACHER PASSWORD */}
      {resetTeacher && (
        <ModalShell title={`Reset Password — ${resetTeacher.full_name}`} onClose={() => setResetTeacher(null)}>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">New Password (min. 6 characters)</label>
              <input
                type="password"
                required
                minLength={6}
                value={resetPassValue}
                onChange={(e) => setResetPassValue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTeacher(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Update Password
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: UPDATE STUDENT FEE */}
      {feeEditingStudent && (
        <ModalShell title={`Record Fee Payment — ${feeEditingStudent.full_name}`} onClose={() => setFeeEditingStudent(null)}>
          <form onSubmit={handleUpdateStudentFee} className="space-y-4">
            <p className="text-xs text-slate-600">
              Annual Total Fee: <strong className="font-mono">₹{feeEditingStudent.total_fee.toLocaleString()}</strong>
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Cumulative Amount Paid (INR)</label>
              <input
                type="number"
                min={0}
                max={feeEditingStudent.total_fee}
                required
                value={feeAmountInput}
                onChange={(e) => setFeeAmountInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeeEditingStudent(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Save Payment
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: EDIT CLASS FEE STRUCTURE */}
      {editingFeeClass && (
        <ModalShell
          title={`Adjust Fee Structure — ${editingFeeClass.grade_name} (${editingFeeClass.section})`}
          onClose={() => setEditingFeeClass(null)}
        >
          <form onSubmit={handleSaveClassFeeStructure} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Tuition Fee (INR)</label>
              <input
                type="number"
                min={0}
                required
                value={feeTuition}
                onChange={(e) => setFeeTuition(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Lab & Library Fee (INR)</label>
              <input
                type="number"
                min={0}
                required
                value={feeLab}
                onChange={(e) => setFeeLab(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Sports & Activity Fee (INR)</label>
              <input
                type="number"
                min={0}
                required
                value={feeSports}
                onChange={(e) => setFeeSports(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingFeeClass(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Update Structure
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* MODAL: OFFICIAL REPORT CARD */}
      {reportCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
          onClick={() => setReportCard(null)}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-4">
              <select
                value={reportExam}
                onChange={(e) => {
                  setReportExam(e.target.value);
                  openReportCard(reportCard.student.id, e.target.value);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
              >
                <option value="Unit Test 1">Unit Test 1</option>
                <option value="Mid-Term 2026">Mid-Term 2026</option>
                <option value="Final Term 2026">Final Term 2026</option>
              </select>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Report Card
                </button>
                <button
                  type="button"
                  onClick={() => setReportCard(null)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="border border-slate-300 p-6">
              <div className="border-b border-slate-300 pb-4 text-center">
                <p className="font-display text-2xl font-bold text-[#0b1f3a]">
                  Sai Vineeth Education Institution
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  P.M. Puram, Main Road, Pundi, Vajrapukotturu, Srikakulam, AP – 532218
                </p>
                <p className="mt-1 text-xs font-semibold text-amber-700">
                  Official Academic Transcript — {reportCard.examName}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Student Name:</span>{' '}
                  <strong className="text-slate-900">{reportCard.student.full_name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Roll Number:</span>{' '}
                  <strong className="font-mono">{reportCard.student.roll_number}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Wing & Cohort:</span>{' '}
                  <strong>
                    {reportCard.student.wing} · {reportCard.student.grade_name} ({reportCard.student.section})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Attendance:</span>{' '}
                  <strong className="font-mono tabular-nums">
                    {reportCard.attendance.percentage}% ({reportCard.attendance.attendedDays}/
                    {reportCard.attendance.totalDays} days)
                  </strong>
                </div>
              </div>

              <table className="mt-5 w-full border-collapse border border-slate-300 text-left text-xs">
                <thead className="bg-slate-100 font-semibold text-slate-700">
                  <tr>
                    <th className="border border-slate-300 px-3 py-2">Code</th>
                    <th className="border border-slate-300 px-3 py-2">Subject</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Marks Obtained</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Max Marks</th>
                    <th className="border border-slate-300 px-3 py-2 text-center">Grade</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {reportCard.marks.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="border border-slate-300 px-3 py-6 text-center text-slate-500">
                        No marks recorded for {reportCard.examName}.
                      </td>
                    </tr>
                  ) : (
                    reportCard.marks.map((m) => (
                      <tr key={m.code}>
                        <td className="border border-slate-300 px-3 py-2 font-mono">{m.code}</td>
                        <td className="border border-slate-300 px-3 py-2">{m.subject_name}</td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                          {m.marks_obtained}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-mono">{m.max_marks}</td>
                        <td className="border border-slate-300 px-3 py-2 text-center font-mono font-bold">
                          {m.grade}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {reportCard.marks.length > 0 && (
                <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[#0b1f3a] tabular-nums">
                  <span>
                    Aggregate:{' '}
                    <span className="font-mono">
                      {reportCard.marks.reduce((a, b) => a + b.marks_obtained, 0)} /{' '}
                      {reportCard.marks.reduce((a, b) => a + b.max_marks, 0)}
                    </span>
                  </span>
                  <span>
                    Overall Percentage:{' '}
                    <span className="font-mono">
                      {(
                        (reportCard.marks.reduce((a, b) => a + b.marks_obtained, 0) /
                          reportCard.marks.reduce((a, b) => a + b.max_marks, 0)) *
                        100
                      ).toFixed(1)}
                      %
                    </span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="font-display text-lg font-bold text-[#0b1f3a]">{title}</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function InquiryRowEditor({
  inquiry,
  onSave,
  onDelete,
}: {
  inquiry: InquiryRecord;
  onSave: (inq: InquiryRecord, status: InquiryRecord['status'], notes: string) => void;
  onDelete: (inq: InquiryRecord) => void;
}) {
  const [status, setStatus] = useState<InquiryRecord['status']>(inquiry.status);
  const [notes, setNotes] = useState(inquiry.admin_notes);

  return (
    <div className="p-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-amber-700">{inquiry.grade_applying}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{inquiry.created_at}</span>
          </div>
          <h3 className="text-base font-bold text-[#0b1f3a]">
            {inquiry.student_name}{' '}
            <span className="text-sm font-normal text-slate-600">(Guardian: {inquiry.parent_name})</span>
          </h3>
          <p className="text-xs text-slate-600">
            {inquiry.email} · <span className="font-mono">{inquiry.phone}</span>
          </p>
          {inquiry.message && <p className="mt-2 text-sm text-slate-700">{inquiry.message}</p>}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:w-[420px]">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as InquiryRecord['status'])}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value="New">New</option>
            <option value="Contacted">Contacted</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Enrolled">Enrolled</option>
          </select>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Counselor follow-up notes..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => onSave(inquiry, status, notes)}
            className="rounded-lg bg-[#0b1f3a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#132d52] whitespace-nowrap"
          >
            Save
          </button>
          <button
            type="button"
            aria-label={`Delete inquiry for ${inquiry.student_name}`}
            onClick={() => onDelete(inquiry)}
            className="rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
