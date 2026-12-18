import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CheckCircle2, Save, TableProperties } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AttendanceStudentRow, ClassItem, MarksEntryRow, SubjectItem } from '../types';

interface AdminAcademicsWorkspaceProps {
  token: string;
  classes: ClassItem[];
  subjects: SubjectItem[];
  onDataUpdated: () => void;
}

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

export const AdminAcademicsWorkspace: React.FC<AdminAcademicsWorkspaceProps> = ({
  token,
  classes,
  subjects,
  onDataUpdated,
}) => {
  const [subTab, setSubTab] = useState<'attendance' | 'marks'>('attendance');

  // Attendance State
  const [attClassId, setAttClassId] = useState<number>(() => classes[0]?.id ?? 0);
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
  const [marksClassId, setMarksClassId] = useState<number>(() => classes[0]?.id ?? 0);
  const [marksSubjectId, setMarksSubjectId] = useState<number>(() => subjects[0]?.id ?? 0);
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

  useEffect(() => {
    if (classes.length > 0) {
      setAttClassId((prev) => (prev && classes.some((c) => c.id === prev) ? prev : classes[0].id));
      setMarksClassId((prev) => (prev && classes.some((c) => c.id === prev) ? prev : classes[0].id));
    }
  }, [classes]);

  useEffect(() => {
    if (subjects.length > 0) {
      setMarksSubjectId((prev) => (prev && subjects.some((s) => s.id === prev) ? prev : subjects[0].id));
    }
  }, [subjects]);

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
    if (subTab === 'attendance' && attClassId) {
      loadAttendance();
    }
  }, [subTab, attClassId, attDate, loadAttendance]);

  const loadMarks = useCallback(async () => {
    if (!marksClassId || !marksSubjectId) return;
    setLoadingMarks(true);
    setMarksError(null);
    setMarksMessage(null);
    try {
      const res = await apiFetch<{ rows: MarksEntryRow[] }>(
        `/api/teacher/marks?classId=${marksClassId}&subjectId=${marksSubjectId}&examName=${encodeURIComponent(examName)}`,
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
  }, [marksClassId, marksSubjectId, examName, token]);

  useEffect(() => {
    if (subTab === 'marks' && marksClassId && marksSubjectId) {
      loadMarks();
    }
  }, [subTab, marksClassId, marksSubjectId, examName, loadMarks]);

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
      setAttMessage(`Saved attendance for ${res.savedCount} student(s) on ${attDate}.`);
      onDataUpdated();
    } catch (err) {
      setAttError(err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setSavingAtt(false);
    }
  }

  async function saveMarks() {
    if (!marksClassId || !marksSubjectId) return;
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
            classId: marksClassId,
            subjectId: marksSubjectId,
            examName,
            entries,
          }),
        },
        token
      );
      setMarksMessage(`Saved marks for ${res.savedCount} student(s) (${examName}).`);
      loadMarks();
    } catch (err) {
      setMarksError(err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setSavingMarks(false);
    }
  }

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === marksSubjectId) ?? null,
    [subjects, marksSubjectId]
  );

  const classAverage = useMemo(() => {
    const valid = marksRows
      .map((r) => (r.marksInput.trim() === '' ? null : Number(r.marksInput)))
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (valid.length === 0) return null;
    const sum = valid.reduce((acc, v) => acc + v, 0);
    return (sum / valid.length).toFixed(1);
  }, [marksRows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0b1f3a]">
            Full-Access Attendance & Exam Marks Control
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Super-Admin privilege: mark or override daily attendance and enter term exam marks across every cohort and subject.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'attendance' ? 'bg-[#0b1f3a] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            Daily Attendance Register
          </button>
          <button
            type="button"
            onClick={() => setSubTab('marks')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'marks' ? 'bg-[#0b1f3a] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TableProperties className="h-3.5 w-3.5" />
            Exam Marks Grid
          </button>
        </div>
      </div>

      {subTab === 'attendance' ? (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-end">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label htmlFor="admin-att-class" className="block text-xs font-semibold text-slate-700">
                  Cohort / Program
                </label>
                <select
                  id="admin-att-class"
                  value={attClassId}
                  onChange={(e) => setAttClassId(Number(e.target.value))}
                  className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.wing}: {c.grade_name} — {c.section}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-att-date" className="block text-xs font-semibold text-slate-700">
                  Attendance Date
                </label>
                <input
                  id="admin-att-date"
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
                onClick={() => setAttRows((prev) => prev.map((r) => ({ ...r, status: 'Present' })))}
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
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{attError}</div>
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
                        Loading cohort roster...
                      </td>
                    </tr>
                  ) : attRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                        No active students found in this cohort.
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
                                  aria-label={`Mark ${row.full_name} ${statusOpt}`}
                                  onClick={() =>
                                    setAttRows((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, status: statusOpt } : item))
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
                            aria-label={`Attendance remark for ${row.full_name}`}
                            value={row.remarks}
                            onChange={(e) =>
                              setAttRows((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, remarks: e.target.value } : item))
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
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-end">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label htmlFor="admin-marks-class" className="block text-xs font-semibold text-slate-700">
                  Cohort / Program
                </label>
                <select
                  id="admin-marks-class"
                  value={marksClassId}
                  onChange={(e) => setMarksClassId(Number(e.target.value))}
                  className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.wing}: {c.grade_name} ({c.section})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-marks-subject" className="block text-xs font-semibold text-slate-700">
                  Subject
                </label>
                <select
                  id="admin-marks-subject"
                  value={marksSubjectId}
                  onChange={(e) => setMarksSubjectId(Number(e.target.value))}
                  className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-marks-exam" className="block text-xs font-semibold text-slate-700">
                  Examination Term
                </label>
                <select
                  id="admin-marks-exam"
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
                  <p className="text-xs text-slate-500">Cohort Average</p>
                  <p className="font-mono text-base font-semibold text-[#0b1f3a] tabular-nums">
                    {classAverage} / {selectedSubject?.max_marks ?? 100}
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
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{marksError}</div>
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
                    <th className="border-r border-slate-200 px-4 py-3 w-44">
                      Marks Obtained (0–{selectedSubject?.max_marks ?? 100})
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
                  ) : marksRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No active students found in this cohort.
                      </td>
                    </tr>
                  ) : (
                    marksRows.map((row, idx) => {
                      const parsed = row.marksInput.trim() === '' ? null : Number(row.marksInput);
                      const validNum =
                        parsed !== null && Number.isFinite(parsed) && parsed >= 0 && parsed <= row.max_marks
                          ? parsed
                          : null;
                      const pct = validNum !== null ? `${((validNum / row.max_marks) * 100).toFixed(1)}%` : '—';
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
                              aria-label={`Marks for ${row.full_name}`}
                              min={0}
                              max={row.max_marks}
                              step="0.5"
                              value={row.marksInput}
                              onChange={(e) =>
                                setMarksRows((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, marksInput: e.target.value } : item))
                                )
                              }
                              placeholder="—"
                              className="w-full rounded border border-slate-200 px-3 py-1.5 text-right font-mono text-sm tabular-nums focus:border-[#0b1f3a] focus:outline-none"
                            />
                          </td>
                          <td className="border-r border-slate-200 px-4 py-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                            {pct}
                          </td>
                          <td className="px-4 py-2 text-center font-mono text-xs font-bold text-[#0b1f3a]">{grade}</td>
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
    </div>
  );
};
