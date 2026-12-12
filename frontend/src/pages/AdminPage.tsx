import {
  AlertCircle,
  Calendar,
  MapPin,
  Pencil,
  Plus,
  PlusCircle,
  Ticket,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiClient } from '../api/client';
import { AddSeatsDialog } from '../components/admin/AddSeatsDialog';
import { AdminEventDialog } from '../components/admin/AdminEventDialog';
import { DeleteEventDialog } from '../components/admin/DeleteEventDialog';
import { Badge, CategoryPill } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { type ToastItem, ToastViewport } from '../components/ui/Toast';
import { formatEventDateTime, formatPriceCents, isEventStarted } from '../lib/format';
import type { Event } from '../types/domain';

type AdminModalState =
  | { kind: 'create' }
  | { kind: 'edit'; event: Event }
  | { kind: 'add-seats'; event: Event }
  | { kind: 'delete'; event: Event }
  | null;

export function AdminPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<AdminModalState>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.listEvents({ includePast: true });
      setEvents(response.events);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load events right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const pushToast = (title: string, description?: string) => {
    setToasts((prev) => [
      ...prev,
      { id: `admin-${Date.now()}-${Math.random()}`, tone: 'success', title, description },
    ]);
  };

  const handleSaved = (savedEvent: Event, mode: 'create' | 'edit') => {
    setEvents((prev) => {
      const next =
        mode === 'create'
          ? [...prev, savedEvent]
          : prev.map((ev) => (ev.id === savedEvent.id ? savedEvent : ev));
      return next.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
    });
    setModal(null);
    pushToast(
      mode === 'create' ? 'Event created' : 'Event updated',
      `${savedEvent.name} (${savedEvent.eventCode})`,
    );
  };

  const handleSeatsAdded = (updatedEvent: Event, addedSeats: number) => {
    setEvents((prev) => prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev)));
    setModal(null);
    pushToast(
      'Seats added',
      `Added ${addedSeats} ${addedSeats === 1 ? 'seat' : 'seats'} to ${updatedEvent.name}.`,
    );
  };

  const handleDeleted = (deletedEvent: Event) => {
    setEvents((prev) => prev.filter((ev) => ev.id !== deletedEvent.id));
    setModal(null);
    pushToast('Event deleted', `${deletedEvent.name} (${deletedEvent.eventCode}) was removed.`);
  };

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Admin Console
          </h1>
          <p className="text-sm text-ink-muted sm:text-base">
            Create, edit, delete, and add seats across upcoming and past events.
          </p>
        </div>

        <Button variant="primary" size="md" onClick={() => setModal({ kind: 'create' })}>
          <span className="inline-flex items-center gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Event</span>
          </span>
        </Button>
      </header>

      {loading ? (
        <section aria-busy="true" aria-label="Loading admin events" className="space-y-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              aria-hidden="true"
              className="h-24 animate-pulse rounded-[var(--radius-md)] border border-edge bg-surface"
            />
          ))}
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
            <Button variant="primary" onClick={() => void fetchEvents()}>
              Try Again
            </Button>
          </div>
        </section>
      ) : events.length === 0 ? (
        <section className="rounded-[var(--radius-md)] border border-dashed border-edge-strong bg-surface p-8 text-center shadow-stub">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-alt text-accent">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-xl font-semibold text-ink">No events yet</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Create your first event to open ticket sales at the box office.
          </p>
          <div className="mt-5 flex justify-center">
            <Button variant="primary" onClick={() => setModal({ kind: 'create' })}>
              Create Event
            </Button>
          </div>
        </section>
      ) : (
        <section aria-label="Managed events" className="space-y-3">
          <p className="font-mono text-xs font-medium text-ink-muted">
            Managing {events.length} {events.length === 1 ? 'event' : 'events'} (including past)
          </p>

          <div className="space-y-3">
            {events.map((event) => {
              const started = isEventStarted(event.startTime);
              const soldOut = event.seatsAvailable === 0;
              return (
                <article
                  key={event.id}
                  aria-label={`Manage ${event.name}`}
                  className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-edge bg-surface p-4 shadow-stub sm:p-5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <CategoryPill category={event.category} />
                      <span className="rounded-[var(--radius-xs)] bg-surface-alt px-2 py-0.5 font-mono text-xs font-medium text-ink-secondary">
                        {event.eventCode}
                      </span>
                      {started ? <Badge tone="muted">Started</Badge> : null}
                      {soldOut ? <Badge tone="danger">Sold Out</Badge> : null}
                    </div>

                    <h2 className="font-display text-xl font-semibold text-ink">{event.name}</h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
                        <span>{event.venue}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-accent" aria-hidden="true" />
                        <span>{formatEventDateTime(event.startTime)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-edge pt-3 sm:flex-row sm:items-center sm:justify-between lg:border-t-0 lg:pt-0">
                    <div className="flex items-center gap-5 font-mono text-sm tabular-nums lg:text-right">
                      <div>
                        <span className="block text-[11px] text-ink-muted uppercase">Price</span>
                        <span className="font-bold text-ink">
                          {event.priceCents === 0 ? 'Free' : formatPriceCents(event.priceCents)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-ink-muted uppercase">Seats</span>
                        <span className="font-bold text-ink">{event.seatsAvailable}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={started}
                        disabledReason={
                          started ? 'Cannot add seats — this event has already started.' : undefined
                        }
                        onClick={() => setModal({ kind: 'add-seats', event })}
                      >
                        <span className="inline-flex items-center gap-1">
                          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add Seats</span>
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setModal({ kind: 'edit', event })}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setModal({ kind: 'delete', event })}
                        className="border-danger/40 text-danger hover:bg-danger-bg hover:text-danger-ink"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </span>
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {modal?.kind === 'create' ? (
        <AdminEventDialog onClose={() => setModal(null)} onSaved={handleSaved} />
      ) : null}

      {modal?.kind === 'edit' ? (
        <AdminEventDialog
          event={modal.event}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {modal?.kind === 'add-seats' ? (
        <AddSeatsDialog
          event={modal.event}
          onClose={() => setModal(null)}
          onSeatsAdded={handleSeatsAdded}
        />
      ) : null}

      {modal?.kind === 'delete' ? (
        <DeleteEventDialog
          event={modal.event}
          onClose={() => setModal(null)}
          onDeleted={handleDeleted}
        />
      ) : null}

      <ToastViewport
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
