export type UserRole = 'admin' | 'teacher';
export type AcademicWing = 'School' | 'Intermediate' | 'Degree' | 'DIET';

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  email: string;
  role: UserRole;
  subject_specialty: string;
}

export interface NoticeItem {
  id: number;
  title: string;
  category: 'Academic' | 'Examination' | 'Event' | 'Holiday';
  content: string;
  published_date: string;
  is_pinned: number;
}

export interface GalleryItem {
  id: number;
  title: string;
  category: 'Campus' | 'Academics' | 'Athletics' | 'Events';
  image_url: string;
  caption: string;
  created_at: string;
}

export interface PublicOverviewData {
  institution: {
    name: string;
    address: string;
    mapsUrl: string;
    affiliationNote: string;
  };
  notices: NoticeItem[];
  gallery: GalleryItem[];
  grades: string[];
  stats: {
    activeStudents: number;
    facultyMembers: number;
    classesOffered: number;
    hostelResidents: number;
  };
}

export interface TeacherAssignment {
  assignment_id: number;
  schedule_slot: string;
  class_id: number;
  grade_name: string;
  section: string;
  wing: string;
  room_number: string;
  subject_id: number;
  subject_code: string;
  subject_name: string;
  max_marks: number;
  student_count: number;
  today_marked_count: number;
}

export interface AttendanceStudentRow {
  student_id: number;
  roll_number: string;
  full_name: string;
  attendance_status: 'Present' | 'Absent' | 'Late' | null;
  remarks: string | null;
}

export interface MarksEntryRow {
  student_id: number;
  roll_number: string;
  full_name: string;
  marks_obtained: number | null;
  max_marks: number;
  grade: string | null;
  updated_at: string | null;
}

export interface ClassItem {
  id: number;
  grade_name: string;
  section: string;
  wing: string;
  academic_year: string;
  room_number: string;
  tuition_fee: number;
  lab_library_fee: number;
  sports_activity_fee: number;
  total_fee: number;
  student_count: number;
}

export interface SubjectItem {
  id: number;
  code: string;
  name: string;
  max_marks: number;
}

export interface StudentRecord {
  id: number;
  roll_number: string;
  full_name: string;
  class_id: number;
  grade_name: string;
  section: string;
  wing: string;
  guardian_name: string;
  guardian_phone: string;
  admission_date: string;
  fee_status: 'Paid' | 'Partial' | 'Pending';
  total_fee: number;
  paid_fee: number;
  is_hosteler: number;
  hostel_block: string;
  medical_notes: string;
  status: 'Active' | 'Promoted' | 'Alumni';
}

export interface TeacherRecord {
  id: number;
  username: string;
  full_name: string;
  email: string;
  role: UserRole;
  subject_specialty: string;
  phone: string;
  active: number;
  created_at: string;
  assignments: Array<{
    id: number;
    teacher_id: number;
    class_id: number;
    subject_id: number;
    schedule_slot: string;
    grade_name: string;
    section: string;
    wing: string;
    subject_code: string;
    subject_name: string;
  }>;
}

export interface InquiryRecord {
  id: number;
  parent_name: string;
  student_name: string;
  grade_applying: string;
  email: string;
  phone: string;
  message: string;
  status: 'New' | 'Contacted' | 'Scheduled' | 'Enrolled';
  admin_notes: string;
  created_at: string;
}

export interface MedicalLogRecord {
  id: number;
  student_id: number;
  roll_number: string;
  full_name: string;
  is_hosteler: number;
  hostel_block: string;
  grade_name: string;
  wing: string;
  visit_date: string;
  complaint: string;
  treatment: string;
  attending_staff: string;
  status: 'Under Observation' | 'Discharged' | 'Referred';
  created_at: string;
}

export interface ReportCardResponse {
  student: StudentRecord & { academic_year: string };
  examName: string;
  marks: Array<{
    code: string;
    subject_name: string;
    marks_obtained: number;
    max_marks: number;
    grade: string;
  }>;
  attendance: {
    totalDays: number;
    attendedDays: number;
    percentage: number;
  };
}
