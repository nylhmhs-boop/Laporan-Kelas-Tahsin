import { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, MessageCircle, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { WhatsAppCopyModal } from '../components/WhatsAppCopyModal';
import { useToast } from '../components/Toast';
import {
  buildReportData,
  exportReportExcel,
  exportReportPdf,
  ReportType,
} from '../lib/exportReports';
import { formatIndonesianDate } from '../lib/wib';
import {
  ATTENDANCE_SESSIONS,
  AttendanceRecord,
  AttendanceSession,
  ClassroomActivityRecord,
  MONTH_NAMES_ID,
  PondokSettings,
  Student,
  WeeklyDevelopmentRecord,
} from '../types';

const REPORT_TYPES: Array<{ key: ReportType; label: string; desc: string }> = [
  { key: 'daily-all', label: 'Laporan Harian Seluruh Santri', desc: 'Absensi 3 sesi + aktivitas harian' },
  { key: 'attendance-session', label: 'Laporan Absensi Per Sesi', desc: 'Detail 08.00 / 10.30 / 14.00 WIB' },
  { key: 'activities', label: 'Laporan Aktivitas Kelas', desc: 'Per sesi: 08.00 / 10.30 / 14.00 WIB' },
  { key: 'weekly', label: 'Laporan Perkembangan Mingguan', desc: 'Evaluasi khusus hari Sabtu' },
  { key: 'monthly', label: 'Laporan Rekap Bulanan', desc: 'Akumulasi absensi & aktivitas sebulan' },
  { key: 'individual', label: 'Laporan Individual Santri', desc: 'Rapor ringkas per santri' },
];

interface ReportsPageProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  year: number;
  month: number;
  onChangeMonthYear: (year: number, month: number) => void;
  students: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  settings: PondokSettings;
}

export function ReportsPage({
  selectedDate,
  onChangeDate,
  year,
  month,
  onChangeMonthYear,
  students,
  attendance,
  activities,
  weeklyRecords,
  settings,
}: ReportsPageProps) {
  const { user, profile } = useAuth();
  const { notify } = useToast();

  const [reportType, setReportType] = useState<ReportType>('daily-all');
  const [selectedSession, setSelectedSession] = useState<AttendanceSession>('08:00');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '');
  const [waModalOpen, setWaModalOpen] = useState(false);

  const ustadzahName =
    settings.defaultUstadzahName || profile?.displayName || user?.displayName || 'Ustadzah';

  const ctx = useMemo(
    () => ({
      reportType,
      selectedDate,
      selectedSession,
      year,
      month,
      selectedStudentId: selectedStudentId || students[0]?.id || '',
      students,
      attendance,
      activities,
      weeklyRecords,
      settings,
      ustadzahName,
    }),
    [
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
      settings,
      ustadzahName,
    ]
  );

  const preview = useMemo(() => buildReportData(ctx), [ctx]);

  const handleExportPdf = () => {
    try {
      exportReportPdf(ctx);
      notify('Laporan PDF resmi berhasil diunduh.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuat file PDF.', 'error');
    }
  };

  const handleExportExcel = () => {
    try {
      exportReportExcel(ctx);
      notify('Laporan Excel (.xlsx) berhasil diunduh.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuat file Excel.', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const needsDate =
    reportType === 'daily-all' ||
    reportType === 'attendance-session' ||
    reportType === 'activities';

  const years = [2024, 2025, 2026, 2027, 2028];

  return (
    <div className="space-y-6">
      {/* Control Panel (hidden during print) */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-5 space-y-5 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#B8860B] mb-0.5">Ekspor &amp; Cetak Resmi</p>
            <h2 className="text-lg sm:text-xl font-bold text-[#1C2522]">
              Laporan PDF, Excel, dan Cetak Printer
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={students.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              Unduh PDF
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={students.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#C6E8D9] rounded-lg hover:bg-[#DCFCE7] transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Unduh Excel
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={students.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#1C2522] bg-[#FAF5E4] border border-[#E8DCA8] rounded-lg hover:bg-[#F3E9C9] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              Cetak
            </button>
            <button
              type="button"
              onClick={() => setWaModalOpen(true)}
              disabled={students.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#065F46] bg-white border border-[#065F46]/40 rounded-lg hover:bg-[#ECFDF5] transition-colors cursor-pointer disabled:opacity-50"
            >
              <MessageCircle className="w-4 h-4" />
              Salin Format WA
            </button>
          </div>
        </div>

        <WhatsAppCopyModal
          open={waModalOpen}
          onClose={() => setWaModalOpen(false)}
          defaultDate={selectedDate}
          defaultSession={selectedSession}
          students={students}
          attendance={attendance}
          activities={activities}
          pondokName={settings.pondokName}
          ustadzahName={ustadzahName}
        />

        {/* Report Type Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {REPORT_TYPES.map((rt) => {
            const active = reportType === rt.key;
            return (
              <button
                key={rt.key}
                type="button"
                onClick={() => setReportType(rt.key)}
                className={`p-3.5 text-left rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#ECFDF5] border-[#065F46] text-[#065F46]'
                    : 'bg-[#F7F5F0]/60 border-[#E6E1D6] text-[#1C2522] hover:bg-[#F7F5F0]'
                }`}
              >
                <p className="text-xs font-bold">{rt.label}</p>
                <p className="text-[11px] text-[#52605B] mt-0.5">{rt.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EFECE4]">
          {needsDate ? (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-[#52605B]">Tanggal:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) onChangeDate(e.target.value);
                }}
                className="px-3 py-1.5 text-sm font-mono border border-[#E6E1D6] rounded-lg"
              />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-[#52605B]">Bulan:</label>
                <select
                  value={month}
                  onChange={(e) => onChangeMonthYear(year, parseInt(e.target.value, 10))}
                  className="px-3 py-1.5 text-sm border border-[#E6E1D6] rounded-lg bg-white"
                >
                  {MONTH_NAMES_ID.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-[#52605B]">Tahun:</label>
                <select
                  value={year}
                  onChange={(e) => onChangeMonthYear(parseInt(e.target.value, 10), month)}
                  className="px-3 py-1.5 text-sm font-mono border border-[#E6E1D6] rounded-lg bg-white"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {(reportType === 'attendance-session' || reportType === 'activities') && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-[#52605B]">Sesi:</label>
              <select
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value as AttendanceSession)}
                className="px-3 py-1.5 text-sm font-mono border border-[#E6E1D6] rounded-lg bg-white"
              >
                {ATTENDANCE_SESSIONS.map((s) => (
                  <option key={s} value={s}>
                    {s} WIB
                  </option>
                ))}
              </select>
            </div>
          )}

          {reportType === 'individual' && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-[#52605B]">Santri:</label>
              <select
                value={selectedStudentId || students[0]?.id || ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3 py-1.5 text-sm border border-[#E6E1D6] rounded-lg bg-white max-w-[260px]"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.studentNumber}. {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Printable Official Document Preview */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-10 print-area">
        {/* Official Letterhead (Kop Surat) */}
        <div className="text-center pb-4 mb-6 border-b-2 border-[#065F46]">
          <p className="font-arabic text-xl text-[#B8860B] mb-1" dir="rtl">
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
          </p>
          <h3 className="text-lg sm:text-xl font-bold text-[#065F46] tracking-wide uppercase">
            {settings.pondokName}
          </h3>
          <p className="text-sm font-bold text-[#1C2522] uppercase mt-0.5">
            {settings.programName}
          </p>
          <p className="text-xs text-[#52605B] mt-1">
            {settings.address} · Tahun Ajaran {settings.academicYear} ({settings.semester})
          </p>
        </div>

        {/* Title */}
        <div className="mb-5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h4 className="text-base font-bold text-[#1C2522]">{preview.title}</h4>
            <p className="text-xs text-[#52605B]">{preview.subtitle}</p>
          </div>
          <p className="text-xs text-[#52605B]">
            Ustadzah Pengampu: <strong className="text-[#1C2522]">{ustadzahName}</strong>
          </p>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse border border-[#D8D2C5]">
            <thead>
              <tr className="bg-[#065F46] text-white">
                {preview.headers.map((h) => (
                  <th key={h} className="py-2.5 px-2.5 text-left font-semibold border border-[#044634]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preview.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={preview.headers.length}
                    className="py-8 text-center text-[#72807A] border border-[#E6E1D6]"
                  >
                    Belum ada data yang tercatat untuk periode laporan ini.
                  </td>
                </tr>
              ) : (
                preview.rows.map((row, idx) => (
                  <tr key={idx} className={idx % 2 === 1 ? 'bg-[#F8F6F0]' : 'bg-white'}>
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="py-2 px-2.5 border border-[#E6E1D6] text-[#1C2522] align-top tabular-nums"
                      >
                        {String(cell)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Official Signatures */}
        <div className="grid grid-cols-2 gap-8 mt-12 pt-4 text-center text-xs text-[#1C2522]">
          <div>
            <p>Mengetahui,</p>
            <p className="font-semibold">Kepala Pondok</p>
            <div className="h-16" />
            <p className="font-bold underline underline-offset-4">
              {settings.headmasterName || "Kepala Pondok Qur'an Para Sahabat"}
            </p>
          </div>
          <div>
            <p>{formatIndonesianDate(selectedDate, false)}</p>
            <p className="font-semibold">Ustadzah Pengampu Kelas</p>
            <div className="h-16" />
            <p className="font-bold underline underline-offset-4">{ustadzahName}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
