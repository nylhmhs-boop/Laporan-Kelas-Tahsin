# Security Specification — Sistem Laporan Harian Kelas Tahsin

## 1. Data Invariants
1. Every write requires an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`).
2. `users/{uid}` stores no PII (`email`/`phone`). PII is isolated in `users/{uid}/private/info` readable only by the owner or an admin.
3. Users cannot self-assign `role: "admin"` unless their verified token email matches the bootstrapped admin (`nylhmhs@gmail.com`) or they are already an admin.
4. `students` mutations (create/update/delete) are restricted to `isAdmin()`. Active ustadzah can list active students (`resource.data.isActive == true`).
5. `attendance`, `classroom_activities`, `weekly_development`, and `monthly_reports` require `classId == "tahsin-utama"`, valid deterministic IDs, matching `recordedBy == request.auth.uid`, valid enum values, bounded string lengths, and server timestamp (`request.time`) integrity.
6. Every attendance and activity creation verifies the referenced `students/{studentId}` document exists.
7. Immutable keys (`id`, `date`, `month`, `session`, `studentId`, `classId`, `createdAt`, `createdBy`) cannot be mutated after creation.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/students/santri-01`.
2. Unverified admin email spoof (`email: "nylhmhs@gmail.com"`, `email_verified: false`) attempting `/students/santri-01` create.
3. Normal ustadzah self-registering with `role: "admin"` in `/users/{uid}`.
4. Normal ustadzah updating own `role` field to `"admin"` in `/users/{uid}`.
5. Ustadzah reading another user's `/users/{otherUid}/private/info` PII document.
6. Creating `/attendance/bad_doc` with shadow field `isVerified: true`.
7. Creating `/attendance/2026-12-28_0800_nonexistent` referencing a missing studentId.
8. Creating `/attendance/2026-12-28_0800_santri-01` with spoofed `recordedBy: "other-uid"`.
9. Updating `/attendance/2026-12-28_0800_santri-01` to mutate `date` or `session`.
10. Creating `/classroom_activities/2026-12-28_santri-01` with invalid enum `activity: "KABUR"`.
11. Creating `/weekly_development/2026-12-26_santri-01` with 2000-char `specialNote` (exceeds maxLength 1000).
12. Ustadzah attempting to delete `/students/santri-01` or edit `/settings/pondok`.
