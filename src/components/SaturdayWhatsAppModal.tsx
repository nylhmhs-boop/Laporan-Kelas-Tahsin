import { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Copy, MessageCircle, User, Users, X } from 'lucide-react';
import {
  buildWhatsAppSaturdayAllReport,
  buildWhatsAppSaturdayStudentReport,
  copyTextToClipboard,
} from '../lib/whatsappFormat';
import { formatIndonesianDate, getWeekNumberFromDateKey } from '../lib/wib';
import { useToast } from './Toast';
import { Student, WeeklyDevelopmentRecord } from '../types';

export type SaturdayWaMode = 'student' | 'all';

interface SaturdayWhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  defaultMode?: SaturdayWaMode;
  defaultDate: string;
  defaultStudentId?: string;
  students: Student[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  draftRecord?: Parameters<typeof buildWhatsAppSaturdayStudentReport>[0]['record'] | null;
  pondokName?: string;
  ustadzahName?: string;
}

export function SaturdayWhatsAppModal({
  open,
  onClose,
  defaultMode = 'all',
  defaultDate,
  defaultStudentId = '',
  students,
  weeklyRecords,
  draftRecord = null,
  pondokName,
  ustadzahName,
}: SaturdayWhatsAppModalProps) {
  const { notify } = useToast();

  const availableDates = useMemo(() => {
    const set = new Set<string>();
    for (const w of weeklyRecords) set.add(w.date);
    if (defaultDate) set.add(defaultDate);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [weeklyRecords, defaultDate]);

  const [mode, setMode] = useState<SaturdayWaMode>(defaultMode);
  const [dateKey, setDateKey] = useState(defaultDate);
  const [studentId, setStudentId] = useState(defaultStudentId);
  const [detailed, setDetailed] = useState(true);
  const [customNote, setCustomNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(defaultMode);
    const resolvedDate =
      defaultDate && availableDates.includes(defaultDate)
        ? defaultDate
        : availableDates[0] || defaultDate;
    setDateKey(resolvedDate);
    if (defaultStudentId) {
      setStudentId(defaultStudentId);
    } else if (students.length > 0) {
      const firstRecorded = weeklyRecords.find((w) => w.date === resolvedDate);
      setStudentId(firstRecorded?.studentId || students[0].id);
    }
    setCopied(false);
  }, [open, defaultMode, defaultDate, defaultStudentId, availableDates, students, weeklyRecords]);

  const recordsForDate = useMemo(
    () => weeklyRecords.filter((w) => w.date === dateKey),
    [weeklyRecords, dateKey]
  );

  const selectedStudentRecord = useMemo(() => {
    if (draftRecord && draftRecord.date === dateKey && studentId === defaultStudentId) {
      return draftRecord;
    }
    return recordsForDate.find((w) => w.studentId === studentId) ?? null;
  }, [draftRecord, dateKey, studentId, defaultStudentId, recordsForDate]);

  const selectedStudentObj = useMemo(
    () => students.find((s) => s.id === studentId) ?? null,
    [students, studentId]
  );

  const message = useMemo(() => {
    if (mode === 'student') {
      if (!selectedStudentRecord) return '';
      return buildWhatsAppSaturdayStudentReport({
        record: selectedStudentRecord,
        pondokName,
        ustadzahName,
        customNote,
      });
    }
    return buildWhatsAppSaturdayAllReport({
      dateKey,
      weekNumber: getWeekNumberFromDateKey(dateKey),
      students,
      records: weeklyRecords,
      pondokName,
      ustadzahName,
      detailed,
      customNote,
    });
  }, [
    mode,
    selectedStudentRecord,
    dateKey,
    students,
    weeklyRecords,
    pondokName,
    ustadzahName,
    detailed,
    customNote,
  ]);

  if (!open) return null;

  const canCopy = Boolean(message.trim());

  const handleCopy = async () => {
    if (!canCopy) return;
    const ok = await copyTextToClipboard(message);
    if (ok) {
      setCopied(true);
      notify(
        mode === 'student' && selectedStudentRecord
          ? `Format WA catatan Sabtu ${selectedStudentRecord.studentName} berhasil disalin.`
          : `Format WA seluruh catatan Sabtu (${formatIndonesianDate(dateKey, false)}) berhasil disalin.`,
        'success'
      );
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      notify(
        'Gagal menyalin otomatis. Silakan tekan lama teks pratinjau lalu salin manual.',
        'error'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1C2522]/55 backdrop-blur-[1px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sat-wa-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white border border-[#E6E1D6] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6E1D6] flex items-center justify-between gap-3 bg-[#FAF8F4]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] border border-[#C6E8D9] text-[#065F46] flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="sat-wa-modal-title"
                className="text-sm sm:text-base font-bold text-[#1C2522] truncate"
              >
                Salin Format WA — Evaluasi Sabtu
              </h2>
              <p className="text-[11px] text-[#72807A] truncate">
                Pilih kirim per anak atau rekap seluruh santri yang rapi untuk orang tua
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#72807A] hover:text-[#1C2522] hover:bg-[#EFECE4] cursor-pointer"
            aria-label="Tutup jendela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Mode Toggle: Per Anak vs Seluruhnya */}
          <div
            className="grid grid-cols-2 gap-2 p-1 bg-[#F7F5F0] border border-[#E6E1D6] rounded-xl"
            role="tablist"
            aria-label="Pilih mode salin WA Sabtu"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'student'}
              onClick={() => {
                setMode('student');
                setCopied(false);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'student'
                  ? 'bg-[#065F46] text-white shadow-xs'
                  : 'text-[#52605B] hover:text-[#1C2522]'
              }`}
            >
              <User className="w-4 h-4" />
              Per Anak
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'all'}
              onClick={() => {
                setMode('all');
                setCopied(false);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'all'
                  ? 'bg-[#065F46] text-white shadow-xs'
                  : 'text-[#52605B] hover:text-[#1C2522]'
              }`}
            >
              <Users className="w-4 h-4" />
              Seluruh Santri ({recordsForDate.length})
            </button>
          </div>

          {/* Date & Student Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                Tanggal Hari Sabtu
              </label>
              <div className="flex items-center gap-2 bg-[#F7F5F0] border border-[#E6E1D6] rounded-lg px-3 py-2">
                <Calendar className="w-4 h-4 text-[#065F46] shrink-0" />
                <select
                  value={dateKey}
                  onChange={(e) => {
                    setDateKey(e.target.value);
                    setCopied(false);
                  }}
                  aria-label="Pilih tanggal Sabtu"
                  className="bg-transparent text-xs sm:text-sm font-medium text-[#1C2522] focus:outline-none w-full"
                >
                  {availableDates.map((d) => {
                    const count = weeklyRecords.filter((w) => w.date === d).length;
                    return (
                      <option key={d} value={d}>
                        {formatIndonesianDate(d, false)} ({count} catatan)
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {mode === 'student' ? (
              <div>
                <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                  Pilih Santri
                </label>
                <select
                  value={studentId}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    setCopied(false);
                  }}
                  aria-label="Pilih santri"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F7F5F0] border border-[#E6E1D6] rounded-lg text-[#1C2522] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
                >
                  {students.map((s) => {
                    const hasRec =
                      recordsForDate.some((w) => w.studentId === s.id) ||
                      Boolean(draftRecord && draftRecord.date === dateKey && s.id === defaultStudentId);
                    return (
                      <option key={s.id} value={s.id}>
                        {s.studentNumber}. {s.name} {hasRec ? '✓' : '(belum diisi)'}
                      </option>
                    );
                  })}
                </select>
              </div>
            ) : (
              <div className="flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 text-xs text-[#1C2522] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={detailed}
                    onChange={(e) => {
                      setDetailed(e.target.checked);
                      setCopied(false);
                    }}
                    className="accent-[#065F46] w-3.5 h-3.5"
                  />
                  Tampilkan rincian lengkap semua aspek
                </label>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="sat-wa-custom-note"
              className="block text-xs font-semibold text-[#1C2522] mb-1"
            >
              Pesan Tambahan untuk Orang Tua (opsional)
            </label>
            <textarea
              id="sat-wa-custom-note"
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              maxLength={400}
              placeholder="Contoh: Mohon terus dampingi murajaah di rumah akhir pekan ini."
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46] resize-none"
            />
          </div>

          {/* Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#1C2522]">
                {mode === 'student'
                  ? `Pratinjau Pesan WA · ${selectedStudentObj?.name || 'Santri'}`
                  : `Pratinjau Rekap WA · ${formatIndonesianDate(dateKey, false)}`}
              </span>
              {canCopy && (
                <span className="text-[11px] text-[#72807A] font-mono tabular-nums">
                  {message.length} karakter
                </span>
              )}
            </div>

            {mode === 'student' && !selectedStudentRecord ? (
              <div className="p-6 text-center bg-[#F7F5F0] border border-dashed border-[#D5CFC2] rounded-xl text-xs text-[#52605B]">
                Belum ada catatan evaluasi Sabtu untuk{' '}
                <strong>{selectedStudentObj?.name || 'santri ini'}</strong> pada{' '}
                {formatIndonesianDate(dateKey, false)}.
              </div>
            ) : (
              <textarea
                readOnly
                value={message}
                rows={13}
                aria-label="Pratinjau teks laporan WhatsApp evaluasi Sabtu"
                className="w-full p-3.5 text-xs leading-relaxed font-mono bg-[#F7F5F0] border border-[#E6E1D6] rounded-xl text-[#1C2522] focus:outline-none"
              />
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E6E1D6] bg-[#FAF8F4] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-[#52605B] bg-white border border-[#E6E1D6] rounded-lg hover:bg-[#F7F5F0] transition-colors cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!canCopy}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                Berhasil Disalin!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                {mode === 'student' ? 'Salin WA Per Anak' : 'Salin WA Seluruh Santri'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
