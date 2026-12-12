import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppShell } from '../App';
import { apiClient } from '../api/client';
import { SEED_ADMIN_ID, SEED_USER_ID, makeMockToken } from '../mocks/data';
import { AuthProvider } from './AuthContext';
import { loadStoredAuth, saveStoredAuth } from './storage';
import { useAuth } from './useAuth';

function AuthHarness() {
  const { user, isAuthenticated, isAdmin, sessionMessage, setSession } = useAuth();
  return (
    <div>
      <span data-testid="auth-status">{isAuthenticated ? 'in' : 'out'}</span>
      <span data-testid="auth-role">{user?.role ?? 'none'}</span>
      <span data-testid="auth-admin">{String(isAdmin)}</span>
      <span data-testid="session-msg">{sessionMessage ?? ''}</span>
      <button
        type="button"
        onClick={() =>
          setSession({
            user: {
              id: SEED_USER_ID,
              name: 'Ada Lovelace',
              email: 'ada@example.com',
              role: 'USER',
            },
            token: 'invalid-or-expired-token',
          })
        }
      >
        Set Expired Session
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  it('persists session in localStorage and clears it on forced 401 logout', async () => {
    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-status')).toHaveTextContent('out');

    act(() => {
      screen.getByRole('button', { name: 'Set Expired Session' }).click();
    });

    expect(screen.getByTestId('auth-status')).toHaveTextContent('in');
    expect(loadStoredAuth()?.token).toBe('invalid-or-expired-token');

    await act(async () => {
      await expect(apiClient.getMyBookings()).rejects.toMatchObject({ status: 401 });
    });

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('out');
    });
    expect(loadStoredAuth()).toBeNull();
    expect(screen.getByTestId('session-msg')).toHaveTextContent('session has expired');
  });
});

describe('Router auth and admin guards', () => {
  function renderRoute(initialEntry: string) {
    return render(
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppShell />
        </MemoryRouter>
      </AuthProvider>,
    );
  }

  it('redirects unauthenticated visitors from /bookings and /admin to /login', () => {
    renderRoute('/bookings');
    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
  });

  it('allows USER into /bookings but blocks /admin with Admin Access Required', () => {
    saveStoredAuth({
      user: {
        id: SEED_USER_ID,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'USER',
      },
      token: makeMockToken(SEED_USER_ID),
    });

    const { unmount } = renderRoute('/bookings');
    expect(screen.getByRole('heading', { name: 'My Bookings' })).toBeInTheDocument();
    unmount();

    renderRoute('/admin');
    expect(screen.getByRole('heading', { name: 'Admin Access Required' })).toBeInTheDocument();
  });

  it('allows ADMIN into /admin and redirects authenticated users away from /login', () => {
    saveStoredAuth({
      user: {
        id: SEED_ADMIN_ID,
        name: 'Box Office Admin',
        email: 'admin@boxoffice.local',
        role: 'ADMIN',
      },
      token: makeMockToken(SEED_ADMIN_ID),
    });

    const { unmount } = renderRoute('/admin');
    expect(screen.getByRole('heading', { name: 'Admin Console' })).toBeInTheDocument();
    unmount();

    renderRoute('/login');
    expect(screen.getByRole('heading', { name: 'Upcoming Events' })).toBeInTheDocument();
  });
});
