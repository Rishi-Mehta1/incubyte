import { AlertCircle, Ticket } from 'lucide-react';
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiClient } from '../api/client';
import { BookingPass } from '../components/tickets/BookingPass';
import { Button } from '../components/ui/Button';
import { getButtonClassName } from '../components/ui/buttonClasses';
import { type ToastItem, ToastViewport } from '../components/ui/Toast';
import type { Booking } from '../types/domain';

type BookingFilterTab = 'all' | 'confirmed' | 'cancelled';

function BookingPassSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-[var(--radius-md)] border border-edge bg-surface shadow-stub"
    >
      <div className="flex items-center justify-between border-b border-dashed border-edge-strong bg-surface-alt/70 px-5 py-3">
        <div className="h-4 w-36 animate-pulse rounded-[var(--radius-xs)] bg-surface-sunken" />
        <div className="h-5 w-20 animate-pulse rounded-full bg-surface-sunken" />
      </div>
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 space-y-2.5">
          <div className="h-6 w-2/3 animate-pulse rounded-[var(--radius-xs)] bg-surface-sunken" />
          <div className="h-4 w-1/2 animate-pulse rounded-[var(--radius-xs)] bg-surface-sunken" />
        </div>
        <div className="h-10 w-32 animate-pulse rounded-[var(--radius-sm)] bg-surface-sunken" />
      </div>
    </div>
  );
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<BookingFilterTab>('all');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.getMyBookings();
      setBookings(response.bookings);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load your bookings right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBookings();
  }, [fetchBookings]);

  const counts = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === 'confirmed').length;
    const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
    return {
      all: bookings.length,
      confirmed,
      cancelled,
    };
  }, [bookings]);

  const visibleBookings = useMemo(() => {
    if (activeTab === 'all') return bookings;
    return bookings.filter((b) => b.status === activeTab);
  }, [bookings, activeTab]);

  const handleCancelBooking = async (booking: Booking) => {
    setActionError(null);
    setCancellingId(booking.id);
    try {
      const response = await apiClient.cancelBooking(booking.id);
      setBookings((prev) => prev.map((item) => (item.id === booking.id ? response.booking : item)));
      setToasts((prev) => [
        ...prev,
        {
          id: `cancel-${booking.id}-${Date.now()}`,
          tone: 'success',
          title: 'Booking cancelled',
          description: booking.event
            ? `Released ${booking.tickets} ${booking.tickets === 1 ? 'seat' : 'seats'} for ${booking.event.name}.`
            : 'Your seats have been released.',
        },
      ]);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to cancel this booking right now. Please try again.';
      setActionError(message);
    } finally {
      setCancellingId(null);
    }
  };

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tabs: { id: BookingFilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'confirmed', label: 'Confirmed', count: counts.confirmed },
    { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
  ];

  const handleTabKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : (index - 1 + tabs.length) % tabs.length;
    const nextTab = tabs[nextIndex];
    if (nextTab) {
      setActiveTab(nextTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="space-y-7">
      <header className="space-y-1.5 text-center sm:text-left">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          My Bookings
        </h1>
        <p className="text-sm text-ink-muted sm:text-base">
          Your wallet of confirmed passes and booking history.
        </p>
      </header>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter bookings by status"
        className="flex flex-wrap gap-2 border-b border-edge"
      >
        {tabs.map((tab, index) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(index, e)}
              className={`transition-editorial -mb-px border-b-2 px-3 py-2.5 text-sm font-semibold ${
                selected
                  ? 'border-accent text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-danger/40 bg-danger-bg p-3.5 text-sm font-medium text-danger-ink"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}

      {loading ? (
        <section aria-busy="true" aria-label="Loading your bookings" className="space-y-4">
          <BookingPassSkeleton />
          <BookingPassSkeleton />
        </section>
      ) : error ? (
        <section
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger/40 bg-surface p-6 text-center shadow-stub sm:p-8"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-danger-bg text-danger">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-xl font-semibold text-ink">
            Could not load bookings
          </h2>
          <p className="mt-1 text-sm text-ink-muted">{error}</p>
          <div className="mt-5 flex justify-center">
            <Button variant="primary" onClick={() => void fetchBookings()}>
              Try Again
            </Button>
          </div>
        </section>
      ) : bookings.length === 0 ? (
        <section className="rounded-[var(--radius-md)] border border-dashed border-edge-strong bg-surface p-8 text-center shadow-stub sm:p-10">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-alt text-accent">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-xl font-semibold text-ink">No bookings yet</h2>
          <p className="mt-1 text-sm text-ink-muted">
            When you reserve tickets for an upcoming event, your passes will appear here.
          </p>
          <div className="mt-5 flex justify-center">
            <Link to="/events" className={getButtonClassName({ variant: 'primary' })}>
              Browse Upcoming Events
            </Link>
          </div>
        </section>
      ) : visibleBookings.length === 0 ? (
        <section className="rounded-[var(--radius-md)] border border-dashed border-edge-strong bg-surface p-8 text-center shadow-stub">
          <h2 className="font-display text-xl font-semibold text-ink">No {activeTab} bookings</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Switch tabs above to view your other passes.
          </p>
        </section>
      ) : (
        <section aria-label="Booking passes" className="space-y-4">
          {visibleBookings.map((booking) => (
            <BookingPass
              key={booking.id}
              booking={booking}
              cancelling={cancellingId === booking.id}
              onCancel={handleCancelBooking}
            />
          ))}
        </section>
      )}

      <ToastViewport
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
