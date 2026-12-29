import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../lib/api';
import {
  AttendanceRecord,
  ClassroomActivityRecord,
  DEFAULT_SETTINGS,
  PondokSettings,
  Student,
  WeeklyDevelopmentRecord,
} from '../types';
import type { StorageMode } from '../context/AuthContext';

export interface TahsinDataState {
  students: Student[];
  activeStudents: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  settings: PondokSettings;
  storageMode: StorageMode | null;
  loadError: string;
  loadingStudents: boolean;
  loadingMonthData: boolean;
  loadingWeekly: boolean;
  refresh: () => Promise<void>;
}

interface BootstrapResponse {
  students: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  settings: PondokSettings;
  storageMode?: StorageMode;
}

export function useTahsinData(
  authReady: boolean,
  uid: string | undefined,
  isVerified: boolean,
  _isAdmin: boolean,
  monthKey: string,
  onUnauthorized?: () => void
): TahsinDataState {
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [activities, setActivities] = useState<ClassroomActivityRecord[]>([]);
  const [weeklyRecords, setWeeklyRecords] = useState<WeeklyDevelopmentRecord[]>([]);
  const [settings, setSettings] = useState<PondokSettings>({
    ...DEFAULT_SETTINGS,
    updatedBy: '',
  });
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(
    async (showSpinner: boolean) => {
      if (!authReady || !uid || !isVerified || !monthKey) return;
      if (showSpinner) setLoading(true);
      setLoadError('');
      try {
        const res = await apiRequest<BootstrapResponse>(
          `/api/bootstrap?monthKey=${encodeURIComponent(monthKey)}`
        );
        setStudents(Array.isArray(res.students) ? res.students : []);
        setAttendance(Array.isArray(res.attendance) ? res.attendance : []);
        setActivities(Array.isArray(res.activities) ? res.activities : []);
        setWeeklyRecords(Array.isArray(res.weeklyRecords) ? res.weeklyRecords : []);
        if (res.settings) {
          setSettings(res.settings);
        }
        if (
          res.storageMode === 'kv' ||
          res.storageMode === 'file' ||
          res.storageMode === 'ephemeral'
        ) {
          setStorageMode(res.storageMode);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized?.();
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal memuat data dari server. Silakan coba muat ulang.';
        setLoadError(msg);
        console.error('Failed loading tahsin data:', err);
      } finally {
        setLoading(false);
      }
    },
    [authReady, uid, isVerified, monthKey, onUnauthorized]
  );

  useEffect(() => {
    if (!authReady || !uid || !isVerified) {
      setStudents([]);
      setAttendance([]);
      setActivities([]);
      setWeeklyRecords([]);
      setLoadError('');
      setLoading(false);
      return;
    }
    void loadData(true);
  }, [authReady, uid, isVerified, monthKey, loadData]);

  const refresh = useCallback(async () => {
    await loadData(false);
  }, [loadData]);

  const activeStudents = students.filter((s) => s.isActive);

  return {
    students,
    activeStudents,
    attendance,
    activities,
    weeklyRecords,
    settings,
    storageMode,
    loadError,
    loadingStudents: loading,
    loadingMonthData: loading,
    loadingWeekly: loading,
    refresh,
  };
}
