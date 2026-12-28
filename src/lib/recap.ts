import {
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  ClassroomActivityRecord,
  EVALUATION_META,
  Student,
  WeeklyDevelopmentRecord,
} from '../types';

export interface StatusCounts {
  TEPAT_WAKTU: number;
  TERLAMBAT: number;
  ALFA: number;
  IZIN: number;
  SAKIT: number;
  totalFilled: number;
  attendancePct: number; // (TEPAT_WAKTU + TERLAMBAT) / totalFilled * 100
}

export interface ActivityCounts {
  SUNGGUH_SUNGGUH: number;
  TIDAK_MENYIMAK: number;
  TIDUR_DI_KELAS: number;
  MENGOBROL: number;
  MELAMUN: number;
  totalFilled: number;
}

export interface StudentMonthlyRecap {
  student: Student;
  sessions: Record<AttendanceSession, StatusCounts>;
  overall: StatusCounts;
  activities: ActivityCounts;
  weeklyRecords: WeeklyDevelopmentRecord[];
  latestEvaluation: WeeklyDevelopmentRecord | null;
  conclusion: {
    disciplineText: string;
    activityText: string;
    readingText: string;
    strengthText: string;
    improvementText: string;
    combinedSummary: string;
  };
}

export function emptyStatusCounts(): StatusCounts {
  return {
    TEPAT_WAKTU: 0,
    TERLAMBAT: 0,
    ALFA: 0,
    IZIN: 0,
    SAKIT: 0,
    totalFilled: 0,
    attendancePct: 0,
  };
}

export function computeStatusCounts(records: AttendanceRecord[]): StatusCounts {
  const counts = emptyStatusCounts();
  for (const r of records) {
    if (r.status in counts) {
      counts[r.status as AttendanceStatus] += 1;
      counts.totalFilled += 1;
    }
  }
  const present = counts.TEPAT_WAKTU + counts.TERLAMBAT;
  counts.attendancePct = counts.totalFilled > 0 ? Math.round((present / counts.totalFilled) * 1000) / 10 : 0;
  return counts;
}

export function computeActivityCounts(records: ClassroomActivityRecord[]): ActivityCounts {
  const counts: ActivityCounts = {
    SUNGGUH_SUNGGUH: 0,
    TIDAK_MENYIMAK: 0,
    TIDUR_DI_KELAS: 0,
    MENGOBROL: 0,
    MELAMUN: 0,
    totalFilled: 0,
  };
  for (const r of records) {
    if (
      r.activity === 'SUNGGUH_SUNGGUH' ||
      r.activity === 'TIDAK_MENYIMAK' ||
      r.activity === 'TIDUR_DI_KELAS' ||
      r.activity === 'MENGOBROL' ||
      r.activity === 'MELAMUN'
    ) {
      counts[r.activity] += 1;
      counts.totalFilled += 1;
    }
  }
  return counts;
}

export function buildStudentMonthlyRecap(
  student: Student,
  monthAttendance: AttendanceRecord[],
  monthActivities: ClassroomActivityRecord[],
  monthWeekly: WeeklyDevelopmentRecord[]
): StudentMonthlyRecap {
  const studentAtt = monthAttendance.filter((r) => r.studentId === student.id);
  const studentAct = monthActivities.filter((r) => r.studentId === student.id);
  const studentWk = monthWeekly
    .filter((r) => r.studentId === student.id)
    .sort((a, b) => a.date.localeCompare(b.date));

  const sessions: Record<AttendanceSession, StatusCounts> = {
    '08:00': computeStatusCounts(studentAtt.filter((r) => r.session === '08:00')),
    '10:30': computeStatusCounts(studentAtt.filter((r) => r.session === '10:30')),
    '14:00': computeStatusCounts(studentAtt.filter((r) => r.session === '14:00')),
  };

  const overall = computeStatusCounts(studentAtt);
  const activities = computeActivityCounts(studentAct);
  const latestEvaluation = studentWk.length > 0 ? studentWk[studentWk.length - 1] : null;

  // Automatic Indonesian conclusion strictly grounded in real records
  let disciplineText = 'Belum ada sesi absensi yang tercatat pada bulan ini.';
  if (overall.totalFilled > 0) {
    const pct = overall.attendancePct;
    const tone =
      pct >= 95
        ? 'sangat disiplin'
        : pct >= 85
        ? 'baik dan konsisten'
        : pct >= 70
        ? 'cukup baik, namun perlu menjaga ketepatan waktu'
        : 'memerlukan pendampingan kedisiplinan lebih intensif';
    disciplineText = `Tingkat kehadiran ${pct}% dari ${overall.totalFilled} sesi yang diisi (${overall.TEPAT_WAKTU} tepat waktu, ${overall.TERLAMBAT} terlambat, ${overall.IZIN} izin, ${overall.SAKIT} sakit, ${overall.ALFA} alfa). Secara umum ${tone}.`;
  }

  let activityText = 'Belum ada catatan aktivitas kelas pada bulan ini.';
  if (activities.totalFilled > 0) {
    const focusPct = Math.round((activities.SUNGGUH_SUNGGUH / activities.totalFilled) * 100);
    activityText = `Dari ${activities.totalFilled} hari tercatat: ${activities.SUNGGUH_SUNGGUH}x sungguh-sungguh (${focusPct}%), ${activities.TIDAK_MENYIMAK}x tidak menyimak, ${activities.TIDUR_DI_KELAS}x tidur di kelas, ${activities.MENGOBROL}x mengobrol, dan ${activities.MELAMUN}x melamun.`;
  }

  let readingText = 'Belum ada evaluasi mingguan hari Sabtu pada bulan ini.';
  if (latestEvaluation) {
    const evalLabel = EVALUATION_META[latestEvaluation.evaluation].label;
    readingText = `${studentWk.length} pekan evaluasi tercatat. Capaian terakhir bernilai "${evalLabel}"${
      latestEvaluation.quranReading ? ` dengan perkembangan bacaan: ${latestEvaluation.quranReading}` : ''
    }.`;
  }

  const strengthParts: string[] = [];
  if (overall.totalFilled > 0 && overall.attendancePct >= 90) {
    strengthParts.push('kehadiran sangat baik');
  }
  const distractedCount =
    activities.TIDAK_MENYIMAK +
    activities.TIDUR_DI_KELAS +
    activities.MENGOBROL +
    activities.MELAMUN;
  if (activities.totalFilled > 0 && activities.SUNGGUH_SUNGGUH >= distractedCount) {
    strengthParts.push('bersungguh-sungguh saat pembelajaran');
  }
  if (latestEvaluation?.masteredSkills) {
    strengthParts.push(latestEvaluation.masteredSkills);
  }
  const strengthText =
    strengthParts.length > 0
      ? `Hal positif menonjol: ${strengthParts.join('; ')}.`
      : 'Terus tingkatkan konsistensi kehadiran dan semangat belajar Al-Qur’an.';

  const improveParts: string[] = [];
  if (overall.ALFA > 0) improveParts.push(`mengurangi ketidakhadiran tanpa keterangan (${overall.ALFA}x alfa)`);
  if (overall.TERLAMBAT > 0) improveParts.push(`memperbaiki ketepatan waktu hadir (${overall.TERLAMBAT}x terlambat)`);
  if (activities.TIDAK_MENYIMAK > 0) improveParts.push(`meningkatkan perhatian agar lebih menyimak (${activities.TIDAK_MENYIMAK}x)`);
  if (activities.TIDUR_DI_KELAS > 0) improveParts.push(`menjaga kebugaran agar tidak tidur di kelas (${activities.TIDUR_DI_KELAS}x)`);
  if (activities.MENGOBROL > 0) improveParts.push(`mengurangi mengobrol saat halaqah (${activities.MENGOBROL}x)`);
  if (activities.MELAMUN > 0) improveParts.push(`menjaga fokus agar tidak melamun (${activities.MELAMUN}x)`);
  if (latestEvaluation?.needsImprovement) improveParts.push(latestEvaluation.needsImprovement);

  const improvementText =
    improveParts.length > 0
      ? `Hal yang perlu ditingkatkan: ${improveParts.join('; ')}.`
      : 'Pertahankan capaian baik yang sudah diraih dan lanjutkan murajaah rutin.';

  const combinedSummary = `${disciplineText} ${activityText} ${readingText} ${strengthText} ${improvementText}`.slice(
    0,
    1480
  );

  return {
    student,
    sessions,
    overall,
    activities,
    weeklyRecords: studentWk,
    latestEvaluation,
    conclusion: {
      disciplineText,
      activityText,
      readingText,
      strengthText,
      improvementText,
      combinedSummary,
    },
  };
}
