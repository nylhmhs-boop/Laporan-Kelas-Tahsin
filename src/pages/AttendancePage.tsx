import { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCheck, MessageCircle, Save, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { StudentAvatar } from '../components/StudentAvatar';
import { WhatsAppCopyModal } from '../components/WhatsAppCopyModal';
import { saveAttendanceBatch } from '../lib/mutations';
import { formatIndonesianDate } from '../lib/wib';
import {
  ATTENDANCE_STATUS_META,
  AttendanceDisplayStatus,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  ClassroomActivityRecord,
  LIMITS,
  Student,
} from '../types';

const STATUS_OPTIONS: AttendanceStatus[] = [
  'TEPAT_WAKTU',
  'TERLAMBAT',
  'ALFA',
  'IZIN',
  'SAKIT',
];

const SESSION_META: Record<AttendanceSession, { number: number; title: string; subtitle: string }> = {
  '08:00': {
    number: 1,
    title: 'Sesi 1 — Pukul 08.00 WIB',
    subtitle: 'Absensi pagi pembukaan halaqah tahsin',
  },
  '10:30': {
    number: 2,
    title: 'Sesi 2 — Pukul 10.30 WIB',
    subtitle: 'Absensi pertengahan sesi pembelajaran',
  },
  '14:00': {
    number: 3,
    title: 'Sesi 3 — Pukul 14.00 WIB',
    subtitle: 'Absensi siang penutup pembelajaran',
  },
};

interface AttendancePageProps {
  session: AttendanceSession;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  students: Student[];
  attendance: AttendanceRecord[];
  activities?: ClassroomActivityRecord[];
  pondokName?: string;
  ustadzahName?: string;
  loading: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function AttendancePage({
  session,
  selectedDate,
  onChangeDate,
  students,
  attendance,
  activities = [],
  pondokName,
  ustadzahName,
  loading,
  onRefresh,
}: AttendancePageProps) {
  const { user, profile } = useAuth();
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [draftStatus, setDraftStatus] = useState<Record<string, AttendanceDisplayStatus>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [waModalOpen, setWaModalOpen] = useState(false);

  const meta = SESSION_META[session];

  // Existing records strictly for THIS date & THIS session
  const recordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      if (r.date === selectedDate && r.session === session) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [attendance, selectedDate, session]);

  // Sync draft state whenever date, session, students, or server records change
  useEffect(() => {
    const nextStatus: Record<string, AttendanceDisplayStatus> = {};
    const nextNotes: Record<string, string> = {};
    for (const s of students) {
      const existing = recordMap.get(s.id);
      nextStatus[s.id] = existing ? existing.status : 'BELUM_DIISI';
      nextNotes[s.id] = existing ? existing.note : '';
    }
    setDraftStatus(nextStatus);
    setDraftNotes(nextNotes);
  }, [students, recordMap, selectedDate, session]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) => s.name.toLowerCase().includes(q) || String(s.studentNumber).includes(q)
    );
  }, [students, search]);

  // Live automatic counts based strictly on draft selection (BELUM_DIISI NOT counted as ALFA)
  const counts = useMemo(() => {
    const c = {
      TEPAT_WAKTU: 0,
      TERLAMBAT: 0,
      ALFA: 0,
      IZIN: 0,
      SAKIT: 0,
      BELUM_DIISI: 0,
    };
    for (const s of students) {
      const st = draftStatus[s.id] ?? 'BELUM_DIISI';
      c[st] += 1;
    }
    const filled = students.length - c.BELUM_DIISI;
    const present = c.TEPAT_WAKTU + c.TERLAMBAT;
    const pct = filled > 0 ? Math.round((present / filled) * 1000) / 10 : 0;
    return { ...c, filled, present, pct };
  }, [students, draftStatus]);

  const dirtyCount = useMemo(() => {
    let dirty = 0;
    for (const s of students) {
      const st = draftStatus[s.id] ?? 'BELUM_DIISI';
      if (st === 'BELUM_DIISI') continue;
      const existing = recordMap.get(s.id);
      const note = (draftNotes[s.id] ?? '').trim();
      if (!existing || existing.status !== st || existing.note !== note) {
        dirty += 1;
      }
    }
    return dirty;
  }, [students, draftStatus, draftNotes, recordMap]);

  const handleMarkAllOnTime = () => {
    setDraftStatus((prev) => {
      const next = { ...prev };
      for (const s of students) {
        next[s.id] = 'TEPAT_WAKTU';
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!user) return;
    const toSave = students
      .filter((s) => {
        const st = draftStatus[s.id];
        return st && st !== 'BELUM_DIISI';
      })
      .map((s) => ({
        studentId: s.id,
        studentName: s.name,
        status: draftStatus[s.id] as AttendanceStatus,
        note: draftNotes[s.id] ?? '',
        existingRecord: recordMap.get(s.id),
      }));

    if (toSave.length === 0) {
      notify('Pilih minimal satu status absensi santri sebelum menyimpan.', 'info');
      return;
    }

    setSaving(true);
    try {
      const written = await saveAttendanceBatch(
        {
          uid: user.uid,
          name: profile?.displayName || user.displayName || 'Ustadzah',
        },
        selectedDate,
        session,
        toSave
      );
      if (written > 0) {
        await onRefresh?.();
        notify(
          `Absensi ${meta.title} (${formatIndonesianDate(selectedDate, false)}) berhasil disimpan (${written} perubahan).`,
          'success'
        );
      } else {
        notify('Tidak ada perubahan baru untuk disimpan.', 'info');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan absensi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B8860B] mb-0.5">
            Absensi Harian · {formatIndonesianDate(selectedDate, true)}
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[#1C2522]">{meta.title}</h2>
          <p className="text-xs text-[#72807A] mt-0.5">{meta.subtitle}</p>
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
              aria-label="Pilih tanggal absensi"
              className="bg-transparent text-sm font-mono font-medium text-[#1C2522] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleMarkAllOnTime}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#C6E8D9] rounded-lg hover:bg-[#DCFCE7] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <CheckCheck className="w-4 h-4" />
            Semua Tepat Waktu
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
            {saving
              ? 'Menyimpan...'
              : dirtyCount > 0
              ? `Simpan (${dirtyCount})`
              : 'Simpan Absensi'}
          </button>
        </div>
      </section>

      <WhatsAppCopyModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        defaultDate={selectedDate}
        defaultSession={session}
        students={students}
        attendance={attendance}
        activities={activities}
        pondokName={pondokName}
        ustadzahName={ustadzahName}
      />

      {/* Auto Summary Bar */}
      <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {(
          [
            ['TEPAT_WAKTU', counts.TEPAT_WAKTU],
            ['TERLAMBAT', counts.TERLAMBAT],
            ['ALFA', counts.ALFA],
            ['IZIN', counts.IZIN],
            ['SAKIT', counts.SAKIT],
            ['BELUM_DIISI', counts.BELUM_DIISI],
          ] as const
        ).map(([key, val]) => {
          const stMeta = ATTENDANCE_STATUS_META[key];
          return (
            <div key={key} className={`${stMeta.bg} border ${stMeta.border} rounded-xl px-3.5 py-3`}>
              <p className={`text-[11px] font-semibold ${stMeta.text}`}>{stMeta.label}</p>
              <p className={`font-mono text-xl font-semibold tabular-nums mt-0.5 ${stMeta.text}`}>
                {val}
              </p>
            </div>
          );
        })}

        <div className="bg-white border border-[#E6E1D6] rounded-xl px-3.5 py-3 col-span-2 sm:col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold text-[#B8860B]">Kehadiran</p>
          <p className="font-mono text-xl font-semibold text-[#065F46] tabular-nums mt-0.5">
            {counts.filled > 0 ? `${counts.pct}%` : '—'}
          </p>
        </div>
      </section>

      {/* Search + Attendance Sheet */}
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
            Terisi: <strong className="text-[#1C2522] font-mono">{counts.filled}/{students.length}</strong> santri
            {dirtyCount > 0 && (
              <span className="text-[#B45309] font-medium"> · {dirtyCount} perubahan belum disimpan</span>
            )}
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#72807A]">Memuat data absensi...</div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#52605B]">
            Belum ada data santri aktif. Silakan muat 18 santri awal melalui menu Dashboard atau Data Santri.
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE4]">
            {filteredStudents.map((s) => {
              const current = draftStatus[s.id] ?? 'BELUM_DIISI';
              const existing = recordMap.get(s.id);
              const noteVal = draftNotes[s.id] ?? '';

              return (
                <div
                  key={s.id}
                  className="p-4 sm:px-5 flex flex-col xl:flex-row xl:items-center gap-3.5 hover:bg-[#F7F5F0]/50 transition-colors"
                >
                  {/* Student Identity */}
                  <div className="flex items-center gap-3 xl:w-[270px] shrink-0 min-w-0">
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
                          : 'Draft baru (belum disimpan)'}
                      </p>
                    </div>
                  </div>

                  {/* Fast Status Selector Buttons */}
                  <div className="flex flex-wrap gap-1.5 flex-1">
                    {STATUS_OPTIONS.map((opt) => {
                      const optMeta = ATTENDANCE_STATUS_META[opt];
                      const active = current === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setDraftStatus((prev) => ({
                              ...prev,
                              [s.id]: opt,
                            }))
                          }
                          className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                            active
                              ? optMeta.activeBg
                              : 'bg-white text-[#52605B] border-[#E6E1D6] hover:bg-[#F7F5F0]'
                          }`}
                        >
                          {optMeta.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Optional Note */}
                  <div className="xl:w-[220px] shrink-0">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      maxLength={LIMITS.attendanceNote}
                      placeholder="Catatan singkat (opsional)"
                      className="w-full px-3 py-2 text-xs border border-[#E6E1D6] rounded-lg bg-white text-[#1C2522] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Sticky-feeling Save Bar */}
        {students.length > 0 && (
          <div className="px-5 py-4 bg-[#F7F5F0] border-t border-[#E6E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#52605B]">
              Data tersimpan permanen di server per tanggal <strong>{selectedDate}</strong> dan sesi{' '}
              <strong>{session} WIB</strong>.
            </p>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : `Simpan Absensi Sesi ${session}`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
