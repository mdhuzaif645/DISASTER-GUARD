import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS, type TranslationDictionary } from '../i18n/translations';
import { apiRequest, setApiAccessToken } from '../services/api';
import type { LanguageCode, SystemHealthStatus, UserProfile, UserRole } from '../types/domain';

interface AuthContextValue {
  user: UserProfile | null;
  isDemo: boolean;
  loading: boolean;
  initializing: boolean;
  health: SystemHealthStatus | null;
  language: LanguageCode;
  t: TranslationDictionary;
  setLanguage: (lang: LanguageCode) => void;
  loginWithSupabase: (params: {
    email: string;
    password: string;
    selectedPortalRole: UserRole;
  }) => Promise<{ redirectTo: string }>;
  enterDemoMode: (role: UserRole, userId?: string) => Promise<{ redirectTo: string }>;
  resetDemoMode: () => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshHealth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LANG_STORAGE_KEY = 'disasterguard_lang';
const DEMO_SESSION_KEY = 'disasterguard_demo_session';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState<boolean>(() => {
    try {
      return Boolean(typeof sessionStorage !== 'undefined' && sessionStorage.getItem(DEMO_SESSION_KEY));
    } catch {
      return false;
    }
  });
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_STORAGE_KEY) : null;
    return saved === 'kn' || saved === 'hi' ? saved : 'en';
  });

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      setLanguageState(lang);
      try {
        localStorage.setItem(LANG_STORAGE_KEY, lang);
        if (typeof document !== 'undefined') {
          document.documentElement.lang = lang;
        }
      } catch {
        // Ignore storage failures in restricted contexts
      }
      setUser((prev) => {
        if (!prev) return prev;
        if (prev.preferredLanguage !== lang) {
          void apiRequest<{ user: UserProfile }>('/api/auth/profile', {
            method: 'PATCH',
            body: JSON.stringify({ preferredLanguage: lang }),
          }).catch(() => {
            // Best-effort server persistence
          });
        }
        return { ...prev, preferredLanguage: lang };
      });
    },
    [],
  );

  useEffect(() => {
    try {
      if (typeof document !== 'undefined') {
        document.documentElement.lang = language;
      }
    } catch {
      // ignore
    }
  }, [language]);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await apiRequest<SystemHealthStatus>('/api/health');
      setHealth(data);
    } catch {
      // Keep prior health state if offline
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const loginWithSupabase = useCallback(
    async (params: { email: string; password: string; selectedPortalRole: UserRole }) => {
      setLoading(true);
      try {
        const res = await apiRequest<{
          accessToken: string;
          redirectTo: string;
          user: UserProfile;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify(params),
        });
        try {
          sessionStorage.removeItem(DEMO_SESSION_KEY);
        } catch {
          // ignore
        }
        setApiAccessToken(res.accessToken);
        setUser(res.user);
        if (res.user.preferredLanguage) {
          setLanguageState(res.user.preferredLanguage);
          try {
            localStorage.setItem(LANG_STORAGE_KEY, res.user.preferredLanguage);
          } catch {
            // ignore
          }
        }
        return { redirectTo: res.redirectTo };
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const enterDemoMode = useCallback(async (role: UserRole, userId?: string) => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        redirectTo: string;
        user: UserProfile;
      }>('/api/auth/demo/session', {
        method: 'POST',
        body: JSON.stringify({ role, userId }),
      });
      setApiAccessToken(res.accessToken);
      setUser({ ...res.user, isDemo: true });
      try {
        sessionStorage.setItem(
          DEMO_SESSION_KEY,
          JSON.stringify({ role: res.user.role, userId: res.user.id }),
        );
      } catch {
        // ignore
      }
      return { redirectTo: res.redirectTo };
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setInitializing(false);
      return;
    }
    try {
      const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
      if (!raw) {
        setInitializing(false);
        return;
      }
      const parsed = JSON.parse(raw) as { role?: UserRole; userId?: string };
      if (parsed.role) {
        void enterDemoMode(parsed.role, parsed.userId).finally(() => setInitializing(false));
      } else {
        setInitializing(false);
      }
    } catch {
      setInitializing(false);
    }
  }, [enterDemoMode, user]);

  const resetDemoMode = useCallback(async () => {
    await apiRequest('/api/auth/demo/reset', { method: 'POST' });
    if (user?.isDemo) {
      await enterDemoMode(user.role);
    }
  }, [enterDemoMode, user]);

  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // ignore
    }
    setApiAccessToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/me');
      setUser(res.user);
    } catch {
      logout();
    }
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isDemo: Boolean(user?.isDemo),
        loading,
        initializing,
        health,
        language,
        t: TRANSLATIONS[language],
        setLanguage,
        loginWithSupabase,
        enterDemoMode,
        resetDemoMode,
        logout,
        refreshUser,
        refreshHealth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
