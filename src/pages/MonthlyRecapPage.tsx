import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookmarkCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { saveMonthlyReportSnapshot } from '../lib/mutations';
import { buildStudentMonthlyRecap, computeActivityCounts, computeStatusCounts } from '../lib/recap';
import { formatIndonesianDate, formatMonthYear } from '../lib/wib';
import {
  ACTIVITY_META,
  AttendanceRecord,
  ClassroomActivityRecord,
  EVALUATION_META,
  MONTH_NAMES_ID,
  Student,
  WeeklyDevelopmentRecord,
} from '../types';

interface MonthlyRecapPageProps {
  year: number;
  month: number;
  onChangeMonthYear: (year: number, month: number) => void;
  students: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  loading: boolean;
  readOnly?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function MonthlyRecapPage({
  year,
  month,
  onChangeMonthYear,
  students,
  attendance,
  activities,
  weeklyRecords,
  loading,
  readOnly = false,
  onRefresh,
}: MonthlyRecapPageProps) {
  const { user, profile } = useAuth();
  const { notify } = useToast();

  const [selectedStudentId, setSelectedStudentId] = useState<string>('ALL');
  const [saving, setSaving] = useState(false);

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const monthWeekly = useMemo(
    () => weeklyRecords.filter((w) => w.month === monthKey),
    [weeklyRecords, monthKey]
  );

  const studentRecaps = useMemo(
    () => students.map((s) => buildStudentMonthlyRecap(s, attendance, activities, monthWeekly)),
    [students, attendance, activities, monthWeekly]
  );

  const activeRecaps = useMemo(
    () =>
      selectedStudentId === 'ALL'
        ? studentRecaps
        : studentRecaps.filter((r) => r.student.id === selectedStudentId),
    [studentRecaps, selectedStudentId]
  );

  const overallAtt = useMemo(() => {
    const recs =
      selectedStudentId === 'ALL'
        ? attendance
        : attendance.filter((r) => r.studentId === selectedStudentId);
    return computeStatusCounts(recs);
  }, [attendance, selectedStudentId]);

  const overallAct = useMemo(() => {
    const recs =
      selectedStudentId === 'ALL'
        ? activities
        : activities.filter((r) => r.studentId === selectedStudentId);
    return computeActivityCounts(recs);
  }, [activities, selectedStudentId]);

  const activityPieData = [
    { name: 'Sungguh-sungguh', value: overallAct.SUNGGUH_SUNGGUH, color: ACTIVITY_META.SUNGGUH_SUNGGUH.chartColor },
    { name: 'Tidak Menyimak', value: overallAct.TIDAK_MENYIMAK, color: ACTIVITY_META.TIDAK_MENYIMAK.chartColor },
    { name: 'Tidur di Kelas', value: overallAct.TIDUR_DI_KELAS, color: ACTIVITY_META.TIDUR_DI_KELAS.chartColor },
    { name: 'Mengobrol', value: overallAct.MENGOBROL, color: ACTIVITY_META.MENGOBROL.chartColor },
    { name: 'Melamun', value: overallAct.MELAMUN, color: ACTIVITY_META.MELAMUN.chartColor },
  ].filter((d) => d.value > 0);

  const barData = activeRecaps.map((r) => ({
    nama: r.student.name.split(' ')[0],
    fullName: r.student.name,
    'Tepat Waktu': r.overall.TEPAT_WAKTU,
    Terlambat: r.overall.TERLAMBAT,
    Izin: r.overall.IZIN,
    Sakit: r.overall.SAKIT,
    Alfa: r.overall.ALFA,
  }));

  const handleSaveSnapshot = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const target =
        selectedStudentId === 'ALL'
          ? {
              scopeId: 'ALL',
              studentName: 'Seluruh Santri Kelas Tahsin',
              weeklyCount: monthWeekly.length,
              summary: `Rekap bulanan ${formatMonthYear(year, month)}: ${overallAtt.attendancePct}% kehadiran dari ${overallAtt.totalFilled} sesi terisi. Aktivitas: ${overallAct.SUNGGUH_SUNGGUH} sungguh-sungguh, ${overallAct.TIDAK_MENYIMAK} tidak menyimak, ${overallAct.TIDUR_DI_KELAS} tidur di kelas, ${overallAct.MENGOBROL} mengobrol, ${overallAct.MELAMUN} melamun.`,
            }
          : (() => {
              const found = studentRecaps.find((r) => r.student.id === selectedStudentId);
              return {
                scopeId: selectedStudentId,
                studentName: found?.student.name ?? 'Santri',
                weeklyCount: found?.weeklyRecords.length ?? 0,
                summary: found?.conclusion.combinedSummary ?? '',
              };
            })();

      await saveMonthlyReportSnapshot(
        {
          uid: user.uid,
          name: profile?.displayName || user.displayName || 'Ustadzah',
        },
        {
          year,
          month,
          monthKey,
          scopeId: target.scopeId,
          studentName: target.studentName,
          totalSessionsFilled: overallAtt.totalFilled,
          totalTepatWaktu: overallAtt.TEPAT_WAKTU,
          totalTerlambat: overallAtt.TERLAMBAT,
          totalAlfa: overallAtt.ALFA,
          totalIzin: overallAtt.IZIN,
          totalSakit: overallAtt.SAKIT,
          attendancePct: overallAtt.attendancePct,
          totalSungguhSungguh: overallAct.SUNGGUH_SUNGGUH,
          totalTidakMenyimak: overallAct.TIDAK_MENYIMAK,
          totalTidurDiKelas: overallAct.TIDUR_DI_KELAS,
          totalMengobrol: overallAct.MENGOBROL,
          totalMelamun: overallAct.MELAMUN,
          weeklyCount: target.weeklyCount,
          summary: target.summary,
        }
      );
      await onRefresh?.();
      notify(`Arsip rekap ${formatMonthYear(year, month)} berhasil disimpan.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan arsip rekap.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const years = [2024, 2025, 2026, 2027, 2028];

  return (
    <div className="space-y-6">
      {/* Filter Header */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B8860B] mb-0.5">
            {readOnly ? 'Mode Pantau Mudir · Rekapan Bulanan' : 'Kalkulasi Otomatis Data Aktual'}
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[#1C2522]">
            Rekapitulasi Bulanan · {formatMonthYear(year, month)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => onChangeMonthYear(year, parseInt(e.target.value, 10))}
            aria-label="Pilih bulan"
            className="px-3 py-2 text-sm border border-[#E6E1D6] rounded-lg bg-white text-[#1C2522] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
          >
            {MONTH_NAMES_ID.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => onChangeMonthYear(parseInt(e.target.value, 10), month)}
            aria-label="Pilih tahun"
            className="px-3 py-2 text-sm border border-[#E6E1D6] rounded-lg bg-white font-mono text-[#1C2522] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            aria-label="Filter nama santri"
            className="px-3 py-2 text-sm border border-[#E6E1D6] rounded-lg bg-white text-[#1C2522] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 max-w-[240px]"
          >
            <option value="ALL">Semua Santri ({students.length})</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.studentNumber}. {s.name}
              </option>
            ))}
          </select>

          {!readOnly && (
            <button
              type="button"
              onClick={handleSaveSnapshot}
              disabled={saving || students.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <BookmarkCheck className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Arsip'}
            </button>
          )}
        </div>
      </section>

      {loading ? (
        <div className="p-8 bg-white border border-[#E6E1D6] rounded-xl text-center text-sm text-[#72807A]">
          Menghitung rekapitulasi bulanan...
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="bg-white border border-[#E6E1D6] rounded-xl p-4">
              <p className="text-[11px] font-medium text-[#72807A]">Sesi Diisi</p>
              <p className="font-mono text-xl font-semibold text-[#1C2522] tabular-nums">{overallAtt.totalFilled}</p>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <p className="text-[11px] font-semibold text-emerald-800">Tepat Waktu</p>
              <p className="font-mono text-xl font-semibold text-emerald-800 tabular-nums">{overallAtt.TEPAT_WAKTU}</p>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-[11px] font-semibold text-amber-800">Terlambat</p>
              <p className="font-mono text-xl font-semibold text-amber-800 tabular-nums">{overallAtt.TERLAMBAT}</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <p className="text-[11px] font-semibold text-red-800">Alfa</p>
              <p className="font-mono text-xl font-semibold text-red-800 tabular-nums">{overallAtt.ALFA}</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <p className="text-[11px] font-semibold text-blue-800">Izin</p>
              <p className="font-mono text-xl font-semibold text-blue-800 tabular-nums">{overallAtt.IZIN}</p>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
              <p className="text-[11px] font-semibold text-purple-800">Sakit</p>
              <p className="font-mono text-xl font-semibold text-purple-800 tabular-nums">{overallAtt.SAKIT}</p>
            </div>
            <div className="bg-white border border-[#E6E1D6] rounded-xl p-4 col-span-2 sm:col-span-2 lg:col-span-1">
              <p className="text-[11px] font-semibold text-[#B8860B]">Kehadiran</p>
              <p className="font-mono text-xl font-semibold text-[#065F46] tabular-nums">
                {overallAtt.totalFilled > 0 ? `${overallAtt.attendancePct}%` : '—'}
              </p>
            </div>
          </section>

          {/* A. REKAP ABSENSI PER SESI (08.00, 10.30, 14.00) & KESELURUHAN */}
          <section className="bg-white border border-[#E6E1D6] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E6E1D6]">
              <h3 className="text-base font-bold text-[#1C2522]">
                A. Rekap Absensi Per Sesi &amp; Keseluruhan
              </h3>
              <p className="text-xs text-[#72807A]">
                Rincian Tepat Waktu (TW), Terlambat (TL), Alfa (A), Izin (I), Sakit (S) untuk setiap sesi
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="bg-[#F7F5F0] border-b border-[#E6E1D6] text-[#52605B]">
                    <th rowSpan={2} className="py-2.5 px-3 text-left font-semibold sticky left-0 bg-[#F7F5F0] border-r border-[#E6E1D6]">
                      Nama Santri
                    </th>
                    <th colSpan={5} className="py-2 px-2 text-center font-semibold border-r border-[#E6E1D6]">
                      Sesi 08.00
                    </th>
                    <th colSpan={5} className="py-2 px-2 text-center font-semibold border-r border-[#E6E1D6]">
                      Sesi 10.30
                    </th>
                    <th colSpan={5} className="py-2 px-2 text-center font-semibold border-r border-[#E6E1D6]">
                      Sesi 14.00
                    </th>
                    <th colSpan={7} className="py-2 px-2 text-center font-semibold">
                      Total Keseluruhan
                    </th>
                  </tr>
                  <tr className="bg-[#FAF8F4] border-b border-[#E6E1D6] text-[#72807A] font-mono">
                    {['08', '10', '14'].map((tag) => (
                      <FragmentCols key={tag} />
                    ))}
                    <th className="py-1.5 px-1.5 text-center">TW</th>
                    <th className="py-1.5 px-1.5 text-center">TL</th>
                    <th className="py-1.5 px-1.5 text-center">A</th>
                    <th className="py-1.5 px-1.5 text-center">I</th>
                    <th className="py-1.5 px-1.5 text-center">S</th>
                    <th className="py-1.5 px-1.5 text-center">Isi</th>
                    <th className="py-1.5 px-2 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4] font-mono tabular-nums">
                  {activeRecaps.map((r) => (
                    <tr key={r.student.id} className="hover:bg-[#F7F5F0]/60">
                      <td className="py-2.5 px-3 font-sans font-semibold text-[#1C2522] whitespace-nowrap sticky left-0 bg-white border-r border-[#EFECE4]">
                        {r.student.studentNumber}. {r.student.name}
                      </td>
                      {(['08:00', '10:30', '14:00'] as const).map((sess) => {
                        const c = r.sessions[sess];
                        return (
                          <FragmentCells key={sess} c={c} />
                        );
                      })}
                      <td className="py-2 px-1.5 text-center text-emerald-800 font-semibold">{r.overall.TEPAT_WAKTU}</td>
                      <td className="py-2 px-1.5 text-center text-amber-800">{r.overall.TERLAMBAT}</td>
                      <td className="py-2 px-1.5 text-center text-red-700 font-semibold">{r.overall.ALFA}</td>
                      <td className="py-2 px-1.5 text-center text-blue-700">{r.overall.IZIN}</td>
                      <td className="py-2 px-1.5 text-center text-purple-700">{r.overall.SAKIT}</td>
                      <td className="py-2 px-1.5 text-center text-[#52605B]">{r.overall.totalFilled}</td>
                      <td className="py-2 px-2 text-right font-bold text-[#065F46]">
                        {r.overall.totalFilled > 0 ? `${r.overall.attendancePct}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* B. REKAP AKTIVITAS KELAS & GRAFIK */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-[#E6E1D6] rounded-xl p-5 overflow-hidden">
              <h3 className="text-base font-bold text-[#1C2522] mb-1">
                B. Rekap Aktivitas &amp; Distribusi Kehadiran
              </h3>
              <p className="text-xs text-[#72807A] mb-4">Perbandingan status kehadiran santri bulan ini</p>
              {overallAtt.totalFilled === 0 ? (
                <div className="h-[250px] flex items-center justify-center bg-[#F7F5F0]/50 border border-dashed border-[#D5CFC2] rounded-xl text-xs text-[#72807A]">
                  Belum ada data absensi pada {formatMonthYear(year, month)}.
                </div>
              ) : (
                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barData} margin={{ top: 8, right: 8, left: -16, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E1D6" vertical={false} />
                      <XAxis
                        dataKey="nama"
                        tick={{ fontSize: 10, fill: '#52605B' }}
                        interval={0}
                        angle={-30}
                        textAnchor="end"
                        height={52}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#52605B' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        labelFormatter={(_, payload) =>
                          payload?.[0]?.payload?.fullName ? String(payload[0].payload.fullName) : ''
                        }
                        contentStyle={{ borderRadius: '10px', border: '1px solid #E6E1D6', fontSize: '12px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="Tepat Waktu" stackId="s" fill="#047857" />
                      <Bar dataKey="Terlambat" stackId="s" fill="#D97706" />
                      <Bar dataKey="Izin" stackId="s" fill="#2563EB" />
                      <Bar dataKey="Sakit" stackId="s" fill="#7C3AED" />
                      <Bar dataKey="Alfa" stackId="s" fill="#DC2626" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E6E1D6] rounded-xl p-5 flex flex-col">
              <h3 className="text-base font-bold text-[#1C2522] mb-1">Proporsi Aktivitas Kelas</h3>
              <p className="text-xs text-[#72807A] mb-3">
                {overallAct.totalFilled} total catatan aktivitas
              </p>
              {activityPieData.length === 0 ? (
                <div className="flex-1 min-h-[200px] flex items-center justify-center bg-[#F7F5F0]/50 border border-dashed border-[#D5CFC2] rounded-xl text-xs text-[#72807A]">
                  Belum ada catatan aktivitas bulan ini.
                </div>
              ) : (
                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={activityPieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {activityPieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="grid grid-cols-5 gap-1.5 pt-3 mt-auto border-t border-[#EFECE4] text-center text-[10px]">
                <div>
                  <p className="font-mono text-xs font-bold text-emerald-800 tabular-nums">{overallAct.SUNGGUH_SUNGGUH}</p>
                  <p className="text-[#72807A] leading-tight">Sungguh</p>
                </div>
                <div>
                  <p className="font-mono text-xs font-bold text-amber-800 tabular-nums">{overallAct.TIDAK_MENYIMAK}</p>
                  <p className="text-[#72807A] leading-tight">Tdk Simak</p>
                </div>
                <div>
                  <p className="font-mono text-xs font-bold text-pink-700 tabular-nums">{overallAct.TIDUR_DI_KELAS}</p>
                  <p className="text-[#72807A] leading-tight">Tidur</p>
                </div>
                <div>
                  <p className="font-mono text-xs font-bold text-orange-700 tabular-nums">{overallAct.MENGOBROL}</p>
                  <p className="text-[#72807A] leading-tight">Ngobrol</p>
                </div>
                <div>
                  <p className="font-mono text-xs font-bold text-purple-700 tabular-nums">{overallAct.MELAMUN}</p>
                  <p className="text-[#72807A] leading-tight">Melamun</p>
                </div>
              </div>
            </div>
          </section>

          {/* C & D: PERKEMBANGAN MINGGUAN & KESIMPULAN BULANAN OTOMATIS */}
          <section className="space-y-4">
            <div className="px-1">
              <h3 className="text-base font-bold text-[#1C2522]">
                C &amp; D. Rekap Perkembangan Mingguan &amp; Kesimpulan Bulanan Otomatis
              </h3>
              <p className="text-xs text-[#72807A]">
                Dihitung langsung dari catatan absensi, aktivitas kelas, dan evaluasi hari Sabtu
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeRecaps.map((r) => (
                <article key={r.student.id} className="bg-white border border-[#E6E1D6] rounded-xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#EFECE4]">
                    <div>
                      <h4 className="text-sm font-bold text-[#1C2522]">
                        {r.student.studentNumber}. {r.student.name}
                      </h4>
                      <p className="text-[11px] text-[#72807A] tabular-nums">
                        {r.overall.totalFilled} sesi absensi · {r.activities.totalFilled} sesi aktivitas ·{' '}
                        {r.weeklyRecords.length} evaluasi Sabtu
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#065F46] tabular-nums">
                      {r.overall.totalFilled > 0 ? `${r.overall.attendancePct}%` : '—'}
                    </span>
                  </div>

                  {/* Weekly Evaluation Trajectory */}
                  {r.weeklyRecords.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-[#B8860B]">
                        Perkembangan Evaluasi Pekan ke Pekan:
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        {r.weeklyRecords.map((w) => (
                          <span key={w.id} className="text-[#52605B]">
                            {formatIndonesianDate(w.date, false)}:{' '}
                            <strong className={EVALUATION_META[w.evaluation].text}>
                              {EVALUATION_META[w.evaluation].label}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Auto-generated monthly conclusion */}
                  <div className="text-xs text-[#52605B] leading-relaxed space-y-1.5 bg-[#F7F5F0]/70 rounded-lg p-3">
                    <p>
                      <strong className="text-[#1C2522]">Kedisiplinan:</strong> {r.conclusion.disciplineText}
                    </p>
                    <p>
                      <strong className="text-[#1C2522]">Aktivitas:</strong> {r.conclusion.activityText}
                    </p>
                    <p>
                      <strong className="text-[#1C2522]">Bacaan Al-Qur&apos;an:</strong> {r.conclusion.readingText}
                    </p>
                    <p className="text-[#065F46]">
                      <strong>Catatan Positif:</strong> {r.conclusion.strengthText}
                    </p>
                    <p className="text-[#8C6407]">
                      <strong>Perlu Ditingkatkan:</strong> {r.conclusion.improvementText}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function FragmentCols() {
  return (
    <>
      <th className="py-1.5 px-1.5 text-center">TW</th>
      <th className="py-1.5 px-1.5 text-center">TL</th>
      <th className="py-1.5 px-1.5 text-center">A</th>
      <th className="py-1.5 px-1.5 text-center">I</th>
      <th className="py-1.5 px-1.5 text-center border-r border-[#E6E1D6]">S</th>
    </>
  );
}

function FragmentCells({
  c,
}: {
  c: { TEPAT_WAKTU: number; TERLAMBAT: number; ALFA: number; IZIN: number; SAKIT: number };
}) {
  return (
    <>
      <td className="py-2 px-1.5 text-center text-[#1C2522]">{c.TEPAT_WAKTU}</td>
      <td className="py-2 px-1.5 text-center text-[#52605B]">{c.TERLAMBAT}</td>
      <td className="py-2 px-1.5 text-center text-[#52605B]">{c.ALFA}</td>
      <td className="py-2 px-1.5 text-center text-[#52605B]">{c.IZIN}</td>
      <td className="py-2 px-1.5 text-center text-[#52605B] border-r border-[#EFECE4]">{c.SAKIT}</td>
    </>
  );
}
