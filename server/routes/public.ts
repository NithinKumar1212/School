import { Router } from 'express';
import { db } from '../db.ts';

export const publicRouter = Router();

publicRouter.get('/overview', (_req, res) => {
  const notices = db
    .prepare(
      'SELECT id, title, category, content, published_date, is_pinned FROM notices ORDER BY is_pinned DESC, published_date DESC, id DESC LIMIT 12'
    )
    .all();

  const gallery = db
    .prepare('SELECT id, title, category, image_url, caption, created_at FROM gallery_items ORDER BY id ASC')
    .all();

  const classes = db
    .prepare('SELECT grade_name, wing FROM classes ORDER BY id ASC')
    .all() as Array<{ grade_name: string; wing: string }>;

  const studentCount = (
    db.prepare("SELECT COUNT(*) AS c FROM students WHERE status = 'Active'").get() as { c: number }
  ).c;

  const teacherCount = (
    db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'teacher' AND active = 1").get() as { c: number }
  ).c;

  const hostelerCount = (
    db.prepare("SELECT COUNT(*) AS c FROM students WHERE status = 'Active' AND is_hosteler = 1").get() as { c: number }
  ).c;

  res.json({
    institution: {
      name: 'Sai Vineeth Education Institution',
      address: 'Pedda Muraharipuram (P.M. Puram), Main Road, Pundi, Vajrapukotturu Mandal, Srikakulam District, Andhra Pradesh – 532218',
      mapsUrl: 'https://share.google/czbNb9f8U3NOf0zei',
      affiliationNote: 'Nursery–10th School · Intermediate (MPC/BiPC/CEC/HEC) · Degree (Affiliated to Dr. B.R. Ambedkar University, Etcherla) · DIET Teachers Training',
    },
    notices,
    gallery,
    grades: Array.from(new Set(classes.map((c) => c.grade_name))),
    stats: {
      activeStudents: studentCount,
      facultyMembers: teacherCount,
      classesOffered: classes.length,
      hostelResidents: hostelerCount,
    },
  });
});

publicRouter.post('/inquiries', (req, res) => {
  const { parentName, studentName, gradeApplying, email, phone, message } = req.body ?? {};

  const pName = typeof parentName === 'string' ? parentName.trim() : '';
  const sName = typeof studentName === 'string' ? studentName.trim() : '';
  const grade = typeof gradeApplying === 'string' ? gradeApplying.trim() : '';
  const mail = typeof email === 'string' ? email.trim() : '';
  const tel = typeof phone === 'string' ? phone.trim() : '';
  const msg = typeof message === 'string' ? message.trim() : '';

  if (pName.length < 2 || sName.length < 2 || !grade) {
    res.status(400).json({ error: 'Parent/Guardian name, student name, and program/grade are required.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (tel.replace(/\D/g, '').length < 8) {
    res.status(400).json({ error: 'Please provide a valid contact phone number.' });
    return;
  }

  const info = db
    .prepare(
      'INSERT INTO inquiries (parent_name, student_name, grade_applying, email, phone, message) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(pName, sName, grade, mail, tel, msg);

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    message: 'Your admission inquiry has been submitted. Our admissions office will contact you shortly.',
  });
});
