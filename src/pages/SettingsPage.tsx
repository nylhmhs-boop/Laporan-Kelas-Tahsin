import React, { useEffect, useState } from 'react';
import { KeyRound, Save, Shield, Smartphone, UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useToast } from '../components/Toast';
import {
  createStaffUser,
  fetchUsers,
  savePondokSettings,
  updateMyProfile,
  updatePortalPasscodes,
  updateStaffUser,
} from '../lib/mutations';
import { setSessionToken } from '../lib/api';
import {
  LIMITS,
  PondokSettings,
  UserProfile,
  UserRole,
} from '../types';

interface SettingsPageProps {
  settings: PondokSettings;
  onRefresh?: () => Promise<void> | void;
}

export function SettingsPage({ settings, onRefresh }: SettingsPageProps) {
  const {
    user,
    profile,
    isAdmin,
    envAdminEnabled,
    portals,
    setPortalsLocal,
    changePassword,
    updateProfileLocal,
  } = useAuth();
  const { notify } = useToast();

  // Official pondok settings state (Admin editable)
  const [pondokName, setPondokName] = useState(settings.pondokName);
  const [programName, setProgramName] = useState(settings.programName);
  const [address, setAddress] = useState(settings.address);
  const [headmasterName, setHeadmasterName] = useState(settings.headmasterName);
  const [defaultUstadzahName, setDefaultUstadzahName] = useState(settings.defaultUstadzahName);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>(settings.semester);
  const [savingSettings, setSavingSettings] = useState(false);

  // Own profile state
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Change own password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Admin user management list
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<UserRole>('ustadzah');
  const [creatingStaff, setCreatingStaff] = useState(false);

  // Admin reset password modal-like inline state
  const [resetUid, setResetUid] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetting, setResetting] = useState(false);

  // Admin portal passcodes state (Admin, Ustadzah, Mudir)
  const [portalAdminPass, setPortalAdminPass] = useState('');
  const [portalUstadzahPass, setPortalUstadzahPass] = useState('');
  const [portalMudirPass, setPortalMudirPass] = useState('');
  const [showPortalPass, setShowPortalPass] = useState(false);
  const [savingPortals, setSavingPortals] = useState(false);

  const isPortalUser = Boolean(
    user?.uid === 'env-admin' ||
      user?.uid === 'portal-admin' ||
      user?.uid === 'portal-ustadzah' ||
      user?.uid === 'portal-mudir'
  );
  const isEnvAdmin = isPortalUser;

  useEffect(() => {
    setPondokName(settings.pondokName);
    setProgramName(settings.programName);
    setAddress(settings.address);
    setHeadmasterName(settings.headmasterName);
    setDefaultUstadzahName(settings.defaultUstadzahName);
    setAcademicYear(settings.academicYear);
    setSemester(settings.semester);
  }, [settings]);

  useEffect(() => {
    if (profile?.displayName) setDisplayName(profile.displayName);
  }, [profile?.displayName]);

  const loadStaff = async () => {
    if (!isAdmin || !user) return;
    try {
      const list = await fetchUsers();
      setStaffList(list);
    } catch (err) {
      console.error('Failed loading users:', err);
    }
  };

  useEffect(() => {
    void loadStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, user?.uid]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isEnvAdmin) return;
    if (displayName.trim().length < 2) {
      notify('Nama tampil minimal 2 karakter.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateMyProfile(displayName.trim().slice(0, LIMITS.displayName));
      updateProfileLocal(updated);
      notify('Profil Anda berhasil diperbarui.', 'success');
      await loadStaff();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui profil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 5) {
      notify('Kata sandi baru minimal 5 karakter.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      notify('Kata sandi Anda berhasil diubah.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setSavingSettings(true);
    try {
      await savePondokSettings(
        {
          uid: user.uid,
          name: profile?.displayName || 'Admin',
        },
        {
          pondokName,
          programName,
          address,
          headmasterName,
          defaultUstadzahName,
          academicYear,
          semester,
        }
      );
      await onRefresh?.();
      notify('Pengaturan resmi pondok berhasil disimpan.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newStaffName.trim().length < 2) {
      notify('Nama minimal 2 karakter.', 'error');
      return;
    }
    if (newStaffPassword.length < 5) {
      notify('Kata sandi minimal 5 karakter.', 'error');
      return;
    }
    setCreatingStaff(true);
    try {
      await createStaffUser({
        displayName: newStaffName.trim(),
        password: newStaffPassword,
        role: newStaffRole,
      });
      setNewStaffName('');
      setNewStaffPassword('');
      setNewStaffRole('ustadzah');
      await loadStaff();
      notify('Akun baru berhasil ditambahkan dan siap digunakan untuk masuk.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menambahkan akun.', 'error');
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleUpdateStaffRole = async (staff: UserProfile, role: UserRole) => {
    if (!isAdmin || staff.uid === user?.uid) return;
    try {
      await updateStaffUser(staff.uid, { role });
      await loadStaff();
      notify(
        `Peran ${staff.displayName} diubah menjadi ${
          role === 'admin' ? 'Admin' : role === 'mudir' ? 'Mudir' : 'Ustadzah'
        }.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengubah peran.', 'error');
    }
  };

  const handleToggleStaffActive = async (staff: UserProfile) => {
    if (!isAdmin || staff.uid === user?.uid) return;
    try {
      await updateStaffUser(staff.uid, { isActive: !staff.isActive });
      await loadStaff();
      notify(
        `${staff.displayName} berhasil ${!staff.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengubah status akun.', 'error');
    }
  };

  const handleResetStaffPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUid || resetPasswordVal.length < 5) {
      notify('Kata sandi baru minimal 5 karakter.', 'error');
      return;
    }
    setResetting(true);
    try {
      await updateStaffUser(resetUid, { newPassword: resetPasswordVal });
      setResetUid(null);
      setResetPasswordVal('');
      notify('Kata sandi pengguna berhasil direset.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mereset kata sandi.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleSavePortalPasscodes = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: { admin?: string; ustadzah?: string; mudir?: string } = {};
    if (portalAdminPass.trim()) payload.admin = portalAdminPass;
    if (portalUstadzahPass.trim()) payload.ustadzah = portalUstadzahPass;
    if (portalMudirPass.trim()) payload.mudir = portalMudirPass;

    if (Object.keys(payload).length === 0) {
      notify('Isi minimal satu kata sandi portal yang ingin diatur atau diubah.', 'info');
      return;
    }
    setSavingPortals(true);
    try {
      const res = await updatePortalPasscodes(payload);
      if (res.token) setSessionToken(res.token);
      if (res.portals) setPortalsLocal(res.portals);
      setPortalAdminPass('');
      setPortalUstadzahPass('');
      setPortalMudirPass('');
      const labels = res.updatedRoles.map((r) =>
        r === 'admin' ? 'Admin' : r === 'mudir' ? 'Mudir' : 'Ustadzah'
      );
      notify(`Kata sandi portal ${labels.join(', ')} berhasil disimpan.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan kata sandi portal.', 'error');
    } finally {
      setSavingPortals(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* PWA Install Card */}
      <section className="bg-[#FAF5E4] border border-[#E8DCA8] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-white border border-[#E8DCA8] text-[#065F46] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#1C2522]">Pasang Aplikasi di HP (PWA)</h2>
            <p className="text-xs text-[#52605B] mt-0.5 leading-relaxed">
              Tambahkan Kelas Tahsin ke layar utama HP Android atau iPhone agar dapat dibuka cepat
              layaknya aplikasi asli.
            </p>
          </div>
        </div>
        <PWAInstallButton variant="card" className="w-full sm:w-auto shrink-0" />
      </section>

      {/* Personal Profile */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <UserCheck className="w-5 h-5 text-[#065F46]" />
          <div>
            <h2 className="text-base font-bold text-[#1C2522]">Profil Akun Anda</h2>
            <p className="text-xs text-[#72807A]">
              Peran: <strong className="text-[#065F46]">{isAdmin ? 'Administrator' : 'Ustadzah'}</strong>
              {isEnvAdmin && envAdminEnabled ? ' · Akun Utama Server' : ''}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={LIMITS.displayName}
            disabled={isEnvAdmin}
            placeholder="Nama lengkap yang tampil pada laporan"
            className="flex-1 px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg disabled:bg-[#F7F5F0] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
          />
          {!isEnvAdmin && (
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          )}
        </form>
        {isEnvAdmin && (
          <p className="mt-2 text-xs text-[#72807A]">
            Nama akun portal mengikuti identitas pondok pada pengaturan laporan di bawah ini.
          </p>
        )}
      </section>

      {/* Admin Portal Passcode Management */}
      {isAdmin && (
        <section className="bg-white border border-[#E6E1D6] rounded-xl p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <KeyRound className="w-5 h-5 text-[#B8860B]" />
            <div>
              <h2 className="text-base font-bold text-[#1C2522]">
                Kode Akses Portal (Admin, Ustadzah &amp; Mudir)
              </h2>
              <p className="text-xs text-[#72807A]">
                Atur kata sandi untuk masing-masing portal login (cukup kata sandi tanpa nama). Biarkan kosong jika tidak ingin mengubah.
              </p>
            </div>
          </div>

          <form onSubmit={handleSavePortalPasscodes} className="space-y-4">
            {(portals.admin?.envEnabled || portals.ustadzah?.envEnabled || portals.mudir?.envEnabled) && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                <strong>Catatan Sinkronisasi:</strong> Portal yang bertanda{' '}
                <strong>Dari Server</strong> saat ini masih dikunci oleh variabel lingkungan hosting (
                <strong>ADMIN_PASSCODE</strong> / <strong>USTADZAH_PASSCODE</strong> /{' '}
                <strong>MUDIR_PASSCODE</strong>), sehingga tidak bisa diubah dari halaman ini. Hapus
                variabel tersebut di menu <strong>Secrets</strong> (AI Studio) atau{' '}
                <strong>Environment Variables</strong> (Vercel) lalu redeploy jika ingin mengatur
                semua kata sandi langsung di dalam aplikasi.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {([
                {
                  role: 'admin' as const,
                  label: 'Portal Admin',
                  envName: 'ADMIN_PASSCODE',
                  value: portalAdminPass,
                  setter: setPortalAdminPass,
                },
                {
                  role: 'ustadzah' as const,
                  label: 'Portal Ustadzah',
                  envName: 'USTADZAH_PASSCODE',
                  value: portalUstadzahPass,
                  setter: setPortalUstadzahPass,
                },
                {
                  role: 'mudir' as const,
                  label: 'Portal Mudir',
                  envName: 'MUDIR_PASSCODE',
                  value: portalMudirPass,
                  setter: setPortalMudirPass,
                },
              ]).map((item) => {
                const st = portals[item.role];
                return (
                  <div key={item.role} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[#1C2522]">{item.label}</label>
                      <span
                        className={`text-[10px] font-semibold ${
                          st?.configured ? 'text-[#065F46]' : 'text-amber-700'
                        }`}
                      >
                        {st?.envEnabled
                          ? 'Dari Server'
                          : st?.configured
                          ? 'Aktif'
                          : 'Belum Diatur'}
                      </span>
                    </div>
                    <input
                      type={showPortalPass ? 'text' : 'password'}
                      value={item.value}
                      onChange={(e) => item.setter(e.target.value)}
                      disabled={Boolean(st?.envEnabled)}
                      minLength={4}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder={
                        st?.envEnabled
                          ? `Diatur via ${item.envName}`
                          : st?.configured
                          ? 'Isi untuk mengganti'
                          : 'Minimal 4 karakter'
                      }
                      className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg disabled:bg-[#F7F5F0] disabled:text-[#72807A] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                    />
                  </div>
                );
              })}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#52605B] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showPortalPass}
                onChange={(e) => setShowPortalPass(e.target.checked)}
                className="rounded border-[#CFC9BC] text-[#065F46] focus:ring-[#065F46]/30"
              />
              Tampilkan kata sandi yang diketik
            </label>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#72807A] leading-relaxed">
                Kata sandi disimpan terenkripsi di server. Jika variabel{' '}
                <strong>ADMIN_PASSCODE</strong>, <strong>USTADZAH_PASSCODE</strong>, atau{' '}
                <strong>MUDIR_PASSCODE</strong> diisi pada hosting (Secrets/Vercel), nilainya selalu diprioritaskan.
              </p>
              <button
                type="submit"
                disabled={
                  savingPortals ||
                  (Boolean(portals.admin?.envEnabled) &&
                    Boolean(portals.ustadzah?.envEnabled) &&
                    Boolean(portals.mudir?.envEnabled))
                }
                className="inline-flex items-center justify-center gap-2 px-5 py-2 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" />
                {savingPortals ? 'Menyimpan...' : 'Simpan Kode Akses'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Change Own Password */}
      {!isEnvAdmin && (
        <section className="bg-white border border-[#E6E1D6] rounded-xl p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <KeyRound className="w-5 h-5 text-[#B8860B]" />
            <div>
              <h2 className="text-base font-bold text-[#1C2522]">Ubah Kata Sandi</h2>
              <p className="text-xs text-[#72807A]">
                Perbarui kata sandi masuk Anda secara berkala agar akun tetap aman.
              </p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#1C2522] mb-1">Kata Sandi Lama</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder="Kata sandi saat ini"
                className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C2522] mb-1">Kata Sandi Baru</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={5}
                placeholder="Minimal 5 karakter"
                className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              {savingPassword ? 'Mengubah...' : 'Simpan Sandi'}
            </button>
          </form>
        </section>
      )}

      {/* Official Letterhead Settings */}
      <section className="bg-white border border-[#E6E1D6] rounded-xl p-6">
        <div className="mb-5">
          <h2 className="text-base font-bold text-[#1C2522]">Pengaturan Identitas Pondok &amp; Laporan</h2>
          <p className="text-xs text-[#72807A]">
            {isAdmin
              ? 'Digunakan sebagai kop surat resmi dan kolom tanda tangan pada laporan PDF, Excel, dan cetak.'
              : 'Hanya Administrator yang dapat mengubah pengaturan identitas pondok.'}
          </p>
        </div>

        <form onSubmit={handleSaveSettings} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1C2522] mb-1">Nama Pondok</label>
            <input
              type="text"
              value={pondokName}
              onChange={(e) => setPondokName(e.target.value)}
              maxLength={LIMITS.pondokName}
              disabled={!isAdmin}
              className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg disabled:bg-[#F7F5F0] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1C2522] mb-1">Judul Program Laporan</label>
            <input
              type="text"
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              maxLength={LIMITS.programName}
              disabled={!isAdmin}
              className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg disabled:bg-[#F7F5F0] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#1C2522] mb-1">Alamat Pondok</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={LIMITS.address}
              disabled={!isAdmin}
              className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg disabled:bg-[#F7F5F0] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1C2522] mb-1">Nama Kepala Pondok</label>
            <input
              type="text"
              value={headmasterName}
              onChange={(e) => setHeadmasterName(e.target.value)}
              maxLength={LIMITS.personName}
              disabled={!isAdmin}
              className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg disabled:bg-[#F7F5F0] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1C2522] mb-1">Nama Ustadzah Pengampu</label>
            <input
              type="text"
              value={defaultUstadzahName}
              onChange={(e) => setDefaultUstadzahName(e.target.value)}
              maxLength={LIMITS.personName}
              disabled={!isAdmin}
              className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg disabled:bg-[#F7F5F0] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1C2522] mb-1">Tahun Ajaran</label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              maxLength={LIMITS.academicYear}
              disabled={!isAdmin}
              className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg disabled:bg-[#F7F5F0] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1C2522] mb-1">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value as 'Ganjil' | 'Genap')}
              disabled={!isAdmin}
              className="w-full px-3.5 py-2 text-sm border border-[#E6E1D6] rounded-lg bg-white disabled:bg-[#F7F5F0] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>

          {isAdmin && (
            <div className="md:col-span-2 pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Admin Staff Access Management */}
      {isAdmin && (
        <section className="bg-white border border-[#E6E1D6] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E1D6] flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#B8860B]" />
            <div>
              <h2 className="text-base font-bold text-[#1C2522]">Kelola Pengguna &amp; Peran</h2>
              <p className="text-xs text-[#72807A]">
                Tambahkan akun Ustadzah atau Admin baru dengan nama dan kata sandi
              </p>
            </div>
          </div>

          {/* Add Staff Form */}
          <form
            onSubmit={handleCreateStaff}
            className="p-5 bg-[#FAF8F4] border-b border-[#E6E1D6] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-semibold text-[#1C2522] mb-1">Nama Pengguna</label>
              <input
                type="text"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                required
                maxLength={LIMITS.displayName}
                placeholder="Nama Ustadzah / Admin"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C2522] mb-1">Kata Sandi</label>
              <input
                type="password"
                value={newStaffPassword}
                onChange={(e) => setNewStaffPassword(e.target.value)}
                required
                minLength={5}
                placeholder="Minimal 5 karakter"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C2522] mb-1">Peran</label>
              <select
                value={newStaffRole}
                onChange={(e) => setNewStaffRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E6E1D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#065F46]/25"
              >
                <option value="ustadzah">Ustadzah</option>
                <option value="mudir">Mudir</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingStaff}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              {creatingStaff ? 'Menambah...' : 'Tambah Akun'}
            </button>
          </form>

          {/* Reset password inline panel */}
          {resetUid && (
            <form
              onSubmit={handleResetStaffPassword}
              className="px-6 py-3.5 bg-[#FAF5E4] border-b border-[#E8DCA8] flex flex-col sm:flex-row sm:items-center gap-3"
            >
              <span className="text-xs font-semibold text-[#6B500B]">
                Reset kata sandi untuk{' '}
                {staffList.find((s) => s.uid === resetUid)?.displayName || 'pengguna'}:
              </span>
              <input
                type="password"
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                required
                minLength={5}
                placeholder="Kata sandi baru (min. 5 karakter)"
                className="flex-1 px-3 py-1.5 text-sm bg-white border border-[#E8DCA8] rounded-lg focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={resetting}
                  className="px-3.5 py-1.5 bg-[#065F46] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {resetting ? 'Menyimpan...' : 'Simpan'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetUid(null);
                    setResetPasswordVal('');
                  }}
                  className="px-3 py-1.5 bg-white border border-[#E6E1D6] text-xs font-semibold text-[#52605B] rounded-lg cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F5F0] border-b border-[#E6E1D6] text-xs font-semibold text-[#52605B]">
                  <th className="py-3 px-6">Nama</th>
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {staffList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 px-6 text-center text-xs text-[#72807A]">
                      Belum ada akun tersimpan di daftar ini. Tambahkan akun Ustadzah atau Admin di atas.
                    </td>
                  </tr>
                ) : (
                  staffList.map((staff) => (
                    <tr key={staff.uid} className="hover:bg-[#F7F5F0]/50">
                      <td className="py-3 px-6 font-semibold text-[#1C2522]">
                        {staff.displayName}
                        {staff.uid === user?.uid && (
                          <span className="ml-2 text-[11px] font-normal text-[#72807A]">(Anda)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#52605B]">
                        {staff.uid === user?.uid ? (
                          <span>
                            {staff.role === 'admin'
                              ? 'Admin'
                              : staff.role === 'mudir'
                              ? 'Mudir'
                              : 'Ustadzah'}
                          </span>
                        ) : (
                          <select
                            value={staff.role}
                            onChange={(e) => handleUpdateStaffRole(staff, e.target.value as UserRole)}
                            className="px-2.5 py-1 border border-[#E6E1D6] rounded-md bg-white text-xs"
                          >
                            <option value="ustadzah">Ustadzah</option>
                            <option value="mudir">Mudir</option>
                            <option value="admin">Admin</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span className={staff.isActive ? 'text-[#065F46]' : 'text-red-700'}>
                          {staff.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right space-x-3">
                        {staff.uid !== user?.uid && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setResetUid(staff.uid);
                                setResetPasswordVal('');
                              }}
                              className="text-xs font-semibold text-[#B8860B] hover:underline cursor-pointer"
                            >
                              Reset Sandi
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStaffActive(staff)}
                              className="text-xs font-semibold text-[#065F46] hover:underline cursor-pointer"
                            >
                              {staff.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
