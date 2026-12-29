import { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Clock, Copy, MessageCircle, X } from 'lucide-react';
import { buildWhatsAppDailyReport, copyTextToClipboard } from '../lib/whatsappFormat';
import { useToast } from './Toast';
import {
  ATTENDANCE_SESSIONS,
  AttendanceRecord,
  AttendanceSession,
  ClassroomActivityRecord,
  SESSION_INFO,
  Student,
  getActivitySession,
} from '../types';

interface WhatsAppCopyModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  defaultSession?: AttendanceSession;
  students: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  pondokName?: string;
  ustadzahName?: string;
}

export function WhatsAppCopyModal({
  open,
  onClose,
  defaultDate,
  defaultSession = '08:00',
  students,
  attendance,
  activities,
  pondokName,
  ustadzahName,
}: WhatsAppCopyModalProps) {
  const { notify } = useToast();
  const [dateKey, setDateKey] = useState(defaultDate);
  const [selectedSession, setSelectedSession] = useState<AttendanceSession>(defaultSession);
  const [includeAttendance, setIncludeAttendance] = useState(true);
  const [includeActivities, setIncludeActivities] = useState(true);
  const [includeStudentDetails, setIncludeStudentDetails] = useState(true);
  const [customNote, setCustomNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setDateKey(defaultDate);
      setSelectedSession(defaultSession);
      setCopied(false);
    }
  }, [open, defaultDate, defaultSession]);

  const sessionMeta = SESSION_INFO[selectedSession];

  const sessionStatusCounts = useMemo(() => {
    const out: Record<AttendanceSession, { att: number; act: number }> = {
      '08:00': { att: 0, act: 0 },
      '10:30': { att: 0, act: 0 },
      '14:00': { att: 0, act: 0 },
    };
    for (const r of attendance) {
      if (r.date === dateKey && out[r.session]) {
        out[r.session].att += 1;
      }
    }
    for (const r of activities) {
      if (r.date === dateKey) {
        const sess = getActivitySession(r);
        out[sess].act += 1;
      }
    }
    return out;
  }, [attendance, activities, dateKey]);

  const message = useMemo(
    () =>
      buildWhatsAppDailyReport({
        dateKey,
        session: selectedSession,
        students,
        attendance,
        activities,
        pondokName,
        ustadzahName,
        includeAttendance,
        includeActivities,
        includeStudentDetails,
        customNote,
      }),
    [
      dateKey,
      selectedSession,
      students,
      attendance,
      activities,
      pondokName,
      ustadzahName,
      includeAttendance,
      includeActivities,
      includeStudentDetails,
      customNote,
    ]
  );

  if (!open) return null;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(message);
    if (ok) {
      setCopied(true);
      notify(
        `Format WA ${sessionMeta.full} berhasil disalin. Silakan tempel di grup orang tua.`,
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
      aria-labelledby="wa-modal-title"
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
              <h2 id="wa-modal-title" className="text-sm sm:text-base font-bold text-[#1C2522] truncate">
                Salin Format WA — Per Sesi
              </h2>
              <p className="text-[11px] text-[#72807A] truncate">
                Hanya 1 jam pembelajaran agar rapi &amp; mudah dibaca orang tua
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
          {/* Session Picker */}
          <div>
            <p className="text-xs font-semibold text-[#1C2522] mb-2 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#065F46]" />
              Pilih Jam / Sesi yang Akan Disalin
            </p>
            <div className="grid grid-cols-3 gap-2">
              {ATTENDANCE_SESSIONS.map((sess) => {
                const info = SESSION_INFO[sess];
                const active = selectedSession === sess;
                const sc = sessionStatusCounts[sess];
                return (
                  <button
                    key={sess}
                    type="button"
                    onClick={() => {
                      setSelectedSession(sess);
                      setCopied(false);
                    }}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#065F46] text-white border-[#065F46]'
                        : 'bg-[#F7F5F0]/70 text-[#1C2522] border-[#E6E1D6] hover:bg-[#ECFDF5]/60'
                    }`}
                  >
                    <p className={`text-[11px] font-bold ${active ? 'text-[#E8DCA8]' : 'text-[#065F46]'}`}>
                      {info.label}
                    </p>
                    <p className="font-mono text-xs font-semibold tabular-nums mt-0.5">
                      {info.clock.replace(' WIB', '')} WIB
                    </p>
                    <p
                      className={`text-[10px] mt-1 tabular-nums ${
                        active ? 'text-white/80' : 'text-[#72807A]'
                      }`}
                    >
                      Abs {sc.att} · Akt {sc.act}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="flex items-center gap-2 bg-[#F7F5F0] border border-[#E6E1D6] rounded-lg px-3 py-2 w-full sm:w-auto">
              <Calendar className="w-4 h-4 text-[#065F46] shrink-0" />
              <input
                type="date"
                value={dateKey}
                onChange={(e) => {
                  if (e.target.value) setDateKey(e.target.value);
                }}
                aria-label="Pilih tanggal laporan WA"
                className="bg-transparent text-sm font-mono font-medium text-[#1C2522] focus:outline-none w-full"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#1C2522]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAttendance}
                  onChange={(e) => setIncludeAttendance(e.target.checked)}
                  className="accent-[#065F46] w-3.5 h-3.5"
                />
                Absensi sesi ini
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeActivities}
                  onChange={(e) => setIncludeActivities(e.target.checked)}
                  className="accent-[#065F46] w-3.5 h-3.5"
                />
                Aktivitas sesi ini
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeStudentDetails}
                  onChange={(e) => setIncludeStudentDetails(e.target.checked)}
                  className="accent-[#065F46] w-3.5 h-3.5"
                />
                Detail nama santri
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="wa-custom-note" className="block text-xs font-semibold text-[#1C2522] mb-1">
              Catatan Tambahan untuk Orang Tua (opsional)
            </label>
            <textarea
              id="wa-custom-note"
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              maxLength={400}
              placeholder="Contoh: Mohon diingatkan muroja'ah di rumah sebelum sesi berikutnya."
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46] resize-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#1C2522]">
                Pratinjau Pesan WA · {sessionMeta.full}
              </span>
              <span className="text-[11px] text-[#72807A] font-mono tabular-nums">
                {message.length} karakter
              </span>
            </div>
            <textarea
              readOnly
              value={message}
              rows={12}
              aria-label="Pratinjau teks laporan WhatsApp"
              className="w-full p-3.5 text-xs leading-relaxed font-mono bg-[#F7F5F0] border border-[#E6E1D6] rounded-xl text-[#1C2522] focus:outline-none"
            />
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
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                Berhasil Disalin!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Salin WA ({sessionMeta.clock.replace(' WIB', '')} WIB)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
