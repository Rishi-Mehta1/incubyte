import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppShell } from '../App';
import { AuthProvider } from '../auth/AuthContext';
import { loadStoredAuth } from '../auth/storage';

function renderAt(path: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppShell />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('LoginPage', () => {
  it('shows field-level validation errors for empty or invalid inputs', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(screen.getByText('Email is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();

    const emailInput = screen.getByLabelText(/Email/i);
    await user.type(emailInput, 'not-an-email');
    await user.tab();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
  });

  it('displays server 401 error inline without leaving the login page', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(screen.getByLabelText(/Email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
  });

  it('toggles password visibility and logs in on valid credentials', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    const passwordInput = screen.getByLabelText(/^Password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.type(screen.getByLabelText(/Email/i), 'ada@example.com');
    await user.type(passwordInput, 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Upcoming Events' })).toBeInTheDocument();
    });
    expect(loadStoredAuth()?.user.email).toBe('ada@example.com');
  });
});

describe('RegisterPage', () => {
  it('validates name, email, and minimum password length', async () => {
    const user = userEvent.setup();
    renderAt('/register');

    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByText('Full name is required.')).toBeInTheDocument();
    expect(screen.getByText('Email is required.')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full Name/i), 'Katherine Johnson');
    await user.type(screen.getByLabelText(/Email/i), 'kjohnson@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'short');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();
  });

  it('shows inline 409 server error for duplicate email and succeeds with USER role for new email', async () => {
    const user = userEvent.setup();
    renderAt('/register');

    await user.type(screen.getByLabelText(/Full Name/i), 'Ada Clone');
    await user.type(screen.getByLabelText(/Email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists.',
    );

    const emailInput = screen.getByLabelText(/Email/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'katherine@example.com');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Upcoming Events' })).toBeInTheDocument();
    });
    const stored = loadStoredAuth();
    expect(stored?.user.email).toBe('katherine@example.com');
    expect(stored?.user.role).toBe('USER');
  });
});
