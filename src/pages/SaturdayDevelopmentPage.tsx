import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Check, CheckCircle2, Lock, MessageCircle, Save, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { StudentAvatar } from '../components/StudentAvatar';
import { SaturdayWhatsAppModal, SaturdayWaMode } from '../components/SaturdayWhatsAppModal';
import {
  buildWhatsAppSaturdayStudentReport,
  copyTextToClipboard,
} from '../lib/whatsappFormat';
import { saveWeeklyEvaluation } from '../lib/mutations';
import {
  formatIndonesianDate,
  getWeekNumberFromDateKey,
  getWibDateKey,
  getWibDayName,
  isTodaySaturdayWib,
} from '../lib/wib';
import {
  EVALUATION_META,
  EvaluationLevel,
  LIMITS,
  Student,
  WeeklyDevelopmentRecord,
} from '../types';

const EVAL_OPTIONS: EvaluationLevel[] = ['SANGAT_BAIK', 'BAIK', 'CUKUP', 'PERLU_BIMBINGAN'];

interface SaturdayDevelopmentPageProps {
  students: Student[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  pondokName?: string;
  ustadzahName?: string;
  loading: boolean;
  readOnly?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function SaturdayDevelopmentPage({
  students,
  weeklyRecords,
  pondokName,
  ustadzahName,
  loading,
  readOnly = false,
  onRefresh,
}: SaturdayDevelopmentPageProps) {
  const { user, profile } = useAuth();
  const { notify } = useToast();

  const todayKey = getWibDateKey();
  const todayDayName = getWibDayName();
  const isSaturday = isTodaySaturdayWib();

  const [tab, setTab] = useState<'form' | 'history'>(!readOnly && isSaturday ? 'form' : 'history');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [historyFilterStudent, setHistoryFilterStudent] = useState<string>('ALL');
  const [historyFilterDate, setHistoryFilterDate] = useState<string>('ALL');
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [waModal, setWaModal] = useState<{
    open: boolean;
    mode: SaturdayWaMode;
    dateKey: string;
    studentId: string;
    useDraft: boolean;
  }>({
    open: false,
    mode: 'all',
    dateKey: todayKey,
    studentId: '',
    useDraft: false,
  });

  // 12 evaluation fields
  const [quranReading, setQuranReading] = useState('');
  const [fluency, setFluency] = useState('');
  const [makharijulHuruf, setMakharijulHuruf] = useState('');
  const [tajwid, setTajwid] = useState('');
  const [concentration, setConcentration] = useState('');
  const [discipline, setDiscipline] = useState('');
  const [attitudeAndAdab, setAttitudeAndAdab] = useState('');
  const [masteredSkills, setMasteredSkills] = useState('');
  const [needsImprovement, setNeedsImprovement] = useState('');
  const [specialNote, setSpecialNote] = useState('');
  const [nextWeekRecommendation, setNextWeekRecommendation] = useState('');
  const [evaluation, setEvaluation] = useState<EvaluationLevel>('BAIK');

  useEffect(() => {
    if (!selectedStudentId && students.length > 0) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId]
  );

  // Existing Saturday record for today (strictly keyed by todayKey)
  const existingTodayRecord = useMemo(() => {
    if (!selectedStudent) return undefined;
    return weeklyRecords.find((w) => w.date === todayKey && w.studentId === selectedStudent.id);
  }, [weeklyRecords, todayKey, selectedStudent]);

  useEffect(() => {
    if (existingTodayRecord) {
      setQuranReading(existingTodayRecord.quranReading);
      setFluency(existingTodayRecord.fluency);
      setMakharijulHuruf(existingTodayRecord.makharijulHuruf);
      setTajwid(existingTodayRecord.tajwid);
      setConcentration(existingTodayRecord.concentration);
      setDiscipline(existingTodayRecord.discipline);
      setAttitudeAndAdab(existingTodayRecord.attitudeAndAdab);
      setMasteredSkills(existingTodayRecord.masteredSkills);
      setNeedsImprovement(existingTodayRecord.needsImprovement);
      setSpecialNote(existingTodayRecord.specialNote);
      setNextWeekRecommendation(existingTodayRecord.nextWeekRecommendation);
      setEvaluation(existingTodayRecord.evaluation);
    } else {
      setQuranReading('');
      setFluency('');
      setMakharijulHuruf('');
      setTajwid('');
      setConcentration('');
      setDiscipline('');
      setAttitudeAndAdab('');
      setMasteredSkills('');
      setNeedsImprovement('');
      setSpecialNote('');
      setNextWeekRecommendation('');
      setEvaluation('BAIK');
    }
  }, [existingTodayRecord, selectedStudentId]);

  const filledTodayIds = useMemo(() => {
    const set = new Set<string>();
    for (const w of weeklyRecords) {
      if (w.date === todayKey) set.add(w.studentId);
    }
    return set;
  }, [weeklyRecords, todayKey]);

  const filteredStudentList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.name.toLowerCase().includes(q));
  }, [students, search]);

  const availableDates = useMemo(() => {
    const set = new Set<string>();
    for (const w of weeklyRecords) set.add(w.date);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [weeklyRecords]);

  const filteredHistory = useMemo(() => {
    return weeklyRecords.filter((w) => {
      if (historyFilterStudent !== 'ALL' && w.studentId !== historyFilterStudent) return false;
      if (historyFilterDate !== 'ALL' && w.date !== historyFilterDate) return false;
      return true;
    });
  }, [weeklyRecords, historyFilterStudent, historyFilterDate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !user || !selectedStudent || !isSaturday) return;

    setSaving(true);
    try {
      await saveWeeklyEvaluation(
        {
          uid: user.uid,
          name: profile?.displayName || user.displayName || 'Ustadzah',
        },
        todayKey,
        selectedStudent,
        {
          quranReading,
          fluency,
          makharijulHuruf,
          tajwid,
          concentration,
          discipline,
          attitudeAndAdab,
          masteredSkills,
          needsImprovement,
          specialNote,
          nextWeekRecommendation,
          evaluation,
        },
        existingTodayRecord
      );
      await onRefresh?.();
      notify(`Evaluasi mingguan ${selectedStudent.name} berhasil disimpan.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan evaluasi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const currentWeekNum = getWeekNumberFromDateKey(todayKey);

  const defaultWaDate = useMemo(() => {
    if (historyFilterDate !== 'ALL') return historyFilterDate;
    if (isSaturday && weeklyRecords.some((w) => w.date === todayKey)) return todayKey;
    return availableDates[0] || todayKey;
  }, [historyFilterDate, isSaturday, weeklyRecords, todayKey, availableDates]);

  const draftStudentWaRecord = useMemo(() => {
    if (!selectedStudent) return null;
    return {
      date: todayKey,
      weekNumber: currentWeekNum,
      studentName: selectedStudent.name,
      quranReading,
      fluency,
      makharijulHuruf,
      tajwid,
      concentration,
      discipline,
      attitudeAndAdab,
      masteredSkills,
      needsImprovement,
      specialNote,
      nextWeekRecommendation,
      evaluation,
      recordedByName: ustadzahName || profile?.displayName || user?.displayName || '',
    };
  }, [
    selectedStudent,
    todayKey,
    currentWeekNum,
    quranReading,
    fluency,
    makharijulHuruf,
    tajwid,
    concentration,
    discipline,
    attitudeAndAdab,
    masteredSkills,
    needsImprovement,
    specialNote,
    nextWeekRecommendation,
    evaluation,
    ustadzahName,
    profile?.displayName,
    user?.displayName,
  ]);

  const handleQuickCopyStudentWa = async (record: WeeklyDevelopmentRecord) => {
    const text = buildWhatsAppSaturdayStudentReport({
      record,
      pondokName,
      ustadzahName,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedId(record.id);
      notify(`Format WA catatan Sabtu ${record.studentName} berhasil disalin.`, 'success');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === record.id ? null : prev));
      }, 2200);
    } else {
      notify('Gagal menyalin otomatis. Silakan gunakan tombol Salin Format WA.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SaturdayWhatsAppModal
        open={waModal.open}
        onClose={() => setWaModal((prev) => ({ ...prev, open: false }))}
        defaultMode={waModal.mode}
        defaultDate={waModal.dateKey}
        defaultStudentId={waModal.studentId}
        students={students}
        weeklyRecords={weeklyRecords}
        draftRecord={waModal.useDraft ? draftStudentWaRecord : null}
        pondokName={pondokName}
        ustadzahName={ustadzahName}
      />
      {/* Header */}
      <section
        className={`rounded-2xl p-6 border ${
          isSaturday
            ? 'bg-[#065F46] text-white border-[#044634]'
            : 'bg-[#FAF5E4] text-[#1C2522] border-[#E8DCA8]'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isSaturday ? 'bg-[#C59B27]/25 text-[#E8DCA8]' : 'bg-white border border-[#E8DCA8] text-[#B8860B]'
              }`}
            >
              {isSaturday ? <CalendarCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <p className={`text-xs font-medium mb-0.5 ${isSaturday && !readOnly ? 'text-[#E8DCA8]' : 'text-[#8C6407]'}`}>
                {readOnly ? 'Mode Pantau Mudir · Rekapan Mingguan' : 'Menu Khusus Hari Sabtu'} · {formatIndonesianDate(todayKey, true)} (WIB)
              </p>
              <h2 className="text-lg sm:text-xl font-bold">
                Catatan Perkembangan Mingguan Santri
              </h2>
              <p className={`text-sm mt-1 max-w-2xl ${isSaturday && !readOnly ? 'text-white/85' : 'text-[#52605B]'}`}>
                {readOnly
                  ? `Menampilkan seluruh riwayat evaluasi mingguan setiap hari Sabtu (${weeklyRecords.length} catatan tersimpan).`
                  : isSaturday
                  ? `Formulir Pekan ke-${currentWeekNum} sedang dibuka. Progres pengisian: ${filledTodayIds.size}/${students.length} santri.`
                  : `Hari ini adalah hari ${todayDayName}. Formulir pengisian perkembangan mingguan hanya dapat diisi setiap hari Sabtu (WIB). Anda tetap dapat melihat seluruh riwayat evaluasi pekan sebelumnya di bawah ini.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start shrink-0">
            <button
              type="button"
              onClick={() =>
                setWaModal({
                  open: true,
                  mode: 'all',
                  dateKey: defaultWaDate,
                  studentId: selectedStudentId || students[0]?.id || '',
                  useDraft: false,
                })
              }
              disabled={students.length === 0}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                isSaturday
                  ? 'bg-[#C59B27] text-[#1C2522] border-[#C59B27] hover:bg-[#D4AD37]'
                  : 'bg-white text-[#1C2522] border-[#E8DCA8] hover:bg-[#F3E9C9]'
              }`}
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              Salin Format WA
            </button>

            {!readOnly && (
              <div className="inline-flex p-1 bg-black/10 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setTab('form')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'form'
                      ? 'bg-white text-[#065F46] shadow-xs'
                      : isSaturday
                      ? 'text-white/85 hover:text-white'
                      : 'text-[#52605B] hover:text-[#1C2522]'
                  }`}
                >
                  Formulir Sabtu
                </button>
                <button
                  type="button"
                  onClick={() => setTab('history')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'history'
                      ? 'bg-white text-[#065F46] shadow-xs'
                      : isSaturday
                      ? 'text-white/85 hover:text-white'
                      : 'text-[#52605B] hover:text-[#1C2522]'
                  }`}
                >
                  Riwayat Pekanan ({weeklyRecords.length})
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="p-8 bg-white border border-[#E6E1D6] rounded-xl text-center text-sm text-[#72807A]">
          Memuat catatan perkembangan...
        </div>
      ) : !readOnly && tab === 'form' ? (
        !isSaturday ? (
          <section className="bg-white border border-[#E6E1D6] rounded-xl p-10 text-center max-w-2xl mx-auto">
            <div className="w-12 h-12 rounded-full bg-[#FAF5E4] text-[#B8860B] flex items-center justify-center mx-auto mb-4">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-[#1C2522] mb-2">
              Formulir Dibuka Khusus Hari Sabtu
            </h3>
            <p className="text-sm text-[#52605B] leading-relaxed mb-6">
              Sesuai ketentuan Pondok Qur&apos;an Para Sahabat, evaluasi mingguan 12 aspek untuk
              masing-masing santri hanya dapat diisi setiap hari <strong>Sabtu (WIB)</strong> agar
              catatan setiap pekan tersimpan rapi dan tidak saling menimpa.
            </p>
            <button
              type="button"
              onClick={() => setTab('history')}
              className="px-5 py-2.5 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer"
            >
              Lihat Riwayat Pekan Sebelumnya
            </button>
          </section>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Student Sidebar Selector */}
            <div className="lg:col-span-4 bg-white border border-[#E6E1D6] rounded-xl overflow-hidden flex flex-col max-h-[780px]">
              <div className="p-4 border-b border-[#E6E1D6]">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#72807A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Pilih santri..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                  />
                </div>
                <p className="text-[11px] text-[#72807A] mt-2 tabular-nums">
                  {filledTodayIds.size} dari {students.length} santri sudah dievaluasi hari ini
                </p>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[#EFECE4]">
                {filteredStudentList.map((s) => {
                  const active = s.id === selectedStudentId;
                  const done = filledTodayIds.has(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedStudentId(s.id)}
                      className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        active ? 'bg-[#ECFDF5]' : 'hover:bg-[#F7F5F0]/70'
                      }`}
                    >
                      <StudentAvatar name={s.name} photoUrl={s.photoUrl} gender={s.gender} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-semibold truncate ${active ? 'text-[#065F46]' : 'text-[#1C2522]'}`}>
                          {s.studentNumber}. {s.name}
                        </p>
                        <p className="text-[11px] text-[#72807A]">
                          {done ? 'Sudah diisi hari ini' : 'Belum diisi'}
                        </p>
                      </div>
                      {done && <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 12-Field Saturday Form */}
            <div className="lg:col-span-8 bg-white border border-[#E6E1D6] rounded-xl p-6">
              {selectedStudent ? (
                <form onSubmit={handleSave} className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E6E1D6]">
                    <div className="flex items-center gap-3.5">
                      <StudentAvatar
                        name={selectedStudent.name}
                        photoUrl={selectedStudent.photoUrl}
                        gender={selectedStudent.gender}
                        size="md"
                      />
                      <div>
                        <p className="text-[11px] font-medium text-[#B8860B]">
                          Pekan ke-{currentWeekNum} · {formatIndonesianDate(todayKey, false)}
                        </p>
                        <h3 className="text-base font-bold text-[#1C2522]">{selectedStudent.name}</h3>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setWaModal({
                            open: true,
                            mode: 'student',
                            dateKey: todayKey,
                            studentId: selectedStudent.id,
                            useDraft: true,
                          })
                        }
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#FAF5E4] text-[#1C2522] border border-[#E8DCA8] text-xs font-semibold rounded-lg hover:bg-[#F3E9C9] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4 text-[#065F46]" />
                        Salin WA Anak Ini
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        {saving ? 'Menyimpan...' : existingTodayRecord ? 'Perbarui Catatan' : 'Simpan Evaluasi'}
                      </button>
                    </div>
                  </div>

                  {/* Evaluation Rating Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-[#1C2522] mb-2">
                      Predikat Evaluasi Pekan Ini
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {EVAL_OPTIONS.map((opt) => {
                        const m = EVALUATION_META[opt];
                        const active = evaluation === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setEvaluation(opt)}
                            className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#065F46] text-white border-[#065F46]'
                                : `${m.bg} ${m.text} ${m.border} hover:opacity-85`
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        1. Perkembangan Kemampuan Membaca Al-Qur&apos;an
                      </label>
                      <textarea
                        rows={2}
                        value={quranReading}
                        onChange={(e) => setQuranReading(e.target.value)}
                        maxLength={LIMITS.quranReading}
                        placeholder="Contoh: Iqra 4 halaman 12–16 / QS. Al-Baqarah ayat 10–20..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        2. Kelancaran Membaca
                      </label>
                      <input
                        type="text"
                        value={fluency}
                        onChange={(e) => setFluency(e.target.value)}
                        maxLength={LIMITS.weeklyField}
                        placeholder="Contoh: Mulai lancar, jeda sedikit..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        3. Ketepatan Makharijul Huruf
                      </label>
                      <input
                        type="text"
                        value={makharijulHuruf}
                        onChange={(e) => setMakharijulHuruf(e.target.value)}
                        maxLength={LIMITS.weeklyField}
                        placeholder="Contoh: Huruf ح dan خ perlu dilatih..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        4. Ketepatan Tajwid
                      </label>
                      <input
                        type="text"
                        value={tajwid}
                        onChange={(e) => setTajwid(e.target.value)}
                        maxLength={LIMITS.weeklyField}
                        placeholder="Contoh: Mad thabi'i sudah tepat..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        5. Konsentrasi Saat Pembelajaran
                      </label>
                      <input
                        type="text"
                        value={concentration}
                        onChange={(e) => setConcentration(e.target.value)}
                        maxLength={LIMITS.weeklyField}
                        placeholder="Contoh: Fokus penuh sepanjang halaqah..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        6. Kedisiplinan
                      </label>
                      <input
                        type="text"
                        value={discipline}
                        onChange={(e) => setDiscipline(e.target.value)}
                        maxLength={LIMITS.weeklyField}
                        placeholder="Contoh: Selalu hadir tepat waktu..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        7. Sikap dan Adab di Kelas
                      </label>
                      <input
                        type="text"
                        value={attitudeAndAdab}
                        onChange={(e) => setAttitudeAndAdab(e.target.value)}
                        maxLength={LIMITS.weeklyField}
                        placeholder="Contoh: Santun terhadap ustadzah & teman..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        8. Hal yang Sudah Dikuasai
                      </label>
                      <textarea
                        rows={2}
                        value={masteredSkills}
                        onChange={(e) => setMasteredSkills(e.target.value)}
                        maxLength={LIMITS.weeklyLong}
                        placeholder="Contoh: Mengenal huruf hijaiyah berharakat..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        9. Hal yang Masih Perlu Diperbaiki
                      </label>
                      <textarea
                        rows={2}
                        value={needsImprovement}
                        onChange={(e) => setNeedsImprovement(e.target.value)}
                        maxLength={LIMITS.weeklyLong}
                        placeholder="Contoh: Panjang pendek bacaan (mad)..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        10. Catatan Khusus Ustadzah (Detail Perkembangan)
                      </label>
                      <textarea
                        rows={4}
                        value={specialNote}
                        onChange={(e) => setSpecialNote(e.target.value)}
                        maxLength={LIMITS.specialNote}
                        placeholder="Tuliskan perkembangan anak secara detail pada pekan ini..."
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                      <p className="text-[11px] text-[#72807A] text-right mt-1 tabular-nums">
                        {specialNote.length}/{LIMITS.specialNote}
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                        11. Rekomendasi Pembelajaran untuk Pekan Berikutnya
                      </label>
                      <textarea
                        rows={2}
                        value={nextWeekRecommendation}
                        onChange={(e) => setNextWeekRecommendation(e.target.value)}
                        maxLength={LIMITS.weeklyLong}
                        placeholder="Contoh: Latihan ghunnah & murajaah di rumah bersama orang tua..."
                        className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                      />
                    </div>
                  </div>
                </form>
              ) : (
                <p className="text-sm text-[#72807A]">Pilih santri di sebelah kiri untuk mengisi evaluasi.</p>
              )}
            </div>
          </section>
        )
      ) : (
        /* History Archive Tab */
        <section className="space-y-4">
          <div className="bg-white border border-[#E6E1D6] rounded-xl p-4 flex flex-wrap items-center gap-3">
            <select
              value={historyFilterStudent}
              onChange={(e) => setHistoryFilterStudent(e.target.value)}
              className="px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg bg-white text-[#1C2522] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            >
              <option value="ALL">Semua Santri</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.studentNumber}. {s.name}
                </option>
              ))}
            </select>

            <select
              value={historyFilterDate}
              onChange={(e) => setHistoryFilterDate(e.target.value)}
              className="px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg bg-white text-[#1C2522] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            >
              <option value="ALL">Semua Tanggal Sabtu</option>
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  {formatIndonesianDate(d, true)}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-3 ml-auto">
              <span className="text-xs text-[#72807A] tabular-nums">
                {filteredHistory.length} catatan ditemukan
              </span>
              {availableDates.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setWaModal({
                      open: true,
                      mode: 'all',
                      dateKey: defaultWaDate,
                      studentId:
                        historyFilterStudent !== 'ALL'
                          ? historyFilterStudent
                          : filteredHistory[0]?.studentId || students[0]?.id || '',
                      useDraft: false,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C2522] bg-[#FAF5E4] border border-[#E8DCA8] rounded-lg hover:bg-[#F3E9C9] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#065F46]" />
                  Salin WA Seluruhnya
                </button>
              )}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="bg-white border border-[#E6E1D6] rounded-xl p-10 text-center">
              <p className="text-sm font-semibold text-[#1C2522]">Belum ada riwayat evaluasi Sabtu</p>
              <p className="text-xs text-[#72807A] mt-1">
                Setiap catatan yang disimpan pada hari Sabtu akan terarsip rapi per pekan di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredHistory.map((w) => {
                const evalMeta = EVALUATION_META[w.evaluation];
                return (
                  <article key={w.id} className="bg-white border border-[#E6E1D6] rounded-xl p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EFECE4]">
                      <div>
                        <p className="text-[11px] text-[#72807A]">
                          {formatIndonesianDate(w.date, true)} · Pekan ke-{w.weekNumber} · Oleh {w.recordedByName}
                        </p>
                        <h3 className="text-base font-bold text-[#1C2522]">{w.studentName}</h3>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className={`text-xs font-bold ${evalMeta.text}`}>
                          {evalMeta.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickCopyStudentWa(w)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#C6E8D9] rounded-lg hover:bg-[#DCFCE7] transition-colors cursor-pointer whitespace-nowrap"
                          title={`Salin format WA untuk ${w.studentName}`}
                        >
                          {copiedId === w.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Disalin
                            </>
                          ) : (
                            <>
                              <MessageCircle className="w-3.5 h-3.5" />
                              Salin WA
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2.5 text-xs">
                      {w.quranReading && (
                        <div className="md:col-span-2 lg:col-span-3">
                          <span className="font-semibold text-[#1C2522]">Bacaan Al-Qur&apos;an: </span>
                          <span className="text-[#52605B]">{w.quranReading}</span>
                        </div>
                      )}
                      {w.fluency && (
                        <div>
                          <span className="font-semibold text-[#1C2522]">Kelancaran: </span>
                          <span className="text-[#52605B]">{w.fluency}</span>
                        </div>
                      )}
                      {w.makharijulHuruf && (
                        <div>
                          <span className="font-semibold text-[#1C2522]">Makharijul Huruf: </span>
                          <span className="text-[#52605B]">{w.makharijulHuruf}</span>
                        </div>
                      )}
                      {w.tajwid && (
                        <div>
                          <span className="font-semibold text-[#1C2522]">Tajwid: </span>
                          <span className="text-[#52605B]">{w.tajwid}</span>
                        </div>
                      )}
                      {w.concentration && (
                        <div>
                          <span className="font-semibold text-[#1C2522]">Konsentrasi: </span>
                          <span className="text-[#52605B]">{w.concentration}</span>
                        </div>
                      )}
                      {w.discipline && (
                        <div>
                          <span className="font-semibold text-[#1C2522]">Kedisiplinan: </span>
                          <span className="text-[#52605B]">{w.discipline}</span>
                        </div>
                      )}
                      {w.attitudeAndAdab && (
                        <div>
                          <span className="font-semibold text-[#1C2522]">Sikap &amp; Adab: </span>
                          <span className="text-[#52605B]">{w.attitudeAndAdab}</span>
                        </div>
                      )}
                      {w.masteredSkills && (
                        <div>
                          <span className="font-semibold text-[#065F46]">Sudah Dikuasai: </span>
                          <span className="text-[#52605B]">{w.masteredSkills}</span>
                        </div>
                      )}
                      {w.needsImprovement && (
                        <div className="md:col-span-2">
                          <span className="font-semibold text-[#B45309]">Perlu Diperbaiki: </span>
                          <span className="text-[#52605B]">{w.needsImprovement}</span>
                        </div>
                      )}
                    </div>

                    {w.specialNote && (
                      <div className="bg-[#F7F5F0] rounded-lg p-3 text-xs text-[#1C2522] leading-relaxed">
                        <strong className="block text-[#065F46] mb-0.5">Catatan Khusus Ustadzah:</strong>
                        {w.specialNote}
                      </div>
                    )}

                    {w.nextWeekRecommendation && (
                      <p className="text-xs text-[#065F46]">
                        <strong>Rekomendasi Pekan Berikutnya:</strong> {w.nextWeekRecommendation}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
