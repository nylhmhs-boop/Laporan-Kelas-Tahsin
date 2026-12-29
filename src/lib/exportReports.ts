import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { buildStudentMonthlyRecap } from './recap';
import { formatIndonesianDate, formatMonthYear } from './wib';
import {
  ACTIVITY_META,
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  AttendanceSession,
  ClassroomActivityRecord,
  EVALUATION_META,
  PondokSettings,
  Student,
  WeeklyDevelopmentRecord,
  getActivitySession,
} from '../types';

export type ReportType =
  | 'daily-all'
  | 'attendance-session'
  | 'activities'
  | 'weekly'
  | 'monthly'
  | 'individual';

export interface ExportContext {
  reportType: ReportType;
  selectedDate: string;
  selectedSession: AttendanceSession;
  year: number;
  month: number;
  selectedStudentId: string;
  students: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  settings: PondokSettings;
  ustadzahName: string;
}

export function buildReportData(ctx: ExportContext): {
  title: string;
  subtitle: string;
  filename: string;
  headers: string[];
  rows: (string | number)[][];
} {
  const {
    reportType,
    selectedDate,
    selectedSession,
    year,
    month,
    selectedStudentId,
    students,
    attendance,
    activities,
    weeklyRecords,
  } = ctx;

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const monthLabel = formatMonthYear(year, month);
  const dateLabel = formatIndonesianDate(selectedDate, true);

  if (reportType === 'daily-all') {
    const rows = students.map((s) => {
      const getSt = (sess: AttendanceSession) => {
        const rec = attendance.find(
          (r) => r.date === selectedDate && r.session === sess && r.studentId === s.id
        );
        return rec ? ATTENDANCE_STATUS_META[rec.status].label : 'Belum Diisi';
      };
      const getAct = (sess: AttendanceSession) => {
        const rec = activities.find(
          (r) =>
            r.date === selectedDate &&
            getActivitySession(r) === sess &&
            r.studentId === s.id
        );
        return rec ? ACTIVITY_META[rec.activity].label : 'Belum Diisi';
      };
      return [
        s.studentNumber,
        s.name,
        getSt('08:00'),
        getAct('08:00'),
        getSt('10:30'),
        getAct('10:30'),
        getSt('14:00'),
        getAct('14:00'),
      ];
    });
    return {
      title: 'Laporan Harian Seluruh Santri (3 Sesi)',
      subtitle: `Tanggal: ${dateLabel}`,
      filename: `Laporan_Harian_Tahsin_${selectedDate}`,
      headers: [
        'No',
        'Nama Santri',
        'Abs 08.00',
        'Akt 08.00',
        'Abs 10.30',
        'Akt 10.30',
        'Abs 14.00',
        'Akt 14.00',
      ],
      rows,
    };
  }

  if (reportType === 'attendance-session') {
    const rows = students.map((s) => {
      const rec = attendance.find(
        (r) => r.date === selectedDate && r.session === selectedSession && r.studentId === s.id
      );
      return [
        s.studentNumber,
        s.name,
        rec ? ATTENDANCE_STATUS_META[rec.status].label : 'Belum Diisi',
        rec?.note || '-',
        rec?.recordedTimeWib || '-',
        rec?.recordedByName || '-',
      ];
    });
    return {
      title: `Laporan Absensi Sesi ${selectedSession} WIB`,
      subtitle: `Tanggal: ${dateLabel}`,
      filename: `Absensi_${selectedSession.replace(':', '')}_${selectedDate}`,
      headers: ['No', 'Nama Santri', 'Status', 'Catatan', 'Waktu Input', 'Pengisi'],
      rows,
    };
  }

  if (reportType === 'activities') {
    const rows = students.map((s) => {
      const rec = activities.find(
        (r) =>
          r.date === selectedDate &&
          getActivitySession(r) === selectedSession &&
          r.studentId === s.id
      );
      return [
        s.studentNumber,
        s.name,
        rec ? ACTIVITY_META[rec.activity].label : 'Belum Diisi',
        rec?.note || '-',
        rec?.recordedTimeWib || '-',
        rec?.recordedByName || '-',
      ];
    });
    return {
      title: `Laporan Aktivitas Kelas — Sesi ${selectedSession.replace(':', '.')} WIB`,
      subtitle: `Tanggal: ${dateLabel}`,
      filename: `Aktivitas_Kelas_${selectedSession.replace(':', '')}_${selectedDate}`,
      headers: ['No', 'Nama Santri', 'Aktivitas', 'Catatan Tambahan', 'Waktu Input', 'Pengisi'],
      rows,
    };
  }

  if (reportType === 'weekly') {
    const filtered = weeklyRecords
      .filter((w) => w.month === monthKey)
      .sort((a, b) => a.date.localeCompare(b.date) || a.studentName.localeCompare(b.studentName));
    const rows = filtered.map((w, idx) => [
      idx + 1,
      formatIndonesianDate(w.date, false),
      `Pekan ${w.weekNumber}`,
      w.studentName,
      EVALUATION_META[w.evaluation].label,
      w.quranReading || '-',
      w.specialNote || '-',
      w.nextWeekRecommendation || '-',
    ]);
    return {
      title: 'Laporan Perkembangan Mingguan (Hari Sabtu)',
      subtitle: `Periode: ${monthLabel}`,
      filename: `Perkembangan_Mingguan_${monthKey}`,
      headers: ['No', 'Tanggal', 'Pekan', 'Nama Santri', 'Evaluasi', 'Bacaan', 'Catatan', 'Rekomendasi'],
      rows,
    };
  }

  if (reportType === 'monthly') {
    const monthWeekly = weeklyRecords.filter((w) => w.month === monthKey);
    const rows = students.map((s) => {
      const r = buildStudentMonthlyRecap(s, attendance, activities, monthWeekly);
      return [
        s.studentNumber,
        s.name,
        r.overall.TEPAT_WAKTU,
        r.overall.TERLAMBAT,
        r.overall.ALFA,
        r.overall.IZIN,
        r.overall.SAKIT,
        r.overall.totalFilled,
        r.overall.totalFilled > 0 ? `${r.overall.attendancePct}%` : '-',
        r.activities.SUNGGUH_SUNGGUH,
        r.activities.TIDAK_MENYIMAK,
        r.activities.TIDUR_DI_KELAS,
        r.activities.MENGOBROL,
        r.activities.MELAMUN,
        r.weeklyRecords.length,
      ];
    });
    return {
      title: 'Laporan Rekapitulasi Bulanan',
      subtitle: `Periode: ${monthLabel}`,
      filename: `Rekap_Bulanan_Tahsin_${monthKey}`,
      headers: [
        'No', 'Nama Santri', 'TW', 'TL', 'A', 'I', 'S', 'Sesi Isi', '% Hadir',
        'Sungguh-sungguh', 'Tdk Menyimak', 'Tidur', 'Mengobrol', 'Melamun', 'Eval Sabtu',
      ],
      rows,
    };
  }

  // Individual report
  const target = students.find((s) => s.id === selectedStudentId) ?? students[0];
  const monthWeekly = weeklyRecords.filter((w) => w.month === monthKey);
  if (!target) {
    return {
      title: 'Laporan Individual Santri',
      subtitle: `Periode: ${monthLabel}`,
      filename: `Laporan_Individual_${monthKey}`,
      headers: ['Aspek', 'Keterangan'],
      rows: [],
    };
  }
  const r = buildStudentMonthlyRecap(target, attendance, activities, monthWeekly);
  const rows: (string | number)[][] = [
    ['Nama Santri', target.name],
    ['Nomor Induk / Urut', target.studentNumber],
    ['Periode Laporan', monthLabel],
    ['Sesi 08.00 (TW/TL/A/I/S)', `${r.sessions['08:00'].TEPAT_WAKTU}/${r.sessions['08:00'].TERLAMBAT}/${r.sessions['08:00'].ALFA}/${r.sessions['08:00'].IZIN}/${r.sessions['08:00'].SAKIT}`],
    ['Sesi 10.30 (TW/TL/A/I/S)', `${r.sessions['10:30'].TEPAT_WAKTU}/${r.sessions['10:30'].TERLAMBAT}/${r.sessions['10:30'].ALFA}/${r.sessions['10:30'].IZIN}/${r.sessions['10:30'].SAKIT}`],
    ['Sesi 14.00 (TW/TL/A/I/S)', `${r.sessions['14:00'].TEPAT_WAKTU}/${r.sessions['14:00'].TERLAMBAT}/${r.sessions['14:00'].ALFA}/${r.sessions['14:00'].IZIN}/${r.sessions['14:00'].SAKIT}`],
    ['Total Sesi Terisi', r.overall.totalFilled],
    ['Persentase Kehadiran', r.overall.totalFilled > 0 ? `${r.overall.attendancePct}%` : 'Belum ada data'],
    [
      'Aktivitas (Sungguh / Tdk Menyimak / Tidur / Mengobrol / Melamun)',
      `${r.activities.SUNGGUH_SUNGGUH}x / ${r.activities.TIDAK_MENYIMAK}x / ${r.activities.TIDUR_DI_KELAS}x / ${r.activities.MENGOBROL}x / ${r.activities.MELAMUN}x`,
    ],
    ['Jumlah Evaluasi Sabtu', r.weeklyRecords.length],
    ['Evaluasi Terakhir', r.latestEvaluation ? EVALUATION_META[r.latestEvaluation.evaluation].label : 'Belum ada'],
    ['Kesimpulan Kedisiplinan', r.conclusion.disciplineText],
    ['Kesimpulan Aktivitas', r.conclusion.activityText],
    ['Perkembangan Bacaan', r.conclusion.readingText],
    ['Hal Positif Menonjol', r.conclusion.strengthText],
    ['Hal yang Perlu Ditingkatkan', r.conclusion.improvementText],
  ];

  return {
    title: `Laporan Individual Santri — ${target.name}`,
    subtitle: `Periode: ${monthLabel}`,
    filename: `Laporan_${target.name.replace(/\s+/g, '_')}_${monthKey}`,
    headers: ['Aspek Penilaian', 'Keterangan / Hasil'],
    rows,
  };
}

export function exportReportPdf(ctx: ExportContext): void {
  const data = buildReportData(ctx);
  const landscape =
    ctx.reportType === 'monthly' || ctx.reportType === 'weekly' || ctx.reportType === 'daily-all';
  const doc = new jsPDF({
    orientation: landscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  // Official Letterhead (Kop Surat)
  doc.setFillColor(6, 95, 70);
  doc.rect(0, 0, pageWidth, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(6, 95, 70);
  doc.text(ctx.settings.pondokName.toUpperCase(), centerX, 15, { align: 'center' });

  doc.setFontSize(11);
  doc.setTextColor(28, 37, 34);
  doc.text(ctx.settings.programName.toUpperCase(), centerX, 21, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 98, 94);
  doc.text(
    `${ctx.settings.address}  |  Tahun Ajaran ${ctx.settings.academicYear} (${ctx.settings.semester})`,
    centerX,
    26.5,
    { align: 'center' }
  );

  // Double gold & emerald divider line
  doc.setDrawColor(184, 134, 11);
  doc.setLineWidth(0.7);
  doc.line(14, 30, pageWidth - 14, 30);
  doc.setDrawColor(6, 95, 70);
  doc.setLineWidth(0.25);
  doc.line(14, 31.3, pageWidth - 14, 31.3);

  // Report Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(28, 37, 34);
  doc.text(data.title, 14, 39);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 96, 91);
  doc.text(`${data.subtitle}  ·  Ustadzah: ${ctx.ustadzahName}`, 14, 44.5);

  autoTable(doc, {
    startY: 49,
    head: [data.headers],
    body: data.rows.map((r) => r.map(String)),
    styles: {
      fontSize: ctx.reportType === 'monthly' || ctx.reportType === 'weekly' ? 7.5 : 8.5,
      cellPadding: 2.5,
      textColor: [28, 37, 34],
      lineColor: [224, 219, 208],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [6, 95, 70],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 246, 240],
    },
    margin: { left: 14, right: 14 },
  });

  // Signature Blocks
  const finalY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 120) + 12;
  const pageHeight = doc.internal.pageSize.getHeight();
  const sigY = finalY + 26 > pageHeight - 10 ? (doc.addPage(), 25) : finalY;

  const leftX = 38;
  const rightX = pageWidth - 46;

  doc.setFontSize(9);
  doc.setTextColor(28, 37, 34);
  doc.text('Mengetahui,', leftX, sigY, { align: 'center' });
  doc.text('Kepala Pondok', leftX, sigY + 5, { align: 'center' });
  doc.text(`( ${ctx.settings.headmasterName || '_______________________'} )`, leftX, sigY + 25, {
    align: 'center',
  });

  doc.text(formatIndonesianDate(ctx.selectedDate, false), rightX, sigY, { align: 'center' });
  doc.text('Ustadzah Pengampu Kelas', rightX, sigY + 5, { align: 'center' });
  doc.text(`( ${ctx.ustadzahName || '_______________________'} )`, rightX, sigY + 25, {
    align: 'center',
  });

  doc.save(`${data.filename}.pdf`);
}

export function exportReportExcel(ctx: ExportContext): void {
  const data = buildReportData(ctx);
  const sheetRows: (string | number)[][] = [
    [ctx.settings.pondokName.toUpperCase()],
    [ctx.settings.programName.toUpperCase()],
    [`${data.title} — ${data.subtitle}`],
    [`Ustadzah Pengampu: ${ctx.ustadzahName}`],
    [],
    data.headers,
    ...data.rows,
    [],
    ['Mengetahui Kepala Pondok:', ctx.settings.headmasterName, '', 'Ustadzah:', ctx.ustadzahName],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Tahsin');
  XLSX.writeFile(wb, `${data.filename}.xlsx`);
}
