import { AlertCircle, CheckCircle2, Minus, Plus, Ticket, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import { formatEventDateTime, formatPriceCents } from '../../lib/format';
import type { Booking, Event } from '../../types/domain';
import { CategoryPill } from '../ui/Badge';
import { Button } from '../ui/Button';
import { BookingPass } from './BookingPass';

export interface BookingDialogProps {
  event: Event;
  onClose: () => void;
  onBookingConfirmed: (booking: Booking) => void;
}

export function BookingDialog({ event, onClose, onBookingConfirmed }: BookingDialogProps) {
  const titleId = useId();
  const maxSeats = Math.max(0, event.seatsAvailable);

  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [onClose, submitting]);

  const clampQuantity = (next: number) => {
    if (maxSeats <= 0) return 1;
    return Math.min(maxSeats, Math.max(1, next));
  };

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const response = await apiClient.bookEventTickets(event.id, { tickets });
      setConfirmedBooking(response.booking);
      onBookingConfirmed(response.booking);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to complete booking right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const totalPriceCents = tickets * event.priceCents;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg overflow-hidden rounded-[var(--radius-lg)] border border-edge-strong bg-surface shadow-modal"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-edge-strong bg-surface-alt/75 px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryPill category={event.category} />
              <span className="font-mono text-xs font-medium text-ink-muted">
                {event.eventCode}
              </span>
            </div>
            <h2
              id={titleId}
              className="font-display text-xl leading-snug font-semibold text-ink sm:text-2xl"
            >
              {confirmedBooking ? 'Booking Confirmed' : `Book Tickets — ${event.name}`}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close booking dialog"
            className="transition-editorial -m-1 rounded-[var(--radius-xs)] p-1.5 text-ink-muted hover:bg-surface-sunken hover:text-ink disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {confirmedBooking ? (
          <div className="space-y-5 p-5">
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-available/35 bg-available-bg p-3 text-sm font-medium text-available-ink"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Reserved {confirmedBooking.tickets}{' '}
                {confirmedBooking.tickets === 1 ? 'ticket' : 'tickets'} for {event.name}.
              </span>
            </div>

            <BookingPass booking={confirmedBooking} />

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-edge pt-4">
              <Link to="/bookings">
                <Button variant="secondary">View My Bookings</Button>
              </Link>
              <Button variant="primary" onClick={onClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5 p-5">
            <div className="rounded-[var(--radius-sm)] border border-edge bg-surface-alt/50 p-3.5 text-sm text-ink-secondary">
              <p className="font-medium text-ink">{event.venue}</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {formatEventDateTime(event.startTime)}
              </p>
              <div className="mt-2.5 flex items-center justify-between border-t border-edge pt-2.5 text-xs">
                <span>Price per ticket</span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {event.priceCents === 0 ? 'Free' : formatPriceCents(event.priceCents)}
                </span>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-danger/40 bg-danger-bg p-3 text-sm font-medium text-danger-ink"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            {/* Quantity Stepper */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label htmlFor="booking-ticket-qty" className="text-sm font-semibold text-ink">
                  Number of tickets
                </label>
                <p className="text-xs text-ink-muted">
                  {maxSeats} {maxSeats === 1 ? 'seat' : 'seats'} remaining
                </p>
              </div>

              <div className="inline-flex items-center gap-2">
                <Button
                  variant="outline"
                  size="md"
                  disabled={tickets <= 1 || submitting}
                  onClick={() => setTickets((prev) => clampQuantity(prev - 1))}
                  aria-label="Decrease ticket quantity"
                  className="w-10 px-0"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </Button>

                <input
                  id="booking-ticket-qty"
                  type="number"
                  min={1}
                  max={maxSeats}
                  value={tickets}
                  disabled={submitting}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    if (!Number.isNaN(parsed)) {
                      setTickets(clampQuantity(parsed));
                    }
                  }}
                  aria-label="Ticket quantity"
                  className="h-10 w-16 rounded-[var(--radius-sm)] border border-edge-strong bg-surface text-center font-mono text-base font-semibold text-ink tabular-nums"
                />

                <Button
                  variant="outline"
                  size="md"
                  disabled={tickets >= maxSeats || submitting}
                  onClick={() => setTickets((prev) => clampQuantity(prev + 1))}
                  aria-label="Increase ticket quantity"
                  className="w-10 px-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* Live Calculated Total */}
            <div className="flex items-center justify-between rounded-[var(--radius-sm)] border border-dashed border-edge-strong bg-surface-alt px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-medium text-ink-secondary">
                <Ticket className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  Total ({tickets} {tickets === 1 ? 'ticket' : 'tickets'})
                </span>
              </div>
              <span
                data-testid="booking-total"
                className="font-mono text-xl font-bold text-ink tabular-nums"
              >
                {totalPriceCents === 0 ? 'Free' : formatPriceCents(totalPriceCents)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-edge pt-4">
              <Button variant="ghost" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                loading={submitting}
                disabled={maxSeats <= 0}
                onClick={handleConfirm}
              >
                Confirm Booking
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
