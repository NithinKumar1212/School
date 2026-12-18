import { Router } from 'express';
import { db } from '../db.ts';
import { hashPassword, requireAuth, requireRole } from '../auth.ts';
import { computeFeeStatus, validateUserMutation } from '../permissions.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);

  const totalStudents = (
    db.prepare("SELECT COUNT(*) AS c FROM students WHERE status = 'Active'").get() as { c: number }
  ).c;
  const totalTeachers = (
    db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'teacher' AND active = 1").get() as { c: number }
  ).c;
  const totalAdmins = (
    db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND active = 1").get() as { c: number }
  ).c;
  const pendingInquiries = (
    db.prepare("SELECT COUNT(*) AS c FROM inquiries WHERE status = 'New'").get() as { c: number }
  ).c;
  const totalHostelers = (
    db.prepare("SELECT COUNT(*) AS c FROM students WHERE status = 'Active' AND is_hosteler = 1").get() as { c: number }
  ).c;
  const activeMedicalCases = (
    db.prepare("SELECT COUNT(*) AS c FROM medical_logs WHERE status = 'Under Observation'").get() as { c: number }
  ).c;

  const attSummary = db
    .prepare(`
      SELECT
        COUNT(*) AS marked,
        SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) AS present_or_late
      FROM attendance
      WHERE date = ?
    `)
    .get(today) as { marked: number; present_or_late: number | null };

  const attendancePct =
    attSummary.marked > 0
      ? Math.round(((attSummary.present_or_late ?? 0) / attSummary.marked) * 1000) / 10
      : 0;

  const wingBreakdown = db
    .prepare(`
      SELECT
        c.wing,
        COUNT(DISTINCT c.id) AS cohorts,
        (SELECT COUNT(*) FROM students s JOIN classes c2 ON c2.id = s.class_id WHERE c2.wing = c.wing AND s.status = 'Active') AS student_count,
        (SELECT COUNT(*) FROM students s JOIN classes c2 ON c2.id = s.class_id WHERE c2.wing = c.wing AND s.status = 'Active' AND s.is_hosteler = 1) AS hosteler_count,
        (SELECT COUNT(*) FROM attendance a JOIN classes c2 ON c2.id = a.class_id WHERE c2.wing = c.wing AND a.date = ? AND a.status IN ('Present', 'Late')) AS present_today,
        (SELECT COUNT(*) FROM attendance a JOIN classes c2 ON c2.id = a.class_id WHERE c2.wing = c.wing AND a.date = ?) AS marked_today
      FROM classes c
      GROUP BY c.wing
      ORDER BY CASE c.wing WHEN 'School' THEN 1 WHEN 'Intermediate' THEN 2 WHEN 'Degree' THEN 3 ELSE 4 END
    `)
    .all(today, today);

  const classBreakdown = db
    .prepare(`
      SELECT
        c.id,
        c.grade_name,
        c.section,
        c.wing,
        c.room_number,
        (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.status = 'Active') AS total_students,
        (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ? AND a.status = 'Present') AS present_count,
        (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ? AND a.status = 'Absent') AS absent_count,
        (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ? AND a.status = 'Late') AS late_count
      FROM classes c
      ORDER BY c.id ASC
    `)
    .all(today, today, today);

  const recentInquiries = db
    .prepare('SELECT * FROM inquiries ORDER BY id DESC LIMIT 6')
    .all();

  const feeStats = db
    .prepare(`
      SELECT
        COALESCE(SUM(total_fee), 0) AS expected_total,
        COALESCE(SUM(paid_fee), 0) AS collected_total,
        SUM(CASE WHEN fee_status = 'Pending' THEN 1 ELSE 0 END) AS pending_count
      FROM students
      WHERE status = 'Active'
    `)
    .get();

  res.json({
    today,
    kpis: {
      totalStudents,
      totalTeachers,
      totalAdmins,
      attendancePct,
      markedToday: attSummary.marked,
      pendingInquiries,
      totalHostelers,
      activeMedicalCases,
    },
    feeStats,
    wingBreakdown,
    classBreakdown,
    recentInquiries,
  });
});

// --- STUDENTS MANAGEMENT ---
adminRouter.get('/students', (req, res) => {
  const classId = req.query.classId ? Number(req.query.classId) : null;
  const wing = typeof req.query.wing === 'string' && req.query.wing !== 'all' ? req.query.wing : null;
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  let rows = db
    .prepare(`
      SELECT s.*, c.grade_name, c.section, c.wing
      FROM students s
      JOIN classes c ON c.id = s.class_id
      ORDER BY c.id ASC, s.roll_number ASC
    `)
    .all() as Array<{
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
      fee_status: string;
      total_fee: number;
      paid_fee: number;
      is_hosteler: number;
      hostel_block: string;
      medical_notes: string;
      status: string;
    }>;

  if (classId && Number.isInteger(classId)) {
    rows = rows.filter((r) => r.class_id === classId);
  }
  if (wing) {
    rows = rows.filter((r) => r.wing === wing);
  }
  if (search) {
    rows = rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(search) ||
        r.roll_number.toLowerCase().includes(search) ||
        r.guardian_name.toLowerCase().includes(search)
    );
  }

  res.json({ students: rows });
});

adminRouter.post('/students', (req, res) => {
  const { rollNumber, fullName, classId, guardianName, guardianPhone, paidFee, isHosteler, hostelBlock, medicalNotes } =
    req.body ?? {};
  const roll = typeof rollNumber === 'string' ? rollNumber.trim().toUpperCase() : '';
  const name = typeof fullName === 'string' ? fullName.trim() : '';
  const cid = Number(classId);
  const gName = typeof guardianName === 'string' ? guardianName.trim() : '';
  const gPhone = typeof guardianPhone === 'string' ? guardianPhone.trim() : '';

  if (!roll || !name || !Number.isInteger(cid) || !gName || !gPhone) {
    res.status(400).json({ error: 'All student and guardian fields are required.' });
    return;
  }

  const feeStruct = db
    .prepare('SELECT tuition_fee + lab_library_fee + sports_activity_fee AS total FROM fee_structures WHERE class_id = ?')
    .get(cid) as { total: number } | undefined;

  const totalFee = feeStruct?.total ?? 42000;
  const paid = Math.max(0, Math.min(totalFee, Number(paidFee) || 0));
  const feeStatus = paid >= totalFee ? 'Paid' : paid > 0 ? 'Partial' : 'Pending';

  try {
    const info = db
      .prepare(`
        INSERT INTO students (
          roll_number, full_name, class_id, guardian_name, guardian_phone,
          fee_status, total_fee, paid_fee, is_hosteler, hostel_block, medical_notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        roll,
        name,
        cid,
        gName,
        gPhone,
        feeStatus,
        totalFee,
        paid,
        isHosteler ? 1 : 0,
        typeof hostelBlock === 'string' ? hostelBlock.trim() : '',
        typeof medicalNotes === 'string' ? medicalNotes.trim() : ''
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create student.' });
  }
});

adminRouter.put('/students/:id', (req, res) => {
  const id = Number(req.params.id);
  const { rollNumber, fullName, classId, guardianName, guardianPhone, status, isHosteler, hostelBlock, medicalNotes } =
    req.body ?? {};

  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid student id.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM students WHERE id = ?').get(id) as
    | { roll_number: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const roll =
    typeof rollNumber === 'string' && rollNumber.trim()
      ? rollNumber.trim().toUpperCase()
      : existing.roll_number;
  const cid = Number(classId);
  const validStatus = ['Active', 'Promoted', 'Alumni'].includes(status) ? status : 'Active';

  try {
    db.prepare(`
      UPDATE students
      SET roll_number = ?, full_name = ?, class_id = ?, guardian_name = ?, guardian_phone = ?, status = ?,
          is_hosteler = ?, hostel_block = ?, medical_notes = ?
      WHERE id = ?
    `).run(
      roll,
      String(fullName ?? '').trim(),
      cid,
      String(guardianName ?? '').trim(),
      String(guardianPhone ?? '').trim(),
      validStatus,
      isHosteler ? 1 : 0,
      typeof hostelBlock === 'string' ? hostelBlock.trim() : '',
      typeof medicalNotes === 'string' ? medicalNotes.trim() : '',
      id
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update student.' });
  }
});

adminRouter.post('/students/promote', (req, res) => {
  const { studentIds, targetClassId } = req.body ?? {};
  const cid = Number(targetClassId);

  if (!Array.isArray(studentIds) || studentIds.length === 0 || !Number.isInteger(cid)) {
    res.status(400).json({ error: 'studentIds and targetClassId are required.' });
    return;
  }

  const targetFee = db
    .prepare('SELECT tuition_fee + lab_library_fee + sports_activity_fee AS total FROM fee_structures WHERE class_id = ?')
    .get(cid) as { total: number } | undefined;

  const updateStmt = db.prepare(
    "UPDATE students SET class_id = ?, total_fee = ?, fee_status = CASE WHEN paid_fee >= ? THEN 'Paid' WHEN paid_fee > 0 THEN 'Partial' ELSE 'Pending' END WHERE id = ?"
  );

  const tx = db.transaction((ids: number[]) => {
    const newTotal = targetFee?.total ?? 42000;
    for (const sid of ids) {
      updateStmt.run(cid, newTotal, newTotal, Number(sid));
    }
  });

  tx(studentIds);
  res.json({ ok: true, promotedCount: studentIds.length });
});

adminRouter.patch('/students/:id/fees', (req, res) => {
  const id = Number(req.params.id);
  const paidFee = Number(req.body?.paidFee);

  const student = db.prepare('SELECT id, total_fee FROM students WHERE id = ?').get(id) as
    | { id: number; total_fee: number }
    | undefined;
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const clamped = Math.max(0, Math.min(student.total_fee, Number.isFinite(paidFee) ? paidFee : 0));
  const status = computeFeeStatus(clamped, student.total_fee);

  db.prepare('UPDATE students SET paid_fee = ?, fee_status = ? WHERE id = ?').run(clamped, status, id);
  res.json({ ok: true, paidFee: clamped, feeStatus: status });
});

adminRouter.delete('/students/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM students WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  res.json({ ok: true });
});

adminRouter.get('/students/:id/report-card', (req, res) => {
  const id = Number(req.params.id);
  const examName =
    typeof req.query.examName === 'string' && req.query.examName.trim()
      ? req.query.examName.trim()
      : 'Mid-Term 2026';

  const student = db
    .prepare(`
      SELECT s.*, c.grade_name, c.section, c.wing, c.academic_year
      FROM students s
      JOIN classes c ON c.id = s.class_id
      WHERE s.id = ?
    `)
    .get(id);

  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const marks = db
    .prepare(`
      SELECT sub.code, sub.name AS subject_name, m.marks_obtained, m.max_marks, m.grade
      FROM marks m
      JOIN subjects sub ON sub.id = m.subject_id
      WHERE m.student_id = ? AND m.exam_name = ?
      ORDER BY sub.id ASC
    `)
    .all(id, examName);

  const attendance = db
    .prepare(`
      SELECT
        COUNT(*) AS total_days,
        SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) AS attended_days
      FROM attendance
      WHERE student_id = ?
    `)
    .get(id) as { total_days: number; attended_days: number | null };

  res.json({
    student,
    examName,
    marks,
    attendance: {
      totalDays: attendance.total_days,
      attendedDays: attendance.attended_days ?? 0,
      percentage:
        attendance.total_days > 0
          ? Math.round(((attendance.attended_days ?? 0) / attendance.total_days) * 1000) / 10
          : 100,
    },
  });
});

// --- HOSTEL & CAMPUS HOSPITAL ---
adminRouter.get('/hostel-medical', (_req, res) => {
  const hostelResidents = db
    .prepare(`
      SELECT s.id, s.roll_number, s.full_name, s.hostel_block, s.guardian_phone, s.medical_notes,
             c.grade_name, c.section, c.wing
      FROM students s
      JOIN classes c ON c.id = s.class_id
      WHERE s.status = 'Active' AND s.is_hosteler = 1
      ORDER BY s.hostel_block ASC, s.roll_number ASC
    `)
    .all();

  const medicalLogs = db
    .prepare(`
      SELECT m.*, s.roll_number, s.full_name, s.is_hosteler, s.hostel_block, c.grade_name, c.wing
      FROM medical_logs m
      JOIN students s ON s.id = m.student_id
      JOIN classes c ON c.id = s.class_id
      ORDER BY m.id DESC
      LIMIT 40
    `)
    .all();

  res.json({ hostelResidents, medicalLogs });
});

adminRouter.post('/medical-logs', (req, res) => {
  const { studentId, complaint, treatment, attendingStaff, status } = req.body ?? {};
  const sid = Number(studentId);
  if (!Number.isInteger(sid) || !complaint || typeof complaint !== 'string') {
    res.status(400).json({ error: 'Student and medical complaint are required.' });
    return;
  }
  const validStatus = ['Under Observation', 'Discharged', 'Referred'].includes(status)
    ? status
    : 'Under Observation';

  const info = db
    .prepare(
      'INSERT INTO medical_logs (student_id, complaint, treatment, attending_staff, status) VALUES (?, ?, ?, ?, ?)'
    )
    .run(
      sid,
      complaint.trim(),
      typeof treatment === 'string' ? treatment.trim() : '',
      typeof attendingStaff === 'string' && attendingStaff.trim()
        ? attendingStaff.trim()
        : 'Dr. Kavitha (Campus Medical Officer)',
      validStatus
    );

  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

adminRouter.patch('/medical-logs/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status, treatment } = req.body ?? {};
  const validStatus = ['Under Observation', 'Discharged', 'Referred'].includes(status)
    ? status
    : 'Discharged';

  db.prepare('UPDATE medical_logs SET status = ?, treatment = ? WHERE id = ?').run(
    validStatus,
    typeof treatment === 'string' ? treatment.trim() : '',
    id
  );
  res.json({ ok: true });
});

adminRouter.delete('/medical-logs/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM medical_logs WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Medical log not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- ALL PORTAL USERS (ADMINS & FACULTY) & ASSIGNMENTS MANAGEMENT ---
adminRouter.get('/users', (_req, res) => {
  const users = db
    .prepare(`
      SELECT id, username, full_name, email, role, subject_specialty, phone, active, created_at
      FROM users
      ORDER BY CASE role WHEN 'admin' THEN 1 ELSE 2 END, id ASC
    `)
    .all() as Array<{
      id: number;
      username: string;
      full_name: string;
      email: string;
      role: 'admin' | 'teacher';
      subject_specialty: string;
      phone: string;
      active: number;
      created_at: string;
    }>;

  const assignments = db
    .prepare(`
      SELECT
        ta.id,
        ta.teacher_id,
        ta.class_id,
        ta.subject_id,
        ta.schedule_slot,
        c.grade_name,
        c.section,
        c.wing,
        s.code AS subject_code,
        s.name AS subject_name
      FROM teacher_assignments ta
      JOIN classes c ON c.id = ta.class_id
      JOIN subjects s ON s.id = ta.subject_id
      ORDER BY c.id ASC, s.id ASC
    `)
    .all() as Array<{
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

  const enriched = users.map((u) => ({
    ...u,
    assignments: assignments.filter((a) => a.teacher_id === u.id),
  }));

  res.json({ users: enriched });
});

adminRouter.post('/users', (req, res) => {
  const { username, fullName, email, password, role, subjectSpecialty, phone } = req.body ?? {};
  const uname = typeof username === 'string' ? username.trim().toLowerCase() : '';
  const name = typeof fullName === 'string' ? fullName.trim() : '';
  const mail = typeof email === 'string' ? email.trim() : '';
  const pass = typeof password === 'string' ? password : '';
  const userRole: 'admin' | 'teacher' = role === 'admin' ? 'admin' : 'teacher';

  if (uname.length < 3 || name.length < 2 || !mail || pass.length < 6) {
    res.status(400).json({ error: 'Username (3+ chars), full name, email, and password (6+ chars) are required.' });
    return;
  }

  try {
    const info = db
      .prepare(`
        INSERT INTO users (username, full_name, email, role, password_hash, subject_specialty, phone)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        uname,
        name,
        mail,
        userRole,
        hashPassword(pass),
        typeof subjectSpecialty === 'string' && subjectSpecialty.trim()
          ? subjectSpecialty.trim()
          : userRole === 'admin'
            ? 'Institution Administration (Full Access)'
            : '',
        typeof phone === 'string' ? phone.trim() : ''
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Username already exists.' });
  }
});

adminRouter.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const { active, role, subjectSpecialty, phone, fullName, email } = req.body ?? {};

  const target = db.prepare('SELECT id, role, active FROM users WHERE id = ?').get(id) as
    | { id: number; role: 'admin' | 'teacher'; active: number }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const nextRole: 'admin' | 'teacher' | undefined =
    role === 'admin' || role === 'teacher' ? role : undefined;

  const check = validateUserMutation({
    actorId: req.user!.id,
    targetId: id,
    nextActive: typeof active === 'boolean' ? active : undefined,
    nextRole,
  });
  if (!check.allowed) {
    res.status(400).json({ error: check.reason });
    return;
  }

  if (typeof active === 'boolean') {
    db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
  }
  if (nextRole) {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(nextRole, id);
  }
  if (typeof fullName === 'string' && fullName.trim()) {
    db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName.trim(), id);
  }
  if (typeof email === 'string' && email.trim()) {
    db.prepare('UPDATE users SET email = ? WHERE id = ?').run(email.trim(), id);
  }
  if (typeof subjectSpecialty === 'string') {
    db.prepare('UPDATE users SET subject_specialty = ? WHERE id = ?').run(subjectSpecialty.trim(), id);
  }
  if (typeof phone === 'string') {
    db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone.trim(), id);
  }

  res.json({ ok: true });
});

adminRouter.post('/users/:id/reset-password', (req, res) => {
  const id = Number(req.params.id);
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const result = db
    .prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    .run(hashPassword(newPassword), id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ ok: true });
});

adminRouter.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const check = validateUserMutation({
    actorId: req.user!.id,
    targetId: id,
    isDelete: true,
  });
  if (!check.allowed) {
    res.status(400).json({ error: check.reason });
    return;
  }
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- TEACHER & ASSIGNMENTS MANAGEMENT (LEGACY ALIASES) ---
adminRouter.get('/teachers', (_req, res) => {
  const teachers = db
    .prepare(`
      SELECT id, username, full_name, email, role, subject_specialty, phone, active, created_at
      FROM users
      WHERE role = 'teacher'
      ORDER BY id ASC
    `)
    .all() as Array<{
      id: number;
      username: string;
      full_name: string;
      email: string;
      role: 'admin' | 'teacher';
      subject_specialty: string;
      phone: string;
      active: number;
      created_at: string;
    }>;

  const assignments = db
    .prepare(`
      SELECT
        ta.id,
        ta.teacher_id,
        ta.class_id,
        ta.subject_id,
        ta.schedule_slot,
        c.grade_name,
        c.section,
        c.wing,
        s.code AS subject_code,
        s.name AS subject_name
      FROM teacher_assignments ta
      JOIN classes c ON c.id = ta.class_id
      JOIN subjects s ON s.id = ta.subject_id
      ORDER BY c.id ASC, s.id ASC
    `)
    .all() as Array<{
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

  const enriched = teachers.map((t) => ({
    ...t,
    assignments: assignments.filter((a) => a.teacher_id === t.id),
  }));

  res.json({ teachers: enriched });
});

adminRouter.post('/teachers', (req, res) => {
  const { username, fullName, email, password, subjectSpecialty, phone } = req.body ?? {};
  const uname = typeof username === 'string' ? username.trim().toLowerCase() : '';
  const name = typeof fullName === 'string' ? fullName.trim() : '';
  const mail = typeof email === 'string' ? email.trim() : '';
  const pass = typeof password === 'string' ? password : '';

  if (uname.length < 3 || name.length < 2 || !mail || pass.length < 6) {
    res.status(400).json({ error: 'Username (3+ chars), full name, email, and password (6+ chars) are required.' });
    return;
  }

  try {
    const info = db
      .prepare(`
        INSERT INTO users (username, full_name, email, role, password_hash, subject_specialty, phone)
        VALUES (?, ?, ?, 'teacher', ?, ?, ?)
      `)
      .run(
        uname,
        name,
        mail,
        hashPassword(pass),
        typeof subjectSpecialty === 'string' ? subjectSpecialty.trim() : '',
        typeof phone === 'string' ? phone.trim() : ''
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Username already exists.' });
  }
});

adminRouter.patch('/teachers/:id', (req, res) => {
  const id = Number(req.params.id);
  const { active, subjectSpecialty, phone, fullName } = req.body ?? {};

  const teacher = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'teacher'").get(id);
  if (!teacher) {
    res.status(404).json({ error: 'Teacher not found.' });
    return;
  }

  if (typeof active === 'boolean') {
    db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
  }
  if (typeof fullName === 'string' && fullName.trim()) {
    db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName.trim(), id);
  }
  if (typeof subjectSpecialty === 'string') {
    db.prepare('UPDATE users SET subject_specialty = ? WHERE id = ?').run(subjectSpecialty.trim(), id);
  }
  if (typeof phone === 'string') {
    db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone.trim(), id);
  }

  res.json({ ok: true });
});

adminRouter.post('/teachers/:id/reset-password', (req, res) => {
  const id = Number(req.params.id);
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const result = db
    .prepare("UPDATE users SET password_hash = ? WHERE id = ? AND role = 'teacher'")
    .run(hashPassword(newPassword), id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Teacher not found.' });
    return;
  }
  res.json({ ok: true });
});

adminRouter.post('/teachers/:id/assignments', (req, res) => {
  const teacherId = Number(req.params.id);
  const classId = Number(req.body?.classId);
  const subjectId = Number(req.body?.subjectId);
  const scheduleSlot =
    typeof req.body?.scheduleSlot === 'string' && req.body.scheduleSlot.trim()
      ? req.body.scheduleSlot.trim()
      : 'Mon / Wed / Fri · 09:00 AM';

  if (!Number.isInteger(teacherId) || !Number.isInteger(classId) || !Number.isInteger(subjectId)) {
    res.status(400).json({ error: 'teacherId, classId, and subjectId are required.' });
    return;
  }

  try {
    const info = db
      .prepare(
        'INSERT INTO teacher_assignments (teacher_id, class_id, subject_id, schedule_slot) VALUES (?, ?, ?, ?)'
      )
      .run(teacherId, classId, subjectId, scheduleSlot);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(400).json({ error: 'This faculty member is already assigned to that class and subject.' });
  }
});

adminRouter.delete('/assignments/:assignmentId', (req, res) => {
  const id = Number(req.params.assignmentId);
  db.prepare('DELETE FROM teacher_assignments WHERE id = ?').run(id);
  res.json({ ok: true });
});

// --- ACADEMICS, FEES & ATTENDANCE ANALYTICS ---
adminRouter.get('/academics', (_req, res) => {
  const classes = db
    .prepare(`
      SELECT
        c.id,
        c.grade_name,
        c.section,
        c.wing,
        c.academic_year,
        c.room_number,
        fs.tuition_fee,
        fs.lab_library_fee,
        fs.sports_activity_fee,
        (fs.tuition_fee + fs.lab_library_fee + fs.sports_activity_fee) AS total_fee,
        (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.status = 'Active') AS student_count
      FROM classes c
      LEFT JOIN fee_structures fs ON fs.class_id = c.id
      ORDER BY c.id ASC
    `)
    .all();

  const subjects = db.prepare('SELECT * FROM subjects ORDER BY id ASC').all();
  res.json({ classes, subjects });
});

adminRouter.post('/classes', (req, res) => {
  const { gradeName, section, wing, roomNumber, tuitionFee, labLibraryFee, sportsActivityFee } = req.body ?? {};
  const grade = typeof gradeName === 'string' ? gradeName.trim() : '';
  const sec = typeof section === 'string' && section.trim() ? section.trim() : 'A';
  const validWing = ['School', 'Intermediate', 'Degree', 'DIET'].includes(wing) ? wing : 'School';
  const room = typeof roomNumber === 'string' ? roomNumber.trim() : '';
  const tuition = Math.max(0, Number(tuitionFee) || 30000);
  const lab = Math.max(0, Number(labLibraryFee) || 4000);
  const sports = Math.max(0, Number(sportsActivityFee) || 3000);

  if (!grade) {
    res.status(400).json({ error: 'Program / grade name is required.' });
    return;
  }

  try {
    const id = db.transaction(() => {
      const info = db
        .prepare("INSERT INTO classes (grade_name, section, wing, academic_year, room_number) VALUES (?, ?, ?, '2026-2027', ?)")
        .run(grade, sec, validWing, room);
      const classId = Number(info.lastInsertRowid);
      db.prepare(
        "INSERT INTO fee_structures (class_id, academic_year, tuition_fee, lab_library_fee, sports_activity_fee) VALUES (?, '2026-2027', ?, ?, ?)"
      ).run(classId, tuition, lab, sports);
      return classId;
    })();
    res.status(201).json({ id });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Cohort already exists.' });
  }
});

adminRouter.put('/classes/:id', (req, res) => {
  const id = Number(req.params.id);
  const { gradeName, section, wing, roomNumber } = req.body ?? {};
  const grade = typeof gradeName === 'string' ? gradeName.trim() : '';
  const sec = typeof section === 'string' ? section.trim() : '';
  const validWing = ['School', 'Intermediate', 'Degree', 'DIET'].includes(wing) ? wing : 'School';
  const room = typeof roomNumber === 'string' ? roomNumber.trim() : '';

  if (!Number.isInteger(id) || !grade || !sec) {
    res.status(400).json({ error: 'Valid class id, grade name, and section are required.' });
    return;
  }

  try {
    db.prepare('UPDATE classes SET grade_name = ?, section = ?, wing = ?, room_number = ? WHERE id = ?').run(
      grade,
      sec,
      validWing,
      room,
      id
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update cohort.' });
  }
});

adminRouter.delete('/classes/:id', (req, res) => {
  const id = Number(req.params.id);
  const enrolled = (
    db.prepare('SELECT COUNT(*) AS c FROM students WHERE class_id = ?').get(id) as { c: number }
  ).c;
  if (enrolled > 0) {
    res.status(400).json({ error: `Cannot delete cohort while ${enrolled} student(s) are assigned to it.` });
    return;
  }
  db.prepare('DELETE FROM classes WHERE id = ?').run(id);
  res.json({ ok: true });
});

adminRouter.post('/subjects', (req, res) => {
  const { code, name, maxMarks } = req.body ?? {};
  const subCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
  const subName = typeof name === 'string' ? name.trim() : '';
  const max = Math.max(10, Math.min(500, Number(maxMarks) || 100));

  if (!subCode || !subName) {
    res.status(400).json({ error: 'Subject code and name are required.' });
    return;
  }

  try {
    const info = db.prepare('INSERT INTO subjects (code, name, max_marks) VALUES (?, ?, ?)').run(subCode, subName, max);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Subject code already exists.' });
  }
});

adminRouter.put('/subjects/:id', (req, res) => {
  const id = Number(req.params.id);
  const { code, name, maxMarks } = req.body ?? {};
  const subCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
  const subName = typeof name === 'string' ? name.trim() : '';
  const max = Math.max(10, Math.min(500, Number(maxMarks) || 100));

  if (!Number.isInteger(id) || !subCode || !subName) {
    res.status(400).json({ error: 'Valid subject id, code, and name are required.' });
    return;
  }

  try {
    db.prepare('UPDATE subjects SET code = ?, name = ?, max_marks = ? WHERE id = ?').run(subCode, subName, max, id);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update subject.' });
  }
});

adminRouter.delete('/subjects/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM subjects WHERE id = ?').run(id);
  res.json({ ok: true });
});

adminRouter.put('/fee-structures/:classId', (req, res) => {
  const classId = Number(req.params.classId);
  const tuition = Math.max(0, Number(req.body?.tuitionFee) || 0);
  const lab = Math.max(0, Number(req.body?.labLibraryFee) || 0);
  const sports = Math.max(0, Number(req.body?.sportsActivityFee) || 0);
  const total = tuition + lab + sports;

  db.prepare(`
    UPDATE fee_structures
    SET tuition_fee = ?, lab_library_fee = ?, sports_activity_fee = ?
    WHERE class_id = ?
  `).run(tuition, lab, sports, classId);

  db.prepare(`
    UPDATE students
    SET total_fee = ?,
        fee_status = CASE WHEN paid_fee >= ? THEN 'Paid' WHEN paid_fee > 0 THEN 'Partial' ELSE 'Pending' END
    WHERE class_id = ? AND status = 'Active'
  `).run(total, total, classId);

  res.json({ ok: true, totalFee: total });
});

adminRouter.get('/attendance-analytics', (req, res) => {
  const date =
    typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : new Date().toISOString().slice(0, 10);

  const classWise = db
    .prepare(`
      SELECT
        c.id,
        c.grade_name,
        c.section,
        c.wing,
        (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.status = 'Active') AS enrolled,
        (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ? AND a.status = 'Present') AS present,
        (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ? AND a.status = 'Absent') AS absent,
        (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ? AND a.status = 'Late') AS late
      FROM classes c
      ORDER BY c.id ASC
    `)
    .all(date, date, date);

  const absences = db
    .prepare(`
      SELECT st.roll_number, st.full_name, c.grade_name, c.section, c.wing, a.status, a.remarks
      FROM attendance a
      JOIN students st ON st.id = a.student_id
      JOIN classes c ON c.id = a.class_id
      WHERE a.date = ? AND a.status IN ('Absent', 'Late')
      ORDER BY c.id ASC, st.roll_number ASC
    `)
    .all(date);

  res.json({ date, classWise, absences });
});

// --- WEBSITE CMS: NOTICES, GALLERY & INQUIRIES ---
adminRouter.post('/notices', (req, res) => {
  const { title, category, content, publishedDate, isPinned } = req.body ?? {};
  if (!title || !content) {
    res.status(400).json({ error: 'Title and content are required.' });
    return;
  }
  const cat = ['Academic', 'Examination', 'Event', 'Holiday'].includes(category) ? category : 'Academic';
  const pubDate =
    typeof publishedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(publishedDate)
      ? publishedDate
      : new Date().toISOString().slice(0, 10);

  const info = db
    .prepare(
      'INSERT INTO notices (title, category, content, published_date, is_pinned, created_by) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(String(title).trim(), cat, String(content).trim(), pubDate, isPinned ? 1 : 0, req.user!.id);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

adminRouter.put('/notices/:id', (req, res) => {
  const id = Number(req.params.id);
  const { title, category, content, isPinned } = req.body ?? {};
  const cat = ['Academic', 'Examination', 'Event', 'Holiday'].includes(category) ? category : 'Academic';
  db.prepare('UPDATE notices SET title = ?, category = ?, content = ?, is_pinned = ? WHERE id = ?').run(
    String(title ?? '').trim(),
    cat,
    String(content ?? '').trim(),
    isPinned ? 1 : 0,
    id
  );
  res.json({ ok: true });
});

adminRouter.delete('/notices/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM notices WHERE id = ?').run(id);
  res.json({ ok: true });
});

adminRouter.post('/gallery', (req, res) => {
  const { title, category, imageUrl, caption } = req.body ?? {};
  const url = typeof imageUrl === 'string' ? imageUrl.trim() : '';
  if (
    !title ||
    (!url.startsWith('/src/assets/images/') && !url.startsWith('/assets/aistudio/') && !url.startsWith('https://'))
  ) {
    res.status(400).json({ error: 'Valid title and campus image path or https URL are required.' });
    return;
  }
  const cat = ['Campus', 'Academics', 'Athletics', 'Events'].includes(category) ? category : 'Campus';
  const info = db
    .prepare('INSERT INTO gallery_items (title, category, image_url, caption) VALUES (?, ?, ?, ?)')
    .run(String(title).trim(), cat, url, String(caption ?? '').trim());
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

adminRouter.delete('/gallery/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM gallery_items WHERE id = ?').run(id);
  res.json({ ok: true });
});

adminRouter.get('/inquiries', (_req, res) => {
  const inquiries = db.prepare('SELECT * FROM inquiries ORDER BY id DESC').all();
  res.json({ inquiries });
});

adminRouter.patch('/inquiries/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status, adminNotes } = req.body ?? {};
  const validStatus = ['New', 'Contacted', 'Scheduled', 'Enrolled'].includes(status) ? status : 'New';
  db.prepare('UPDATE inquiries SET status = ?, admin_notes = ? WHERE id = ?').run(
    validStatus,
    String(adminNotes ?? '').trim(),
    id
  );
  res.json({ ok: true });
});

adminRouter.delete('/inquiries/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM inquiries WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  res.json({ ok: true });
});
