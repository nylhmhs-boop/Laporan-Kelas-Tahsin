import { apiRequest } from './api';
import {
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  ClassroomActivityRecord,
  ClassroomActivityType,
  EvaluationLevel,
  Gender,
  MonthlyReportRecord,
  PondokSettings,
  Student,
  UserProfile,
  UserRole,
  WeeklyDevelopmentRecord,
} from '../types';

export interface StaffActor {
  uid: string;
  name: string;
}

export async function seedInitialStudents(_actor: StaffActor): Promise<number> {
  const res = await apiRequest<{ created: number }>('/api/students/seed', {
    method: 'POST',
  });
  return res.created;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadStudentPhoto(_studentId: string, file: File): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
  const res = await apiRequest<{ photoUrl: string }>('/api/uploads/student-photo', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
  return res.photoUrl;
}

export async function saveStudent(
  _actor: StaffActor,
  payload: {
    id?: string;
    studentNumber: number;
    name: string;
    gender: Gender;
    photoUrl: string;
    isActive: boolean;
    notes: string;
  }
): Promise<string> {
  if (payload.id) {
    const res = await apiRequest<{ student: Student }>(`/api/students/${encodeURIComponent(payload.id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.student.id;
  }
  const res = await apiRequest<{ student: Student }>('/api/students', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.student.id;
}

export async function toggleStudentActive(student: Student): Promise<void> {
  await apiRequest(`/api/students/${encodeURIComponent(student.id)}/toggle`, {
    method: 'PATCH',
  });
}

export async function deleteStudent(studentId: string): Promise<void> {
  await apiRequest(`/api/students/${encodeURIComponent(studentId)}`, {
    method: 'DELETE',
  });
}

export async function saveAttendanceBatch(
  _actor: StaffActor,
  date: string,
  session: AttendanceSession,
  entries: Array<{
    studentId: string;
    studentName: string;
    status: AttendanceStatus;
    note: string;
    existingRecord?: AttendanceRecord;
  }>
): Promise<number> {
  if (entries.length === 0) return 0;
  const res = await apiRequest<{ savedCount: number }>('/api/attendance/batch', {
    method: 'POST',
    body: JSON.stringify({
      date,
      session,
      entries: entries.map((e) => ({
        studentId: e.studentId,
        status: e.status,
        note: e.note,
      })),
    }),
  });
  return res.savedCount;
}

export async function saveActivityBatch(
  _actor: StaffActor,
  date: string,
  session: AttendanceSession,
  entries: Array<{
    studentId: string;
    studentName: string;
    activity: ClassroomActivityType;
    note: string;
    existingRecord?: ClassroomActivityRecord;
  }>
): Promise<number> {
  if (entries.length === 0) return 0;
  const res = await apiRequest<{ savedCount: number }>('/api/activities/batch', {
    method: 'POST',
    body: JSON.stringify({
      date,
      session,
      entries: entries.map((e) => ({
        studentId: e.studentId,
        activity: e.activity,
        note: e.note,
      })),
    }),
  });
  return res.savedCount;
}

export async function saveWeeklyEvaluation(
  _actor: StaffActor,
  saturdayDate: string,
  student: Student,
  fields: {
    quranReading: string;
    fluency: string;
    makharijulHuruf: string;
    tajwid: string;
    concentration: string;
    discipline: string;
    attitudeAndAdab: string;
    masteredSkills: string;
    needsImprovement: string;
    specialNote: string;
    nextWeekRecommendation: string;
    evaluation: EvaluationLevel;
  },
  _existingRecord?: WeeklyDevelopmentRecord
): Promise<string> {
  const res = await apiRequest<{ id: string }>('/api/weekly', {
    method: 'POST',
    body: JSON.stringify({
      date: saturdayDate,
      studentId: student.id,
      ...fields,
    }),
  });
  return res.id;
}

export async function saveMonthlyReportSnapshot(
  _actor: StaffActor,
  data: Omit<MonthlyReportRecord, 'id' | 'classId' | 'generatedBy' | 'generatedByName' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const res = await apiRequest<{ id: string }>('/api/monthly-reports', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return res.id;
}

export async function savePondokSettings(
  _actor: StaffActor,
  settings: Omit<PondokSettings, 'id' | 'updatedBy' | 'updatedAt'>
): Promise<PondokSettings> {
  const res = await apiRequest<{ settings: PondokSettings }>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  return res.settings;
}

export async function fetchUsers(): Promise<UserProfile[]> {
  const res = await apiRequest<{ users: UserProfile[] }>('/api/users');
  return res.users;
}

export async function createStaffUser(payload: {
  displayName: string;
  password: string;
  role: UserRole;
}): Promise<UserProfile> {
  const res = await apiRequest<{ user: UserProfile }>('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.user;
}

export async function updateMyProfile(displayName: string): Promise<UserProfile> {
  const res = await apiRequest<{ user: UserProfile }>('/api/users/me', {
    method: 'PATCH',
    body: JSON.stringify({ displayName }),
  });
  return res.user;
}

export async function updateStaffUser(
  uid: string,
  payload: { role?: UserRole; isActive?: boolean; newPassword?: string }
): Promise<UserProfile> {
  const res = await apiRequest<{ user: UserProfile }>(`/api/users/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.user;
}

export async function updatePortalPasscodes(payload: {
  admin?: string;
  ustadzah?: string;
  mudir?: string;
}): Promise<{
  ok: boolean;
  updatedRoles: UserRole[];
  portals: Record<UserRole, { configured: boolean; envEnabled: boolean }>;
  token?: string;
}> {
  return apiRequest('/api/auth/portal-passcodes', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
