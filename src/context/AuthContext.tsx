import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setSessionToken } from '../lib/api';
import { UserProfile, UserRole } from '../types';

export type StorageMode = 'kv' | 'file' | 'ephemeral';

export interface PortalRoleStatus {
  configured: boolean;
  envEnabled: boolean;
}

export type PortalsStatusMap = Record<UserRole, PortalRoleStatus>;

const DEFAULT_PORTALS_STATUS: PortalsStatusMap = {
  admin: { configured: false, envEnabled: false },
  ustadzah: { configured: false, envEnabled: false },
  mudir: { configured: false, envEnabled: false },
};

export interface AuthUser {
  uid: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  photoUrl: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  needsSetup: boolean;
  envAdminEnabled: boolean;
  envAdminMisconfigured: boolean;
  portals: PortalsStatusMap;
  storageMode: StorageMode;
  isAdmin: boolean;
  isMudir: boolean;
  isVerified: boolean;
  setupAdminPasscode: (password: string) => Promise<void>;
  loginWithRole: (role: UserRole, password: string) => Promise<UserRole>;
  refreshAuthStatus: () => Promise<void>;
  setPortalsLocal: (next: PortalsStatusMap) => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateProfileLocal: (updated: UserProfile) => void;
  clearSession: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envAdminEnabled, setEnvAdminEnabled] = useState(false);
  const [envAdminMisconfigured, setEnvAdminMisconfigured] = useState(false);
  const [portals, setPortals] = useState<PortalsStatusMap>(DEFAULT_PORTALS_STATUS);
  const [storageMode, setStorageMode] = useState<StorageMode>('file');

  const applyAuthenticatedUser = useCallback((token: string, nextUser: UserProfile) => {
    setSessionToken(token);
    setUser({
      uid: nextUser.uid,
      displayName: nextUser.displayName,
      role: nextUser.role,
      isActive: nextUser.isActive,
      photoUrl: nextUser.photoUrl || '',
    });
    setProfile(nextUser);
  }, []);

  const clearSession = useCallback(() => {
    setSessionToken(null);
    setUser(null);
    setProfile(null);
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const [status, session] = await Promise.all([
        apiRequest<{
          needsSetup: boolean;
          envAdminEnabled: boolean;
          envAdminMisconfigured?: boolean;
          portals?: PortalsStatusMap;
          storageMode?: StorageMode;
        }>('/api/auth/status'),
        apiRequest<{ authenticated: boolean; token?: string; user?: UserProfile }>(
          '/api/auth/session'
        ).catch(() => ({ authenticated: false as const })),
      ]);
      setNeedsSetup(Boolean(status?.needsSetup));
      setEnvAdminEnabled(Boolean(status?.envAdminEnabled));
      setEnvAdminMisconfigured(Boolean(status?.envAdminMisconfigured));
      if (status?.portals) {
        setPortals(status.portals);
      }
      if (
        status?.storageMode === 'kv' ||
        status?.storageMode === 'file' ||
        status?.storageMode === 'ephemeral'
      ) {
        setStorageMode(status.storageMode);
      }
      if (session?.authenticated && session.token && session.user) {
        applyAuthenticatedUser(session.token, session.user);
      }
    } catch (err) {
      console.error('Failed checking auth status:', err);
    } finally {
      setAuthReady(true);
    }
  }, [applyAuthenticatedUser]);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const setupAdminPasscode = useCallback(
    async (password: string) => {
      try {
        const res = await apiRequest<{
          token: string;
          user: UserProfile;
          portals?: PortalsStatusMap;
        }>('/api/auth/setup', {
          method: 'POST',
          body: JSON.stringify({ password }),
        });
        if (!res?.token || !res?.user) {
          throw new Error('Respons pembuatan kata sandi tidak valid. Silakan muat ulang halaman.');
        }
        applyAuthenticatedUser(res.token, res.user);
        setNeedsSetup(false);
        if (res.portals) {
          setPortals(res.portals);
        } else {
          setPortals((prev) => ({
            ...prev,
            admin: { configured: true, envEnabled: false },
          }));
        }
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status === 403) {
          setNeedsSetup(false);
        }
        throw err;
      }
    },
    [applyAuthenticatedUser]
  );

  const loginWithRole = useCallback(
    async (role: UserRole, password: string): Promise<UserRole> => {
      const attempt = () =>
        apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ role, password }),
        });
      let res: { token: string; user: UserProfile };
      try {
        res = await attempt();
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status === 0 || status === 502 || status === 503 || status === 504) {
          await new Promise((resolve) => window.setTimeout(resolve, 900));
          res = await attempt();
        } else {
          throw err;
        }
      }
      if (!res?.token || !res?.user) {
        throw new Error('Respons masuk tidak valid. Silakan muat ulang halaman dan coba lagi.');
      }
      applyAuthenticatedUser(res.token, res.user);
      return res.user.role;
    },
    [applyAuthenticatedUser]
  );

  const setPortalsLocal = useCallback((next: PortalsStatusMap) => {
    setPortals(next);
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const res = await apiRequest<{ ok: boolean; token?: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (res.token) {
      setSessionToken(res.token);
    }
  }, []);

  const updateProfileLocal = useCallback((updated: UserProfile) => {
    setProfile(updated);
    setUser({
      uid: updated.uid,
      displayName: updated.displayName,
      role: updated.role,
      isActive: updated.isActive,
      photoUrl: updated.photoUrl || '',
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless of network outcome
    }
    clearSession();
  }, [clearSession]);

  const isVerified = Boolean(user);
  const isAdmin = Boolean(user && user.role === 'admin');
  const isMudir = Boolean(user && user.role === 'mudir');

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        needsSetup,
        envAdminEnabled,
        envAdminMisconfigured,
        portals,
        storageMode,
        isAdmin,
        isMudir,
        isVerified,
        setupAdminPasscode,
        loginWithRole,
        refreshAuthStatus,
        setPortalsLocal,
        changePassword,
        updateProfileLocal,
        clearSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
