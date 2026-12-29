
export type UserRole = 'admin' | 'ustadzah' | 'mudir';
export type Gender = 'L' | 'P';

export type AttendanceSession = '08:00' | '10:30' | '14:00';
export type AttendanceStatus = 'TEPAT_WAKTU' | 'TERLAMBAT' | 'ALFA' | 'IZIN' | 'SAKIT';
export type AttendanceDisplayStatus = AttendanceStatus | 'BELUM_DIISI';

export type ClassroomActivityType =
  | 'SUNGGUH_SUNGGUH'
  | 'TIDAK_MENYIMAK'
  | 'TIDUR_DI_KELAS'
  | 'MENGOBROL'
  | 'MELAMUN';
export type ClassroomActivityDisplay = ClassroomActivityType | 'BELUM_DIISI';

export type EvaluationLevel = 'SANGAT_BAIK' | 'BAIK' | 'CUKUP' | 'PERLU_BIMBINGAN';

export type MenuKey =
  | 'dashboard'
  | 'students'
  | 'attendance-0800'
  | 'attendance-1030'
  | 'attendance-1400'
  | 'activities'
  | 'saturday'
  | 'monthly'
  | 'reports'
  | 'settings';

export const CLASS_ID = 'tahsin-utama' as const;

// Validation bounds synchronized with server.ts
export const LIMITS = {
  id: 128,
  displayName: 100,
  email: 200,
  phone: 30,
  studentName: 120,
  photoUrl: 600,
  studentNotes: 500,
  attendanceNote: 300,
  activityNote: 500,
  quranReading: 500,
  weeklyField: 300,
  weeklyLong: 500,
  specialNote: 1000,
  summary: 1500,
  pondokName: 140,
  programName: 140,
  address: 300,
  personName: 120,
  academicYear: 30,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  photoUrl: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Student {
  id: string;
  studentNumber: number;
  name: string;
  gender: Gender;
  photoUrl: string;
  isActive: boolean;
  notes: string;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceRecord {
  id: string;
  classId: typeof CLASS_ID;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  session: AttendanceSession;
  studentId: string;
  studentName: string;
  status: AttendanceStatus;
  note: string;
  recordedBy: string;
  recordedByName: string;
  recordedTimeWib: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClassroomActivityRecord {
  id: string;
  classId: typeof CLASS_ID;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  session?: AttendanceSession; // Optional for legacy records saved before 3-session split (default '08:00')
  studentId: string;
  studentName: string;
  activity: ClassroomActivityType;
  note: string;
  recordedBy: string;
  recordedByName: string;
  recordedTimeWib: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WeeklyDevelopmentRecord {
  id: string;
  classId: typeof CLASS_ID;
  date: string; // YYYY-MM-DD (Saturday)
  month: string; // YYYY-MM
  year: number;
  weekNumber: number;
  studentId: string;
  studentName: string;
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
  recordedBy: string;
  recordedByName: string;
  recordedTimeWib: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MonthlyReportRecord {
  id: string;
  classId: typeof CLASS_ID;
  year: number;
  month: number;
  monthKey: string;
  scopeId: string; // 'ALL' or studentId
  studentName: string;
  totalSessionsFilled: number;
  totalTepatWaktu: number;
  totalTerlambat: number;
  totalAlfa: number;
  totalIzin: number;
  totalSakit: number;
  attendancePct: number;
  totalSungguhSungguh: number;
  totalTidakMenyimak: number;
  totalTidurDiKelas: number;
  totalMengobrol: number;
  totalMelamun: number;
  weeklyCount: number;
  summary: string;
  generatedBy: string;
  generatedByName: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PondokSettings {
  id: string;
  pondokName: string;
  programName: string;
  address: string;
  headmasterName: string;
  defaultUstadzahName: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  updatedBy: string;
  updatedAt?: string;
}

export const DEFAULT_SETTINGS: Omit<PondokSettings, 'updatedBy' | 'updatedAt'> = {
  id: 'pondok',
  pondokName: "PONDOK QUR'AN PARA SAHABAT",
  programName: 'LAPORAN HARIAN KELAS TAHSIN',
  address: "Jl. Para Sahabat No. 1, Indonesia",
  headmasterName: "Kepala Pondok Qur'an Para Sahabat",
  defaultUstadzahName: 'Ustadzah Pengampu Kelas Tahsin',
  academicYear: '2026/2027',
  semester: 'Ganjil',
};

export const INITIAL_STUDENTS: ReadonlyArray<{
  id: string;
  studentNumber: number;
  name: string;
  gender: Gender;
}> = [
  { id: 'santri-01', studentNumber: 1, name: 'AHMAD NAFIZ', gender: 'L' },
  { id: 'santri-02', studentNumber: 2, name: 'AHMAD RAIHAN', gender: 'L' },
  { id: 'santri-03', studentNumber: 3, name: 'AQILAH SALSABILA', gender: 'P' },
  { id: 'santri-04', studentNumber: 4, name: 'BILQIS HUMAIRAH', gender: 'P' },
  { id: 'santri-05', studentNumber: 5, name: 'DISA BORU SIREGAR', gender: 'P' },
  { id: 'santri-06', studentNumber: 6, name: 'ISTI FARAH HUMAIRO', gender: 'P' },
  { id: 'santri-07', studentNumber: 7, name: 'M. HAFIDZ AL FARIZI', gender: 'L' },
  { id: 'santri-08', studentNumber: 8, name: 'MUHAMMAD BAYU PRATAMA', gender: 'L' },
  { id: 'santri-09', studentNumber: 9, name: 'MUHAMMAD KHADAFI', gender: 'L' },
  { id: 'santri-10', studentNumber: 10, name: 'MUHAMMAD RASYID', gender: 'L' },
  { id: 'santri-11', studentNumber: 11, name: 'MUSTOFA AHMAD AL-JAUZIAH', gender: 'L' },
  { id: 'santri-12', studentNumber: 12, name: 'NAILAILATUL SHAKIRA', gender: 'P' },
  { id: 'santri-13', studentNumber: 13, name: 'RO IDAH NABILA MARYAM', gender: 'P' },
  { id: 'santri-14', studentNumber: 14, name: 'SUTAN AL-FATIH', gender: 'L' },
  { id: 'santri-15', studentNumber: 15, name: 'SYAKIRAH ADIBA PUTRI', gender: 'P' },
  { id: 'santri-16', studentNumber: 16, name: 'WALIYAN MURSYID', gender: 'L' },
  { id: 'santri-17', studentNumber: 17, name: 'ZAHWAN NIZAM PERDANA', gender: 'L' },
  { id: 'santri-18', studentNumber: 18, name: 'ZIKRIE MULYA ALCHOIROM', gender: 'L' },
];

export const ATTENDANCE_SESSIONS: AttendanceSession[] = ['08:00', '10:30', '14:00'];

export const SESSION_INFO: Record<
  AttendanceSession,
  { number: number; label: string; clock: string; full: string }
> = {
  '08:00': { number: 1, label: 'Sesi 1', clock: '08.00 WIB', full: 'Sesi 1 · 08.00 WIB' },
  '10:30': { number: 2, label: 'Sesi 2', clock: '10.30 WIB', full: 'Sesi 2 · 10.30 WIB' },
  '14:00': { number: 3, label: 'Sesi 3', clock: '14.00 WIB', full: 'Sesi 3 · 14.00 WIB' },
};

export function getActivitySession(
  record: Pick<ClassroomActivityRecord, 'session'>
): AttendanceSession {
  return record.session ?? '08:00';
}

export const ATTENDANCE_STATUS_META: Record<
  AttendanceDisplayStatus,
  { label: string; short: string; bg: string; text: string; activeBg: string; border: string; chartColor: string }
> = {
  TEPAT_WAKTU: {
    label: 'Tepat Waktu',
    short: 'TW',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    activeBg: 'bg-emerald-700 text-white border-emerald-700',
    border: 'border-emerald-200',
    chartColor: '#047857',
  },
  TERLAMBAT: {
    label: 'Terlambat',
    short: 'TL',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    activeBg: 'bg-amber-600 text-white border-amber-600',
    border: 'border-amber-200',
    chartColor: '#D97706',
  },
  ALFA: {
    label: 'Alfa',
    short: 'A',
    bg: 'bg-red-50',
    text: 'text-red-800',
    activeBg: 'bg-red-600 text-white border-red-600',
    border: 'border-red-200',
    chartColor: '#DC2626',
  },
  IZIN: {
    label: 'Izin',
    short: 'I',
    bg: 'bg-blue-50',
    text: 'text-blue-800',
    activeBg: 'bg-blue-600 text-white border-blue-600',
    border: 'border-blue-200',
    chartColor: '#2563EB',
  },
  SAKIT: {
    label: 'Sakit',
    short: 'S',
    bg: 'bg-purple-50',
    text: 'text-purple-800',
    activeBg: 'bg-purple-600 text-white border-purple-600',
    border: 'border-purple-200',
    chartColor: '#7C3AED',
  },
  BELUM_DIISI: {
    label: 'Belum Diisi',
    short: '-',
    bg: 'bg-stone-100',
    text: 'text-stone-600',
    activeBg: 'bg-stone-600 text-white border-stone-600',
    border: 'border-stone-200',
    chartColor: '#9CA3AF',
  },
};

export const ACTIVITY_OPTIONS: ClassroomActivityType[] = [
  'SUNGGUH_SUNGGUH',
  'TIDAK_MENYIMAK',
  'TIDUR_DI_KELAS',
  'MENGOBROL',
  'MELAMUN',
];

export const ACTIVITY_META: Record<
  ClassroomActivityDisplay,
  { label: string; bg: string; text: string; activeBg: string; border: string; chartColor: string }
> = {
  SUNGGUH_SUNGGUH: {
    label: 'Sungguh-sungguh',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    activeBg: 'bg-emerald-700 text-white border-emerald-700',
    border: 'border-emerald-200',
    chartColor: '#047857',
  },
  TIDAK_MENYIMAK: {
    label: 'Tidak Menyimak',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    activeBg: 'bg-amber-600 text-white border-amber-600',
    border: 'border-amber-200',
    chartColor: '#D97706',
  },
  TIDUR_DI_KELAS: {
    label: 'Tidur di Kelas',
    bg: 'bg-pink-50',
    text: 'text-pink-800',
    activeBg: 'bg-pink-600 text-white border-pink-600',
    border: 'border-pink-200',
    chartColor: '#DB2777',
  },
  MENGOBROL: {
    label: 'Mengobrol',
    bg: 'bg-orange-50',
    text: 'text-orange-800',
    activeBg: 'bg-orange-600 text-white border-orange-600',
    border: 'border-orange-200',
    chartColor: '#EA580C',
  },
  MELAMUN: {
    label: 'Melamun',
    bg: 'bg-purple-50',
    text: 'text-purple-800',
    activeBg: 'bg-purple-600 text-white border-purple-600',
    border: 'border-purple-200',
    chartColor: '#7C3AED',
  },
  BELUM_DIISI: {
    label: 'Belum Diisi',
    bg: 'bg-stone-100',
    text: 'text-stone-600',
    activeBg: 'bg-stone-600 text-white border-stone-600',
    border: 'border-stone-200',
    chartColor: '#9CA3AF',
  },
};

export const EVALUATION_META: Record<
  EvaluationLevel,
  { label: string; text: string; bg: string; border: string; score: number; chartColor: string }
> = {
  SANGAT_BAIK: {
    label: 'Sangat Baik',
    text: 'text-emerald-800',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    score: 4,
    chartColor: '#047857',
  },
  BAIK: {
    label: 'Baik',
    text: 'text-blue-800',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    score: 3,
    chartColor: '#1D4ED8',
  },
  CUKUP: {
    label: 'Cukup',
    text: 'text-amber-800',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    score: 2,
    chartColor: '#B45309',
  },
  PERLU_BIMBINGAN: {
    label: 'Perlu Bimbingan',
    text: 'text-red-800',
    bg: 'bg-red-50',
    border: 'border-red-200',
    score: 1,
    chartColor: '#B91C1C',
  },
};

export const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
] as const;

export function buildAttendanceId(date: string, session: AttendanceSession, studentId: string): string {
  return `${date}_${session.replace(':', '')}_${studentId}`;
}

export function buildActivityId(date: string, session: AttendanceSession, studentId: string): string {
  return `${date}_${session.replace(':', '')}_${studentId}`;
}

export function buildWeeklyId(saturdayDate: string, studentId: string): string {
  return `${saturdayDate}_${studentId}`;
}

export function buildMonthlyReportId(monthKey: string, scopeId: string): string {
  return `${monthKey}_${scopeId}`;
}

export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/api/uploads/')) {
    return trimmed.slice(0, LIMITS.photoUrl);
  }
  return '';
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
