import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import {
  AttendanceRecord,
  ClassroomActivityRecord,
  DEFAULT_SETTINGS,
  PondokSettings,
  Student,
  WeeklyDevelopmentRecord,
} from '../types';

export interface TahsinDataState {
  students: Student[];
  activeStudents: Student[];
  attendance: AttendanceRecord[];
  activities: ClassroomActivityRecord[];
  weeklyRecords: WeeklyDevelopmentRecord[];
  settings: PondokSettings;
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
}

export function useTahsinData(
  authReady: boolean,
  uid: string | undefined,
  isVerified: boolean,
  _isAdmin: boolean,
  monthKey: string
): TahsinDataState {
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [activities, setActivities] = useState<ClassroomActivityRecord[]>([]);
  const [weeklyRecords, setWeeklyRecords] = useState<WeeklyDevelopmentRecord[]>([]);
  const [settings, setSettings] = useState<PondokSettings>({
    ...DEFAULT_SETTINGS,
    updatedBy: '',
  });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(
    async (showSpinner: boolean) => {
      if (!authReady || !uid || !isVerified || !monthKey) return;
      if (showSpinner) setLoading(true);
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
      } catch (err) {
        console.error('Failed loading tahsin data:', err);
      } finally {
        setLoading(false);
      }
    },
    [authReady, uid, isVerified, monthKey]
  );

  useEffect(() => {
    if (!authReady || !uid || !isVerified) {
      setStudents([]);
      setAttendance([]);
      setActivities([]);
      setWeeklyRecords([]);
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
    loadingStudents: loading,
    loadingMonthData: loading,
    loadingWeekly: loading,
    refresh,
  };
}
