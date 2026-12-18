import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'institute.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'teacher')),
      password_hash TEXT NOT NULL,
      subject_specialty TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      grade_name TEXT NOT NULL,
      section TEXT NOT NULL,
      wing TEXT NOT NULL DEFAULT 'School',
      academic_year TEXT NOT NULL DEFAULT '2026-2027',
      room_number TEXT NOT NULL DEFAULT '',
      UNIQUE(grade_name, section, academic_year)
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      max_marks INTEGER NOT NULL DEFAULT 100
    );

    CREATE TABLE IF NOT EXISTS teacher_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL,
      class_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      schedule_slot TEXT NOT NULL DEFAULT 'Mon / Wed / Fri · 09:00 AM',
      FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
      UNIQUE(teacher_id, class_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roll_number TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      class_id INTEGER NOT NULL,
      guardian_name TEXT NOT NULL,
      guardian_phone TEXT NOT NULL,
      admission_date TEXT NOT NULL DEFAULT (date('now')),
      fee_status TEXT NOT NULL DEFAULT 'Pending' CHECK(fee_status IN ('Paid', 'Partial', 'Pending')),
      total_fee INTEGER NOT NULL DEFAULT 42000,
      paid_fee INTEGER NOT NULL DEFAULT 0,
      is_hosteler INTEGER NOT NULL DEFAULT 0,
      hostel_block TEXT DEFAULT '',
      medical_notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Promoted', 'Alumni')),
      FOREIGN KEY (class_id) REFERENCES classes(id)
    );

    CREATE TABLE IF NOT EXISTS medical_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      visit_date TEXT NOT NULL DEFAULT (date('now')),
      complaint TEXT NOT NULL,
      treatment TEXT NOT NULL DEFAULT '',
      attending_staff TEXT NOT NULL DEFAULT 'Dr. Kavitha (Campus Medical Officer)',
      status TEXT NOT NULL DEFAULT 'Under Observation' CHECK(status IN ('Under Observation', 'Discharged', 'Referred')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      class_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Present', 'Absent', 'Late')),
      marked_by INTEGER,
      remarks TEXT DEFAULT '',
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(student_id, date)
    );

    CREATE TABLE IF NOT EXISTS marks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      class_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      exam_name TEXT NOT NULL,
      marks_obtained REAL NOT NULL,
      max_marks REAL NOT NULL DEFAULT 100,
      grade TEXT NOT NULL,
      entered_by INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
      FOREIGN KEY (entered_by) REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(student_id, subject_id, exam_name)
    );

    CREATE TABLE IF NOT EXISTS fee_structures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL UNIQUE,
      academic_year TEXT NOT NULL DEFAULT '2026-2027',
      tuition_fee INTEGER NOT NULL DEFAULT 32000,
      lab_library_fee INTEGER NOT NULL DEFAULT 6000,
      sports_activity_fee INTEGER NOT NULL DEFAULT 4000,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Academic', 'Examination', 'Event', 'Holiday')),
      content TEXT NOT NULL,
      published_date TEXT NOT NULL DEFAULT (date('now')),
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS gallery_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Campus', 'Academics', 'Athletics', 'Events')),
      image_url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_name TEXT NOT NULL,
      student_name TEXT NOT NULL,
      grade_applying TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New', 'Contacted', 'Scheduled', 'Enrolled')),
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  runSafeMigrations();
  seedInstitutionData();
}

function runSafeMigrations(): void {
  const classCols = db.prepare('PRAGMA table_info(classes)').all() as Array<{ name: string }>;
  if (!classCols.some((c) => c.name === 'wing')) {
    db.exec("ALTER TABLE classes ADD COLUMN wing TEXT NOT NULL DEFAULT 'School'");
  }

  const studentCols = db.prepare('PRAGMA table_info(students)').all() as Array<{ name: string }>;
  if (!studentCols.some((c) => c.name === 'is_hosteler')) {
    db.exec('ALTER TABLE students ADD COLUMN is_hosteler INTEGER NOT NULL DEFAULT 0');
  }
  if (!studentCols.some((c) => c.name === 'hostel_block')) {
    db.exec("ALTER TABLE students ADD COLUMN hostel_block TEXT DEFAULT ''");
  }
  if (!studentCols.some((c) => c.name === 'medical_notes')) {
    db.exec("ALTER TABLE students ADD COLUMN medical_notes TEXT DEFAULT ''");
  }
}

export function calculateGrade(marksObtained: number, maxMarks: number): string {
  const pct = maxMarks > 0 ? (marksObtained / maxMarks) * 100 : 0;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'F';
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function seedInstitutionData(): void {
  const insertClass = db.prepare(`
    INSERT OR IGNORE INTO classes (grade_name, section, wing, academic_year, room_number)
    VALUES (?, ?, ?, '2026-2027', ?)
  `);
  const insertFee = db.prepare(`
    INSERT OR IGNORE INTO fee_structures (class_id, academic_year, tuition_fee, lab_library_fee, sports_activity_fee)
    VALUES (?, '2026-2027', ?, ?, ?)
  `);

  const allPrograms: Array<{ grade: string; section: string; wing: string; room: string; tuition: number; lab: number; sports: number }> = [
    // School Wing (Nursery to 10th)
    { grade: 'Nursery – UKG', section: 'A', wing: 'School', room: 'Pre-Primary Wing · 01', tuition: 18000, lab: 2000, sports: 2000 },
    { grade: 'Grade 1 – 5', section: 'A', wing: 'School', room: 'Primary Block · 101', tuition: 22000, lab: 3000, sports: 2500 },
    { grade: 'Grade 6', section: 'A', wing: 'School', room: 'Block A · 101', tuition: 28000, lab: 4500, sports: 3500 },
    { grade: 'Grade 7', section: 'A', wing: 'School', room: 'Block A · 104', tuition: 30000, lab: 5000, sports: 3500 },
    { grade: 'Grade 8', section: 'A', wing: 'School', room: 'Block B · 201', tuition: 32000, lab: 5500, sports: 4000 },
    { grade: 'Grade 9', section: 'A', wing: 'School', room: 'Block B · 205', tuition: 36000, lab: 6500, sports: 4000 },
    { grade: 'Grade 10', section: 'A', wing: 'School', room: 'Block C · 301', tuition: 38000, lab: 7000, sports: 4000 },
    { grade: 'Grade 10', section: 'B', wing: 'School', room: 'Block C · 302', tuition: 38000, lab: 7000, sports: 4000 },
    // Intermediate Wing (MPC / BiPC / CEC / HEC)
    { grade: 'Intermediate MPC', section: 'Year 1 & 2', wing: 'Intermediate', room: 'Jr. College · J-101', tuition: 42000, lab: 8500, sports: 3500 },
    { grade: 'Intermediate BiPC', section: 'Year 1 & 2', wing: 'Intermediate', room: 'Jr. College · J-102', tuition: 42000, lab: 9500, sports: 3500 },
    { grade: 'Intermediate CEC', section: 'Year 1 & 2', wing: 'Intermediate', room: 'Jr. College · J-201', tuition: 34000, lab: 4000, sports: 3500 },
    { grade: 'Intermediate HEC', section: 'Year 1 & 2', wing: 'Intermediate', room: 'Jr. College · J-202', tuition: 32000, lab: 3500, sports: 3500 },
    // Degree College (All Streams)
    { grade: 'B.Sc. (MPCs / BZC)', section: 'Degree', wing: 'Degree', room: 'Degree Block · D-101', tuition: 38000, lab: 8000, sports: 3000 },
    { grade: 'B.Com. (Gen / CA)', section: 'Degree', wing: 'Degree', room: 'Degree Block · D-104', tuition: 35000, lab: 6000, sports: 3000 },
    { grade: 'B.A. & BBA', section: 'Degree', wing: 'Degree', room: 'Degree Block · D-201', tuition: 34000, lab: 4500, sports: 3000 },
    // DIET (Teachers Training)
    { grade: 'DIET (D.El.Ed)', section: 'Year 1 & 2', wing: 'DIET', room: 'Teachers Training · T-01', tuition: 36000, lab: 5000, sports: 2500 },
  ];

  const getClassId = db.prepare(
    "SELECT id FROM classes WHERE grade_name = ? AND section = ? AND academic_year = '2026-2027'"
  );

  for (const p of allPrograms) {
    insertClass.run(p.grade, p.section, p.wing, p.room);
    db.prepare("UPDATE classes SET wing = ? WHERE grade_name = ? AND section = ? AND academic_year = '2026-2027'").run(
      p.wing,
      p.grade,
      p.section
    );
    const row = getClassId.get(p.grade, p.section) as { id: number } | undefined;
    if (row) {
      insertFee.run(row.id, p.tuition, p.lab, p.sports);
    }
  }

  // Subjects across School, Intermediate, Degree & DIET
  const insertSubject = db.prepare('INSERT OR IGNORE INTO subjects (code, name, max_marks) VALUES (?, ?, ?)');
  const subjectDefs = [
    ['MATH', 'Mathematics', 100],
    ['PHYS', 'Physics & General Science', 100],
    ['CHEM', 'Chemistry', 100],
    ['BIOL', 'Botany & Zoology (Biology)', 100],
    ['ENGL', 'English Literature & Communication', 100],
    ['CSCI', 'Computer Science & Applications', 100],
    ['COMM', 'Commerce & Accountancy', 100],
    ['ECON', 'Economics & Civics', 100],
    ['HIST', 'History & Social Studies', 100],
    ['PEDG', 'Pedagogy & Elementary Education (DIET)', 100],
  ] as const;

  for (const [code, name, max] of subjectDefs) {
    insertSubject.run(code, name, max);
  }

  const classMap = new Map<string, number>();
  const allClassRows = db.prepare('SELECT id, grade_name, section FROM classes').all() as Array<{
    id: number;
    grade_name: string;
    section: string;
  }>;
  for (const c of allClassRows) {
    classMap.set(`${c.grade_name}|${c.section}`, c.id);
  }

  const subjectMap = new Map<string, number>();
  const allSubjects = db.prepare('SELECT id, code FROM subjects').all() as Array<{ id: number; code: string }>;
  for (const s of allSubjects) {
    subjectMap.set(s.code, s.id);
  }

  // Seed students across all 4 wings + Hostelers
  const insertStudent = db.prepare(`
    INSERT OR IGNORE INTO students (
      roll_number, full_name, class_id, guardian_name, guardian_phone, admission_date,
      fee_status, total_fee, paid_fee, is_hosteler, hostel_block, medical_notes, status
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
  `);

  const studentSeeds: Array<
    [string, string, string, string, string, string, 'Paid' | 'Partial' | 'Pending', number, number, number, string, string]
  > = [
    ['SV-26-0001', 'Aarav Sharma', 'Grade 6|A', 'Vikram Sharma', '+91 98480 11201', '2025-04-10', 'Paid', 36000, 36000, 0, '', ''],
    ['SV-26-0002', 'Diya Reddy', 'Grade 6|A', 'Srinivas Reddy', '+91 98480 11202', '2025-04-12', 'Paid', 36000, 36000, 1, 'Girls Hostel · Block B', 'No allergies'],
    ['SV-26-0101', 'Meera Kulkarni', 'Grade 7|A', 'Anand Kulkarni', '+91 98480 11301', '2024-04-08', 'Paid', 38500, 38500, 0, '', ''],
    ['SV-26-0102', 'Rohan Verma', 'Grade 7|A', 'Deepak Verma', '+91 98480 11302', '2024-04-10', 'Pending', 38500, 0, 1, 'Boys Hostel · Block A', 'Mild dust allergy'],
    ['SV-26-0201', 'Siddharth Rao', 'Grade 8|A', 'Madhav Rao', '+91 98480 11401', '2023-04-05', 'Paid', 41500, 41500, 1, 'Boys Hostel · Block A', ''],
    ['SV-26-0202', 'Anjali Menon', 'Grade 8|A', 'Lakshmi Menon', '+91 98480 11402', '2023-04-06', 'Partial', 41500, 25000, 0, '', ''],
    ['SV-26-0301', 'Kavya Deshmukh', 'Grade 9|A', 'Ramesh Deshmukh', '+91 98480 11501', '2022-04-04', 'Paid', 46500, 46500, 1, 'Girls Hostel · Block B', ''],
    ['SV-26-0302', 'Neha Gupta', 'Grade 9|A', 'Sanjay Gupta', '+91 98480 11503', '2022-04-08', 'Pending', 46500, 0, 0, '', ''],
    ['SV-26-0401', 'Varun Krishna', 'Grade 10|A', 'Mohan Krishna', '+91 98480 11601', '2021-04-02', 'Paid', 49000, 49000, 1, 'Boys Hostel · Block A', ''],
    ['SV-26-0402', 'Sneha Patel', 'Grade 10|A', 'Hitesh Patel', '+91 98480 11602', '2021-04-03', 'Paid', 49000, 49000, 0, '', ''],
    ['SV-26-0411', 'Nikhil Varma', 'Grade 10|B', 'Suresh Varma', '+91 98480 11701', '2021-04-07', 'Paid', 49000, 49000, 1, 'Boys Hostel · Block A', ''],
    // Intermediate Students (MPC / BiPC / CEC / HEC)
    ['SV-JC-101', 'Sai Kiran Kona', 'Intermediate MPC|Year 1 & 2', 'Narasimha Kona', '+91 98491 22011', '2025-06-05', 'Paid', 54000, 54000, 1, 'Boys Hostel · Senior Wing', ''],
    ['SV-JC-102', 'Bhavana Pydi', 'Intermediate BiPC|Year 1 & 2', 'Satyanarayana Pydi', '+91 98491 22012', '2025-06-06', 'Paid', 55000, 55000, 1, 'Girls Hostel · Senior Wing', 'Annual checkup clear'],
    ['SV-JC-103', 'Prashanth Goud', 'Intermediate CEC|Year 1 & 2', 'Venkatesh Goud', '+91 98491 22013', '2025-06-08', 'Partial', 41500, 25000, 0, '', ''],
    ['SV-JC-104', 'Lavanya Behera', 'Intermediate HEC|Year 1 & 2', 'Raju Behera', '+91 98491 22014', '2025-06-09', 'Paid', 39000, 39000, 1, 'Girls Hostel · Senior Wing', ''],
    // Degree College Students
    ['SV-DG-201', 'Tejaswini Sahu', 'B.Sc. (MPCs / BZC)|Degree', 'Mahesh Sahu', '+91 98492 33001', '2024-07-02', 'Paid', 49000, 49000, 1, 'Girls Hostel · Senior Wing', ''],
    ['SV-DG-202', 'Harish Panda', 'B.Com. (Gen / CA)|Degree', 'Gopal Panda', '+91 98492 33002', '2024-07-04', 'Paid', 44000, 44000, 0, '', ''],
    ['SV-DG-203', 'Swathi Patro', 'B.A. & BBA|Degree', 'Jagannath Patro', '+91 98492 33003', '2024-07-06', 'Partial', 41500, 30000, 1, 'Girls Hostel · Senior Wing', ''],
    // DIET (Teachers Training) Students
    ['SV-DT-301', 'Mounika Devi', 'DIET (D.El.Ed)|Year 1 & 2', 'Ramana Murthy', '+91 98493 44001', '2025-08-01', 'Paid', 43500, 43500, 1, 'Girls Hostel · DIET Wing', ''],
    ['SV-DT-302', 'Surya Prakash', 'DIET (D.El.Ed)|Year 1 & 2', 'Appa Rao', '+91 98493 44002', '2025-08-03', 'Paid', 43500, 43500, 1, 'Boys Hostel · DIET Wing', ''],
    // Pre-primary & Primary sample
    ['SV-PR-001', 'Nitya Sri', 'Nursery – UKG|A', 'Kiran Kumar', '+91 98494 55001', '2026-06-01', 'Paid', 22000, 22000, 0, '', ''],
    ['SV-PR-002', 'Chaitanya V.', 'Grade 1 – 5|A', 'Ramesh V.', '+91 98494 55002', '2025-06-01', 'Paid', 27500, 27500, 0, '', ''],
  ];

  for (const s of studentSeeds) {
    const cid = classMap.get(s[2]);
    if (!cid) continue;
    insertStudent.run(s[0], s[1], cid, s[3], s[4], s[5], s[6], s[7], s[8], s[9], s[10], s[11]);
  }

  // Ensure existing older student rows also have some hostel assignments if none exist yet
  const hostelerCount = (
    db.prepare('SELECT COUNT(*) AS c FROM students WHERE is_hosteler = 1').get() as { c: number }
  ).c;
  if (hostelerCount === 0) {
    db.prepare("UPDATE students SET is_hosteler = 1, hostel_block = 'Boys Hostel · Block A' WHERE roll_number IN ('SV-26-0801', 'SV-26-1001')").run();
    db.prepare("UPDATE students SET is_hosteler = 1, hostel_block = 'Girls Hostel · Block B' WHERE roll_number IN ('SV-26-0602', 'SV-26-0901')").run();
  }

  // Seed today's attendance for all active students if missing
  const today = getTodayIso();
  const activeStudents = db.prepare("SELECT id, class_id FROM students WHERE status = 'Active'").all() as Array<{
    id: number;
    class_id: number;
  }>;
  const insertAtt = db.prepare(
    'INSERT OR IGNORE INTO attendance (student_id, class_id, date, status, remarks) VALUES (?, ?, ?, ?, ?)'
  );
  activeStudents.forEach((st, idx) => {
    const status = idx % 11 === 3 ? 'Absent' : idx % 13 === 7 ? 'Late' : 'Present';
    const remark = status === 'Absent' ? 'Parent informed' : status === 'Late' ? 'Bus arrival delay' : '';
    insertAtt.run(st.id, st.class_id, today, status, remark);
  });

  // Seed sample marks if none for a student
  const insertMark = db.prepare(`
    INSERT OR IGNORE INTO marks (student_id, class_id, subject_id, exam_name, marks_obtained, max_marks, grade)
    VALUES (?, ?, ?, 'Mid-Term 2026', ?, 100, ?)
  `);
  const coreCodes = ['MATH', 'PHYS', 'CHEM', 'ENGL', 'CSCI'];
  activeStudents.forEach((st, sIdx) => {
    coreCodes.forEach((code, subIdx) => {
      const subId = subjectMap.get(code);
      if (!subId) return;
      const score = 78 + ((sIdx * 7 + subIdx * 5) % 21);
      insertMark.run(st.id, st.class_id, subId, score, calculateGrade(score, 100));
    });
  });

  // Seed Medical Logs for the Campus Hospital
  const medCount = (db.prepare('SELECT COUNT(*) AS c FROM medical_logs').get() as { c: number }).c;
  if (medCount === 0 && activeStudents.length >= 2) {
    const firstHosteler = db.prepare('SELECT id FROM students WHERE is_hosteler = 1 LIMIT 1').get() as
      | { id: number }
      | undefined;
    const secondHosteler = db.prepare('SELECT id FROM students WHERE is_hosteler = 1 LIMIT 1 OFFSET 1').get() as
      | { id: number }
      | undefined;

    if (firstHosteler) {
      db.prepare(
        "INSERT INTO medical_logs (student_id, visit_date, complaint, treatment, attending_staff, status) VALUES (?, ?, 'Seasonal fever & mild fatigue', 'Paracetamol & hydration rest in Campus Hospital observation ward', 'Dr. Kavitha (Campus Medical Officer)', 'Discharged')"
      ).run(firstHosteler.id, today);
    }
    if (secondHosteler) {
      db.prepare(
        "INSERT INTO medical_logs (student_id, visit_date, complaint, treatment, attending_staff, status) VALUES (?, ?, 'Minor ankle sprain during morning athletics', 'Ice compression & crepe bandage applied; follow-up scheduled', 'Sister Lakshmi (Resident Nurse)', 'Under Observation')"
      ).run(secondHosteler.id, today);
    }
  }

  // Seed Gallery Items (including real campus photo, Hostel, Campus Hospital & DIET Teacher Training)
  db.prepare(`
    UPDATE gallery_items
    SET image_url = '/assets/aistudio/unnamed_bfb6bd61.jpg',
        title = 'Sai Vineeth Main Campus & Assembly Pavilion',
        caption = 'Main academic building and assembly pavilion at Pedda Muraharipuram, Pundi, Srikakulam.'
    WHERE image_url = '/src/assets/images/hero_campus_building_1797580479727.jpg'
  `).run();

  const insertGallery = db.prepare(`
    INSERT INTO gallery_items (title, category, image_url, caption)
    SELECT ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM gallery_items WHERE image_url = ?)
  `);

  const gallerySeeds: Array<[string, string, string, string]> = [
    [
      'Sai Vineeth Main Campus & Assembly Pavilion',
      'Campus',
      '/assets/aistudio/unnamed_bfb6bd61.jpg',
      'Main academic building and assembly pavilion at Pedda Muraharipuram, Pundi, Srikakulam.',
    ],
    [
      'Residential Hostel Complex (Boys & Girls)',
      'Campus',
      '/src/assets/images/facility_hostel_campus_1797581140781.jpg',
      'Dedicated residential hostel specialist wing with 24/7 wardens and supervised study halls.',
    ],
    [
      '24/7 On-Campus Hospital & Medical Center',
      'Campus',
      '/src/assets/images/facility_campus_hospital_1797581142200.jpg',
      'In-house hospital wing staffed with resident nurse and visiting medical officer.',
    ],
    [
      'DIET Teachers Training Seminar Hall',
      'Academics',
      '/src/assets/images/facility_diet_training_1797581142242.jpg',
      'Practical classroom pedagogy and lesson demonstration training for D.El.Ed cohorts.',
    ],
    [
      'Physics, Chemistry & BiPC Laboratories',
      'Academics',
      '/src/assets/images/facility_science_lab_1797580481866.jpg',
      'Dedicated analytical chemistry, physics, and biology labs for High School & Intermediate.',
    ],
    [
      'Central Reference Library',
      'Campus',
      '/src/assets/images/facility_library_hall_1797580482623.jpg',
      'Academic reference library supporting School, Intermediate, Degree & DIET students.',
    ],
    [
      'Computer Science & Robotics Lab',
      'Academics',
      '/src/assets/images/facility_computer_lab_1797580481921.jpg',
      'Programming and computer applications workstations for B.Sc., B.Com.(CA), and School cohorts.',
    ],
    [
      'Annual Convocation & Science Symposium',
      'Events',
      '/src/assets/images/gallery_annual_day_1797580482959.jpg',
      'Annual academic awards ceremony and student science exhibition.',
    ],
    [
      'Athletics Track & Outdoor Courts',
      'Athletics',
      '/src/assets/images/gallery_sports_ground_1797580483467.jpg',
      'Morning athletics, basketball, and physical education grounds.',
    ],
  ];

  for (const [title, cat, url, caption] of gallerySeeds) {
    insertGallery.run(title, cat, url, caption, url);
  }

  // Seed Notices if empty
  const noticeCount = (db.prepare('SELECT COUNT(*) AS c FROM notices').get() as { c: number }).c;
  if (noticeCount === 0) {
    const insertNotice = db.prepare(
      'INSERT INTO notices (title, category, content, published_date, is_pinned) VALUES (?, ?, ?, ?, ?)'
    );
    insertNotice.run(
      'Admissions Open 2026–2027: Nursery–10th, Intermediate (MPC/BiPC/CEC/HEC), Degree & DIET',
      'Academic',
      'Applications are now open across all four institutional wings at Sai Vineeth Education Institution, Pundi (Srikakulam). Residential hostel seats with 24/7 on-campus hospital care are available for outstation students.',
      today,
      1
    );
    insertNotice.run(
      'Intermediate Practical & Pre-Final Examination Schedule',
      'Examination',
      'Practical lab sessions for Intermediate MPC and BiPC streams commence next Monday at 9:30 AM. Students must carry certified practical records.',
      today,
      1
    );
    insertNotice.run(
      'DIET Teachers Training Micro-Teaching & School Internship Orientation',
      'Academic',
      'First- and second-year D.El.Ed trainees will report to the DIET Seminar Hall at 10:00 AM for teaching practicum allotment across primary classes.',
      today,
      0
    );
  }

  // Seed Inquiries if empty
  const inqCount = (db.prepare('SELECT COUNT(*) AS c FROM inquiries').get() as { c: number }).c;
  if (inqCount === 0) {
    const insertInq = db.prepare(
      'INSERT INTO inquiries (parent_name, student_name, grade_applying, email, phone, message, status, admin_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertInq.run(
      'Suresh Babu K.',
      'Harshini K.',
      'Intermediate BiPC (with Hostel)',
      'suresh.k@example.com',
      '+91 98491 44510',
      'Interested in Intermediate BiPC admission with Girls Hostel accommodation.',
      'New',
      ''
    );
    insertInq.run(
      'Padma Krishnan',
      'Vivek Krishnan',
      'DIET (D.El.Ed Teachers Training)',
      'padma.krishnan@example.com',
      '+91 98492 77820',
      'Requesting fee structure and hostel facility details for DIET admission.',
      'Scheduled',
      'Campus & hostel tour scheduled for Friday morning.'
    );
  }
}
