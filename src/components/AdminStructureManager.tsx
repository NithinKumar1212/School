import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AcademicWing, ClassItem, SubjectItem } from '../types';

interface AdminStructureManagerProps {
  token: string;
  classes: ClassItem[];
  subjects: SubjectItem[];
  onNotify: (msg: string) => void;
  onFail: (err: unknown) => void;
  onReload: () => void;
}

export const AdminStructureManager: React.FC<AdminStructureManagerProps> = ({
  token,
  classes,
  subjects,
  onNotify,
  onFail,
  onReload,
}) => {
  // New Cohort Form
  const [gradeName, setGradeName] = useState('');
  const [section, setSection] = useState('A');
  const [wing, setWing] = useState<AcademicWing>('School');
  const [roomNumber, setRoomNumber] = useState('');
  const [tuitionFee, setTuitionFee] = useState('32000');
  const [labFee, setLabFee] = useState('5000');
  const [sportsFee, setSportsFee] = useState('3000');

  // Edit Cohort
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null);

  // New Subject Form
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subMaxMarks, setSubMaxMarks] = useState('100');

  // Edit Subject
  const [editingSubject, setEditingSubject] = useState<SubjectItem | null>(null);

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/classes',
        {
          method: 'POST',
          body: JSON.stringify({
            gradeName,
            section,
            wing,
            roomNumber,
            tuitionFee: Number(tuitionFee) || 0,
            labLibraryFee: Number(labFee) || 0,
            sportsActivityFee: Number(sportsFee) || 0,
          }),
        },
        token
      );
      setGradeName('');
      setRoomNumber('');
      onNotify(`Created cohort ${gradeName} (${section}).`);
      onReload();
    } catch (err) {
      onFail(err);
    }
  }

  async function handleUpdateClass(e: React.FormEvent) {
    e.preventDefault();
    if (!editingClass) return;
    try {
      await apiFetch(
        `/api/admin/classes/${editingClass.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            gradeName: editingClass.grade_name,
            section: editingClass.section,
            wing: editingClass.wing,
            roomNumber: editingClass.room_number,
          }),
        },
        token
      );
      setEditingClass(null);
      onNotify('Cohort details updated.');
      onReload();
    } catch (err) {
      onFail(err);
    }
  }

  async function handleDeleteClass(c: ClassItem) {
    try {
      await apiFetch(`/api/admin/classes/${c.id}`, { method: 'DELETE' }, token);
      onNotify(`Removed cohort ${c.grade_name} (${c.section}).`);
      onReload();
    } catch (err) {
      onFail(err);
    }
  }

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/subjects',
        {
          method: 'POST',
          body: JSON.stringify({
            code: subCode,
            name: subName,
            maxMarks: Number(subMaxMarks) || 100,
          }),
        },
        token
      );
      setSubCode('');
      setSubName('');
      setSubMaxMarks('100');
      onNotify(`Subject ${subCode.toUpperCase()} added.`);
      onReload();
    } catch (err) {
      onFail(err);
    }
  }

  async function handleUpdateSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSubject) return;
    try {
      await apiFetch(
        `/api/admin/subjects/${editingSubject.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            code: editingSubject.code,
            name: editingSubject.name,
            maxMarks: editingSubject.max_marks,
          }),
        },
        token
      );
      setEditingSubject(null);
      onNotify('Subject updated.');
      onReload();
    } catch (err) {
      onFail(err);
    }
  }

  async function handleDeleteSubject(s: SubjectItem) {
    try {
      await apiFetch(`/api/admin/subjects/${s.id}`, { method: 'DELETE' }, token);
      onNotify(`Removed subject ${s.name}.`);
      onReload();
    } catch (err) {
      onFail(err);
    }
  }

  return (
    <div className="space-y-8">
      {/* Cohorts / Programs Management */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateClass}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
        >
          <h2 className="font-semibold text-[#0b1f3a]">Add Program / Cohort</h2>
          <div>
            <label htmlFor="new-class-grade" className="block text-xs font-semibold text-slate-700">
              Grade / Program Name *
            </label>
            <input
              id="new-class-grade"
              type="text"
              required
              value={gradeName}
              onChange={(e) => setGradeName(e.target.value)}
              placeholder="e.g., Grade 10 or B.Sc. Data Science"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-class-section" className="block text-xs font-semibold text-slate-700">
                Section / Batch *
              </label>
              <input
                id="new-class-section"
                type="text"
                required
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="new-class-wing" className="block text-xs font-semibold text-slate-700">
                Academic Wing
              </label>
              <select
                id="new-class-wing"
                value={wing}
                onChange={(e) => setWing(e.target.value as AcademicWing)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="School">School</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Degree">Degree</option>
                <option value="DIET">DIET</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="new-class-room" className="block text-xs font-semibold text-slate-700">
              Room / Block
            </label>
            <input
              id="new-class-room"
              type="text"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="Block C · 304"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="new-class-tuition" className="block text-[11px] font-semibold text-slate-700">
                Tuition
              </label>
              <input
                id="new-class-tuition"
                type="number"
                min={0}
                value={tuitionFee}
                onChange={(e) => setTuitionFee(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="new-class-lab" className="block text-[11px] font-semibold text-slate-700">
                Lab/Lib
              </label>
              <input
                id="new-class-lab"
                type="number"
                min={0}
                value={labFee}
                onChange={(e) => setLabFee(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="new-class-sports" className="block text-[11px] font-semibold text-slate-700">
                Sports
              </label>
              <input
                id="new-class-sports"
                type="number"
                min={0}
                value={sportsFee}
                onChange={(e) => setSportsFee(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0b1f3a] py-2.5 text-xs font-semibold text-white hover:bg-[#132d52]"
          >
            <Plus className="h-4 w-4" />
            Add Cohort
          </button>
        </form>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
            <h2 className="font-semibold text-[#0b1f3a]">All Academic Cohorts ({classes.length})</h2>
            <span className="text-xs text-slate-500">Create, edit, or remove cohorts</span>
          </div>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Cohort</th>
                  <th className="px-4 py-3">Wing</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3 text-right">Students</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {classes.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {c.grade_name} · {c.section}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{c.wing}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{c.room_number || '—'}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{c.student_count}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit cohort ${c.grade_name} ${c.section}`}
                          onClick={() => setEditingClass(c)}
                          className="rounded border border-slate-200 p-1 text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete cohort ${c.grade_name} ${c.section}`}
                          onClick={() => handleDeleteClass(c)}
                          className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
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

      {/* Subjects Management */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateSubject}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
        >
          <h2 className="font-semibold text-[#0b1f3a]">Add Curriculum Subject</h2>
          <div>
            <label htmlFor="new-sub-code" className="block text-xs font-semibold text-slate-700">
              Subject Code *
            </label>
            <input
              id="new-sub-code"
              type="text"
              required
              value={subCode}
              onChange={(e) => setSubCode(e.target.value)}
              placeholder="e.g., STAT"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
            />
          </div>
          <div>
            <label htmlFor="new-sub-name" className="block text-xs font-semibold text-slate-700">
              Subject Title *
            </label>
            <input
              id="new-sub-name"
              type="text"
              required
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="e.g., Statistics & Data Analysis"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="new-sub-max" className="block text-xs font-semibold text-slate-700">
              Maximum Marks
            </label>
            <input
              id="new-sub-max"
              type="number"
              min={10}
              max={500}
              value={subMaxMarks}
              onChange={(e) => setSubMaxMarks(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0b1f3a] py-2.5 text-xs font-semibold text-white hover:bg-[#132d52]"
          >
            <Plus className="h-4 w-4" />
            Add Subject
          </button>
        </form>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
            <h2 className="font-semibold text-[#0b1f3a]">Curriculum Subjects ({subjects.length})</h2>
            <span className="text-xs text-slate-500">Used across marks entry & transcripts</span>
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Subject Name</th>
                  <th className="px-4 py-3 text-right">Max Marks</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {subjects.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0b1f3a]">{sub.code}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{sub.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{sub.max_marks}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit subject ${sub.name}`}
                          onClick={() => setEditingSubject(sub)}
                          className="rounded border border-slate-200 p-1 text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete subject ${sub.name}`}
                          onClick={() => handleDeleteSubject(sub)}
                          className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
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

      {/* Edit Cohort Modal */}
      {editingClass && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setEditingClass(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-bold text-[#0b1f3a]">Edit Cohort</h3>
              <button type="button" onClick={() => setEditingClass(null)} className="rounded p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateClass} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Grade / Program Name</label>
                <input
                  type="text"
                  required
                  value={editingClass.grade_name}
                  onChange={(e) => setEditingClass({ ...editingClass, grade_name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Section</label>
                  <input
                    type="text"
                    required
                    value={editingClass.section}
                    onChange={(e) => setEditingClass({ ...editingClass, section: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Wing</label>
                  <select
                    value={editingClass.wing}
                    onChange={(e) => setEditingClass({ ...editingClass, wing: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="School">School</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Degree">Degree</option>
                    <option value="DIET">DIET</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Room Number</label>
                <input
                  type="text"
                  value={editingClass.room_number}
                  onChange={(e) => setEditingClass({ ...editingClass, room_number: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingClass(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white">
                  Save Cohort
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Subject Modal */}
      {editingSubject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setEditingSubject(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-bold text-[#0b1f3a]">Edit Subject</h3>
              <button type="button" onClick={() => setEditingSubject(null)} className="rounded p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateSubject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Code</label>
                <input
                  type="text"
                  required
                  value={editingSubject.code}
                  onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Subject Name</label>
                <input
                  type="text"
                  required
                  value={editingSubject.name}
                  onChange={(e) => setEditingSubject({ ...editingSubject, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Max Marks</label>
                <input
                  type="number"
                  min={10}
                  max={500}
                  required
                  value={editingSubject.max_marks}
                  onChange={(e) => setEditingSubject({ ...editingSubject, max_marks: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSubject(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white">
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
