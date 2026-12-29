import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Clock,
  Database,
  MessageCircle,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { WhatsAppCopyModal } from '../components/WhatsAppCopyModal';
import { useToast } from '../components/Toast';
import { seedInitialStudents } from '../lib/mutations';
import { computeActivityCounts, computeStatusCounts } from '../lib/recap';
import { formatIndonesianDate, formatMonthYear, isTodaySaturdayWib } from '../lib/wib';
import {
  ACTIVITY_META,
  ATTENDANCE_SESSIONS,
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  AttendanceSession,
  ClassroomActivityRecord,
  MenuKey,
  PondokSettings,
  Student,
  WeeklyDevelopmentRecord,
  getActivitySession,
} from '../types';

interface DashboardPageProps {
  todayKey: string;
  students: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  settings?: PondokSettings;
  loading: boolean;
  onNavigate: (menu: MenuKey) => void;
  onRefresh?: () => Promise<void> | void;
}

export function DashboardPage({
  todayKey,
  students,
  attendance,
  activities,
  weeklyRecords,
  settings,
  loading,
  onNavigate,
  onRefresh,
}: DashboardPageProps) {
  const { user, profile, isAdmin } = useAuth();
  const { notify } = useToast();
  const [seeding, setSeeding] = useState(false);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [activitySession, setActivitySession] = useState<AttendanceSession>('08:00');

  const isSaturday = isTodaySaturdayWib();
  const year = parseInt(todayKey.slice(0, 4), 10);
  const month = parseInt(todayKey.slice(5, 7), 10);

  const todayAttendance = useMemo(
    () => attendance.filter((r) => r.date === todayKey),
    [attendance, todayKey]
  );

  const todayActivities = useMemo(
    () => activities.filter((r) => r.date === todayKey),
    [activities, todayKey]
  );

  const todaySessionActivities = useMemo(
    () => todayActivities.filter((r) => getActivitySession(r) === activitySession),
    [todayActivities, activitySession]
  );

  const todaySummary = useMemo(() => computeStatusCounts(todayAttendance), [todayAttendance]);
  const todayActivitySummary = useMemo(
    () => computeActivityCounts(todaySessionActivities),
    [todaySessionActivities]
  );

  const defaultWaSession = useMemo<AttendanceSession>(() => {
    for (let i = ATTENDANCE_SESSIONS.length - 1; i >= 0; i -= 1) {
      const s = ATTENDANCE_SESSIONS[i];
      if (
        todayAttendance.some((r) => r.session === s) ||
        todayActivities.some((r) => getActivitySession(r) === s)
      ) {
        return s;
      }
    }
    return activitySession;
  }, [todayAttendance, todayActivities, activitySession]);

  // Unique students who were marked present (Tepat Waktu or Terlambat) in at least one session today
  const uniquePresentToday = useMemo(() => {
    const ids = new Set<string>();
    for (const r of todayAttendance) {
      if (r.status === 'TEPAT_WAKTU' || r.status === 'TERLAMBAT') {
        ids.add(r.studentId);
      }
    }
    return ids.size;
  }, [todayAttendance]);

  // Session breakdown chart data for today
  const sessionChartData = useMemo(
    () =>
      ATTENDANCE_SESSIONS.map((session) => {
        const recs = todayAttendance.filter((r) => r.session === session);
        const counts = computeStatusCounts(recs);
        return {
          name: `Sesi ${session}`,
          'Tepat Waktu': counts.TEPAT_WAKTU,
          Terlambat: counts.TERLAMBAT,
          Izin: counts.IZIN,
          Sakit: counts.SAKIT,
          Alfa: counts.ALFA,
          'Belum Diisi': Math.max(0, students.length - counts.totalFilled),
        };
      }),
    [todayAttendance, students.length]
  );

  // Daily attendance % trend across recorded dates in current month
  const monthlyTrendData = useMemo(() => {
    const byDate = new Map<string, AttendanceRecord[]>();
    for (const r of attendance) {
      const list = byDate.get(r.date) ?? [];
      list.push(r);
      byDate.set(r.date, list);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, recs]) => {
        const c = computeStatusCounts(recs);
        const dayNum = parseInt(date.slice(8, 10), 10);
        return {
          tanggal: `${dayNum}/${month}`,
          persen: c.attendancePct,
          tepatWaktu: c.TEPAT_WAKTU,
          terlambat: c.TERLAMBAT,
        };
      });
  }, [attendance, month]);

  const weeklyThisMonth = useMemo(
    () => weeklyRecords.filter((w) => w.month === todayKey.slice(0, 7)),
    [weeklyRecords, todayKey]
  );

  const handleSeed = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const created = await seedInitialStudents({
        uid: user.uid,
        name: profile?.displayName || user.displayName || 'Admin',
      });
      if (created > 0) {
        await onRefresh?.();
        notify(`${created} data santri awal berhasil ditambahkan.`, 'success');
      } else {
        notify('Seluruh 18 data santri awal sudah tersedia.', 'info');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat data awal.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-white border border-[#E6E1D6] rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-white border border-[#E6E1D6] rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 bg-white border border-[#E6E1D6] rounded-xl" />
          <div className="h-72 bg-white border border-[#E6E1D6] rounded-xl" />
        </div>
      </div>
    );
  }

  const totalSlotsToday = students.length * 3;
  const unfilledToday = Math.max(0, totalSlotsToday - todaySummary.totalFilled);

  return (
    <div className="space-y-6">
      {/* Greeting & Date Header Banner */}
      <section className="bg-[#065F46] text-white rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <p className="text-xs text-[#E8DCA8] font-medium mb-1">
            {formatIndonesianDate(todayKey, true)} · Zona Waktu Asia/Jakarta (WIB)
          </p>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1.5">
            Ahlan wa Sahlan, IN THE TAHSIN CLASS
          </h2>
          <p className="text-sm text-white/80 max-w-2xl">
            Ringkasan pemantauan harian Kelas Tahsin Pondok Qur&apos;an Para Sahabat.
            {todaySummary.totalFilled === 0
              ? ' Belum ada sesi absensi yang diisi hari ini — silakan mulai dari Sesi 08.00 WIB.'
              : ` Sebanyak ${todaySummary.totalFilled} dari ${totalSlotsToday} catatan sesi telah terisi hari ini.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 border border-white/30 text-white text-sm font-semibold rounded-lg hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <MessageCircle className="w-4 h-4" />
            Salin Format WA
          </button>

          {isSaturday ? (
            <button
              type="button"
              onClick={() => onNavigate('saturday')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C59B27] text-[#1C2522] text-sm font-bold rounded-lg hover:bg-[#D4AD37] transition-colors cursor-pointer whitespace-nowrap"
            >
              <CalendarCheck className="w-4 h-4" />
              Isi Evaluasi Sabtu
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('attendance-0800')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FAF5E4] text-[#065F46] text-sm font-bold rounded-lg hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-4 h-4" />
              Isi Absensi Hari Ini
            </button>
          )}
        </div>
      </section>

      <WhatsAppCopyModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        defaultDate={todayKey}
        defaultSession={defaultWaSession}
        students={students}
        attendance={attendance}
        activities={activities}
        pondokName={settings?.pondokName}
        ustadzahName={settings?.defaultUstadzahName}
      />

      {/* Initial 18 Students Seed Prompt */}
      {students.length === 0 && (
        <section className="bg-[#FAF5E4] border border-[#E8DCA8] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-white border border-[#E8DCA8] text-[#B8860B] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1C2522]">Data Master Santri Belum Dimuat</h3>
              <p className="text-sm text-[#52605B] mt-0.5">
                {isAdmin
                  ? 'Klik tombol di samping untuk memuat otomatis 18 nama santri/santriwati awal Kelas Tahsin ke database.'
                  : 'Silakan hubungi Administrator untuk memuat 18 data santri awal Kelas Tahsin.'}
              </p>
            </div>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="px-5 py-2.5 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {seeding ? 'Memuat Data...' : 'Muat 18 Data Santri Awal'}
            </button>
          )}
        </section>
      )}

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3.5">
        <div className="bg-white border border-[#E6E1D6] rounded-xl p-4">
          <p className="text-xs text-[#72807A] font-medium mb-1">Total Santri</p>
          <p className="font-mono text-2xl font-semibold text-[#1C2522] tabular-nums">{students.length}</p>
          <p className="text-[11px] text-[#72807A] mt-1">Santri aktif</p>
        </div>

        <div className="bg-white border border-[#E6E1D6] rounded-xl p-4">
          <p className="text-xs text-[#047857] font-medium mb-1">Hadir Hari Ini</p>
          <p className="font-mono text-2xl font-semibold text-[#065F46] tabular-nums">
            {uniquePresentToday}
          </p>
          <p className="text-[11px] text-[#72807A] mt-1">Tepat + Terlambat</p>
        </div>

        <div className="bg-white border border-[#E6E1D6] rounded-xl p-4">
          <p className="text-xs text-[#B45309] font-medium mb-1">Terlambat</p>
          <p className="font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
            {todaySummary.TERLAMBAT}
          </p>
          <p className="text-[11px] text-[#72807A] mt-1">Catatan sesi</p>
        </div>

        <div className="bg-white border border-[#E6E1D6] rounded-xl p-4">
          <p className="text-xs text-[#B91C1C] font-medium mb-1">Alfa</p>
          <p className="font-mono text-2xl font-semibold text-[#B91C1C] tabular-nums">
            {todaySummary.ALFA}
          </p>
          <p className="text-[11px] text-[#72807A] mt-1">Tanpa keterangan</p>
        </div>

        <div className="bg-white border border-[#E6E1D6] rounded-xl p-4">
          <p className="text-xs text-[#1D4ED8] font-medium mb-1">Izin</p>
          <p className="font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
            {todaySummary.IZIN}
          </p>
          <p className="text-[11px] text-[#72807A] mt-1">Catatan sesi</p>
        </div>

        <div className="bg-white border border-[#E6E1D6] rounded-xl p-4">
          <p className="text-xs text-[#6D28D9] font-medium mb-1">Sakit</p>
          <p className="font-mono text-2xl font-semibold text-[#6D28D9] tabular-nums">
            {todaySummary.SAKIT}
          </p>
          <p className="text-[11px] text-[#72807A] mt-1">Catatan sesi</p>
        </div>

        <div className="bg-white border border-[#E6E1D6] rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-[#B8860B] font-medium mb-1">Kehadiran</p>
          <p className="font-mono text-2xl font-semibold text-[#065F46] tabular-nums">
            {todaySummary.totalFilled > 0 ? `${todaySummary.attendancePct}%` : '—'}
          </p>
          <p className="text-[11px] text-[#72807A] mt-1">
            {unfilledToday > 0 ? `${unfilledToday} slot belum diisi` : 'Semua terisi'}
          </p>
        </div>
      </section>

      {/* Quick Session Access Strip + Activity Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Session progress */}
        <div className="lg:col-span-2 bg-white border border-[#E6E1D6] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#1C2522]">Progres 3 Sesi Absensi &amp; Aktivitas Hari Ini</h3>
              <p className="text-xs text-[#72807A]">
                Absensi &amp; aktivitas disatukan per sesi · Status belum diisi tidak dihitung alfa
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {ATTENDANCE_SESSIONS.map((session, idx) => {
              const recs = todayAttendance.filter((r) => r.session === session);
              const counts = computeStatusCounts(recs);
              const actFilled = todayActivities.filter(
                (r) => getActivitySession(r) === session
              ).length;
              const menuKey: MenuKey =
                session === '08:00'
                  ? 'attendance-0800'
                  : session === '10:30'
                  ? 'attendance-1030'
                  : 'attendance-1400';
              const pctFilled =
                students.length > 0 ? Math.round((counts.totalFilled / students.length) * 100) : 0;

              return (
                <button
                  key={session}
                  type="button"
                  onClick={() => onNavigate(menuKey)}
                  className="text-left p-4 rounded-xl border border-[#E6E1D6] bg-[#F7F5F0]/60 hover:bg-[#ECFDF5]/60 hover:border-[#065F46]/40 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#065F46]">
                      Sesi {idx + 1} · {session.replace(':', '.')} WIB
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#72807A] group-hover:text-[#065F46] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <p className="font-mono text-lg font-semibold text-[#1C2522] tabular-nums">
                    {counts.totalFilled}/{students.length}
                  </p>
                  <p className="text-[11px] text-[#72807A] mb-3 tabular-nums">
                    {counts.totalFilled === 0
                      ? 'Absensi belum diisi'
                      : `Hadir ${counts.TEPAT_WAKTU + counts.TERLAMBAT} (${counts.attendancePct}%)`}
                    {' · '}Aktivitas {actFilled}/{students.length}
                  </p>
                  <div className="h-1.5 w-full bg-[#E6E1D6] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#065F46] rounded-full transition-all"
                      style={{ width: `${pctFilled}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Classroom Activity Summary Today */}
        <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#1C2522]">Aktivitas Kelas Hari Ini</h3>
              <BookOpen className="w-4 h-4 text-[#065F46]" />
            </div>

            <div className="grid grid-cols-3 gap-1.5 mb-4 p-1 bg-[#F7F5F0] rounded-lg border border-[#E6E1D6]">
              {ATTENDANCE_SESSIONS.map((sess) => {
                const active = activitySession === sess;
                const count = todayActivities.filter((r) => getActivitySession(r) === sess).length;
                return (
                  <button
                    key={sess}
                    type="button"
                    onClick={() => setActivitySession(sess)}
                    className={`py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#065F46] text-white'
                        : 'text-[#52605B] hover:bg-white'
                    }`}
                  >
                    {sess.replace(':', '.')} ({count})
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {(
                [
                  'SUNGGUH_SUNGGUH',
                  'TIDAK_MENYIMAK',
                  'TIDUR_DI_KELAS',
                  'MENGOBROL',
                  'MELAMUN',
                ] as const
              ).map((key) => {
                const meta = ACTIVITY_META[key];
                const count = todayActivitySummary[key];
                const pct =
                  todayActivitySummary.totalFilled > 0
                    ? Math.round((count / todayActivitySummary.totalFilled) * 100)
                    : 0;
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className={`font-semibold ${meta.text}`}>{meta.label}</span>
                      <span className="font-mono text-[#1C2522] tabular-nums">
                        {count} santri ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-[#F2EFE8] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: meta.chartColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#E6E1D6] flex items-center justify-between">
            <span className="text-xs text-[#72807A] tabular-nums">
              Sesi {activitySession.replace(':', '.')}: {todayActivitySummary.totalFilled}/{students.length} santri
            </span>
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  activitySession === '08:00'
                    ? 'attendance-0800'
                    : activitySession === '10:30'
                    ? 'attendance-1030'
                    : 'attendance-1400'
                )
              }
              className="text-xs font-semibold text-[#065F46] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Isi Sesi {activitySession.replace(':', '.')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Session Attendance Bar Chart */}
        <div className="bg-white border border-[#E6E1D6] rounded-xl p-6">
          <div className="mb-5">
            <h3 className="text-base font-bold text-[#1C2522]">Grafik Kehadiran Hari Ini</h3>
            <p className="text-xs text-[#72807A]">Distribusi status per sesi absensi WIB</p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sessionChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E1D6" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#52605B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#52605B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E6E1D6',
                    fontSize: '12px',
                    backgroundColor: '#FFFFFF',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="Tepat Waktu" stackId="a" fill={ATTENDANCE_STATUS_META.TEPAT_WAKTU.chartColor} />
                <Bar dataKey="Terlambat" stackId="a" fill={ATTENDANCE_STATUS_META.TERLAMBAT.chartColor} />
                <Bar dataKey="Izin" stackId="a" fill={ATTENDANCE_STATUS_META.IZIN.chartColor} />
                <Bar dataKey="Sakit" stackId="a" fill={ATTENDANCE_STATUS_META.SAKIT.chartColor} />
                <Bar dataKey="Alfa" stackId="a" fill={ATTENDANCE_STATUS_META.ALFA.chartColor} />
                <Bar
                  dataKey="Belum Diisi"
                  stackId="a"
                  fill="#D6D3CD"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Discipline Trend Line Chart */}
        <div className="bg-white border border-[#E6E1D6] rounded-xl p-6">
          <div className="mb-5">
            <h3 className="text-base font-bold text-[#1C2522]">
              Perkembangan Kedisiplinan · {formatMonthYear(year, month)}
            </h3>
            <p className="text-xs text-[#72807A]">
              Persentase kehadiran harian dari data yang sudah disimpan
            </p>
          </div>
          {monthlyTrendData.length === 0 ? (
            <div className="h-[270px] flex flex-col items-center justify-center text-center px-6 bg-[#F7F5F0]/50 rounded-xl border border-dashed border-[#D5CFC2]">
              <Users className="w-8 h-8 text-[#9CA3AF] mb-2" />
              <p className="text-sm font-medium text-[#52605B]">Belum ada tren bulanan</p>
              <p className="text-xs text-[#72807A] mt-1 max-w-xs">
                Grafik akan terbentuk otomatis seiring absensi harian disimpan sepanjang bulan ini.
              </p>
            </div>
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyTrendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E1D6" vertical={false} />
                  <XAxis dataKey="tanggal" tick={{ fontSize: 12, fill: '#52605B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#52605B' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E6E1D6',
                      fontSize: '12px',
                      backgroundColor: '#FFFFFF',
                    }}
                    formatter={(val) => [`${String(val)}%`, 'Kehadiran']}
                  />
                  <Line
                    type="monotone"
                    dataKey="persen"
                    name="Kehadiran (%)"
                    stroke="#065F46"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#C59B27', stroke: '#065F46', strokeWidth: 1.5 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Saturday Evaluation Overview Footer Card */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B8860B] mb-0.5">
            Catatan Perkembangan Mingguan · {formatMonthYear(year, month)}
          </p>
          <p className="text-sm text-[#1C2522]">
            {weeklyThisMonth.length} evaluasi hari Sabtu tercatat bulan ini.{' '}
            {isSaturday
              ? 'Hari ini adalah hari Sabtu — formulir evaluasi mingguan sedang terbuka.'
              : 'Formulir pengisian baru dibuka khusus setiap hari Sabtu (WIB).'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('saturday')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#065F46] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          Lihat Perkembangan Sabtu
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}
