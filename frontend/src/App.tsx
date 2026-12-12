import { Ticket } from 'lucide-react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { DesignSystemPage } from './pages/DesignSystemPage';

function PagePlaceholder({ title }: { title: string }) {
  return (
    <section className="rounded-[var(--radius-md)] border border-edge bg-surface p-6 shadow-stub sm:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Scaffold placeholder — feature implementation will follow in subsequent stages.
      </p>
    </section>
  );
}

export function App() {
  return (
    <BrowserRouter>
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
              <Link to="/bookings" className="transition-editorial hover:text-ink">
                My Bookings
              </Link>
              <Link to="/admin" className="transition-editorial hover:text-ink">
                Admin
              </Link>
              <Link to="/design" className="transition-editorial hover:text-ink">
                Design
              </Link>
              <Link to="/login" className="transition-editorial hover:text-ink">
                Login
              </Link>
              <Link to="/register" className="transition-editorial hover:text-ink">
                Register
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <Routes>
            <Route path="/" element={<Navigate to="/events" replace />} />
            <Route path="/events" element={<PagePlaceholder title="Upcoming Events" />} />
            <Route path="/bookings" element={<PagePlaceholder title="My Bookings" />} />
            <Route path="/admin" element={<PagePlaceholder title="Admin Console" />} />
            <Route path="/design" element={<DesignSystemPage />} />
            <Route path="/login" element={<PagePlaceholder title="Login" />} />
            <Route path="/register" element={<PagePlaceholder title="Register" />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
