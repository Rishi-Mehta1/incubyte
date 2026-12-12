import { LogOut, Shield, Ticket } from 'lucide-react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { useAuth } from './auth/useAuth';
import { GuestOnly, RequireAdmin, RequireAuth } from './components/auth/RouteGuards';
import { Badge } from './components/ui/Badge';
import { Button } from './components/ui/Button';
import { ServerWakeBanner } from './components/ui/ServerWakeBanner';
import { AdminPage } from './pages/AdminPage';
import { DesignSystemPage } from './pages/DesignSystemPage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { RegisterPage } from './pages/RegisterPage';

export function AppShell() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/events');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-sm)] focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink focus:shadow-toast"
      >
        Skip to main content
      </a>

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

      <ServerWakeBanner />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-8 pb-16 sm:px-6 sm:py-10"
      >
        <Routes>
          <Route path="/" element={<Navigate to="/events" replace />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/design" element={<DesignSystemPage />} />

          <Route element={<GuestOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<RequireAuth />}>
            <Route path="/bookings" element={<MyBookingsPage />} />
          </Route>

          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<AdminPage />} />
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
