import React, { useEffect, useState } from 'react';
import { BookOpen, Crown, Eye, EyeOff, Lock, Shield, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { useToast } from './Toast';

const LOGIN_ARCH_IMG = '/src/assets/images/login_islamic_arch_1798460610190.jpg';
const PONDOK_EMBLEM_IMG = '/assets/aistudio/WhatsApp_Image_2026-12-29_at_20.43.31_1271264a.jpeg';

interface PortalConfig {
  role: UserRole;
  label: string;
  title: string;
  subtitle: string;
  placeholder: string;
  envKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PORTAL_LIST: PortalConfig[] = [
  {
    role: 'admin',
    label: 'Admin',
    title: 'Login Admin',
    subtitle: 'Akses penuh pengelolaan data santri, laporan, pengaturan pondok, dan kode akses portal.',
    placeholder: 'Masukkan kata sandi Admin',
    envKey: 'ADMIN_PASSCODE',
    icon: Shield,
  },
  {
    role: 'ustadzah',
    label: 'Ustadzah',
    title: 'Login Ustadzah',
    subtitle: 'Akses pencatatan absensi & aktivitas 3 sesi, evaluasi hari Sabtu, dan salin laporan WA.',
    placeholder: 'Masukkan kata sandi Ustadzah',
    envKey: 'USTADZAH_PASSCODE',
    icon: BookOpen,
  },
  {
    role: 'mudir',
    label: 'Mudir',
    title: 'Login Mudir',
    subtitle: 'Akses khusus pemantauan rekapan harian, mingguan, dan bulanan Kelas Tahsin.',
    placeholder: 'Masukkan kata sandi Mudir',
    envKey: 'MUDIR_PASSCODE',
    icon: Crown,
  },
];

export function LoginPage() {
  const {
    needsSetup,
    envAdminMisconfigured,
    portals,
    storageMode,
    setupAdminPasscode,
    loginWithRole,
  } = useAuth();
  const { notify } = useToast();

  const [selectedRole, setSelectedRole] = useState<UserRole>('ustadzah');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (needsSetup) {
      setSelectedRole('admin');
    }
  }, [needsSetup]);

  const activePortal =
    PORTAL_LIST.find((p) => p.role === selectedRole) ?? PORTAL_LIST[0];
  const isAdminFirstRunSetup = selectedRole === 'admin' && needsSetup;
  const isRoleConfigured = portals[selectedRole]?.configured ?? false;

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setPassword('');
    setConfirmPassword('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!password) {
      setError('Mohon masukkan kata sandi.');
      return;
    }
    if (isAdminFirstRunSetup) {
      if (password.trim().length < 4) {
        setError('Kata sandi minimal 4 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak sama. Mohon periksa kembali.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isAdminFirstRunSetup) {
        await setupAdminPasscode(password);
        notify('Kata sandi portal Admin berhasil dibuat. Ahlan wa Sahlan!', 'success');
      } else {
        const loggedRole = await loginWithRole(selectedRole, password);
        const roleLabel =
          loggedRole === 'admin'
            ? 'Admin'
            : loggedRole === 'mudir'
            ? 'Mudir'
            : 'Ustadzah';
        notify(`Ahlan wa Sahlan, berhasil masuk sebagai ${roleLabel}.`, 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk ke sistem.';
      if (msg.toLowerCase().includes('tidak sesuai')) {
        setError(
          `${msg} Pastikan Anda memilih portal yang benar dan huruf besar/kecil kata sandi sudah tepat.`
        );
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex flex-col lg:flex-row items-stretch">
      {/* Left architectural panel */}
      <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-[#044634]">
        {!imgFailed ? (
          <img
            src={LOGIN_ARCH_IMG}
            alt="Arsitektur Pondok Qur'an Para Sahabat"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#065F46] via-[#044634] to-[#022C22]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/95 via-[#044634]/55 to-[#044634]/30" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3.5">
            <img
              src={PONDOK_EMBLEM_IMG}
              alt="Logo Pondok Qur'an Para Sahabat"
              className="h-12 w-auto rounded-xl object-contain px-2 py-1 bg-white border border-white/25 shadow-sm shrink-0"
            />
            <div>
              <p className="text-sm font-semibold tracking-wide text-[#F3E9C9]">
                Pondok Qur&apos;an Para Sahabat
              </p>
              <p className="text-xs text-white/75">Administrasi Akademik Kelas Tahsin</p>
            </div>
          </div>

          <div className="max-w-md">
            <p className="font-arabic text-2xl text-[#E8DCA8] mb-3 leading-relaxed" dir="rtl">
              بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
            </p>
            <h2 className="text-3xl font-bold leading-tight text-white mb-4">
              Sistem Laporan Harian Kelas Tahsin
            </h2>
            <p className="text-sm text-white/85 leading-relaxed mb-8">
              Platform terpadu untuk memantau kehadiran harian tiga sesi (08.00, 10.30, dan 14.00 WIB),
              aktivitas kelas, catatan perkembangan mingguan setiap hari Sabtu, serta rekapitulasi
              bulanan otomatis bagi 18 santri dan santriwati.
            </p>
            <div className="grid grid-cols-3 gap-4 border-t border-white/20 pt-5 text-xs">
              <div>
                <p className="font-mono text-lg font-semibold text-[#E8DCA8] tabular-nums">18</p>
                <p className="text-white/75">Santri &amp; Santriwati</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold text-[#E8DCA8] tabular-nums">3 Sesi</p>
                <p className="text-white/75">Absensi Harian WIB</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold text-[#E8DCA8] tabular-nums">Sabtu</p>
                <p className="text-white/75">Evaluasi Mingguan</p>
              </div>
            </div>
          </div>

          <p className="text-xs text-white/60">
            Zona Waktu Sistem: Asia/Jakarta (WIB) · Portal Admin, Ustadzah &amp; Mudir
          </p>
        </div>
      </div>

      {/* Right 3-portal login form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-[460px]">
          {/* Mobile header */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <img
              src={PONDOK_EMBLEM_IMG}
              alt="Logo Pondok Qur'an Para Sahabat"
              className="h-11 w-auto rounded-xl object-contain px-1.5 py-1 bg-white border border-[#E6E1D6] shrink-0"
            />
            <div>
              <h1 className="text-base font-bold text-[#1C2522] leading-tight">
                Sistem Laporan Harian Kelas Tahsin
              </h1>
              <p className="text-xs text-[#52605B]">Pondok Qur&apos;an Para Sahabat</p>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-6 sm:p-9">
            <p className="text-xs font-medium text-[#B8860B] mb-1">
              Portal Masuk · Cukup Kata Sandi
            </p>
            <h1 className="text-2xl font-bold text-[#1C2522] tracking-tight mb-4">
              {isAdminFirstRunSetup ? 'Atur Kata Sandi Admin' : activePortal.title}
            </h1>

            {/* 3 Portal Role Tabs */}
            <div
              role="tablist"
              aria-label="Pilih portal login"
              className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#F7F5F0] border border-[#E6E1D6] rounded-xl mb-5"
            >
              {PORTAL_LIST.map((portal) => {
                const Icon = portal.icon;
                const active = selectedRole === portal.role;
                return (
                  <button
                    key={portal.role}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectRole(portal.role)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#065F46] text-white shadow-sm'
                        : 'text-[#52605B] hover:text-[#1C2522] hover:bg-white/70'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#E8DCA8]' : 'text-[#065F46]'}`} />
                    <span>{portal.label}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-sm text-[#52605B] mb-5 leading-relaxed">
              {isAdminFirstRunSetup
                ? 'Tentukan kata sandi awal portal Admin. Setelah masuk, Anda dapat mengatur kata sandi Ustadzah dan Mudir melalui menu Pengaturan.'
                : activePortal.subtitle}
            </p>

            {storageMode === 'ephemeral' && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed"
              >
                <strong>Penyimpanan sementara aktif:</strong> Hubungkan{' '}
                <strong>Upstash Redis</strong> di menu <strong>Storage</strong> Vercel lalu{' '}
                <strong>Redeploy</strong> agar kata sandi dan data santri tersimpan permanen dan
                sinkron di semua perangkat.
              </div>
            )}

            {envAdminMisconfigured && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed"
              >
                Konfigurasi kata sandi server belum lengkap (minimal 4 karakter). Periksa variabel{' '}
                <strong>ADMIN_PASSCODE</strong>, <strong>USTADZAH_PASSCODE</strong>, atau{' '}
                <strong>MUDIR_PASSCODE</strong> pada pengaturan hosting lalu redeploy.
              </div>
            )}

            {isAdminFirstRunSetup && (
              <div className="mb-5 p-3.5 rounded-xl bg-[#FAF5E4] border border-[#E8DCA8] flex items-start gap-2.5 text-xs text-[#6B500B] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#B8860B] shrink-0 mt-0.5" />
                <span>
                  Pengaturan awal satu kali sebelum kata sandi Admin tersimpan di server.
                </span>
              </div>
            )}

            {!isAdminFirstRunSetup && !isRoleConfigured && (
              <div
                role="status"
                className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed"
              >
                Kata sandi <strong>{activePortal.title}</strong> belum diatur.{' '}
                {needsSetup ? (
                  <>
                    Silakan pilih tab{' '}
                    <button
                      type="button"
                      onClick={() => handleSelectRole('admin')}
                      className="font-bold underline cursor-pointer"
                    >
                      Admin
                    </button>{' '}
                    untuk pengaturan awal, atau atur variabel{' '}
                    <strong>{activePortal.envKey}</strong> di server.
                  </>
                ) : (
                  <>
                    Atur melalui portal <strong>Admin → Pengaturan</strong> atau variabel server{' '}
                    <strong>{activePortal.envKey}</strong>.
                  </>
                )}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[#1C2522] mb-1.5"
                >
                  Kata Sandi {activePortal.label}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#72807A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      isAdminFirstRunSetup
                        ? 'Minimal 4 karakter'
                        : activePortal.placeholder
                    }
                    autoComplete={isAdminFirstRunSetup ? 'new-password' : 'current-password'}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint={isAdminFirstRunSetup ? 'next' : 'go'}
                    required
                    minLength={isAdminFirstRunSetup ? 4 : 1}
                    className="w-full pl-10 pr-10 py-2.5 text-base sm:text-sm bg-white border border-[#E6E1D6] rounded-lg text-[#1C2522] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#72807A] hover:text-[#1C2522] cursor-pointer"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isAdminFirstRunSetup && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-semibold text-[#1C2522] mb-1.5"
                  >
                    Ulangi Kata Sandi Admin
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#72807A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ketik ulang kata sandi"
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="go"
                      required
                      minLength={4}
                      className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-white border border-[#E6E1D6] rounded-lg text-[#1C2522] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || (!isAdminFirstRunSetup && !isRoleConfigured)}
                className="w-full py-2.5 px-4 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? 'Memproses...'
                  : isAdminFirstRunSetup
                  ? 'Simpan & Masuk sebagai Admin'
                  : `Masuk sebagai ${activePortal.label}`}
              </button>
            </form>

            <p className="mt-5 text-[11px] text-[#72807A] leading-relaxed text-center">
              Akses dilindungi dengan verifikasi server. Tidak ada kata sandi yang disimpan di browser.
            </p>

            <div className="mt-4 pt-4 border-t border-[#EFECE4]">
              <PWAInstallButton variant="subtle" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
