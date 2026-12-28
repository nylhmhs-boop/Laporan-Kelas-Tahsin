import { MONTH_NAMES_ID } from '../types';

export const WIB_TIMEZONE = 'Asia/Jakarta';

/** Returns current date key in YYYY-MM-DD format strictly using Asia/Jakarta (WIB). */
export function getWibDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Returns current month key in YYYY-MM format using WIB. */
export function getWibMonthKey(dateKey: string = getWibDateKey()): string {
  return dateKey.slice(0, 7);
}

/** Returns current time string in HH:mm WIB format. */
export function getWibTimeString(date: Date = new Date()): string {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatted.replace('.', ':')} WIB`;
}

/** Returns Indonesian weekday name (Senin..Minggu) for a given Date in WIB. */
export function getWibDayName(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    weekday: 'long',
  }).format(date);
}

/** Parses YYYY-MM-DD into a safe UTC midday Date for deterministic day-of-week math. */
function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0));
}

/** Returns Indonesian weekday name for a YYYY-MM-DD key. */
export function getDayNameFromDateKey(dateKey: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    weekday: 'long',
  }).format(parseDateKey(dateKey));
}

/** Checks if a given YYYY-MM-DD date is Saturday (Hari Sabtu). */
export function isSaturdayDateKey(dateKey: string): boolean {
  return parseDateKey(dateKey).getUTCDay() === 6;
}

/** Checks if right now in Asia/Jakarta (WIB) is Saturday. */
export function isTodaySaturdayWib(): boolean {
  return isSaturdayDateKey(getWibDateKey());
}

/** Formats YYYY-MM-DD to e.g. "Senin, 28 Desember 2026". */
export function formatIndonesianDate(dateKey: string, includeDay = true): string {
  const parts = dateKey.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateKey;
  const [year, month, day] = parts;
  const monthLabel = MONTH_NAMES_ID[month - 1] ?? '';
  if (!includeDay) return `${day} ${monthLabel} ${year}`;
  const dayName = getDayNameFromDateKey(dateKey);
  return `${dayName}, ${day} ${monthLabel} ${year}`;
}

/** Formats month number & year e.g. "Desember 2026". */
export function formatMonthYear(year: number, month: number): string {
  return `${MONTH_NAMES_ID[month - 1] ?? ''} ${year}`;
}

/** Returns ISO-like week number (1..53) for a YYYY-MM-DD date key. */
export function getWeekNumberFromDateKey(dateKey: string): number {
  const d = parseDateKey(dateKey);
  const startOfYear = new Date(Date.UTC(d.getUTCFullYear(), 0, 1, 12, 0, 0));
  const diffDays = Math.floor((d.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
  return Math.min(53, Math.max(1, Math.floor(diffDays / 7) + 1));
}

/** Returns all Saturdays (YYYY-MM-DD) within a given year/month. */
export function getSaturdaysInMonth(year: number, month: number): string[] {
  const result: string[] = [];
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    if (dt.getUTCDay() === 6) {
      const mm = String(month).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      result.push(`${year}-${mm}-${dd}`);
    }
  }
  return result;
}
