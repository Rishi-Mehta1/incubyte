import { AlertCircle, MapPin, RotateCcw, Search, Ticket } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, apiClient } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { BookingDialog } from '../components/tickets/BookingDialog';
import { EventTicketStub } from '../components/tickets/EventTicketStub';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import type { Booking, Event, EventCategory } from '../types/domain';
import {
  buildSearchQuery,
  EMPTY_FILTERS,
  EVENT_CATEGORIES,
  type EventFiltersState,
  filtersToSearchParams,
  hasSearchFilters,
  parseFiltersFromSearchParams,
  validateFilterBounds,
} from './eventsQuery';

function EventStubSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-edge bg-surface shadow-stub sm:flex-row"
    >
      <div className="flex-1 space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <div className="h-5 w-20 animate-pulse rounded-full bg-surface-sunken" />
          <div className="h-5 w-24 animate-pulse rounded-[var(--radius-xs)] bg-surface-sunken" />
        </div>
        <div className="h-6 w-2/3 animate-pulse rounded-[var(--radius-xs)] bg-surface-sunken" />
        <div className="h-4 w-1/2 animate-pulse rounded-[var(--radius-xs)] bg-surface-sunken" />
        <div className="h-2 w-full animate-pulse rounded-full bg-surface-sunken" />
      </div>
      <div className="flex items-center justify-between border-t border-dashed border-edge-strong bg-surface-alt/75 p-4 sm:w-44 sm:flex-col sm:items-end sm:border-t-0 sm:border-l sm:p-5">
        <div className="h-7 w-20 animate-pulse rounded-[var(--radius-xs)] bg-surface-sunken" />
        <div className="h-10 w-24 animate-pulse rounded-[var(--radius-sm)] bg-surface-sunken sm:w-full" />
      </div>
    </div>
  );
}

export function EventsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseFiltersFromSearchParams(searchParams), [searchParams]);
  const filterValidationError = useMemo(() => validateFilterBounds(filters), [filters]);
  const filtersActive = hasSearchFilters(filters) || filters.includePast;

  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);

  const updateFilters = useCallback(
    (patch: Partial<EventFiltersState>) => {
      const next: EventFiltersState = { ...filters, ...patch };
      setSearchParams(filtersToSearchParams(next), { replace: true });
    },
    [filters, setSearchParams],
  );

  const clearFilters = useCallback(() => {
    setSearchParams(filtersToSearchParams(EMPTY_FILTERS), { replace: true });
  }, [setSearchParams]);

  useEffect(() => {
    if (filterValidationError) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const timer = window.setTimeout(async () => {
      try {
        const res = hasSearchFilters(filters)
          ? await apiClient.searchEvents(buildSearchQuery(filters))
          : await apiClient.listEvents(filters.includePast ? { includePast: true } : undefined);

        if (!cancelled) {
          setEvents(res.events);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load events right now. Please try again.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [filters, filterValidationError, reloadTick]);

  const handleCategorySelect = (category: EventCategory | '') => {
    updateFilters({ category });
  };

  const handleBookClick = (event: Event) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setBookingEvent(event);
  };

  const handleBookingConfirmed = (booking: Booking) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === booking.eventId
          ? { ...ev, seatsAvailable: Math.max(0, ev.seatsAvailable - booking.tickets) }
          : ev,
      ),
    );
  };

  return (
    <div className="space-y-7">
      {/* Editorial Header */}
      <header className="space-y-1.5 text-center sm:text-left">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Upcoming Events
        </h1>
        <p className="text-sm text-ink-muted sm:text-base">
          Reserve seats for concerts, conferences, sports, and theatre.
        </p>
      </header>

      {/* Search & Filters Panel */}
      <section
        aria-label="Search and filter events"
        className="space-y-4 rounded-[var(--radius-md)] border border-edge bg-surface p-4 shadow-stub sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Input
              label="Event name"
              type="search"
              name="name"
              placeholder="Search by event name..."
              value={filters.name}
              leadingIcon={<Search className="h-4 w-4" />}
              onChange={(e) => updateFilters({ name: e.target.value })}
            />
          </div>
          <div className="lg:col-span-2">
            <Input
              label="Venue"
              type="search"
              name="venue"
              placeholder="Filter by venue..."
              value={filters.venue}
              leadingIcon={<MapPin className="h-4 w-4" />}
              onChange={(e) => updateFilters({ venue: e.target.value })}
            />
          </div>
          <Input
            label="From date"
            type="date"
            name="from"
            value={filters.from}
            onChange={(e) => updateFilters({ from: e.target.value })}
          />
          <Input
            label="To date"
            type="date"
            name="to"
            value={filters.to}
            onChange={(e) => updateFilters({ to: e.target.value })}
          />
        </div>

        <div className="flex flex-col gap-4 border-t border-edge pt-4 lg:flex-row lg:items-end lg:justify-between">
          {/* Category Filter Pills */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold tracking-wider text-ink-muted uppercase">
              Category
            </span>
            <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={filters.category === ''}
                onClick={() => handleCategorySelect('')}
                className={`transition-editorial rounded-full border px-3 py-1 text-xs font-semibold ${
                  filters.category === ''
                    ? 'border-ink bg-ink text-surface'
                    : 'border-edge-strong bg-surface-alt text-ink-secondary hover:border-ink-muted hover:text-ink'
                }`}
              >
                All
              </button>
              {EVENT_CATEGORIES.map((cat) => {
                const active = filters.category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleCategorySelect(active ? '' : cat.value)}
                    className={`transition-editorial rounded-full border px-3 py-1 text-xs font-semibold ${
                      active
                        ? 'border-accent bg-accent text-accent-ink'
                        : 'border-edge-strong bg-surface-alt text-ink-secondary hover:border-ink-muted hover:text-ink'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Price Range + Include Past + Reset */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-28">
              <Input
                label="Min ($)"
                type="number"
                name="minPrice"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={filters.minPrice}
                onChange={(e) => updateFilters({ minPrice: e.target.value })}
              />
            </div>
            <div className="w-28">
              <Input
                label="Max ($)"
                type="number"
                name="maxPrice"
                min="0"
                step="0.01"
                placeholder="Any"
                value={filters.maxPrice}
                onChange={(e) => updateFilters({ maxPrice: e.target.value })}
              />
            </div>

            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-edge-strong bg-surface-alt px-3 text-xs font-medium text-ink-secondary select-none hover:text-ink">
              <input
                type="checkbox"
                checked={filters.includePast}
                onChange={(e) => updateFilters({ includePast: e.target.checked })}
                className="h-4 w-4 rounded accent-amber-700"
              />
              <span>Include past</span>
            </label>

            {filtersActive ? (
              <Button variant="ghost" size="md" onClick={clearFilters}>
                <span className="inline-flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </span>
              </Button>
            ) : null}
          </div>
        </div>

        {filterValidationError ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {filterValidationError}
          </p>
        ) : null}
      </section>

      {/* Results Area: Loading / Error / Empty / Ticket Stubs */}
      {loading ? (
        <section aria-busy="true" aria-label="Loading upcoming events" className="space-y-4">
          <EventStubSkeleton />
          <EventStubSkeleton />
          <EventStubSkeleton />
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
            Could not load events
          </h2>
          <p className="mt-1 text-sm text-ink-muted">{error}</p>
          <div className="mt-5 flex justify-center">
            <Button variant="primary" onClick={() => setReloadTick((t) => t + 1)}>
              Try Again
            </Button>
          </div>
        </section>
      ) : events.length === 0 ? (
        <section className="rounded-[var(--radius-md)] border border-dashed border-edge-strong bg-surface p-8 text-center shadow-stub sm:p-10">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-alt text-accent">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-xl font-semibold text-ink">
            {filtersActive ? 'No events match your filters' : 'No upcoming events scheduled'}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {filtersActive
              ? 'Try widening your date range, price bounds, or search terms.'
              : 'Check back soon for new concerts, conferences, and performances.'}
          </p>
          {filtersActive ? (
            <div className="mt-5 flex justify-center">
              <Button variant="secondary" onClick={clearFilters}>
                Clear All Filters
              </Button>
            </div>
          ) : null}
        </section>
      ) : (
        <section aria-label="Events list" className="space-y-4">
          <p className="font-mono text-xs font-medium text-ink-muted">
            Showing {events.length} {events.length === 1 ? 'event' : 'events'}
          </p>
          <div className="space-y-4">
            {events.map((event) => (
              <EventTicketStub key={event.id} event={event} onBook={handleBookClick} />
            ))}
          </div>
        </section>
      )}

      {bookingEvent ? (
        <BookingDialog
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onBookingConfirmed={handleBookingConfirmed}
        />
      ) : null}
    </div>
  );
}
