import { AlertCircle, Eye, EyeOff, Info } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { AuthLayout } from '../components/auth/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { extractFieldErrors, type LoginFieldErrors, loginSchema } from './authSchemas';

export function LoginPage() {
  const { setSession, sessionMessage, clearSessionMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
  const redirectTo = from?.pathname ? `${from.pathname}${from.search ?? ''}` : '/events';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validateSingleField = (
    field: 'email' | 'password',
    nextEmail: string,
    nextPass: string,
  ) => {
    const parsed = loginSchema.safeParse({ email: nextEmail, password: nextPass });
    if (parsed.success) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      return;
    }
    const errors = extractFieldErrors<'email' | 'password'>(parsed.error);
    setFieldErrors((prev) => ({ ...prev, [field]: errors[field] }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    if (sessionMessage) clearSessionMessage();

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors<'email' | 'password'>(parsed.error));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const response = await apiClient.loginUser(parsed.data);
      setSession(response);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Box Office Access"
      title="Login"
      subtitle="Sign in to book upcoming tickets and manage your passes."
      footer={
        <span>
          New to Box Office?{' '}
          <Link
            to="/register"
            state={from ? { from } : undefined}
            className="font-semibold text-accent hover:text-accent-hover hover:underline"
          >
            Create an account
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {sessionMessage ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-edge-strong bg-info-bg p-3 text-xs font-medium text-info-ink"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{sessionMessage}</span>
          </div>
        ) : null}

        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-danger/40 bg-danger-bg p-3 text-sm font-medium text-danger-ink"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="ada@example.com"
          value={email}
          error={fieldErrors.email}
          required
          onChange={(e) => {
            const next = e.target.value;
            setEmail(next);
            if (fieldErrors.email) validateSingleField('email', next, password);
            if (serverError) setServerError(null);
          }}
          onBlur={() => validateSingleField('email', email, password)}
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            error={fieldErrors.password}
            required
            className="pr-10"
            onChange={(e) => {
              const next = e.target.value;
              setPassword(next);
              if (fieldErrors.password) validateSingleField('password', email, next);
              if (serverError) setServerError(null);
            }}
            onBlur={() => validateSingleField('password', email, password)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="transition-editorial absolute top-8 right-2 flex h-7 w-7 items-center justify-center rounded-[var(--radius-xs)] text-ink-muted hover:bg-surface-alt hover:text-ink"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
          Sign In
        </Button>
      </form>
    </AuthLayout>
  );
}
