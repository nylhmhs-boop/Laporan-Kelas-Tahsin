import { formatIndonesianDate } from './wib';
import {
  ACTIVITY_META,
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  ClassroomActivityRecord,
  ClassroomActivityType,
  EVALUATION_META,
  EvaluationLevel,
  SESSION_INFO,
  Student,
  WeeklyDevelopmentRecord,
  getActivitySession,
} from '../types';

export interface WhatsAppReportOptions {
  dateKey: string;
  session: AttendanceSession;
  students: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  pondokName?: string;
  ustadzahName?: string;
  includeAttendance?: boolean;
  includeActivities?: boolean;
  includeStudentDetails?: boolean;
  customNote?: string;
}

const DIVIDER = '━━━━━━━━━━━━━━━━━━━━';
const SUB_DIVIDER = '────────────────────';

function toTitleCaseName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      if (word.includes('-')) {
        return word
          .split('-')
          .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
          .join('-');
      }
      return word[0].toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function formatPctId(num: number, den: number): string {
  if (den <= 0) return '0%';
  const pct = Math.round((num / den) * 1000) / 10;
  return `${String(pct).replace('.', ',')}%`;
}

export function buildWhatsAppDailyReport(opts: WhatsAppReportOptions): string {
  const {
    dateKey,
    session,
    students,
    attendance,
    activities,
    pondokName = "Pondok Qur'an Para Sahabat",
    ustadzahName = '',
    includeAttendance = true,
    includeActivities = true,
    includeStudentDetails = true,
    customNote = '',
  } = opts;

  const lines: string[] = [];
  const dateLabel = formatIndonesianDate(dateKey, true);
  const sessionInfo = SESSION_INFO[session];

  lines.push("Assalamu'alaikum Wr. Wb.");
  lines.push('');
  lines.push('*LAPORAN KELAS TAHSIN*');
  lines.push(`*${pondokName.toUpperCase()}*`);
  lines.push(DIVIDER);
  lines.push(`Hari/Tgl : ${dateLabel}`);
  lines.push(`Sesi     : ${sessionInfo.label} (${sessionInfo.clock})`);
  lines.push(`Santri   : ${students.length} Santri`);
  lines.push(DIVIDER);

  let sectionNumber = 0;
  const nextSectionLabel = (title: string) => {
    const letter = String.fromCharCode(65 + sectionNumber);
    sectionNumber += 1;
    return `*${letter}. ${title}*`;
  };

  if (includeAttendance) {
    lines.push('');
    lines.push(nextSectionLabel('KEHADIRAN SANTRI'));

    const sRecs = attendance.filter((r) => r.date === dateKey && r.session === session);
    if (sRecs.length === 0) {
      lines.push('_Data kehadiran untuk sesi ini belum diisi._');
    } else {
      const attOrder: AttendanceStatus[] = [
        'TEPAT_WAKTU',
        'TERLAMBAT',
        'IZIN',
        'SAKIT',
        'ALFA',
      ];
      const counts: Record<AttendanceStatus, number> = {
        TEPAT_WAKTU: 0,
        TERLAMBAT: 0,
        IZIN: 0,
        SAKIT: 0,
        ALFA: 0,
      };
      for (const r of sRecs) counts[r.status] += 1;

      const unfilled = Math.max(0, students.length - sRecs.length);
      const present = counts.TEPAT_WAKTU + counts.TERLAMBAT;

      for (const st of attOrder) {
        if (counts[st] > 0) {
          lines.push(`• ${ATTENDANCE_STATUS_META[st].label}: ${counts[st]} santri`);
        }
      }
      if (unfilled > 0) {
        lines.push(`• Belum dicatat: ${unfilled} santri`);
      }
      lines.push(`• Persentase Hadir: *${formatPctId(present, sRecs.length)}*`);

      const nonOnTimeStatuses: AttendanceStatus[] = ['TERLAMBAT', 'IZIN', 'SAKIT', 'ALFA'];
      const hasNonOnTime = nonOnTimeStatuses.some((st) => counts[st] > 0);

      if (!hasNonOnTime) {
        lines.push('');
        lines.push('_Alhamdulillah, seluruh santri yang tercatat hadir tepat waktu._');
      } else if (includeStudentDetails) {
        lines.push('');
        lines.push('_Rincian Ketidakhadiran / Keterlambatan:_');
        for (const st of nonOnTimeStatuses) {
          const matched = sRecs
            .filter((r) => r.status === st)
            .sort((a, b) => a.studentName.localeCompare(b.studentName));
          if (matched.length === 0) continue;
          lines.push(`- *${ATTENDANCE_STATUS_META[st].label}* (${matched.length})`);
          matched.forEach((r, idx) => {
            const noteSuffix = r.note.trim() ? ` _(${r.note.trim()})_` : '';
            lines.push(`  ${idx + 1}. ${toTitleCaseName(r.studentName)}${noteSuffix}`);
          });
        }
      }
    }
  }

  if (includeActivities) {
    lines.push('');
    lines.push(nextSectionLabel('AKTIVITAS DI KELAS'));

    const sActs = activities.filter(
      (r) => r.date === dateKey && getActivitySession(r) === session
    );

    if (sActs.length === 0) {
      lines.push('_Catatan aktivitas untuk sesi ini belum diisi._');
    } else {
      const actOrder: ClassroomActivityType[] = [
        'SUNGGUH_SUNGGUH',
        'TIDAK_MENYIMAK',
        'TIDUR_DI_KELAS',
        'MENGOBROL',
        'MELAMUN',
      ];
      const counts: Record<ClassroomActivityType, number> = {
        SUNGGUH_SUNGGUH: 0,
        TIDAK_MENYIMAK: 0,
        TIDUR_DI_KELAS: 0,
        MENGOBROL: 0,
        MELAMUN: 0,
      };
      for (const r of sActs) counts[r.activity] += 1;

      const unfilled = Math.max(0, students.length - sActs.length);

      for (const act of actOrder) {
        if (counts[act] > 0) {
          lines.push(`• ${ACTIVITY_META[act].label}: ${counts[act]} santri`);
        }
      }
      if (unfilled > 0) {
        lines.push(`• Belum dicatat: ${unfilled} santri`);
      }

      const attentionActs: ClassroomActivityType[] = [
        'TIDAK_MENYIMAK',
        'TIDUR_DI_KELAS',
        'MENGOBROL',
        'MELAMUN',
      ];
      const hasAttention = attentionActs.some((act) => counts[act] > 0);

      if (!hasAttention) {
        lines.push('');
        lines.push('_Alhamdulillah, seluruh santri yang tercatat mengikuti kelas dengan sungguh-sungguh._');
      } else if (includeStudentDetails) {
        lines.push('');
        lines.push('_Perlu Perhatian & Pendampingan:_');
        for (const act of attentionActs) {
          const matched = sActs
            .filter((r) => r.activity === act)
            .sort((a, b) => a.studentName.localeCompare(b.studentName));
          if (matched.length === 0) continue;
          lines.push(`- *${ACTIVITY_META[act].label}* (${matched.length})`);
          matched.forEach((r, idx) => {
            const noteSuffix = r.note.trim() ? ` _(${r.note.trim()})_` : '';
            lines.push(`  ${idx + 1}. ${toTitleCaseName(r.studentName)}${noteSuffix}`);
          });
        }
      }

      const focusedWithNotes = sActs
        .filter((r) => r.activity === 'SUNGGUH_SUNGGUH' && r.note.trim().length > 0)
        .sort((a, b) => a.studentName.localeCompare(b.studentName));
      if (includeStudentDetails && focusedWithNotes.length > 0) {
        lines.push('');
        lines.push('_Catatan Apresiasi:_');
        focusedWithNotes.forEach((r, idx) => {
          lines.push(`  ${idx + 1}. ${toTitleCaseName(r.studentName)}: _${r.note.trim()}_`);
        });
      }
    }
  }

  const cleanNote = customNote.trim();
  if (cleanNote) {
    lines.push('');
    lines.push(nextSectionLabel('CATATAN USTADZAH'));
    lines.push(cleanNote);
  }

  lines.push('');
  lines.push(DIVIDER);
  lines.push(
    "Semoga Allah SWT senantiasa memberkahi ilmu dan semangat belajar ananda semua. Aamiin."
  );
  if (ustadzahName.trim()) {
    lines.push('');
    lines.push(`_${ustadzahName.trim()}_`);
  }
  lines.push("Wassalamu'alaikum Wr. Wb.");

  return lines.join('\n');
}

export interface SaturdayStudentReportOptions {
  record: Pick<
    WeeklyDevelopmentRecord,
    | 'date'
    | 'weekNumber'
    | 'studentName'
    | 'quranReading'
    | 'fluency'
    | 'makharijulHuruf'
    | 'tajwid'
    | 'concentration'
    | 'discipline'
    | 'attitudeAndAdab'
    | 'masteredSkills'
    | 'needsImprovement'
    | 'specialNote'
    | 'nextWeekRecommendation'
    | 'evaluation'
  > & { recordedByName?: string };
  pondokName?: string;
  ustadzahName?: string;
  customNote?: string;
}

export function buildWhatsAppSaturdayStudentReport(opts: SaturdayStudentReportOptions): string {
  const {
    record,
    pondokName = "Pondok Qur'an Para Sahabat",
    ustadzahName = '',
    customNote = '',
  } = opts;

  const lines: string[] = [];
  const evalLabel = EVALUATION_META[record.evaluation]?.label ?? record.evaluation;
  const senderName = (ustadzahName || record.recordedByName || '').trim();

  lines.push("Assalamu'alaikum Wr. Wb.");
  lines.push('');
  lines.push('*CATATAN PERKEMBANGAN MINGGUAN*');
  lines.push(`*KELAS TAHSIN — ${pondokName.toUpperCase()}*`);
  lines.push(DIVIDER);
  lines.push(`Nama Santri : *${toTitleCaseName(record.studentName)}*`);
  lines.push(`Hari/Tgl    : ${formatIndonesianDate(record.date, true)}`);
  lines.push(`Pekan ke    : ${record.weekNumber}`);
  lines.push(`Predikat    : *${evalLabel}*`);
  lines.push(DIVIDER);

  let sectionNumber = 0;
  const nextSectionLabel = (title: string) => {
    const letter = String.fromCharCode(65 + sectionNumber);
    sectionNumber += 1;
    return `*${letter}. ${title}*`;
  };

  const readingItems: string[] = [];
  if (record.quranReading.trim()) readingItems.push(`• Bacaan Al-Qur'an : ${record.quranReading.trim()}`);
  if (record.fluency.trim()) readingItems.push(`• Kelancaran       : ${record.fluency.trim()}`);
  if (record.makharijulHuruf.trim()) readingItems.push(`• Makharijul Huruf : ${record.makharijulHuruf.trim()}`);
  if (record.tajwid.trim()) readingItems.push(`• Tajwid           : ${record.tajwid.trim()}`);
  if (readingItems.length > 0) {
    lines.push('');
    lines.push(nextSectionLabel('PERKEMBANGAN BACAAN'));
    lines.push(...readingItems);
  }

  const attitudeItems: string[] = [];
  if (record.concentration.trim()) attitudeItems.push(`• Konsentrasi  : ${record.concentration.trim()}`);
  if (record.discipline.trim()) attitudeItems.push(`• Kedisiplinan : ${record.discipline.trim()}`);
  if (record.attitudeAndAdab.trim()) attitudeItems.push(`• Sikap & Adab : ${record.attitudeAndAdab.trim()}`);
  if (attitudeItems.length > 0) {
    lines.push('');
    lines.push(nextSectionLabel('SIKAP & KEDISIPLINAN'));
    lines.push(...attitudeItems);
  }

  const evalItems: string[] = [];
  if (record.masteredSkills.trim()) evalItems.push(`• Sudah Dikuasai   : ${record.masteredSkills.trim()}`);
  if (record.needsImprovement.trim()) evalItems.push(`• Perlu Diperbaiki : ${record.needsImprovement.trim()}`);
  if (record.nextWeekRecommendation.trim()) evalItems.push(`• Rekomendasi      : ${record.nextWeekRecommendation.trim()}`);
  if (evalItems.length > 0) {
    lines.push('');
    lines.push(nextSectionLabel('EVALUASI & TINDAK LANJUT'));
    lines.push(...evalItems);
  }

  if (record.specialNote.trim()) {
    lines.push('');
    lines.push(nextSectionLabel('CATATAN KHUSUS USTADZAH'));
    lines.push(record.specialNote.trim());
  }

  if (readingItems.length === 0 && attitudeItems.length === 0 && evalItems.length === 0 && !record.specialNote.trim()) {
    lines.push('');
    lines.push('_Belum ada rincian catatan tambahan untuk pekan ini._');
  }

  const extraNote = customNote.trim();
  if (extraNote) {
    lines.push('');
    lines.push(nextSectionLabel('PESAN TAMBAHAN'));
    lines.push(extraNote);
  }

  lines.push('');
  lines.push(DIVIDER);
  lines.push(
    'Mohon doa dan pendampingan Ayah/Bunda di rumah untuk membantu murajaah ananda. Semoga Allah SWT senantiasa memberkahi ilmu dan semangat belajar ananda. Aamiin.'
  );
  if (senderName) {
    lines.push('');
    lines.push(`_${senderName}_`);
  }
  lines.push("Wassalamu'alaikum Wr. Wb.");

  return lines.join('\n');
}

export interface SaturdayAllReportOptions {
  dateKey: string;
  weekNumber: number;
  students: Student[];
  records: WeeklyDevelopmentRecord[];
  pondokName?: string;
  ustadzahName?: string;
  detailed?: boolean;
  customNote?: string;
}

export function buildWhatsAppSaturdayAllReport(opts: SaturdayAllReportOptions): string {
  const {
    dateKey,
    weekNumber,
    students,
    records,
    pondokName = "Pondok Qur'an Para Sahabat",
    ustadzahName = '',
    detailed = true,
    customNote = '',
  } = opts;

  const lines: string[] = [];
  const dayRecords = records.filter((r) => r.date === dateKey);
  const studentOrder = new Map<string, number>();
  students.forEach((s, idx) => studentOrder.set(s.id, s.studentNumber ?? idx + 1));

  const sortedRecords = [...dayRecords].sort((a, b) => {
    const oa = studentOrder.get(a.studentId) ?? 999;
    const ob = studentOrder.get(b.studentId) ?? 999;
    if (oa !== ob) return oa - ob;
    return a.studentName.localeCompare(b.studentName);
  });

  const resolvedWeek = sortedRecords[0]?.weekNumber ?? weekNumber;
  const senderName = (ustadzahName || sortedRecords[0]?.recordedByName || '').trim();

  lines.push("Assalamu'alaikum Wr. Wb.");
  lines.push('');
  lines.push('*REKAP CATATAN PERKEMBANGAN MINGGUAN*');
  lines.push(`*KELAS TAHSIN — ${pondokName.toUpperCase()}*`);
  lines.push(DIVIDER);
  lines.push(`Hari/Tgl : ${formatIndonesianDate(dateKey, true)}`);
  lines.push(`Pekan ke : ${resolvedWeek}`);
  lines.push(`Tercatat : ${sortedRecords.length}/${students.length} Santri`);
  lines.push(DIVIDER);

  if (sortedRecords.length === 0) {
    lines.push('');
    lines.push('_Belum ada catatan evaluasi Sabtu yang tersimpan pada tanggal ini._');
  } else {
    const evalOrder: EvaluationLevel[] = ['SANGAT_BAIK', 'BAIK', 'CUKUP', 'PERLU_BIMBINGAN'];
    const evalCounts: Record<EvaluationLevel, number> = {
      SANGAT_BAIK: 0,
      BAIK: 0,
      CUKUP: 0,
      PERLU_BIMBINGAN: 0,
    };
    for (const r of sortedRecords) {
      evalCounts[r.evaluation] += 1;
    }

    lines.push('');
    lines.push('*A. RINGKASAN PREDIKAT*');
    for (const lvl of evalOrder) {
      if (evalCounts[lvl] > 0) {
        lines.push(`• ${EVALUATION_META[lvl].label}: ${evalCounts[lvl]} santri`);
      }
    }

    lines.push('');
    lines.push('*B. RINCIAN PER SANTRI*');
    sortedRecords.forEach((rec, idx) => {
      const label = EVALUATION_META[rec.evaluation]?.label ?? rec.evaluation;
      lines.push('');
      lines.push(`*${idx + 1}. ${toTitleCaseName(rec.studentName)}* — _${label}_`);

      if (detailed) {
        if (rec.quranReading.trim()) lines.push(`• Bacaan           : ${rec.quranReading.trim()}`);
        if (rec.fluency.trim()) lines.push(`• Kelancaran       : ${rec.fluency.trim()}`);
        if (rec.makharijulHuruf.trim()) lines.push(`• Makharijul Huruf : ${rec.makharijulHuruf.trim()}`);
        if (rec.tajwid.trim()) lines.push(`• Tajwid           : ${rec.tajwid.trim()}`);
        if (rec.concentration.trim()) lines.push(`• Konsentrasi      : ${rec.concentration.trim()}`);
        if (rec.discipline.trim()) lines.push(`• Kedisiplinan     : ${rec.discipline.trim()}`);
        if (rec.attitudeAndAdab.trim()) lines.push(`• Sikap & Adab     : ${rec.attitudeAndAdab.trim()}`);
        if (rec.masteredSkills.trim()) lines.push(`• Sudah Dikuasai   : ${rec.masteredSkills.trim()}`);
        if (rec.needsImprovement.trim()) lines.push(`• Perlu Diperbaiki : ${rec.needsImprovement.trim()}`);
        if (rec.specialNote.trim()) lines.push(`• Catatan Ustadzah : _${rec.specialNote.trim()}_`);
        if (rec.nextWeekRecommendation.trim()) lines.push(`• Rekomendasi      : ${rec.nextWeekRecommendation.trim()}`);
      } else {
        if (rec.quranReading.trim()) lines.push(`• Bacaan : ${rec.quranReading.trim()}`);
        if (rec.specialNote.trim()) {
          lines.push(`• Catatan : _${rec.specialNote.trim()}_`);
        } else if (rec.needsImprovement.trim()) {
          lines.push(`• Perlu Diperbaiki : ${rec.needsImprovement.trim()}`);
        }
        if (rec.nextWeekRecommendation.trim()) {
          lines.push(`• Rekomendasi : ${rec.nextWeekRecommendation.trim()}`);
        }
      }

      if (idx < sortedRecords.length - 1) {
        lines.push(SUB_DIVIDER);
      }
    });

    const recordedIds = new Set(sortedRecords.map((r) => r.studentId));
    const missingStudents = students.filter((s) => !recordedIds.has(s.id));
    if (missingStudents.length > 0) {
      lines.push('');
      lines.push(
        `_Belum dievaluasi pekan ini (${missingStudents.length}): ${missingStudents
          .map((s) => toTitleCaseName(s.name))
          .join(', ')}._`
      );
    }
  }

  const extraNote = customNote.trim();
  if (extraNote) {
    lines.push('');
    lines.push('*C. CATATAN TAMBAHAN USTADZAH*');
    lines.push(extraNote);
  }

  lines.push('');
  lines.push(DIVIDER);
  lines.push(
    'Mohon doa dan pendampingan Ayah/Bunda di rumah untuk membantu murajaah ananda semua. Semoga Allah SWT senantiasa memberkahi ilmu dan semangat belajar mereka. Aamiin.'
  );
  if (senderName) {
    lines.push('');
    lines.push(`_${senderName}_`);
  }
  lines.push("Wassalamu'alaikum Wr. Wb.");

  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to textarea fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
