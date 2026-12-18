import { Router } from 'express';
import { db, calculateGrade } from '../db.ts';
import { requireAuth, requireRole } from '../auth.ts';
import { canAccessClassOrSubject } from '../permissions.ts';

export const teacherRouter = Router();

teacherRouter.use(requireAuth, requireRole('teacher', 'admin'));

function getTeacherAssignment(teacherId: number, classId: number, subjectId?: number): boolean {
  if (subjectId !== undefined) {
    const row = db
      .prepare('SELECT id FROM teacher_assignments WHERE teacher_id = ? AND class_id = ? AND subject_id = ?')
      .get(teacherId, classId, subjectId);
    return Boolean(row);
  }
  const row = db
    .prepare('SELECT id FROM teacher_assignments WHERE teacher_id = ? AND class_id = ?')
    .get(teacherId, classId);
  return Boolean(row);
}

teacherRouter.get('/dashboard', (req, res) => {
  const user = req.user!;
  const today = new Date().toISOString().slice(0, 10);

  if (user.role === 'admin') {
    const classes = db
      .prepare(`
        SELECT
          c.id AS class_id,
          c.grade_name,
          c.section,
          c.wing,
          c.room_number,
          (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id AND st.status = 'Active') AS student_count,
          (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ?) AS today_marked_count
        FROM classes c
        ORDER BY c.id ASC
      `)
      .all(today) as Array<{
      class_id: number;
      grade_name: string;
      section: string;
      wing: string;
      room_number: string;
      student_count: number;
      today_marked_count: number;
    }>;

    const subjects = db
      .prepare('SELECT id AS subject_id, code AS subject_code, name AS subject_name, max_marks FROM subjects ORDER BY id ASC')
      .all() as Array<{
      subject_id: number;
      subject_code: string;
      subject_name: string;
      max_marks: number;
    }>;

    let virtualId = 1;
    const assignments = classes.flatMap((c) =>
      subjects.map((s) => ({
        assignment_id: virtualId++,
        schedule_slot: 'Admin All-Access · Any Period',
        class_id: c.class_id,
        grade_name: c.grade_name,
        section: c.section,
        wing: c.wing,
        room_number: c.room_number,
        subject_id: s.subject_id,
        subject_code: s.subject_code,
        subject_name: s.subject_name,
        max_marks: s.max_marks,
        student_count: c.student_count,
        today_marked_count: c.today_marked_count,
      }))
    );

    res.json({
      teacher: user,
      today,
      isAdminAllAccess: true,
      assignments,
    });
    return;
  }

  const assignments = db
    .prepare(`
      SELECT
        ta.id AS assignment_id,
        ta.schedule_slot,
        c.id AS class_id,
        c.grade_name,
        c.section,
        c.wing,
        c.room_number,
        s.id AS subject_id,
        s.code AS subject_code,
        s.name AS subject_name,
        s.max_marks,
        (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id AND st.status = 'Active') AS student_count,
        (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ?) AS today_marked_count
      FROM teacher_assignments ta
      JOIN classes c ON c.id = ta.class_id
      JOIN subjects s ON s.id = ta.subject_id
      WHERE ta.teacher_id = ?
      ORDER BY c.id ASC, s.id ASC
    `)
    .all(today, user.id);

  res.json({
    teacher: user,
    today,
    isAdminAllAccess: false,
    assignments,
  });
});

teacherRouter.get('/attendance', (req, res) => {
  const user = req.user!;
  const classId = Number(req.query.classId);
  const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
    ? req.query.date
    : new Date().toISOString().slice(0, 10);

  if (!Number.isInteger(classId) || classId <= 0) {
    res.status(400).json({ error: 'Valid classId is required.' });
    return;
  }

  if (!canAccessClassOrSubject(user.role, getTeacherAssignment(user.id, classId))) {
    res.status(403).json({ error: 'You are not assigned to this class.' });
    return;
  }

  const students = db
    .prepare(`
      SELECT
        st.id AS student_id,
        st.roll_number,
        st.full_name,
        a.status AS attendance_status,
        a.remarks AS remarks
      FROM students st
      LEFT JOIN attendance a ON a.student_id = st.id AND a.date = ?
      WHERE st.class_id = ? AND st.status = 'Active'
      ORDER BY st.roll_number ASC
    `)
    .all(date, classId);

  res.json({ classId, date, students });
});

teacherRouter.post('/attendance', (req, res) => {
  const user = req.user!;
  const { classId, date, records } = req.body ?? {};
  const cid = Number(classId);

  if (!Number.isInteger(cid) || cid <= 0) {
    res.status(400).json({ error: 'Valid classId is required.' });
    return;
  }
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: 'Valid YYYY-MM-DD date is required.' });
    return;
  }
  if (!Array.isArray(records) || records.length === 0) {
    res.status(400).json({ error: 'Attendance records array is required.' });
    return;
  }

  if (!canAccessClassOrSubject(user.role, getTeacherAssignment(user.id, cid))) {
    res.status(403).json({ error: 'Access denied: you are not assigned to this class.' });
    return;
  }

  const validStudentRows = db
    .prepare("SELECT id FROM students WHERE class_id = ? AND status = 'Active'")
    .all(cid) as Array<{ id: number }>;
  const validIds = new Set(validStudentRows.map((r) => r.id));

  const upsert = db.prepare(`
    INSERT INTO attendance (student_id, class_id, date, status, marked_by, remarks)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(student_id, date) DO UPDATE SET
      status = excluded.status,
      marked_by = excluded.marked_by,
      remarks = excluded.remarks
  `);

  const saveTx = db.transaction((items: Array<{ studentId: number; status: string; remarks?: string }>) => {
    let saved = 0;
    for (const item of items) {
      const sid = Number(item.studentId);
      if (!validIds.has(sid)) continue;
      if (!['Present', 'Absent', 'Late'].includes(item.status)) {
        throw new Error(`Invalid attendance status: ${item.status}`);
      }
      const remarkText = typeof item.remarks === 'string' ? item.remarks.trim().slice(0, 120) : '';
      upsert.run(sid, cid, date, item.status, user.id, remarkText);
      saved += 1;
    }
    return saved;
  });

  try {
    const savedCount = saveTx(records);
    res.json({ ok: true, savedCount, date, classId: cid });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save attendance.' });
  }
});

teacherRouter.get('/marks', (req, res) => {
  const user = req.user!;
  const classId = Number(req.query.classId);
  const subjectId = Number(req.query.subjectId);
  const examName = typeof req.query.examName === 'string' && req.query.examName.trim()
    ? req.query.examName.trim()
    : 'Mid-Term 2026';

  if (!Number.isInteger(classId) || !Number.isInteger(subjectId)) {
    res.status(400).json({ error: 'Valid classId and subjectId are required.' });
    return;
  }

  if (!canAccessClassOrSubject(user.role, getTeacherAssignment(user.id, classId, subjectId))) {
    res.status(403).json({ error: 'Access denied: you are not assigned to this class and subject.' });
    return;
  }

  const subject = db.prepare('SELECT id, code, name, max_marks FROM subjects WHERE id = ?').get(subjectId) as
    | { id: number; code: string; name: string; max_marks: number }
    | undefined;
  if (!subject) {
    res.status(404).json({ error: 'Subject not found.' });
    return;
  }

  const rows = db
    .prepare(`
      SELECT
        st.id AS student_id,
        st.roll_number,
        st.full_name,
        m.marks_obtained,
        COALESCE(m.max_marks, ?) AS max_marks,
        m.grade,
        m.updated_at
      FROM students st
      LEFT JOIN marks m ON m.student_id = st.id AND m.subject_id = ? AND m.exam_name = ?
      WHERE st.class_id = ? AND st.status = 'Active'
      ORDER BY st.roll_number ASC
    `)
    .all(subject.max_marks, subjectId, examName, classId);

  res.json({ classId, subject, examName, rows });
});

teacherRouter.post('/marks', (req, res) => {
  const user = req.user!;
  const { classId, subjectId, examName, entries } = req.body ?? {};
  const cid = Number(classId);
  const sid = Number(subjectId);
  const exam = typeof examName === 'string' ? examName.trim() : '';

  if (!Number.isInteger(cid) || !Number.isInteger(sid) || !exam) {
    res.status(400).json({ error: 'classId, subjectId, and examName are required.' });
    return;
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    res.status(400).json({ error: 'Marks entries array is required.' });
    return;
  }

  if (!canAccessClassOrSubject(user.role, getTeacherAssignment(user.id, cid, sid))) {
    res.status(403).json({ error: 'Access denied: you are not assigned to this class and subject.' });
    return;
  }

  const subject = db.prepare('SELECT max_marks FROM subjects WHERE id = ?').get(sid) as
    | { max_marks: number }
    | undefined;
  if (!subject) {
    res.status(404).json({ error: 'Subject not found.' });
    return;
  }

  const validStudentRows = db
    .prepare("SELECT id FROM students WHERE class_id = ? AND status = 'Active'")
    .all(cid) as Array<{ id: number }>;
  const validIds = new Set(validStudentRows.map((r) => r.id));

  const upsert = db.prepare(`
    INSERT INTO marks (student_id, class_id, subject_id, exam_name, marks_obtained, max_marks, grade, entered_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(student_id, subject_id, exam_name) DO UPDATE SET
      marks_obtained = excluded.marks_obtained,
      max_marks = excluded.max_marks,
      grade = excluded.grade,
      entered_by = excluded.entered_by,
      updated_at = datetime('now')
  `);

  const saveTx = db.transaction((items: Array<{ studentId: number; marksObtained: number }>) => {
    let saved = 0;
    for (const item of items) {
      const studentId = Number(item.studentId);
      if (!validIds.has(studentId)) continue;
      const score = Number(item.marksObtained);
      if (!Number.isFinite(score) || score < 0 || score > subject.max_marks) {
        throw new Error(`Marks must be between 0 and ${subject.max_marks}.`);
      }
      const grade = calculateGrade(score, subject.max_marks);
      upsert.run(studentId, cid, sid, exam, score, subject.max_marks, grade, user.id);
      saved += 1;
    }
    return saved;
  });

  try {
    const savedCount = saveTx(entries);
    res.json({ ok: true, savedCount });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save marks.' });
  }
});
