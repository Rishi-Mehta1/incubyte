import { createContext } from 'react';
import type { User } from '../types/domain';
import type { StoredAuth } from './storage';

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  sessionMessage: string | null;
  clearSessionMessage: () => void;
  setSession: (auth: StoredAuth) => void;
  logout: (message?: string) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
