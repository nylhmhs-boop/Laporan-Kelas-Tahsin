// Note: Reference specification tests for Firestore rules (Dirty Dozen).
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated student write', path: 'students/santri-01', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified admin email spoof', path: 'students/santri-01', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Self-assign admin role on create', path: 'users/ustadzah-1', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Role escalation on profile update', path: 'users/ustadzah-1', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Read another user private PII', path: 'users/other/private/info', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field isVerified on attendance', path: 'attendance/2026-12-28_0800_santri-01', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Attendance referencing nonexistent student', path: 'attendance/2026-12-28_0800_ghost', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Spoofed recordedBy UID on attendance', path: 'attendance/2026-12-28_0800_santri-01', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Mutate immutable date/session on attendance update', path: 'attendance/2026-12-28_0800_santri-01', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Invalid activity enum value KABUR', path: 'classroom_activities/2026-12-28_santri-01', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Oversized specialNote > 1000 chars', path: 'weekly_development/2026-12-26_santri-01', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Ustadzah deleting student or updating settings', path: 'settings/pondok', expected: 'PERMISSION_DENIED' },
] as const;
