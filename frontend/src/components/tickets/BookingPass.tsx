import { Calendar, MapPin, Ticket } from 'lucide-react';
import { formatEventDateTime, formatPriceCents, isEventStarted } from '../../lib/format';
import type { Booking } from '../../types/domain';
import { Badge, CategoryPill } from '../ui/Badge';
import { Button } from '../ui/Button';
import { VoidStamp } from '../ui/VoidStamp';

export interface BookingPassProps {
  booking: Booking;
  onCancel?: (booking: Booking) => void;
  cancelling?: boolean;
  /** Override clock for deterministic previews/tests. */
  nowMs?: number;
}

export function BookingPass({ booking, onCancel, cancelling = false, nowMs }: BookingPassProps) {
  const isCancelled = booking.status === 'cancelled';
  const event = booking.event;
  const started = event ? isEventStarted(event.startTime, nowMs) : false;
  const canCancel = !isCancelled && !started;
  const shortRef = booking.id.slice(0, 8).toUpperCase();

  return (
    <article
      aria-label={`Booking pass ${shortRef}`}
      className={`transition-editorial relative overflow-hidden rounded-[var(--radius-md)] border bg-surface shadow-stub ${
        isCancelled ? 'border-edge bg-surface/90' : 'border-edge-strong'
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-edge-strong bg-surface-alt/70 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold tracking-wider text-ink-secondary uppercase">
            Pass #{shortRef}
          </span>
          {event ? <CategoryPill category={event.category} /> : null}
        </div>
        <div className="flex items-center gap-2">
          {isCancelled ? (
            <Badge tone="danger">Cancelled</Badge>
          ) : (
            <Badge tone="available">Confirmed</Badge>
          )}
        </div>
      </div>

      {/* Pass Body */}
      <div className="relative flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        {isCancelled ? (
          <VoidStamp className="absolute right-6 top-4 z-10 sm:right-48 sm:top-1/2 sm:-translate-y-1/2" />
        ) : null}

        <div className={`min-w-0 flex-1 space-y-2 ${isCancelled ? 'opacity-70' : ''}`}>
          {event ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-ink-muted">
                  {event.eventCode}
                </span>
              </div>
              <h3
                className={`font-display text-lg leading-snug font-semibold text-ink sm:text-xl ${
                  isCancelled ? 'line-through decoration-danger/50' : ''
                }`}
              >
                {event.name}
              </h3>
              <div className="flex flex-col gap-1 text-sm text-ink-secondary sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{event.venue}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{formatEventDateTime(event.startTime)}</span>
                </span>
              </div>
            </>
          ) : (
            <p className="font-display text-lg font-semibold text-ink">
              Event #{booking.eventId.slice(0, 8)}
            </p>
          )}

          <p className="text-xs text-ink-muted">
            Booked {formatEventDateTime(booking.bookedAt)}
            {booking.cancelledAt ? ` · Cancelled ${formatEventDateTime(booking.cancelledAt)}` : ''}
          </p>
        </div>

        {/* Admit & Action Column */}
        <div className="flex flex-row items-center justify-between gap-4 border-t border-edge pt-3 sm:w-48 sm:shrink-0 sm:flex-col sm:items-end sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
          <div className="sm:text-right">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <Ticket className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>
                {booking.tickets} {booking.tickets === 1 ? 'Ticket' : 'Tickets'}
              </span>
            </div>
            <p className="font-mono text-xl font-bold text-ink tabular-nums">
              {formatPriceCents(booking.totalPriceCents)}
            </p>
          </div>

          {canCancel ? (
            <Button
              variant="outline"
              size="sm"
              loading={cancelling}
              onClick={() => onCancel?.(booking)}
              className="border-danger/40 text-danger hover:bg-danger-bg hover:text-danger-ink"
            >
              Cancel Booking
            </Button>
          ) : !isCancelled && started ? (
            <span className="text-xs font-medium text-ink-muted">Event started</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
