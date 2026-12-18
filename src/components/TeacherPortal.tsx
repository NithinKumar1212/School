import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Globe,
  LogOut,
  Menu,
  Save,
  ShieldCheck,
  TableProperties,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AttendanceStudentRow, AuthUser, MarksEntryRow, TeacherAssignment } from '../types';

interface TeacherPortalProps {
  user: AuthUser;
  token: string;
  onViewPublicSite: () => void;
  onSwitchToAdminPortal?: () => void;
  onSignOut: () => void;
}

type TeacherTab = 'schedule' | 'attendance' | 'marks';

const EXAM_OPTIONS = ['Unit Test 1', 'Mid-Term 2026', 'Final Term 2026'];

function previewGrade(marks: number | null, maxMarks: number): string {
  if (marks === null || Number.isNaN(marks)) return '—';
  const pct = maxMarks > 0 ? (marks / maxMarks) * 100 : 0;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'F';
}

export const TeacherPortal: React.FC<TeacherPortalProps> = ({
  user,
  token,
  onViewPublicSite,
  onSwitchToAdminPortal,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<TeacherTab>('schedule');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10));
  const [assignments, setAssignments] = useState<TeacherAssignment[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Attendance State
  const [attClassId, setAttClassId] = useState<number>(0);
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attRows, setAttRows] = useState<
    Array<{
      student_id: number;
      roll_number: string;
      full_name: string;
      status: 'Present' | 'Absent' | 'Late';
      remarks: string;
    }>
  >([]);
  const [loadingAtt, setLoadingAtt] = useState(false);
  const [savingAtt, setSavingAtt] = useState(false);
  const [attMessage, setAttMessage] = useState<string | null>(null);
  const [attError, setAttError] = useState<string | null>(null);

  // Marks State
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number>(0);
  const [examName, setExamName] = useState<string>('Mid-Term 2026');
  const [marksRows, setMarksRows] = useState<
    Array<{
      student_id: number;
      roll_number: string;
      full_name: string;
      marksInput: string;
      max_marks: number;
      updated_at: string | null;
    }>
  >([]);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);
  const [marksMessage, setMarksMessage] = useState<string | null>(null);
  const [marksError, setMarksError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoadingDashboard(true);
    setDashboardError(null);
    try {
      const res = await apiFetch<{ today: string; assignments: TeacherAssignment[] }>(
        '/api/teacher/dashboard',
        {},
        token
      );
      setToday(res.today);
      setAssignments(res.assignments);
      if (res.assignments.length > 0) {
        setAttClassId((prev) => prev || res.assignments[0].class_id);
        setSelectedAssignmentId((prev) => prev || res.assignments[0].assignment_id);
      }
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to load faculty schedule.');
    } finally {
      setLoadingDashboard(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Unique assigned classes for attendance selector
  const assignedClasses = useMemo(() => {
    const map = new Map<number, { class_id: number; grade_name: string; section: string; room_number: string }>();
    for (const a of assignments) {
      if (!map.has(a.class_id)) {
        map.set(a.class_id, {
          class_id: a.class_id,
          grade_name: a.grade_name,
          section: a.section,
          room_number: a.room_number,
        });
      }
    }
    return Array.from(map.values());
  }, [assignments]);

  const loadAttendance = useCallback(async () => {
    if (!attClassId) return;
    setLoadingAtt(true);
    setAttError(null);
    setAttMessage(null);
    try {
      const res = await apiFetch<{ students: AttendanceStudentRow[] }>(
        `/api/teacher/attendance?classId=${attClassId}&date=${encodeURIComponent(attDate)}`,
        {},
        token
      );
      setAttRows(
        res.students.map((s) => ({
          student_id: s.student_id,
          roll_number: s.roll_number,
          full_name: s.full_name,
          status: s.attendance_status ?? 'Present',
          remarks: s.remarks ?? '',
        }))
      );
    } catch (err) {
      setAttError(err instanceof Error ? err.message : 'Unable to load class roster.');
    } finally {
      setLoadingAtt(false);
    }
  }, [attClassId, attDate, token]);

  useEffect(() => {
    if (activeTab === 'attendance' && attClassId) {
      loadAttendance();
    }
  }, [activeTab, attClassId, attDate, loadAttendance]);

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.assignment_id === selectedAssignmentId) ?? null,
    [assignments, selectedAssignmentId]
  );

  const loadMarks = useCallback(async () => {
    if (!selectedAssignment) return;
    setLoadingMarks(true);
    setMarksError(null);
    setMarksMessage(null);
    try {
      const res = await apiFetch<{ rows: MarksEntryRow[] }>(
        `/api/teacher/marks?classId=${selectedAssignment.class_id}&subjectId=${selectedAssignment.subject_id}&examName=${encodeURIComponent(examName)}`,
        {},
        token
      );
      setMarksRows(
        res.rows.map((r) => ({
          student_id: r.student_id,
          roll_number: r.roll_number,
          full_name: r.full_name,
          marksInput: r.marks_obtained !== null ? String(r.marks_obtained) : '',
          max_marks: r.max_marks,
          updated_at: r.updated_at,
        }))
      );
    } catch (err) {
      setMarksError(err instanceof Error ? err.message : 'Unable to load marks grid.');
    } finally {
      setLoadingMarks(false);
    }
  }, [selectedAssignment, examName, token]);

  useEffect(() => {
    if (activeTab === 'marks' && selectedAssignment) {
      loadMarks();
    }
  }, [activeTab, selectedAssignment, examName, loadMarks]);

  async function saveAttendance() {
    if (!attClassId || attRows.length === 0) return;
    setSavingAtt(true);
    setAttError(null);
    setAttMessage(null);
    try {
      const res = await apiFetch<{ savedCount: number }>(
        '/api/teacher/attendance',
        {
          method: 'POST',
          body: JSON.stringify({
            classId: attClassId,
            date: attDate,
            records: attRows.map((r) => ({
              studentId: r.student_id,
              status: r.status,
              remarks: r.remarks,
            })),
          }),
        },
        token
      );
      setAttMessage(`Saved attendance for ${res.savedCount} students on ${attDate}.`);
      loadDashboard();
    } catch (err) {
      setAttError(err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setSavingAtt(false);
    }
  }

  async function saveMarks() {
    if (!selectedAssignment) return;
    setSavingMarks(true);
    setMarksError(null);
    setMarksMessage(null);

    const entries: Array<{ studentId: number; marksObtained: number }> = [];
    for (const row of marksRows) {
      if (row.marksInput.trim() === '') continue;
      const num = Number(row.marksInput);
      if (!Number.isFinite(num) || num < 0 || num > row.max_marks) {
        setMarksError(`Invalid score for ${row.full_name}. Enter a number between 0 and ${row.max_marks}.`);
        setSavingMarks(false);
        return;
      }
      entries.push({ studentId: row.student_id, marksObtained: num });
    }

    if (entries.length === 0) {
      setMarksError('Enter at least one student score before saving.');
      setSavingMarks(false);
      return;
    }

    try {
      const res = await apiFetch<{ savedCount: number }>(
        '/api/teacher/marks',
        {
          method: 'POST',
          body: JSON.stringify({
            classId: selectedAssignment.class_id,
            subjectId: selectedAssignment.subject_id,
            examName,
            entries,
          }),
        },
        token
      );
      setMarksMessage(`Saved marks for ${res.savedCount} students (${examName}).`);
      loadMarks();
    } catch (err) {
      setMarksError(err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setSavingMarks(false);
    }
  }

  const classAverage = useMemo(() => {
    const valid = marksRows
      .map((r) => (r.marksInput.trim() === '' ? null : Number(r.marksInput)))
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (valid.length === 0) return null;
    const sum = valid.reduce((acc, v) => acc + v, 0);
    return (sum / valid.length).toFixed(1);
  }, [marksRows]);

  const navItems: Array<{ id: TeacherTab; label: string; icon: React.ReactNode }> = [
    { id: 'schedule', label: "Today's Schedule", icon: <ClipboardList className="h-4 w-4" /> },
    { id: 'attendance', label: 'Daily Attendance', icon: <CalendarCheck className="h-4 w-4" /> },
    { id: 'marks', label: 'Exam Marks Grid', icon: <TableProperties className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-[#0b1f3a] text-slate-200 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
          <div>
            <p className="font-display text-base font-bold text-white">Sai Vineeth Institution</p>
            <p className="mt-0.5 text-xs text-amber-400">Faculty Portal</p>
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
          <p className="truncate text-xs text-slate-400">
            {user.role === 'admin' ? 'Administrator · Full Access' : user.subject_specialty || 'Faculty Member'}
          </p>
          <div className="mt-4 flex flex-col gap-2">
            {onSwitchToAdminPortal && (
              <button
                type="button"
                onClick={onSwitchToAdminPortal}
                className="flex items-center justify-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Command Portal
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
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-sm text-slate-500">
              <span>Teacher Portal</span>
              <span className="mx-2" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0b1f3a]">
                {navItems.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="text-xs text-slate-500 font-mono tabular-nums hidden sm:block">
            Session Date: {today}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {dashboardError && (
            <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {dashboardError}
            </div>
          )}

          {loadingDashboard ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : assignments.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <h2 className="font-display text-xl font-bold text-[#0b1f3a]">No Classes Assigned Yet</h2>
              <p className="mt-2 text-sm text-slate-600">
                Please contact the Institution Administrator to assign classes and subjects to your faculty profile.
              </p>
            </div>
          ) : (
            <>
              {/* TAB 1: TODAY'S SCHEDULE */}
              {activeTab === 'schedule' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-[#0b1f3a]">
                      Welcome, {user.full_name}
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      {user.role === 'admin'
                        ? 'Admin Full Access: All classes and subjects across School, Intermediate, Degree & DIET wings are unlocked.'
                        : 'Assigned classes and subjects across School, Intermediate, Degree & DIET wings.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {assignments.slice(0, user.role === 'admin' ? 24 : assignments.length).map((a) => (
                      <div
                        key={a.assignment_id}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="font-mono font-semibold text-amber-700">
                              {a.wing} · {a.subject_code}
                            </span>
                            <span>{a.room_number}</span>
                          </div>
                          <h2 className="mt-2 text-lg font-bold text-[#0b1f3a]">
                            {a.grade_name} · {a.section}
                          </h2>
                          <p className="text-sm font-medium text-slate-700">{a.subject_name}</p>
                          <p className="mt-2 text-xs text-slate-500">{a.schedule_slot}</p>
                        </div>

                        <div className="mt-5 border-t border-slate-100 pt-4">
                          <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                            <span>Enrolled Students: {a.student_count}</span>
                            <span>
                              Today Marked: {a.today_marked_count}/{a.student_count}
                            </span>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setAttClassId(a.class_id);
                                setActiveTab('attendance');
                              }}
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0b1f3a] hover:bg-slate-50 whitespace-nowrap"
                            >
                              Mark Attendance
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAssignmentId(a.assignment_id);
                                setActiveTab('marks');
                              }}
                              className="rounded-lg bg-[#0b1f3a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#132d52] whitespace-nowrap"
                            >
                              Enter Marks
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: DAILY ATTENDANCE */}
              {activeTab === 'attendance' && (
                <div className="space-y-5">
                  <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-end">
                    <div className="flex flex-wrap items-end gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Assigned Class</label>
                        <select
                          value={attClassId}
                          onChange={(e) => setAttClassId(Number(e.target.value))}
                          className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                        >
                          {assignedClasses.map((c) => (
                            <option key={c.class_id} value={c.class_id}>
                              {c.grade_name} — Section {c.section}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Attendance Date</label>
                        <input
                          type="date"
                          value={attDate}
                          onChange={(e) => setAttDate(e.target.value)}
                          className="mt-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#0b1f3a] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setAttRows((prev) => prev.map((r) => ({ ...r, status: 'Present' })))
                        }
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Mark All Present
                      </button>
                      <button
                        type="button"
                        onClick={saveAttendance}
                        disabled={savingAtt || attRows.length === 0}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132d52] disabled:opacity-60 whitespace-nowrap"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingAtt ? 'Saving...' : 'Save Register'}
                      </button>
                    </div>
                  </div>

                  {attError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                      {attError}
                    </div>
                  )}
                  {attMessage && (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{attMessage}</span>
                    </div>
                  )}

                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-4 py-3">Roll No.</th>
                            <th className="px-4 py-3">Student Name</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {loadingAtt ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                                Loading roster...
                              </td>
                            </tr>
                          ) : attRows.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                                No active students found in this class.
                              </td>
                            </tr>
                          ) : (
                            attRows.map((row, idx) => (
                              <tr key={row.student_id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                                  {row.roll_number}
                                </td>
                                <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                                  {row.full_name}
                                </td>
                                <td className="px-4 py-2.5">
                                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                                    {(['Present', 'Absent', 'Late'] as const).map((statusOpt) => {
                                      const active = row.status === statusOpt;
                                      const colorClass =
                                        active && statusOpt === 'Present'
                                          ? 'bg-emerald-700 text-white'
                                          : active && statusOpt === 'Absent'
                                            ? 'bg-red-700 text-white'
                                            : active && statusOpt === 'Late'
                                              ? 'bg-amber-600 text-white'
                                              : 'text-slate-600 hover:text-slate-900';
                                      return (
                                        <button
                                          key={statusOpt}
                                          type="button"
                                          onClick={() =>
                                            setAttRows((prev) =>
                                              prev.map((item, i) =>
                                                i === idx ? { ...item, status: statusOpt } : item
                                              )
                                            )
                                          }
                                          className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${colorClass}`}
                                        >
                                          {statusOpt}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </td>
                                <td className="px-4 py-2.5">
                                  <input
                                    type="text"
                                    value={row.remarks}
                                    onChange={(e) =>
                                      setAttRows((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, remarks: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder="Optional note"
                                    className="w-full min-w-[160px] rounded-md border border-slate-200 px-2.5 py-1 text-xs focus:border-[#0b1f3a] focus:outline-none"
                                  />
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: EXAM MARKS SPREADSHEET GRID */}
              {activeTab === 'marks' && (
                <div className="space-y-5">
                  <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-end">
                    <div className="flex flex-wrap items-end gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Assigned Class & Subject
                        </label>
                        <select
                          value={selectedAssignmentId}
                          onChange={(e) => setSelectedAssignmentId(Number(e.target.value))}
                          className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                        >
                          {assignments.map((a) => (
                            <option key={a.assignment_id} value={a.assignment_id}>
                              {a.grade_name} ({a.section}) — {a.subject_name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Examination Term</label>
                        <select
                          value={examName}
                          onChange={(e) => setExamName(e.target.value)}
                          className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                        >
                          {EXAM_OPTIONS.map((ex) => (
                            <option key={ex} value={ex}>
                              {ex}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {classAverage !== null && (
                        <div className="text-right">
                          <p className="text-xs text-slate-500">Class Average</p>
                          <p className="font-mono text-base font-semibold text-[#0b1f3a] tabular-nums">
                            {classAverage} / {selectedAssignment?.max_marks ?? 100}
                          </p>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={saveMarks}
                        disabled={savingMarks || marksRows.length === 0}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#0b1f3a] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#132d52] disabled:opacity-60 whitespace-nowrap"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingMarks ? 'Saving Marks...' : 'Save All Marks'}
                      </button>
                    </div>
                  </div>

                  {marksError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                      {marksError}
                    </div>
                  )}
                  {marksMessage && (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{marksMessage}</span>
                    </div>
                  )}

                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="border-r border-slate-200 px-4 py-3">Roll No.</th>
                            <th className="border-r border-slate-200 px-4 py-3">Student Name</th>
                            <th className="border-r border-slate-200 px-4 py-3 w-40">
                              Marks Obtained (0–{selectedAssignment?.max_marks ?? 100})
                            </th>
                            <th className="border-r border-slate-200 px-4 py-3 w-28 text-right">Percentage</th>
                            <th className="px-4 py-3 w-24 text-center">Grade</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {loadingMarks ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                Loading marks sheet...
                              </td>
                            </tr>
                          ) : (
                            marksRows.map((row, idx) => {
                              const parsed =
                                row.marksInput.trim() === '' ? null : Number(row.marksInput);
                              const validNum =
                                parsed !== null && Number.isFinite(parsed) && parsed >= 0 && parsed <= row.max_marks
                                  ? parsed
                                  : null;
                              const pct =
                                validNum !== null ? `${((validNum / row.max_marks) * 100).toFixed(1)}%` : '—';
                              const grade = previewGrade(validNum, row.max_marks);
                              return (
                                <tr key={row.student_id} className="hover:bg-slate-50/70">
                                  <td className="border-r border-slate-200 px-4 py-2 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                                    {row.roll_number}
                                  </td>
                                  <td className="border-r border-slate-200 px-4 py-2 font-medium text-slate-900 whitespace-nowrap">
                                    {row.full_name}
                                  </td>
                                  <td className="border-r border-slate-200 p-1.5">
                                    <input
                                      type="number"
                                      min={0}
                                      max={row.max_marks}
                                      step="0.5"
                                      value={row.marksInput}
                                      onChange={(e) =>
                                        setMarksRows((prev) =>
                                          prev.map((item, i) =>
                                            i === idx ? { ...item, marksInput: e.target.value } : item
                                          )
                                        )
                                      }
                                      placeholder="—"
                                      className="w-full rounded border border-slate-200 px-3 py-1.5 text-right font-mono text-sm tabular-nums focus:border-[#0b1f3a] focus:outline-none"
                                    />
                                  </td>
                                  <td className="border-r border-slate-200 px-4 py-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                                    {pct}
                                  </td>
                                  <td className="px-4 py-2 text-center font-mono text-xs font-bold text-[#0b1f3a]">
                                    {grade}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
