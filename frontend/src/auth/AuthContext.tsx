import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, session, setSessionInvalidHandler } from '../api/client';
import type { User } from '../api/types';

interface AuthState {
  user: User | null;
  /** Set when we kicked the user out (e.g. expired token) so the login page can explain why. */
  sessionNotice: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => (session.getToken() ? session.getUser() : null));
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const logout = useCallback(() => {
    session.clear();
    setUser(null);
  }, []);

  // The API client calls this when the server rejects our token.
  useEffect(() => {
    setSessionInvalidHandler((code) => {
      logout();
      setSessionNotice(code === 'TOKEN_EXPIRED' ? 'Your session expired. Please sign in again.' : 'Please sign in to continue.');
    });
  }, [logout]);

  const login = useCallback(async (email: string, password: string) => {
    const { token, user: loggedIn } = await api.login({ email, password });
    session.save(token, loggedIn);
    setSessionNotice(null);
    setUser(loggedIn);
  }, []);

  // Registration does not return a token, so we log in right after it succeeds.
  const register = useCallback(async (name: string, email: string, password: string) => {
    await api.register({ name, email, password });
    await login(email, password);
  }, [login]);

  const value = useMemo(() => ({ user, sessionNotice, login, register, logout }), [user, sessionNotice, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
