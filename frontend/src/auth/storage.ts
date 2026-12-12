import type { User } from '../types/domain';

export interface StoredAuth {
  user: User;
  token: string;
}

const AUTH_STORAGE_KEY = 'boxoffice.auth';

function isValidStoredAuth(value: unknown): value is StoredAuth {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { user?: unknown; token?: unknown };
  if (typeof candidate.token !== 'string' || candidate.token.trim() === '') return false;
  if (typeof candidate.user !== 'object' || candidate.user === null) return false;
  const u = candidate.user as Partial<User>;
  return (
    typeof u.id === 'string' &&
    typeof u.name === 'string' &&
    typeof u.email === 'string' &&
    (u.role === 'USER' || u.role === 'ADMIN')
  );
}

export function loadStoredAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidStoredAuth(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth: StoredAuth): void {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

export function clearStoredAuth(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
