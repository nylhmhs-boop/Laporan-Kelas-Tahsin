import { useEffect, useMemo, useState } from 'react';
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
import { Calendar, CheckCheck, MessageCircle, Save, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { StudentAvatar } from '../components/StudentAvatar';
import { WhatsAppCopyModal } from '../components/WhatsAppCopyModal';
import { saveActivityBatch } from '../lib/mutations';
import { computeActivityCounts } from '../lib/recap';
import { formatIndonesianDate, formatMonthYear } from '../lib/wib';
import {
  ACTIVITY_META,
  ACTIVITY_OPTIONS,
  AttendanceRecord,
  ClassroomActivityDisplay,
  ClassroomActivityRecord,
  ClassroomActivityType,
  LIMITS,
  Student,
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
  onRefresh?: () => Promise<void> | void;
}

export function ActivitiesPage({
  selectedDate,
  onChangeDate,
  students,
  attendance = [],
  activities,
  pondokName,
  ustadzahName,
  loading,
  onRefresh,
}: ActivitiesPageProps) {
  const { user, profile } = useAuth();
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [draftActivity, setDraftActivity] = useState<Record<string, ClassroomActivityDisplay>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [waModalOpen, setWaModalOpen] = useState(false);

  const year = parseInt(selectedDate.slice(0, 4), 10);
  const month = parseInt(selectedDate.slice(5, 7), 10);

  const recordMap = useMemo(() => {
    const map = new Map<string, ClassroomActivityRecord>();
    for (const r of activities) {
      if (r.date === selectedDate) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [activities, selectedDate]);

  useEffect(() => {
    const nextAct: Record<string, ClassroomActivityDisplay> = {};
    const nextNotes: Record<string, string> = {};
    for (const s of students) {
      const existing = recordMap.get(s.id);
      nextAct[s.id] = existing ? existing.activity : 'BELUM_DIISI';
      nextNotes[s.id] = existing ? existing.note : '';
    }
    setDraftActivity(nextAct);
    setDraftNotes(nextNotes);
  }, [students, recordMap, selectedDate]);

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
      c[draftActivity[s.id] ?? 'BELUM_DIISI'] += 1;
    }
    return { ...c, filled: students.length - c.BELUM_DIISI };
  }, [students, draftActivity]);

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

  const dirtyCount = useMemo(() => {
    let dirty = 0;
    for (const s of students) {
      const act = draftActivity[s.id] ?? 'BELUM_DIISI';
      if (act === 'BELUM_DIISI') continue;
      const existing = recordMap.get(s.id);
      const note = (draftNotes[s.id] ?? '').trim();
      if (!existing || existing.activity !== act || existing.note !== note) {
        dirty += 1;
      }
    }
    return dirty;
  }, [students, draftActivity, draftNotes, recordMap]);

  const handleMarkAllFocused = () => {
    setDraftActivity((prev) => {
      const next = { ...prev };
      for (const s of students) {
        next[s.id] = 'SUNGGUH_SUNGGUH';
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!user) return;
    const toSave = students
      .filter((s) => {
        const act = draftActivity[s.id];
        return act && act !== 'BELUM_DIISI';
      })
      .map((s) => ({
        studentId: s.id,
        studentName: s.name,
        activity: draftActivity[s.id] as ClassroomActivityType,
        note: draftNotes[s.id] ?? '',
        existingRecord: recordMap.get(s.id),
      }));

    if (toSave.length === 0) {
      notify('Pilih minimal satu aktivitas santri sebelum menyimpan.', 'info');
      return;
    }

    setSaving(true);
    try {
      const written = await saveActivityBatch(
        {
          uid: user.uid,
          name: profile?.displayName || user.displayName || 'Ustadzah',
        },
        selectedDate,
        toSave
      );
      if (written > 0) {
        await onRefresh?.();
        notify(
          `Aktivitas kelas tanggal ${formatIndonesianDate(selectedDate, false)} berhasil disimpan (${written} perubahan).`,
          'success'
        );
      } else {
        notify('Tidak ada perubahan baru untuk disimpan.', 'info');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan aktivitas kelas.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B8860B] mb-0.5">
            Aktivitas Harian · {formatIndonesianDate(selectedDate, true)}
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[#1C2522]">
            Pemantauan Aktivitas di Kelas
          </h2>
          <p className="text-xs text-[#72807A] mt-0.5">
            Catat fokus belajar masing-masing santri beserta catatan kejadian khusus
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
              aria-label="Pilih tanggal aktivitas"
              className="bg-transparent text-sm font-mono font-medium text-[#1C2522] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleMarkAllFocused}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#C6E8D9] rounded-lg hover:bg-[#DCFCE7] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <CheckCheck className="w-4 h-4" />
            Semua Sungguh-sungguh
          </button>
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C2522] bg-[#FAF5E4] border border-[#E8DCA8] rounded-lg hover:bg-[#F3E9C9] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <MessageCircle className="w-4 h-4 text-[#065F46]" />
            Salin Format WA
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || students.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : dirtyCount > 0 ? `Simpan (${dirtyCount})` : 'Simpan Aktivitas'}
          </button>
        </div>
      </section>

      <WhatsAppCopyModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        defaultDate={selectedDate}
        students={students}
        attendance={attendance}
        activities={activities}
        pondokName={pondokName}
        ustadzahName={ustadzahName}
      />

      {/* Daily Count Cards */}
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
              <p className="text-[11px] text-[#52605B] mt-0.5">Hari ini</p>
            </div>
          );
        })}
      </section>

      {/* Activity Recording List */}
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
            Terisi: <strong className="text-[#1C2522] font-mono">{dailyCounts.filled}/{students.length}</strong> santri
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#72807A]">Memuat data aktivitas...</div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#52605B]">
            Belum ada data santri aktif. Silakan muat 18 santri awal terlebih dahulu.
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE4]">
            {filteredStudents.map((s) => {
              const current = draftActivity[s.id] ?? 'BELUM_DIISI';
              const existing = recordMap.get(s.id);
              const noteVal = draftNotes[s.id] ?? '';
              return (
                <div
                  key={s.id}
                  className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center gap-3.5 hover:bg-[#F7F5F0]/50 transition-colors"
                >
                  <div className="flex items-center gap-3 lg:w-[270px] shrink-0 min-w-0">
                    <span className="font-mono text-xs text-[#72807A] w-6 text-center tabular-nums shrink-0">
                      {s.studentNumber}
                    </span>
                    <StudentAvatar name={s.name} photoUrl={s.photoUrl} gender={s.gender} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#1C2522] truncate">{s.name}</p>
                      <p className="text-[11px] text-[#72807A] truncate">
                        {current === 'BELUM_DIISI'
                          ? 'Belum Diisi'
                          : existing
                          ? `Tercatat ${existing.recordedTimeWib}`
                          : 'Draft baru'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    {ACTIVITY_OPTIONS.map((opt) => {
                      const meta = ACTIVITY_META[opt];
                      const active = current === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setDraftActivity((prev) => ({
                              ...prev,
                              [s.id]: opt,
                            }))
                          }
                          className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                            active
                              ? meta.activeBg
                              : 'bg-white text-[#52605B] border-[#E6E1D6] hover:bg-[#F7F5F0]'
                          }`}
                        >
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      maxLength={LIMITS.activityNote}
                      placeholder="Catatan kejadian khusus (opsional)..."
                      className="w-full px-3 py-2 text-xs border border-[#E6E1D6] rounded-lg bg-white text-[#1C2522] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                    />
                  </div>
                </div>
              );
            })}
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
              Total bulan ini: {monthlyCounts.SUNGGUH_SUNGGUH} Sungguh-sungguh ·{' '}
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
