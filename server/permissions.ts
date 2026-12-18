export type PortalRole = 'admin' | 'teacher';

export function hasAdminAccess(role: PortalRole | undefined | null): boolean {
  return role === 'admin';
}

export function canAccessClassOrSubject(
  role: PortalRole,
  hasExplicitAssignment: boolean
): boolean {
  if (role === 'admin') {
    return true;
  }
  return hasExplicitAssignment;
}

export function validateUserMutation(params: {
  actorId: number;
  targetId: number;
  nextActive?: boolean;
  nextRole?: PortalRole;
  isDelete?: boolean;
}): { allowed: boolean; reason?: string } {
  const { actorId, targetId, nextActive, nextRole, isDelete } = params;
  if (actorId === targetId) {
    if (isDelete) {
      return { allowed: false, reason: 'You cannot delete your own active administrator account.' };
    }
    if (nextActive === false) {
      return { allowed: false, reason: 'You cannot deactivate your own active administrator account.' };
    }
    if (nextRole && nextRole !== 'admin') {
      return { allowed: false, reason: 'You cannot demote your own active administrator account.' };
    }
  }
  return { allowed: true };
}

export function computeFeeStatus(paidFee: number, totalFee: number): 'Paid' | 'Partial' | 'Pending' {
  if (totalFee <= 0 || paidFee >= totalFee) return 'Paid';
  if (paidFee > 0) return 'Partial';
  return 'Pending';
}

export function computeLetterGrade(marksObtained: number, maxMarks: number): string {
  const pct = maxMarks > 0 ? (marksObtained / maxMarks) * 100 : 0;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'F';
}
