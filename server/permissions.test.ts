import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessClassOrSubject,
  computeFeeStatus,
  computeLetterGrade,
  hasAdminAccess,
  validateUserMutation,
} from './permissions';

test('hasAdminAccess grants true only to admin role', () => {
  assert.equal(hasAdminAccess('admin'), true);
  assert.equal(hasAdminAccess('teacher'), false);
  assert.equal(hasAdminAccess(null), false);
});

test('canAccessClassOrSubject grants admins universal access regardless of assignment', () => {
  assert.equal(canAccessClassOrSubject('admin', false), true);
  assert.equal(canAccessClassOrSubject('admin', true), true);
  assert.equal(canAccessClassOrSubject('teacher', true), true);
  assert.equal(canAccessClassOrSubject('teacher', false), false);
});

test('validateUserMutation prevents admin self-lockout while allowing changes to other accounts', () => {
  assert.equal(validateUserMutation({ actorId: 1, targetId: 1, isDelete: true }).allowed, false);
  assert.equal(validateUserMutation({ actorId: 1, targetId: 1, nextActive: false }).allowed, false);
  assert.equal(validateUserMutation({ actorId: 1, targetId: 1, nextRole: 'teacher' }).allowed, false);
  assert.equal(validateUserMutation({ actorId: 1, targetId: 1, nextRole: 'admin' }).allowed, true);
  assert.equal(validateUserMutation({ actorId: 1, targetId: 2, nextRole: 'admin', nextActive: true }).allowed, true);
  assert.equal(validateUserMutation({ actorId: 1, targetId: 2, isDelete: true }).allowed, true);
});

test('computeFeeStatus classifies Paid, Partial, and Pending accurately', () => {
  assert.equal(computeFeeStatus(42000, 42000), 'Paid');
  assert.equal(computeFeeStatus(25000, 42000), 'Partial');
  assert.equal(computeFeeStatus(0, 42000), 'Pending');
});

test('computeLetterGrade maps percentages to institutional letter grades', () => {
  assert.equal(computeLetterGrade(95, 100), 'A+');
  assert.equal(computeLetterGrade(82, 100), 'A');
  assert.equal(computeLetterGrade(72, 100), 'B+');
  assert.equal(computeLetterGrade(62, 100), 'B');
  assert.equal(computeLetterGrade(52, 100), 'C');
  assert.equal(computeLetterGrade(42, 100), 'D');
  assert.equal(computeLetterGrade(30, 100), 'F');
});
