import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  Clock,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';
import { formatIndonesianDate, getWibDateKey, getWibTimeString, isTodaySaturdayWib } from '../lib/wib';
import { MenuKey } from '../types';

const PONDOK_EMBLEM_IMG = '/assets/aistudio/WhatsApp_Image_2026-12-29_at_20.43.31_1271264a.jpeg';

interface NavItem {
  key: MenuKey;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard },
  { key: 'students', label: 'Data Santri', shortLabel: 'Santri', icon: Users },
  { key: 'attendance-0800', label: 'Sesi 08.00', shortLabel: '08.00', icon: Clock },
  { key: 'attendance-1030', label: 'Sesi 10.30', shortLabel: '10.30', icon: Clock },
  { key: 'attendance-1400', label: 'Sesi 14.00', shortLabel: '14.00', icon: Clock },
  { key: 'activities', label: 'Rekap Aktivitas', shortLabel: 'Aktivitas', icon: BookOpen },
  { key: 'saturday', label: 'Evaluasi Sabtu', shortLabel: 'Sabtu', icon: CalendarCheck },
  { key: 'monthly', label: 'Rekap Bulanan', shortLabel: 'Rekap', icon: BarChart3 },
  { key: 'reports', label: 'Laporan PDF/Excel', shortLabel: 'Laporan', icon: FileSpreadsheet },
  { key: 'settings', label: 'Pengaturan', shortLabel: 'Pengaturan', icon: Settings },
];

const MUDIR_NAV_ITEMS: NavItem[] = [
  { key: 'activities', label: 'Rekapan Harian', shortLabel: 'Harian', icon: BookOpen },
  { key: 'saturday', label: 'Rekapan Mingguan', shortLabel: 'Mingguan', icon: CalendarCheck },
  { key: 'monthly', label: 'Rekapan Bulanan', shortLabel: 'Bulanan', icon: BarChart3 },
];

interface AppLayoutProps {
  activeMenu: MenuKey;
  onSelectMenu: (key: MenuKey) => void;
  pageTitle: string;
  children: React.ReactNode;
}

export function AppLayout({ activeMenu, onSelectMenu, pageTitle, children }: AppLayoutProps) {
  const { user, profile, isAdmin, isMudir, logout } = useAuth();
  const [wibTime, setWibTime] = useState(() => getWibTimeString());
  const [wibDate, setWibDate] = useState(() => getWibDateKey());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setWibTime(getWibTimeString());
      setWibDate(getWibDateKey());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const isSaturday = isTodaySaturdayWib();
  const displayName = profile?.displayName || user?.displayName || 'Pengguna';
  const roleLabel = isAdmin ? 'Admin' : isMudir ? 'Mudir' : 'Ustadzah';
  const visibleNavItems = isMudir ? MUDIR_NAV_ITEMS : NAV_ITEMS;

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex flex-col overflow-x-hidden">
      {/* Top Header + Horizontal Navigation */}
      <header className="sticky top-0 z-40 bg-[#043628] text-white shadow-sm no-print">
        {/* Top brand & utility row */}
        <div className="max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectMenu(isMudir ? 'activities' : 'dashboard')}
            className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left cursor-pointer"
          >
            <img
              src={PONDOK_EMBLEM_IMG}
              alt="Logo Pondok Qur'an Para Sahabat"
              className="h-9 sm:h-10 w-auto rounded-lg object-contain px-1.5 py-0.5 bg-white shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold text-white leading-tight truncate">
                Kelas Tahsin
              </p>
              <p className="text-[11px] text-[#E8DCA8] truncate">
                Pondok Qur&apos;an Para Sahabat
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden lg:flex items-center gap-2 text-xs text-white/80 pr-2 border-r border-white/15">
              <span className="whitespace-nowrap">{formatIndonesianDate(wibDate, true)}</span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="font-mono font-semibold text-[#E8DCA8] tabular-nums whitespace-nowrap">
                {wibTime}
              </span>
            </div>

            <div className="hidden sm:flex flex-col items-end leading-tight max-w-[160px]">
              <span className="text-xs font-semibold text-white truncate max-w-full">
                {displayName}
              </span>
              <span className="text-[10px] text-[#E8DCA8]">{roleLabel}</span>
            </div>

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-white/90 bg-white/10 hover:bg-red-900/70 hover:text-white border border-white/15 transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Logout"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Top Menu Navigation Bar (always visible across desktop, tablet, and mobile) */}
        <nav
          aria-label="Menu Utama"
          className="bg-[#065F46] border-t border-white/10"
        >
          <div className="max-w-[1360px] mx-auto px-2 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeMenu === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectMenu(item.key)}
                  className={`relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2.5 sm:py-3 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#E8DCA8] text-white bg-white/10 font-semibold'
                      : 'border-transparent text-white/80 hover:text-white hover:bg-white/6'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#E8DCA8]' : 'text-white/65'
                    }`}
                  />
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                  {item.key === 'saturday' && isSaturday && (
                    <Sparkles
                      className="w-3 h-3 text-[#E8DCA8] shrink-0"
                      aria-label="Hari Sabtu"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Secondary Context Title Strip */}
      <div className="bg-white border-b border-[#E6E1D6] no-print">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
          <h1 className="text-sm sm:text-base font-bold text-[#1C2522] truncate">{pageTitle}</h1>
          <div className="lg:hidden flex items-center gap-2 text-[11px] text-[#52605B] shrink-0">
            <span className="hidden sm:inline">{formatIndonesianDate(wibDate, false)}</span>
            <span className="font-mono font-semibold text-[#065F46] tabular-nums">{wibTime}</span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto min-w-0">
        {children}
      </main>
    </div>
  );
}
