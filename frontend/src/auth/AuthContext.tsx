import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { configureApiAuth } from '../api/client';
import { AuthContext, type AuthContextValue } from './authContextDef';
import { clearStoredAuth, loadStoredAuth, saveStoredAuth, type StoredAuth } from './storage';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => loadStoredAuth());
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(auth?.token ?? null);
  tokenRef.current = auth?.token ?? null;

  const setSession = useCallback((next: StoredAuth) => {
    tokenRef.current = next.token;
    saveStoredAuth(next);
    setAuth(next);
    setSessionMessage(null);
  }, []);

  const logout = useCallback((message?: string) => {
    tokenRef.current = null;
    clearStoredAuth();
    setAuth(null);
    setSessionMessage(message ?? null);
  }, []);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage(null);
  }, []);

  useLayoutEffect(() => {
    configureApiAuth({
      getToken: () => tokenRef.current,
      onUnauthorized: () => {
        logout('Your session has expired. Please sign in again.');
      },
    });
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: auth?.user ?? null,
      token: auth?.token ?? null,
      isAuthenticated: auth !== null,
      isAdmin: auth?.user.role === 'ADMIN',
      sessionMessage,
      clearSessionMessage,
      setSession,
      logout,
    }),
    [auth, sessionMessage, clearSessionMessage, setSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
