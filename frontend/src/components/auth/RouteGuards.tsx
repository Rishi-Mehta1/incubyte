import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { getButtonClassName } from '../ui/buttonClasses';

export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export function RequireAdmin() {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!isAdmin) {
    return (
      <section
        role="alert"
        className="mx-auto max-w-lg rounded-[var(--radius-md)] border border-edge bg-surface p-6 text-center shadow-stub sm:p-8"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-bg text-danger">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-ink">Admin Access Required</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Your account does not have permission to open the Admin Console.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/events" className={getButtonClassName({ variant: 'primary' })}>
            Back to Upcoming Events
          </Link>
        </div>
      </section>
    );
  }

  return <Outlet />;
}

export function GuestOnly() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
  const target = from?.pathname ? `${from.pathname}${from.search ?? ''}` : '/events';

  if (isAuthenticated) {
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
