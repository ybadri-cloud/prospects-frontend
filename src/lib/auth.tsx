import type { PublicUser, SessionResponse } from '@/shared';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';

interface AuthState {
  user: PublicUser | null;
  app: SessionResponse['app'] | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const next = await api<SessionResponse>('/api/auth/me', { redirectOn401: false });
    setSession(next);
  }

  useEffect(() => {
    let cancelled = false;
    api<SessionResponse>('/api/auth/me', { redirectOn401: false })
      .then((next) => {
        if (!cancelled) setSession(next);
      })
      .catch(() => {
        if (!cancelled) setSession(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user: session?.user ?? null,
      app: session?.app ?? null,
      loading,
      async login(email, password) {
        const next = await api<SessionResponse>('/api/auth/login', {
          method: 'POST',
          body: { email, password },
          redirectOn401: false,
        });
        setSession(next);
      },
      async logout() {
        await api('/api/auth/logout', { method: 'POST', redirectOn401: false });
        setSession(null);
      },
      refresh,
    }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
