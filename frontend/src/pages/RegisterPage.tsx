import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { AuthLayout } from '../components/auth/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { extractFieldErrors, type RegisterFieldErrors, registerSchema } from './authSchemas';

export function RegisterPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
  const redirectTo = from?.pathname ? `${from.pathname}${from.search ?? ''}` : '/events';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validateSingleField = (
    field: 'name' | 'email' | 'password',
    nextValues: { name: string; email: string; password: string },
  ) => {
    const parsed = registerSchema.safeParse(nextValues);
    if (parsed.success) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      return;
    }
    const errors = extractFieldErrors<'name' | 'email' | 'password'>(parsed.error);
    setFieldErrors((prev) => ({ ...prev, [field]: errors[field] }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);

    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors<'name' | 'email' | 'password'>(parsed.error));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const response = await apiClient.registerUser(parsed.data);
      setSession(response);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="New Patron Account"
      title="Register"
      subtitle="Create your account to reserve tickets and track your bookings."
      footer={
        <span>
          Already have an account?{' '}
          <Link
            to="/login"
            state={from ? { from } : undefined}
            className="font-semibold text-accent hover:text-accent-hover hover:underline"
          >
            Sign in
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
          label="Full Name"
          type="text"
          name="name"
          autoComplete="name"
          placeholder="Ada Lovelace"
          value={name}
          error={fieldErrors.name}
          required
          onChange={(e) => {
            const next = e.target.value;
            setName(next);
            if (fieldErrors.name) validateSingleField('name', { name: next, email, password });
            if (serverError) setServerError(null);
          }}
          onBlur={() => validateSingleField('name', { name, email, password })}
        />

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
            if (fieldErrors.email) validateSingleField('email', { name, email: next, password });
            if (serverError) setServerError(null);
          }}
          onBlur={() => validateSingleField('email', { name, email, password })}
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            error={fieldErrors.password}
            helperText="Minimum 8 characters."
            required
            className="pr-10"
            onChange={(e) => {
              const next = e.target.value;
              setPassword(next);
              if (fieldErrors.password) {
                validateSingleField('password', { name, email, password: next });
              }
              if (serverError) setServerError(null);
            }}
            onBlur={() => validateSingleField('password', { name, email, password })}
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
          Create Account
        </Button>
      </form>
    </AuthLayout>
  );
}
