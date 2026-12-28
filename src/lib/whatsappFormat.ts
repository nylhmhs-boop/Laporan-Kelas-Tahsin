import { formatIndonesianDate } from './wib';
import {
  ACTIVITY_META,
  ATTENDANCE_SESSIONS,
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  ClassroomActivityRecord,
  Student,
} from '../types';

export interface WhatsAppReportOptions {
  dateKey: string;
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

export function buildWhatsAppDailyReport(opts: WhatsAppReportOptions): string {
  const {
    dateKey,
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

  lines.push("Assalamu'alaikum Warahmatullahi Wabarakatuh");
  lines.push('');
  lines.push('*LAPORAN HARIAN KELAS TAHSIN*');
  lines.push(`*${pondokName.toUpperCase()}*`);
  lines.push(`Tanggal: ${dateLabel}`);
  lines.push(`Total Santri: ${students.length} santri`);

  if (includeAttendance) {
    lines.push('');
    lines.push('*1. RINGKASAN ABSENSI HARIAN*');
    const dayAtt = attendance.filter((r) => r.date === dateKey);

    for (const session of ATTENDANCE_SESSIONS) {
      const sRecs = dayAtt.filter((r) => r.session === session);
      if (sRecs.length === 0) {
        lines.push(`- Sesi ${session} WIB: _Belum diisi_`);
        continue;
      }
      const counts = {
        TEPAT_WAKTU: 0,
        TERLAMBAT: 0,
        IZIN: 0,
        SAKIT: 0,
        ALFA: 0,
      };
      for (const r of sRecs) counts[r.status] += 1;
      const present = counts.TEPAT_WAKTU + counts.TERLAMBAT;
      const pct = Math.round((present / sRecs.length) * 1000) / 10;
      const parts: string[] = [];
      if (counts.TEPAT_WAKTU > 0) parts.push(`Tepat Waktu ${counts.TEPAT_WAKTU}`);
      if (counts.TERLAMBAT > 0) parts.push(`Terlambat ${counts.TERLAMBAT}`);
      if (counts.IZIN > 0) parts.push(`Izin ${counts.IZIN}`);
      if (counts.SAKIT > 0) parts.push(`Sakit ${counts.SAKIT}`);
      if (counts.ALFA > 0) parts.push(`Alfa ${counts.ALFA}`);
      lines.push(`- Sesi ${session} WIB (${pct}%): ${parts.join(', ')}`);

      if (includeStudentDetails) {
        const notOnTime = sRecs
          .filter((r) => r.status !== 'TEPAT_WAKTU')
          .sort((a, b) => a.studentName.localeCompare(b.studentName));
        for (const r of notOnTime) {
          const stLabel = ATTENDANCE_STATUS_META[r.status].label;
          const noteSuffix = r.note ? ` (${r.note})` : '';
          lines.push(`  • ${r.studentName}: ${stLabel}${noteSuffix}`);
        }
      }
    }
  }

  if (includeActivities) {
    lines.push('');
    lines.push('*2. PEMANTAUAN AKTIVITAS DI KELAS*');
    const dayActs = activities.filter((r) => r.date === dateKey);

    if (dayActs.length === 0) {
      lines.push('_Belum ada catatan aktivitas untuk tanggal ini._');
    } else {
      const actOrder = [
        'SUNGGUH_SUNGGUH',
        'TIDAK_MENYIMAK',
        'TIDUR_DI_KELAS',
        'MENGOBROL',
        'MELAMUN',
      ] as const;

      for (const act of actOrder) {
        const matched = dayActs
          .filter((r) => r.activity === act)
          .sort((a, b) => a.studentName.localeCompare(b.studentName));
        if (matched.length === 0) continue;
        lines.push(`- ${ACTIVITY_META[act].label}: ${matched.length} santri`);
        if (includeStudentDetails && act !== 'SUNGGUH_SUNGGUH') {
          for (const r of matched) {
            const noteSuffix = r.note ? ` (${r.note})` : '';
            lines.push(`  • ${r.studentName}${noteSuffix}`);
          }
        }
      }

      const focusedWithNotes = dayActs.filter((r) => r.activity === 'SUNGGUH_SUNGGUH' && r.note);
      if (includeStudentDetails && focusedWithNotes.length > 0) {
        lines.push('Catatan tambahan:');
        for (const r of focusedWithNotes) {
          lines.push(`  • ${r.studentName}: ${r.note}`);
        }
      }
    }
  }

  const cleanNote = customNote.trim();
  if (cleanNote) {
    lines.push('');
    lines.push('*CATATAN USTADZAH*');
    lines.push(cleanNote);
  }

  lines.push('');
  lines.push(
    'Semoga Allah Subhanahu wa Ta\'ala senantiasa memberkahi ilmu dan semangat belajar ananda semua. Aamiin.'
  );
  if (ustadzahName.trim()) {
    lines.push(`_${ustadzahName.trim()}_`);
  }
  lines.push("Wassalamu'alaikum Warahmatullahi Wabarakatuh");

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
