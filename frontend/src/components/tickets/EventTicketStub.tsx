import { Calendar, Clock, MapPin, Ticket } from 'lucide-react';
import {
  formatEventDate,
  formatEventTime,
  formatPriceCents,
  isEventStarted,
} from '../../lib/format';
import type { Event } from '../../types/domain';
import { Badge, CategoryPill } from '../ui/Badge';
import { Button } from '../ui/Button';
import { SeatMeter } from '../ui/SeatMeter';

export interface EventTicketStubProps {
  event: Event;
  onBook?: (event: Event) => void;
  /** Override clock for deterministic previews/tests. */
  nowMs?: number;
}

export function EventTicketStub({ event, onBook, nowMs }: EventTicketStubProps) {
  const started = isEventStarted(event.startTime, nowMs);
  const soldOut = event.seatsAvailable <= 0;
  const unavailable = started || soldOut;

  const disabledReason = started
    ? 'Booking closed — this event has already started.'
    : soldOut
      ? 'Sold out — no seats remaining for this event.'
      : undefined;

  const dateLabel = formatEventDate(event.startTime);
  const timeLabel = formatEventTime(event.startTime);
  const priceLabel = event.priceCents === 0 ? 'Free' : formatPriceCents(event.priceCents);

  return (
    <article
      aria-label={`${event.name} ticket stub`}
      className={`transition-editorial group relative flex flex-col overflow-visible rounded-[var(--radius-md)] border bg-surface shadow-stub sm:flex-row ${
        unavailable
          ? 'border-edge opacity-85'
          : 'border-edge hover:border-edge-strong hover:shadow-stub-hover'
      }`}
    >
      {/* Main Ticket Body */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryPill category={event.category} />
              <span className="rounded-[var(--radius-xs)] bg-surface-alt px-2 py-0.5 font-mono text-[11px] font-medium tracking-wider text-ink-secondary">
                {event.eventCode}
              </span>
            </div>
            {started ? (
              <Badge tone="muted">Started</Badge>
            ) : soldOut ? (
              <Badge tone="danger">Sold Out</Badge>
            ) : null}
          </div>

          <h3 className="font-display text-xl leading-snug font-semibold tracking-tight text-ink">
            {event.name}
          </h3>

          <dl className="grid grid-cols-1 gap-1.5 text-sm text-ink-secondary sm:grid-cols-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <dt className="sr-only">Venue</dt>
              <dd className="truncate">{event.venue}</dd>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <dt className="sr-only">Date</dt>
                <dd>{dateLabel}</dd>
              </span>
              {timeLabel ? (
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <dt className="sr-only">Time</dt>
                  <dd className="tabular-nums">{timeLabel}</dd>
                </span>
              ) : null}
            </div>
          </dl>
        </div>

        <SeatMeter seatsAvailable={event.seatsAvailable} started={started} />
      </div>

      {/* Perforated Divider with Cutout Notches */}
      <div
        aria-hidden="true"
        className="relative flex items-center justify-center border-t border-dashed border-edge-strong sm:w-px sm:border-t-0 sm:border-l"
      >
        {/* Mobile horizontal notches */}
        <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full border-r border-edge bg-canvas sm:hidden" />
        <span className="absolute -top-2.5 -right-2.5 h-5 w-5 rounded-full border-l border-edge bg-canvas sm:hidden" />
        {/* Desktop vertical notches */}
        <span className="hidden sm:block sm:absolute sm:-top-2.5 sm:-left-2.5 sm:h-5 sm:w-5 sm:rounded-full sm:border-b sm:border-edge sm:bg-canvas" />
        <span className="hidden sm:block sm:absolute sm:-bottom-2.5 sm:-left-2.5 sm:h-5 sm:w-5 sm:rounded-full sm:border-t sm:border-edge sm:bg-canvas" />
      </div>

      {/* Tear-off Box-Office Stub */}
      <div className="flex flex-row items-center justify-between gap-3 rounded-b-[var(--radius-md)] bg-surface-alt/75 p-4 sm:w-44 sm:shrink-0 sm:flex-col sm:items-stretch sm:justify-between sm:rounded-r-[var(--radius-md)] sm:rounded-bl-none sm:p-5">
        <div className="flex flex-col sm:text-right">
          <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Admit One
          </span>
          <span className="font-mono text-xl font-bold tracking-tight text-ink tabular-nums sm:text-2xl">
            {priceLabel}
          </span>
        </div>

        <Button
          variant="primary"
          size="md"
          disabled={unavailable}
          disabledReason={disabledReason}
          onClick={() => onBook?.(event)}
          className="sm:w-full"
        >
          <span className="inline-flex items-center gap-1.5">
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>Book</span>
          </span>
        </Button>
      </div>
    </article>
  );
}
