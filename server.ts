import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase } from './server/db.ts';
import {
  constantTimeCompare,
  hashPassword,
  requireAuth,
  signToken,
  verifyPassword,
} from './server/auth.ts';
import { publicRouter } from './server/routes/public.ts';
import { teacherRouter } from './server/routes/teacher.ts';
import { adminRouter } from './server/routes/admin.ts';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Auth status: checks if Admin exists or ADMIN_PASSWORD env is configured
app.get('/api/auth/status', (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
  const adminRow = db.prepare("SELECT id, username FROM users WHERE role = 'admin' LIMIT 1").get() as
    | { id: number; username: string }
    | undefined;
  const teacherCount = (
    db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'teacher'").get() as { c: number }
  ).c;

  res.json({
    needsSetup: !envConfigured && !adminRow,
    envConfigured,
    hasAdmin: Boolean(adminRow),
    adminUsername: adminRow?.username ?? 'admin',
    teacherCount,
  });
});

// One-time first-run portal setup (locks permanently once admin exists or ADMIN_PASSWORD env is set)
app.post('/api/auth/bootstrap', (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
  const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (envConfigured || existingAdmin) {
    res.status(403).json({ error: 'Portal is already initialized.' });
    return;
  }

  const { adminUsername, adminName, adminPassword, createSampleTeachers, teacherPassword } = req.body ?? {};
  const uname =
    typeof adminUsername === 'string' && adminUsername.trim().length >= 3
      ? adminUsername.trim().toLowerCase()
      : 'admin';
  const fullName =
    typeof adminName === 'string' && adminName.trim().length >= 2
      ? adminName.trim()
      : 'Dr. Rameshwar Rao (Principal)';
  const pass = typeof adminPassword === 'string' ? adminPassword : '';

  if (pass.length < 6) {
    res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
    return;
  }

  if (createSampleTeachers && (typeof teacherPassword !== 'string' || teacherPassword.length < 6)) {
    res.status(400).json({ error: 'Sample teacher password must be at least 6 characters.' });
    return;
  }

  const tx = db.transaction(() => {
    const adminInfo = db
      .prepare(`
        INSERT INTO users (username, full_name, email, role, password_hash, subject_specialty, phone)
        VALUES (?, ?, ?, 'admin', ?, 'Institution Administration', '+91 8945 244500')
      `)
      .run(uname, fullName, 'principal@saivineeth.edu.in', hashPassword(pass));

    const createdTeachers: Array<{ username: string; fullName: string }> = [];

    if (createSampleTeachers) {
      const tHash = hashPassword(teacherPassword);
      const t1 = db
        .prepare(`
          INSERT INTO users (username, full_name, email, role, password_hash, subject_specialty, phone)
          VALUES ('ananya.sharma', 'Prof. Ananya Sharma', 'ananya.sharma@saivineeth.edu.in', 'teacher', ?, 'Mathematics & Physics (School & Inter MPC)', '+91 98480 30101')
        `)
        .run(tHash);
      const t2 = db
        .prepare(`
          INSERT INTO users (username, full_name, email, role, password_hash, subject_specialty, phone)
          VALUES ('rajesh.iyer', 'Mr. Rajesh Iyer', 'rajesh.iyer@saivineeth.edu.in', 'teacher', ?, 'Computer Science, Degree & DIET Pedagogy', '+91 98480 30102')
        `)
        .run(tHash);

      const t1Id = Number(t1.lastInsertRowid);
      const t2Id = Number(t2.lastInsertRowid);

      const classes = db.prepare('SELECT id, grade_name, section FROM classes').all() as Array<{
        id: number;
        grade_name: string;
        section: string;
      }>;
      const classByKey = new Map(classes.map((c) => [`${c.grade_name}|${c.section}`, c.id]));

      const subjects = db.prepare('SELECT id, code FROM subjects').all() as Array<{ id: number; code: string }>;
      const subMap = new Map(subjects.map((s) => [s.code, s.id]));

      const insertAssign = db.prepare(
        'INSERT OR IGNORE INTO teacher_assignments (teacher_id, class_id, subject_id, schedule_slot) VALUES (?, ?, ?, ?)'
      );

      const g8 = classByKey.get('Grade 8|A');
      const g10 = classByKey.get('Grade 10|A');
      const mpc = classByKey.get('Intermediate MPC|Year 1 & 2');
      const bsc = classByKey.get('B.Sc. (MPCs / BZC)|Degree');
      const diet = classByKey.get('DIET (D.El.Ed)|Year 1 & 2');

      if (g8 && subMap.get('MATH')) insertAssign.run(t1Id, g8, subMap.get('MATH'), 'Mon / Wed / Fri · 09:00 AM');
      if (g10 && subMap.get('MATH')) insertAssign.run(t1Id, g10, subMap.get('MATH'), 'Tue / Thu / Sat · 10:15 AM');
      if (mpc && subMap.get('PHYS')) insertAssign.run(t1Id, mpc, subMap.get('PHYS'), 'Mon / Wed / Fri · 11:30 AM');
      if (g10 && subMap.get('CSCI')) insertAssign.run(t2Id, g10, subMap.get('CSCI'), 'Mon / Wed · 01:30 PM');
      if (bsc && subMap.get('CSCI')) insertAssign.run(t2Id, bsc, subMap.get('CSCI'), 'Tue / Thu · 02:30 PM');
      if (diet && subMap.get('PEDG')) insertAssign.run(t2Id, diet, subMap.get('PEDG'), 'Mon / Fri · 10:15 AM');

      createdTeachers.push(
        { username: 'ananya.sharma', fullName: 'Prof. Ananya Sharma' },
        { username: 'rajesh.iyer', fullName: 'Mr. Rajesh Iyer' }
      );
    }

    return {
      adminId: Number(adminInfo.lastInsertRowid),
      createdTeachers,
    };
  });

  const result = tx();
  const adminUser = db
    .prepare('SELECT id, username, full_name, email, role, subject_specialty FROM users WHERE id = ?')
    .get(result.adminId) as {
    id: number;
    username: string;
    full_name: string;
    email: string;
    role: 'admin';
    subject_specialty: string;
  };

  const token = signToken({ id: adminUser.id, role: 'admin', username: adminUser.username });
  res.status(201).json({
    token,
    user: adminUser,
    createdTeachers: result.createdTeachers,
  });
});

// Login endpoint
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body ?? {};
  const uname = typeof username === 'string' ? username.trim().toLowerCase() : '';
  const pass = typeof password === 'string' ? password : '';

  if (!uname || !pass) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  const envAdminPass = process.env.ADMIN_PASSWORD?.trim();

  if (envAdminPass && uname === 'admin') {
    if (!constantTimeCompare(pass, envAdminPass)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    let adminUser = db
      .prepare("SELECT id, username, full_name, email, role, subject_specialty, active FROM users WHERE username = 'admin'")
      .get() as
      | {
          id: number;
          username: string;
          full_name: string;
          email: string;
          role: 'admin';
          subject_specialty: string;
          active: number;
        }
      | undefined;

    if (!adminUser) {
      const info = db
        .prepare(`
          INSERT INTO users (username, full_name, email, role, password_hash, subject_specialty)
          VALUES ('admin', 'Dr. Rameshwar Rao (Principal)', 'principal@saivineeth.edu.in', 'admin', ?, 'Institution Administration')
        `)
        .run(hashPassword(envAdminPass));
      adminUser = {
        id: Number(info.lastInsertRowid),
        username: 'admin',
        full_name: 'Dr. Rameshwar Rao (Principal)',
        email: 'principal@saivineeth.edu.in',
        role: 'admin',
        subject_specialty: 'Institution Administration',
        active: 1,
      };
    }

    const token = signToken({ id: adminUser.id, role: 'admin', username: adminUser.username });
    res.json({ token, user: adminUser });
    return;
  }

  const user = db
    .prepare(
      'SELECT id, username, full_name, email, role, password_hash, subject_specialty, active FROM users WHERE username = ?'
    )
    .get(uname) as
    | {
        id: number;
        username: string;
        full_name: string;
        email: string;
        role: 'admin' | 'teacher';
        password_hash: string;
        subject_specialty: string;
        active: number;
      }
    | undefined;

  if (!user || user.active !== 1) {
    res.status(401).json({ error: 'Invalid credentials or inactive account.' });
    return;
  }

  if (envAdminPass && user.username === 'admin') {
    if (!constantTimeCompare(pass, envAdminPass)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
  } else if (!verifyPassword(pass, user.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  const token = signToken({ id: user.id, role: user.role, username: user.username });
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      subject_specialty: user.subject_specialty,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.use('/api/public', publicRouter);
app.use('/api/teacher', teacherRouter);
app.use('/api/admin', adminRouter);

async function startServer() {
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sai Vineeth Education Institution server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
