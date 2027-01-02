import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider, useToast } from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './components/LoginPage';
import { AppLayout } from './components/AppLayout';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useTahsinData } from './hooks/useTahsinData';
import { getWibDateKey, getWibMonthKey } from './lib/wib';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { AttendancePage } from './pages/AttendancePage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { SaturdayDevelopmentPage } from './pages/SaturdayDevelopmentPage';
import { MonthlyRecapPage } from './pages/MonthlyRecapPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { MenuKey } from './types';

const PAGE_TITLES: Record<MenuKey, string> = {
  dashboard: 'Dashboard Kelas Tahsin',
  students: 'Data Master Santri & Santriwati',
  'attendance-0800': 'Absensi & Aktivitas Sesi 1 — 08.00 WIB',
  'attendance-1030': 'Absensi & Aktivitas Sesi 2 — 10.30 WIB',
  'attendance-1400': 'Absensi & Aktivitas Sesi 3 — 14.00 WIB',
  activities: 'Rekap Aktivitas Kelas',
  saturday: 'Perkembangan Hari Sabtu',
  monthly: 'Rekapitulasi Bulanan',
  reports: 'Laporan PDF, Excel & Cetak',
  settings: 'Pengaturan Sistem',
};

const MUDIR_ALLOWED_MENUS = new Set<MenuKey>(['activities', 'saturday', 'monthly']);

const MUDIR_PAGE_TITLES: Partial<Record<MenuKey, string>> = {
  activities: 'Rekapan Harian Kelas Tahsin',
  saturday: 'Rekapan Mingguan (Evaluasi Sabtu)',
  monthly: 'Rekapan Bulanan Kelas Tahsin',
};

function TahsinShell() {
  const {
    user,
    profile,
    authReady,
    isAdmin,
    isMudir,
    isVerified,
    storageMode,
    clearSession,
    logout,
  } = useAuth();
  const { notify } = useToast();
  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');

  useEffect(() => {
    if (isMudir && !MUDIR_ALLOWED_MENUS.has(activeMenu)) {
      setActiveMenu('activities');
    }
  }, [isMudir, activeMenu]);

  const effectiveMenu: MenuKey =
    isMudir && !MUDIR_ALLOWED_MENUS.has(activeMenu) ? 'activities' : activeMenu;

  const todayKey = getWibDateKey();
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [monthYear, setMonthYear] = useState<{ year: number; month: number }>(() => ({
    year: parseInt(todayKey.slice(0, 4), 10),
    month: parseInt(todayKey.slice(5, 7), 10),
  }));

  // Determine active monthKey based on current menu so queries stay strictly bounded
  const activeMonthKey =
    effectiveMenu === 'dashboard'
      ? getWibMonthKey(todayKey)
      : effectiveMenu === 'monthly' || effectiveMenu === 'reports'
      ? `${monthYear.year}-${String(monthYear.month).padStart(2, '0')}`
      : getWibMonthKey(selectedDate);

  const handleUnauthorized = useCallback(() => {
    clearSession();
    notify('Sesi Anda telah berakhir. Silakan masuk kembali.', 'error');
  }, [clearSession, notify]);

  const data = useTahsinData(
    authReady,
    user?.uid,
    isVerified,
    isAdmin,
    activeMonthKey,
    handleUnauthorized
  );
  const effectiveStorageMode = data.storageMode ?? storageMode;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] flex flex-col items-center justify-center p-6">
        <div className="w-10 h-10 border-4 border-[#E6E1D6] border-t-[#065F46] rounded-full animate-spin mb-4" />
        <p className="text-sm font-medium text-[#52605B]">Memuat Sistem Kelas Tahsin...</p>
      </div>
    );
  }

  if (!user || !isVerified) {
    return <LoginPage />;
  }

  // Account deactivated check
  if (profile && !profile.isActive && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E6E1D6] rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#1C2522] mb-2">Akun Dinonaktifkan</h1>
          <p className="text-sm text-[#52605B] leading-relaxed mb-6">
            Akses akun Anda sedang dinonaktifkan oleh Administrator Pondok Qur&apos;an Para Sahabat.
            Silakan hubungi Admin untuk mengaktifkan kembali.
          </p>
          <button
            type="button"
            onClick={logout}
            className="px-5 py-2.5 bg-[#065F46] text-white text-sm font-semibold rounded-lg hover:bg-[#044634] cursor-pointer"
          >
            Keluar Akun
          </button>
        </div>
      </div>
    );
  }

  const handleChangeDate = (newDate: string) => {
    setSelectedDate(newDate);
    setMonthYear({
      year: parseInt(newDate.slice(0, 4), 10),
      month: parseInt(newDate.slice(5, 7), 10),
    });
  };

  const handleChangeMonthYear = (year: number, month: number) => {
    setMonthYear({ year, month });
  };

  const currentPageTitle =
    (isMudir ? MUDIR_PAGE_TITLES[effectiveMenu] : undefined) || PAGE_TITLES[effectiveMenu];

  return (
    <AppLayout
      activeMenu={effectiveMenu}
      onSelectMenu={(key) => {
        if (isMudir && !MUDIR_ALLOWED_MENUS.has(key)) return;
        setActiveMenu(key);
      }}
      pageTitle={currentPageTitle}
    >
      {effectiveStorageMode === 'ephemeral' && (
        <div
          role="alert"
          className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-3 leading-relaxed no-print"
        >
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p>
            <strong>Penyimpanan belum permanen:</strong> Aplikasi sedang berjalan di server sementara
            sehingga data absensi dan aktivitas dapat terhapus saat server dimulai ulang. Agar data
            tersimpan permanen di semua perangkat, hubungkan database{' '}
            <strong>Upstash Redis</strong> melalui menu <em>Storage</em> di dashboard hosting lalu
            redeploy.
          </p>
        </div>
      )}

      {data.loadError && (
        <div
          role="alert"
          className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <p>{data.loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => void data.refresh()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-800 font-semibold hover:bg-red-100/60 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Coba Muat Ulang
          </button>
        </div>
      )}

      {!isMudir && effectiveMenu === 'dashboard' && (
        <DashboardPage
          todayKey={todayKey}
          students={data.activeStudents}
          attendance={data.attendance}
          activities={data.activities}
          weeklyRecords={data.weeklyRecords}
          settings={data.settings}
          loading={data.loadingStudents || data.loadingMonthData}
          onNavigate={setActiveMenu}
          onRefresh={data.refresh}
        />
      )}

      {!isMudir && effectiveMenu === 'students' && (
        <StudentsPage
          students={data.students}
          attendance={data.attendance}
          activities={data.activities}
          weeklyRecords={data.weeklyRecords}
          loading={data.loadingStudents}
          onRefresh={data.refresh}
        />
      )}

      {!isMudir && effectiveMenu === 'attendance-0800' && (
        <AttendancePage
          session="08:00"
          selectedDate={selectedDate}
          onChangeDate={handleChangeDate}
          students={data.activeStudents}
          attendance={data.attendance}
          activities={data.activities}
          pondokName={data.settings.pondokName}
          ustadzahName={data.settings.defaultUstadzahName}
          loading={data.loadingStudents || data.loadingMonthData}
          onRefresh={data.refresh}
        />
      )}

      {!isMudir && effectiveMenu === 'attendance-1030' && (
        <AttendancePage
          session="10:30"
          selectedDate={selectedDate}
          onChangeDate={handleChangeDate}
          students={data.activeStudents}
          attendance={data.attendance}
          activities={data.activities}
          pondokName={data.settings.pondokName}
          ustadzahName={data.settings.defaultUstadzahName}
          loading={data.loadingStudents || data.loadingMonthData}
          onRefresh={data.refresh}
        />
      )}

      {!isMudir && effectiveMenu === 'attendance-1400' && (
        <AttendancePage
          session="14:00"
          selectedDate={selectedDate}
          onChangeDate={handleChangeDate}
          students={data.activeStudents}
          attendance={data.attendance}
          activities={data.activities}
          pondokName={data.settings.pondokName}
          ustadzahName={data.settings.defaultUstadzahName}
          loading={data.loadingStudents || data.loadingMonthData}
          onRefresh={data.refresh}
        />
      )}

      {effectiveMenu === 'activities' && (
        <ActivitiesPage
          selectedDate={selectedDate}
          onChangeDate={handleChangeDate}
          students={data.activeStudents}
          attendance={data.attendance}
          activities={data.activities}
          pondokName={data.settings.pondokName}
          ustadzahName={data.settings.defaultUstadzahName}
          loading={data.loadingStudents || data.loadingMonthData}
          onNavigate={isMudir ? undefined : setActiveMenu}
          readOnly={isMudir}
          onRefresh={data.refresh}
        />
      )}

      {effectiveMenu === 'saturday' && (
        <SaturdayDevelopmentPage
          students={data.activeStudents}
          weeklyRecords={data.weeklyRecords}
          pondokName={data.settings.pondokName}
          ustadzahName={data.settings.defaultUstadzahName}
          loading={data.loadingStudents || data.loadingWeekly}
          readOnly={isMudir}
          onRefresh={data.refresh}
        />
      )}

      {effectiveMenu === 'monthly' && (
        <MonthlyRecapPage
          year={monthYear.year}
          month={monthYear.month}
          onChangeMonthYear={handleChangeMonthYear}
          students={data.activeStudents}
          attendance={data.attendance}
          activities={data.activities}
          weeklyRecords={data.weeklyRecords}
          loading={data.loadingStudents || data.loadingMonthData || data.loadingWeekly}
          readOnly={isMudir}
          onRefresh={data.refresh}
        />
      )}

      {!isMudir && effectiveMenu === 'reports' && (
        <ReportsPage
          selectedDate={selectedDate}
          onChangeDate={handleChangeDate}
          year={monthYear.year}
          month={monthYear.month}
          onChangeMonthYear={handleChangeMonthYear}
          students={data.activeStudents}
          attendance={data.attendance}
          activities={data.activities}
          weeklyRecords={data.weeklyRecords}
          settings={data.settings}
        />
      )}

      {!isMudir && effectiveMenu === 'settings' && (
        <SettingsPage settings={data.settings} onRefresh={data.refresh} />
      )}
    </AppLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <TahsinShell />
          <OfflineIndicator />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
