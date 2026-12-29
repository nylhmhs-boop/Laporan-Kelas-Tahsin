import React, { useMemo, useRef, useState } from 'react';
import {
  Database,
  History,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StudentAvatar } from '../components/StudentAvatar';
import {
  deleteStudent,
  saveStudent,
  seedInitialStudents,
  toggleStudentActive,
  uploadStudentPhoto,
} from '../lib/mutations';
import { computeStatusCounts } from '../lib/recap';
import { formatIndonesianDate } from '../lib/wib';
import {
  ACTIVITY_META,
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  ClassroomActivityRecord,
  EVALUATION_META,
  Gender,
  LIMITS,
  Student,
  WeeklyDevelopmentRecord,
  getActivitySession,
} from '../types';

interface StudentsPageProps {
  students: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  loading: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function StudentsPage({
  students,
  attendance,
  activities,
  weeklyRecords,
  loading,
  onRefresh,
}: StudentsPageProps) {
  const { user, profile, isAdmin } = useAuth();
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [historyStudent, setHistoryStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Form states
  const [formNumber, setFormNumber] = useState(1);
  const [formName, setFormName] = useState('');
  const [formGender, setFormGender] = useState<Gender>('L');
  const [formPhotoUrl, setFormPhotoUrl] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formActive, setFormActive] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter === 'active' && !s.isActive) return false;
      if (statusFilter === 'inactive' && s.isActive) return false;
      if (q && !s.name.toLowerCase().includes(q) && !String(s.studentNumber).includes(q)) return false;
      return true;
    });
  }, [students, search, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    const nextNum = students.reduce((m, s) => Math.max(m, s.studentNumber), 0) + 1;
    setFormNumber(nextNum);
    setFormName('');
    setFormGender('L');
    setFormPhotoUrl('');
    setFormNotes('');
    setFormActive(true);
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setFormNumber(s.studentNumber);
    setFormName(s.name);
    setFormGender(s.gender);
    setFormPhotoUrl(s.photoUrl || '');
    setFormNotes(s.notes || '');
    setFormActive(s.isActive);
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      notify('Ukuran foto maksimal 3 MB.', 'error');
      return;
    }
    setUploadingPhoto(true);
    try {
      const targetId = editing?.id || `temp-${Date.now()}`;
      const url = await uploadStudentPhoto(targetId, file);
      setFormPhotoUrl(url);
      notify('Foto santri berhasil diunggah.', 'success');
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah foto. Pastikan format JPG/PNG/WEBP atau masukkan URL HTTPS.',
        'error'
      );
      console.error(err);
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (formName.trim().length < 2) {
      notify('Nama santri minimal 2 karakter.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveStudent(
        { uid: user.uid, name: profile?.displayName || 'Admin' },
        {
          id: editing?.id,
          studentNumber: formNumber,
          name: formName.toUpperCase(),
          gender: formGender,
          photoUrl: formPhotoUrl,
          isActive: formActive,
          notes: formNotes,
        }
      );
      await onRefresh?.();
      notify(editing ? 'Data santri berhasil diperbarui.' : 'Santri baru berhasil ditambahkan.', 'success');
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan data santri.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s: Student) => {
    try {
      await toggleStudentActive(s);
      await onRefresh?.();
      notify(
        s.isActive ? `${s.name} dinonaktifkan.` : `${s.name} diaktifkan kembali.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengubah status santri.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteStudent(deleteTarget.id);
      await onRefresh?.();
      notify(`Data ${deleteTarget.name} berhasil dihapus.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus data santri.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const created = await seedInitialStudents({
        uid: user.uid,
        name: profile?.displayName || 'Admin',
      });
      if (created > 0) await onRefresh?.();
      notify(
        created > 0
          ? `${created} santri awal berhasil dimuat.`
          : 'Seluruh 18 santri awal sudah tersedia.',
        created > 0 ? 'success' : 'info'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat data awal.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const historyAtt = useMemo(
    () =>
      historyStudent
        ? attendance
            .filter((r) => r.studentId === historyStudent.id)
            .sort((a, b) => b.date.localeCompare(a.date) || b.session.localeCompare(a.session))
        : [],
    [attendance, historyStudent]
  );

  const historyAct = useMemo(
    () =>
      historyStudent
        ? activities
            .filter((r) => r.studentId === historyStudent.id)
            .sort(
              (a, b) =>
                b.date.localeCompare(a.date) ||
                getActivitySession(b).localeCompare(getActivitySession(a))
            )
        : [],
    [activities, historyStudent]
  );

  const historyWk = useMemo(
    () =>
      historyStudent
        ? weeklyRecords
            .filter((r) => r.studentId === historyStudent.id)
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [weeklyRecords, historyStudent]
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-[#E6E1D6] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#72807A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor urut santri..."
              className="w-full pl-10 pr-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
            />
          </div>

          {isAdmin && (
            <div className="inline-flex p-1 bg-[#F7F5F0] border border-[#E6E1D6] rounded-lg self-start">
              {(
                [
                  ['all', 'Semua'],
                  ['active', 'Aktif'],
                  ['inactive', 'Nonaktif'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === key
                      ? 'bg-white text-[#065F46] shadow-xs'
                      : 'text-[#52605B] hover:text-[#1C2522]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            {students.length < 18 && (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#8C6407] bg-[#FAF5E4] border border-[#E8DCA8] rounded-lg hover:bg-[#F3E9C9] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Database className="w-4 h-4" />
                {seeding ? 'Memuat...' : 'Muat 18 Santri Awal'}
              </button>
            )}
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Santri
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E6E1D6] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E6E1D6] flex items-center justify-between text-xs text-[#72807A]">
          <span>
            Menampilkan <strong className="text-[#1C2522] font-mono tabular-nums">{filtered.length}</strong> santri
          </span>
          {!isAdmin && <span>Mode lihat Ustadzah · Edit data master khusus Admin</span>}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#72807A]">Memuat data santri...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#1C2522]">Belum ada data santri yang cocok</p>
            <p className="text-xs text-[#72807A] mt-1">
              {students.length === 0 && isAdmin
                ? 'Klik "Muat 18 Santri Awal" untuk mengisi daftar santri Kelas Tahsin.'
                : 'Ubah kata kunci pencarian atau filter status.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F5F0] border-b border-[#E6E1D6] text-xs font-semibold text-[#52605B]">
                  <th className="py-3 px-4 w-14 text-center">No</th>
                  <th className="py-3 px-4">Nama Santri</th>
                  <th className="py-3 px-4 text-center">L/P</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Kehadiran Bulan Ini</th>
                  <th className="py-3 px-4 text-right">Evaluasi Sabtu</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {filtered.map((s) => {
                  const sAtt = attendance.filter((r) => r.studentId === s.id);
                  const counts = computeStatusCounts(sAtt);
                  const wkCount = weeklyRecords.filter((w) => w.studentId === s.id).length;

                  return (
                    <tr key={s.id} className="hover:bg-[#F7F5F0]/60 transition-colors">
                      <td className="py-3 px-4 text-center font-mono text-xs text-[#72807A] tabular-nums">
                        {s.studentNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <StudentAvatar name={s.name} photoUrl={s.photoUrl} gender={s.gender} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1C2522] truncate">{s.name}</p>
                            {s.notes && (
                              <p className="text-[11px] text-[#72807A] truncate max-w-xs">{s.notes}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center text-xs font-medium text-[#52605B]">
                        {s.gender === 'L' ? 'L' : 'P'}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span className={s.isActive ? 'text-[#065F46]' : 'text-[#72807A]'}>
                          {s.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#1C2522]">
                        {counts.totalFilled > 0 ? `${counts.attendancePct}%` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#52605B]">
                        {wkCount} pekan
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setHistoryStudent(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#065F46] hover:bg-[#ECFDF5] rounded-md transition-colors cursor-pointer"
                            title="Lihat riwayat santri"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Riwayat</span>
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                className="p-1.5 text-[#52605B] hover:text-[#065F46] hover:bg-[#F7F5F0] rounded-md transition-colors cursor-pointer"
                                title="Edit data santri"
                                aria-label={`Edit ${s.name}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(s)}
                                className="p-1.5 text-[#52605B] hover:text-[#B45309] hover:bg-amber-50 rounded-md transition-colors cursor-pointer"
                                title={s.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                aria-label={s.isActive ? `Nonaktifkan ${s.name}` : `Aktifkan ${s.name}`}
                              >
                                <Power className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(s)}
                                className="p-1.5 text-[#52605B] hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                title="Hapus santri"
                                aria-label={`Hapus ${s.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C2522]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E6E1D6] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-[#1C2522]">
                {editing ? 'Edit Data Santri' : 'Tambah Santri Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#72807A] hover:text-[#1C2522] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center gap-4 pb-4 border-b border-[#E6E1D6]">
                <StudentAvatar
                  name={formName || 'Santri'}
                  photoUrl={formPhotoUrl}
                  gender={formGender}
                  size="lg"
                />
                <div className="flex-1 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#C6E8D9] rounded-lg hover:bg-[#DCFCE7] cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingPhoto ? 'Mengunggah...' : 'Unggah Foto Santri'}
                  </button>
                  <p className="text-[11px] text-[#72807A]">
                    Format JPG/PNG/WEBP maks. 3 MB (tersimpan otomatis di server)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C2522] mb-1">No. Urut</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={formNumber}
                    onChange={(e) => setFormNumber(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2 text-sm border border-[#E6E1D6] rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-[#1C2522] mb-1">Jenis Kelamin</label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value as Gender)}
                    className="w-full px-3 py-2 text-sm border border-[#E6E1D6] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                  >
                    <option value="L">Laki-laki (Santri)</option>
                    <option value="P">Perempuan (Santriwati)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C2522] mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  maxLength={LIMITS.studentName}
                  required
                  placeholder="Contoh: AHMAD NAFIZ"
                  className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C2522] mb-1">
                  URL Foto (Opsional)
                </label>
                <input
                  type="url"
                  value={formPhotoUrl}
                  onChange={(e) => setFormPhotoUrl(e.target.value)}
                  maxLength={LIMITS.photoUrl}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C2522] mb-1">Catatan Singkat</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  maxLength={LIMITS.studentNotes}
                  placeholder="Contoh: Jilid Iqra / Juz saat ini atau catatan khusus..."
                  className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-[#1C2522] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="rounded border-[#E6E1D6] text-[#065F46] focus:ring-[#065F46]"
                />
                Status Santri Aktif
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E6E1D6]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#52605B] bg-[#F7F5F0] border border-[#E6E1D6] rounded-lg hover:bg-[#EDE9DF] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#065F46] rounded-lg hover:bg-[#044634] cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student History Modal */}
      {historyStudent && (
        <div
          className="fixed inset-0 z-50 bg-[#1C2522]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E6E1D6] rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E6E1D6] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <StudentAvatar
                  name={historyStudent.name}
                  photoUrl={historyStudent.photoUrl}
                  gender={historyStudent.gender}
                  size="md"
                />
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#1C2522] truncate">
                    Riwayat Laporan · {historyStudent.name}
                  </h3>
                  <p className="text-xs text-[#72807A]">
                    No. {historyStudent.studentNumber} · {historyStudent.gender === 'L' ? 'Santri' : 'Santriwati'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryStudent(null)}
                className="p-1.5 text-[#72807A] hover:text-[#1C2522] cursor-pointer"
                aria-label="Tutup riwayat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Attendance History */}
              <div>
                <h4 className="text-sm font-bold text-[#1C2522] mb-2.5">
                  Riwayat Absensi Bulan Terpilih ({historyAtt.length})
                </h4>
                {historyAtt.length === 0 ? (
                  <p className="text-xs text-[#72807A] bg-[#F7F5F0] p-3 rounded-lg">
                    Belum ada catatan absensi pada bulan yang sedang dipilih.
                  </p>
                ) : (
                  <div className="border border-[#E6E1D6] rounded-lg divide-y divide-[#EFECE4] max-h-52 overflow-y-auto">
                    {historyAtt.map((r) => (
                      <div key={r.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-medium text-[#1C2522]">
                            {formatIndonesianDate(r.date, true)}
                          </span>
                          <span className="text-[#72807A]"> · Sesi {r.session} WIB</span>
                          {r.note && <p className="text-[#72807A] mt-0.5">{r.note}</p>}
                        </div>
                        <span className={`font-semibold shrink-0 ${ATTENDANCE_STATUS_META[r.status].text}`}>
                          {ATTENDANCE_STATUS_META[r.status].label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Activity History */}
              <div>
                <h4 className="text-sm font-bold text-[#1C2522] mb-2.5">
                  Riwayat Aktivitas Kelas ({historyAct.length})
                </h4>
                {historyAct.length === 0 ? (
                  <p className="text-xs text-[#72807A] bg-[#F7F5F0] p-3 rounded-lg">
                    Belum ada catatan aktivitas kelas pada bulan yang sedang dipilih.
                  </p>
                ) : (
                  <div className="border border-[#E6E1D6] rounded-lg divide-y divide-[#EFECE4] max-h-48 overflow-y-auto">
                    {historyAct.map((r) => (
                      <div key={r.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-medium text-[#1C2522]">
                            {formatIndonesianDate(r.date, true)} · {getActivitySession(r).replace(':', '.')} WIB
                          </span>
                          {r.note && <p className="text-[#72807A] mt-0.5">{r.note}</p>}
                        </div>
                        <span className={`font-semibold shrink-0 ${ACTIVITY_META[r.activity].text}`}>
                          {ACTIVITY_META[r.activity].label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Weekly Saturday History */}
              <div>
                <h4 className="text-sm font-bold text-[#1C2522] mb-2.5">
                  Riwayat Evaluasi Hari Sabtu ({historyWk.length})
                </h4>
                {historyWk.length === 0 ? (
                  <p className="text-xs text-[#72807A] bg-[#F7F5F0] p-3 rounded-lg">
                    Belum ada catatan evaluasi mingguan hari Sabtu untuk santri ini.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {historyWk.map((w) => (
                      <div key={w.id} className="border border-[#E6E1D6] rounded-lg p-3.5 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1C2522]">
                            {formatIndonesianDate(w.date, true)} · Pekan {w.weekNumber}
                          </span>
                          <span className={`font-bold ${EVALUATION_META[w.evaluation].text}`}>
                            {EVALUATION_META[w.evaluation].label}
                          </span>
                        </div>
                        {w.quranReading && (
                          <p className="text-[#52605B]">
                            <strong className="text-[#1C2522]">Bacaan:</strong> {w.quranReading}
                          </p>
                        )}
                        {w.specialNote && (
                          <p className="text-[#52605B]">
                            <strong className="text-[#1C2522]">Catatan Ustadzah:</strong> {w.specialNote}
                          </p>
                        )}
                        {w.nextWeekRecommendation && (
                          <p className="text-[#065F46]">
                            <strong>Rekomendasi:</strong> {w.nextWeekRecommendation}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Data Santri?"
        description={`Apakah Anda yakin ingin menghapus data "${deleteTarget?.name ?? ''}"? Riwayat laporan sebelumnya tetap tersimpan di database, namun santri tidak lagi muncul di daftar aktif.`}
        confirmLabel="Ya, Hapus"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
