import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';
import { useToast } from './Toast';

const LOGIN_ARCH_IMG = '/src/assets/images/login_islamic_arch_1798460610190.jpg';
const PONDOK_EMBLEM_IMG = '/src/assets/images/pondok_emblem_1798460610143.jpg';

export function LoginPage() {
  const { needsSetup, envAdminMisconfigured, setupAdmin, loginWithName } = useAuth();
  const { notify } = useToast();

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Mohon masukkan nama lengkap (minimal 2 karakter).');
      return;
    }
    if (!password) {
      setError('Mohon masukkan kata sandi.');
      return;
    }
    if (needsSetup && password.length < 5) {
      setError('Kata sandi minimal 5 karakter.');
      return;
    }
    if (needsSetup && password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama. Mohon periksa kembali.');
      return;
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupAdmin(name.trim(), password);
        notify('Akun utama berhasil dibuat. Ahlan wa Sahlan!', 'success');
      } else {
        await loginWithName(name.trim(), password);
        notify('Ahlan wa Sahlan, berhasil masuk ke sistem.', 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk ke sistem.';
      if (msg.toLowerCase().includes('tidak sesuai')) {
        setError(
          `${msg} Gunakan nama lengkap akun (termasuk gelar jika terdaftar) dan pastikan huruf besar/kecil kata sandi sudah tepat.`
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
              alt="Lambang Pondok Qur'an Para Sahabat"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover border border-[#C59B27]/60 bg-[#FAF5E4]"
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
            Zona Waktu Sistem: Asia/Jakarta (WIB) · Akses Khusus Ustadzah &amp; Admin
          </p>
        </div>
      </div>

      {/* Right login / first-run setup form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-[440px]">
          {/* Mobile header */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <img
              src={PONDOK_EMBLEM_IMG}
              alt="Lambang Pondok Qur'an Para Sahabat"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover border border-[#C59B27]/50 bg-[#FAF5E4]"
            />
            <div>
              <h1 className="text-base font-bold text-[#1C2522] leading-tight">
                Sistem Laporan Harian Kelas Tahsin
              </h1>
              <p className="text-xs text-[#52605B]">Pondok Qur&apos;an Para Sahabat</p>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-7 sm:p-9">
            <p className="text-xs font-medium text-[#B8860B] mb-1">
              {needsSetup ? 'Pengaturan Awal Satu Kali' : 'Portal Admin & Ustadzah'}
            </p>
            <h1 className="text-2xl font-bold text-[#1C2522] tracking-tight mb-1.5">
              {needsSetup ? 'Buat Akun Utama' : 'Masuk ke Dashboard'}
            </h1>
            <p className="text-sm text-[#52605B] mb-6 leading-relaxed">
              {needsSetup
                ? 'Tentukan nama dan kata sandi Ustadzah / Admin utama untuk mulai menggunakan aplikasi.'
                : 'Masukkan nama Ustadzah atau Admin beserta kata sandi Anda.'}
            </p>

            {envAdminMisconfigured && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed"
              >
                Konfigurasi akun server belum lengkap. Pastikan kedua variabel{' '}
                <strong>ADMIN_NAME</strong> dan <strong>ADMIN_PASSCODE</strong> (minimal 4 karakter)
                sudah diisi pada pengaturan hosting lalu muat ulang/redeploy.
              </div>
            )}

            {needsSetup && (
              <div className="mb-5 p-3.5 rounded-xl bg-[#FAF5E4] border border-[#E8DCA8] flex items-start gap-2.5 text-xs text-[#6B500B] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#B8860B] shrink-0 mt-0.5" />
                <span>
                  Halaman ini hanya muncul satu kali sebelum akun utama tersimpan. Setelah dibuat,
                  aplikasi langsung terkunci dengan nama dan kata sandi tersebut.
                </span>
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
                <label htmlFor="auth-name" className="block text-xs font-semibold text-[#1C2522] mb-1.5">
                  Nama Ustadzah / Admin
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#72807A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Masukkan nama akun"
                    maxLength={100}
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-white border border-[#E6E1D6] rounded-lg text-[#1C2522] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[#1C2522] mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#72807A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={needsSetup ? 'Minimal 5 karakter' : 'Masukkan kata sandi'}
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint={needsSetup ? 'next' : 'go'}
                    required
                    minLength={needsSetup ? 5 : 1}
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

              {needsSetup && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-semibold text-[#1C2522] mb-1.5"
                  >
                    Ulangi Kata Sandi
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
                      minLength={5}
                      className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-white border border-[#E6E1D6] rounded-lg text-[#1C2522] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? 'Memproses...'
                  : needsSetup
                  ? 'Simpan & Masuk ke Dashboard'
                  : 'Masuk'}
              </button>
            </form>

            <p className="mt-5 text-[11px] text-[#72807A] leading-relaxed text-center">
              {needsSetup
                ? 'Akun tambahan dapat dibuat kapan saja oleh Admin melalui menu Pengaturan.'
                : 'Akses dilindungi dengan verifikasi server. Tidak ada nama atau kata sandi yang disimpan di browser.'}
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
