import { LogOut, Shield, Ticket } from 'lucide-react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { useAuth } from './auth/useAuth';
import { GuestOnly, RequireAdmin, RequireAuth } from './components/auth/RouteGuards';
import { Badge } from './components/ui/Badge';
import { Button } from './components/ui/Button';
import { DesignSystemPage } from './pages/DesignSystemPage';

function PagePlaceholder({ title }: { title: string }) {
  return (
    <section className="rounded-[var(--radius-md)] border border-edge bg-surface p-6 shadow-stub sm:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Route guard active — feature page will be built in the next stage.
      </p>
    </section>
  );
}

export function AppShell() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/events');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-edge bg-surface/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link
            to="/events"
            className="flex items-center gap-2 font-display text-lg font-semibold text-ink"
          >
            <Ticket className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>Box Office</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-ink-secondary"
          >
            <Link to="/events" className="transition-editorial hover:text-ink">
              Events
            </Link>
            {isAuthenticated ? (
              <Link to="/bookings" className="transition-editorial hover:text-ink">
                My Bookings
              </Link>
            ) : null}
            {isAdmin ? (
              <Link
                to="/admin"
                className="transition-editorial inline-flex items-center gap-1 hover:text-ink"
              >
                <Shield className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Admin</span>
              </Link>
            ) : null}
            <Link to="/design" className="transition-editorial hover:text-ink">
              Design
            </Link>

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2.5 border-l border-edge pl-3">
                <span className="max-w-32 truncate text-xs font-semibold text-ink">
                  {user.name}
                </span>
                {isAdmin ? <Badge tone="accent">Admin</Badge> : null}
                <Button variant="ghost" size="sm" onClick={handleLogout} aria-label="Log out">
                  <span className="inline-flex items-center gap-1">
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Logout</span>
                  </span>
                </Button>
              </div>
            ) : (
              <>
                <Link to="/login" className="transition-editorial hover:text-ink">
                  Login
                </Link>
                <Link to="/register" className="transition-editorial hover:text-ink">
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Routes>
          <Route path="/" element={<Navigate to="/events" replace />} />
          <Route path="/events" element={<PagePlaceholder title="Upcoming Events" />} />
          <Route path="/design" element={<DesignSystemPage />} />

          <Route element={<GuestOnly />}>
            <Route path="/login" element={<PagePlaceholder title="Login" />} />
            <Route path="/register" element={<PagePlaceholder title="Register" />} />
          </Route>

          <Route element={<RequireAuth />}>
            <Route path="/bookings" element={<PagePlaceholder title="My Bookings" />} />
          </Route>

          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<PagePlaceholder title="Admin Console" />} />
          </Route>

          <Route path="*" element={<Navigate to="/events" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}
