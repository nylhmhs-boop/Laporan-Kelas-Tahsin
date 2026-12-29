import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Calendar, Info, MessageCircle, Search } from 'lucide-react';
import { StudentAvatar } from '../components/StudentAvatar';
import { WhatsAppCopyModal } from '../components/WhatsAppCopyModal';
import { computeActivityCounts } from '../lib/recap';
import { formatIndonesianDate, formatMonthYear } from '../lib/wib';
import {
  ACTIVITY_META,
  ATTENDANCE_STATUS_META,
  ATTENDANCE_SESSIONS,
  AttendanceRecord,
  AttendanceSession,
  ClassroomActivityDisplay,
  ClassroomActivityRecord,
  MenuKey,
  SESSION_INFO,
  Student,
  getActivitySession,
} from '../types';

interface ActivitiesPageProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  students: Student[];
  attendance?: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  pondokName?: string;
  ustadzahName?: string;
  loading: boolean;
  onNavigate?: (menu: MenuKey) => void;
  readOnly?: boolean;
  onRefresh?: () => Promise<void> | void;
}

const SESSION_MENU_MAP: Record<AttendanceSession, MenuKey> = {
  '08:00': 'attendance-0800',
  '10:30': 'attendance-1030',
  '14:00': 'attendance-1400',
};

export function ActivitiesPage({
  selectedDate,
  onChangeDate,
  students,
  attendance = [],
  activities,
  pondokName,
  ustadzahName,
  loading,
  onNavigate,
  readOnly = false,
}: ActivitiesPageProps) {
  const [selectedSession, setSelectedSession] = useState<AttendanceSession>('08:00');
  const [search, setSearch] = useState('');
  const [waModalOpen, setWaModalOpen] = useState(false);

  const sessionMeta = SESSION_INFO[selectedSession];
  const year = parseInt(selectedDate.slice(0, 4), 10);
  const month = parseInt(selectedDate.slice(5, 7), 10);

  const sessionCountsToday = useMemo(() => {
    const counts: Record<AttendanceSession, number> = {
      '08:00': 0,
      '10:30': 0,
      '14:00': 0,
    };
    const seen = {
      '08:00': new Set<string>(),
      '10:30': new Set<string>(),
      '14:00': new Set<string>(),
    };
    for (const r of activities) {
      if (r.date !== selectedDate) continue;
      const sess = getActivitySession(r);
      if (!seen[sess].has(r.studentId)) {
        seen[sess].add(r.studentId);
        counts[sess] += 1;
      }
    }
    return counts;
  }, [activities, selectedDate]);

  const recordMap = useMemo(() => {
    const map = new Map<string, ClassroomActivityRecord>();
    for (const r of activities) {
      if (r.date === selectedDate && getActivitySession(r) === selectedSession) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [activities, selectedDate, selectedSession]);

  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      if (r.date === selectedDate && r.session === selectedSession) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [attendance, selectedDate, selectedSession]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) => s.name.toLowerCase().includes(q) || String(s.studentNumber).includes(q)
    );
  }, [students, search]);

  const dailyCounts = useMemo(() => {
    const c = {
      SUNGGUH_SUNGGUH: 0,
      TIDAK_MENYIMAK: 0,
      TIDUR_DI_KELAS: 0,
      MENGOBROL: 0,
      MELAMUN: 0,
      BELUM_DIISI: 0,
    };
    for (const s of students) {
      const rec = recordMap.get(s.id);
      const key: ClassroomActivityDisplay = rec ? rec.activity : 'BELUM_DIISI';
      c[key] += 1;
    }
    return { ...c, filled: students.length - c.BELUM_DIISI };
  }, [students, recordMap]);

  const monthlyCounts = useMemo(() => computeActivityCounts(activities), [activities]);

  const monthlyChartData = useMemo(() => {
    return students.map((s) => {
      const sActs = activities.filter((r) => r.studentId === s.id);
      const c = computeActivityCounts(sActs);
      return {
        nama: s.name.split(' ')[0],
        fullName: s.name,
        'Sungguh-sungguh': c.SUNGGUH_SUNGGUH,
        'Tidak Menyimak': c.TIDAK_MENYIMAK,
        'Tidur di Kelas': c.TIDUR_DI_KELAS,
        Mengobrol: c.MENGOBROL,
        Melamun: c.MELAMUN,
      };
    });
  }, [students, activities]);

  return (
    <div className="space-y-6">
      {/* Unified Input Notice Banner (hidden in Mudir read-only recap) */}
      {!readOnly && (
        <section className="bg-[#FAF5E4] border border-[#E8DCA8] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-[#B8860B] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#1C2522]">
                Pengisian Aktivitas Kini Disatukan dengan Absensi per Sesi
              </p>
              <p className="text-xs text-[#52605B] mt-0.5">
                Agar lebih praktis, Ustadzah cukup mengisi absensi sekaligus aktivitas di kelas dalam satu halaman pada masing-masing sesi pembelajaran. Halaman ini menampilkan ringkasan dan grafik rekap aktivitas.
              </p>
            </div>
          </div>

          {onNavigate && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {ATTENDANCE_SESSIONS.map((sess) => (
                <button
                  key={sess}
                  type="button"
                  onClick={() => onNavigate(SESSION_MENU_MAP[sess])}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Isi {SESSION_INFO[sess].clock.replace(' WIB', '')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Toolbar */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B8860B] mb-0.5">
            {readOnly ? 'Mode Pantau Mudir' : 'Ringkasan Harian'} · {formatIndonesianDate(selectedDate, true)}
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[#1C2522]">
            {readOnly ? 'Rekapan Harian' : 'Rekap Aktivitas Kelas'} — {sessionMeta.full}
          </h2>
          <p className="text-xs text-[#72807A] mt-0.5">
            Pantau catatan absensi dan aktivitas per sesi pembelajaran (08.00, 10.30, dan 14.00 WIB)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-[#F7F5F0] border border-[#E6E1D6] rounded-lg px-3 py-2">
            <Calendar className="w-4 h-4 text-[#065F46] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              aria-label="Pilih tanggal rekap aktivitas"
              className="bg-transparent text-sm font-mono font-medium text-[#1C2522] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C2522] bg-[#FAF5E4] border border-[#E8DCA8] rounded-lg hover:bg-[#F3E9C9] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <MessageCircle className="w-4 h-4 text-[#065F46]" />
            Salin WA ({sessionMeta.clock.replace(' WIB', '')})
          </button>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate(SESSION_MENU_MAP[selectedSession])}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer whitespace-nowrap"
            >
              Isi / Ubah {sessionMeta.label}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {/* 3-Session Tabs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="tablist" aria-label="Pilih sesi aktivitas">
        {ATTENDANCE_SESSIONS.map((sess) => {
          const info = SESSION_INFO[sess];
          const active = selectedSession === sess;
          const filled = sessionCountsToday[sess];
          const pct = students.length > 0 ? Math.round((filled / students.length) * 100) : 0;
          return (
            <button
              key={sess}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedSession(sess)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#065F46] text-white border-[#065F46]'
                  : 'bg-white text-[#1C2522] border-[#E6E1D6] hover:bg-[#F7F5F0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`text-xs font-bold ${active ? 'text-[#E8DCA8]' : 'text-[#065F46]'}`}>
                  {info.full}
                </span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    active ? 'text-white' : 'text-[#52605B]'
                  }`}
                >
                  {filled}/{students.length}
                </span>
              </div>
              <div
                className={`h-1.5 w-full rounded-full overflow-hidden ${
                  active ? 'bg-white/20' : 'bg-[#E6E1D6]'
                }`}
              >
                <div
                  className={`h-full rounded-full transition-all ${active ? 'bg-[#E8DCA8]' : 'bg-[#065F46]'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </section>

      <WhatsAppCopyModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        defaultDate={selectedDate}
        defaultSession={selectedSession}
        students={students}
        attendance={attendance}
        activities={activities}
        pondokName={pondokName}
        ustadzahName={ustadzahName}
      />

      {/* Daily Count Cards for Selected Session */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {(
          [
            'SUNGGUH_SUNGGUH',
            'TIDAK_MENYIMAK',
            'TIDUR_DI_KELAS',
            'MENGOBROL',
            'MELAMUN',
            'BELUM_DIISI',
          ] as const
        ).map((key) => {
          const meta = ACTIVITY_META[key];
          return (
            <div key={key} className={`${meta.bg} border ${meta.border} rounded-xl p-3.5`}>
              <p className={`text-[11px] font-semibold ${meta.text}`}>{meta.label}</p>
              <p className={`font-mono text-2xl font-semibold tabular-nums mt-0.5 ${meta.text}`}>
                {dailyCounts[key]}
              </p>
              <p className="text-[11px] text-[#52605B] mt-0.5">{sessionMeta.clock}</p>
            </div>
          );
        })}
      </section>

      {/* Read-only Daily Activity Breakdown */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E6E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-[#72807A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama santri..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
            />
          </div>
          <p className="text-xs text-[#72807A] tabular-nums">
            Tercatat: <strong className="text-[#1C2522] font-mono">{dailyCounts.filled}/{students.length}</strong> santri
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#72807A]">Memuat rekap aktivitas...</div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#52605B]">
            Belum ada data santri aktif. Silakan muat 18 santri awal terlebih dahulu.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F5F0] border-b border-[#E6E1D6] text-[11px] font-semibold text-[#52605B] uppercase tracking-wider">
                  <th className="py-2.5 px-4 w-12 text-center">No</th>
                  <th className="py-2.5 px-4">Santri</th>
                  <th className="py-2.5 px-4">Absensi</th>
                  <th className="py-2.5 px-4">Aktivitas</th>
                  <th className="py-2.5 px-4">Catatan Aktivitas</th>
                  <th className="py-2.5 px-4 text-right">Waktu Catat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {filteredStudents.map((s) => {
                  const actRec = recordMap.get(s.id);
                  const attRec = attendanceMap.get(s.id);
                  const actMeta = ACTIVITY_META[actRec ? actRec.activity : 'BELUM_DIISI'];
                  const attMeta = ATTENDANCE_STATUS_META[attRec ? attRec.status : 'BELUM_DIISI'];
                  return (
                    <tr key={s.id} className="hover:bg-[#F7F5F0]/50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-[#72807A] text-center tabular-nums">
                        {s.studentNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <StudentAvatar name={s.name} photoUrl={s.photoUrl} gender={s.gender} size="sm" />
                          <span className="text-sm font-semibold text-[#1C2522] truncate">{s.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 text-[11px] font-semibold rounded-md border ${attMeta.bg} ${attMeta.text} ${attMeta.border}`}
                        >
                          {attMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 text-[11px] font-semibold rounded-md border ${actMeta.bg} ${actMeta.text} ${actMeta.border}`}
                        >
                          {actMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#52605B] max-w-[260px]">
                        {actRec?.note ? actRec.note : <span className="text-[#9CA3AF]">-</span>}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[11px] text-[#72807A] whitespace-nowrap">
                        {actRec ? actRec.recordedTimeWib : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Monthly Activity Recap Chart */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="text-base font-bold text-[#1C2522]">
              Rekap Aktivitas Bulanan · {formatMonthYear(year, month)}
            </h3>
            <p className="text-xs text-[#72807A]">
              Akumulasi 3 sesi pembelajaran bulan ini: {monthlyCounts.SUNGGUH_SUNGGUH} Sungguh-sungguh ·{' '}
              {monthlyCounts.TIDAK_MENYIMAK} Tidak Menyimak · {monthlyCounts.TIDUR_DI_KELAS} Tidur di Kelas ·{' '}
              {monthlyCounts.MENGOBROL} Mengobrol · {monthlyCounts.MELAMUN} Melamun
            </p>
          </div>
        </div>

        {monthlyCounts.totalFilled === 0 ? (
          <div className="h-[240px] flex items-center justify-center bg-[#F7F5F0]/50 border border-dashed border-[#D5CFC2] rounded-xl text-xs text-[#72807A]">
            Belum ada catatan aktivitas tersimpan untuk bulan ini.
          </div>
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 8, right: 8, left: -16, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E1D6" vertical={false} />
                <XAxis
                  dataKey="nama"
                  tick={{ fontSize: 10, fill: '#52605B' }}
                  interval={0}
                  angle={-30}
                  textAnchor="end"
                  height={50}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#52605B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullName ? String(payload[0].payload.fullName) : ''
                  }
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E6E1D6',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Sungguh-sungguh" stackId="act" fill={ACTIVITY_META.SUNGGUH_SUNGGUH.chartColor} />
                <Bar dataKey="Tidak Menyimak" stackId="act" fill={ACTIVITY_META.TIDAK_MENYIMAK.chartColor} />
                <Bar dataKey="Tidur di Kelas" stackId="act" fill={ACTIVITY_META.TIDUR_DI_KELAS.chartColor} />
                <Bar dataKey="Mengobrol" stackId="act" fill={ACTIVITY_META.MENGOBROL.chartColor} />
                <Bar dataKey="Melamun" stackId="act" fill={ACTIVITY_META.MELAMUN.chartColor} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
