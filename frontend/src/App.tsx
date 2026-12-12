import { Ticket } from 'lucide-react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';

function PagePlaceholder({ title }: { title: string }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-8 shadow-xs">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{title}</h1>
      <p className="mt-2 text-sm text-stone-600">
        Scaffold placeholder — feature implementation will follow after backend TDD.
      </p>
    </section>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
        <header className="border-b border-stone-200 bg-white/80 backdrop-blur-xs">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link to="/events" className="flex items-center gap-2 font-semibold text-stone-900">
              <Ticket className="h-5 w-5 text-amber-700" />
              <span>Box Office</span>
            </Link>
            <nav className="flex items-center gap-5 text-sm font-medium text-stone-700">
              <Link to="/events" className="hover:text-stone-950">
                Events
              </Link>
              <Link to="/bookings" className="hover:text-stone-950">
                My Bookings
              </Link>
              <Link to="/admin" className="hover:text-stone-950">
                Admin
              </Link>
              <Link to="/login" className="hover:text-stone-950">
                Login
              </Link>
              <Link to="/register" className="hover:text-stone-950">
                Register
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-6 py-10">
          <Routes>
            <Route path="/" element={<Navigate to="/events" replace />} />
            <Route path="/events" element={<PagePlaceholder title="Upcoming Events" />} />
            <Route path="/bookings" element={<PagePlaceholder title="My Bookings" />} />
            <Route path="/admin" element={<PagePlaceholder title="Admin Console" />} />
            <Route path="/login" element={<PagePlaceholder title="Login" />} />
            <Route path="/register" element={<PagePlaceholder title="Register" />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
