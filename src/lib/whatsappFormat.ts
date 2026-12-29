import { formatIndonesianDate } from './wib';
import {
  ACTIVITY_META,
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  ClassroomActivityRecord,
  ClassroomActivityType,
  SESSION_INFO,
  Student,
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
