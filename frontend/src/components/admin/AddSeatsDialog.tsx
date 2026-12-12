import { AlertCircle, X } from 'lucide-react';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { ApiError, apiClient } from '../../api/client';
import { addSeatsSchema } from '../../pages/adminSchemas';
import type { Event } from '../../types/domain';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export interface AddSeatsDialogProps {
  event: Event;
  onClose: () => void;
  onSeatsAdded: (updatedEvent: Event, addedSeats: number) => void;
}

export function AddSeatsDialog({ event, onClose, onSeatsAdded }: AddSeatsDialogProps) {
  const titleId = useId();
  const [seatsInput, setSeatsInput] = useState('25');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);

    const parsed = addSeatsSchema.safeParse({ seats: seatsInput });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Enter a valid seat count.');
      return;
    }

    const seats = Number(parsed.data.seats);
    setFieldError(undefined);
    setSubmitting(true);
    try {
      const response = await apiClient.addEventSeats(event.id, { seats });
      onSeatsAdded(response.event, seats);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to add seats right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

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
        className="w-full max-w-md overflow-hidden rounded-[var(--radius-lg)] border border-edge-strong bg-surface shadow-modal"
      >
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-edge-strong bg-surface-alt/75 px-5 py-4">
          <h2 id={titleId} className="font-display text-xl font-semibold text-ink">
            Add Seats — {event.eventCode}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close add seats dialog"
            className="transition-editorial -m-1 rounded-[var(--radius-xs)] p-1.5 text-ink-muted hover:bg-surface-sunken hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 p-5">
          <p className="text-sm text-ink-secondary">
            Current availability for <strong className="text-ink">{event.name}</strong>:{' '}
            <span className="font-mono font-semibold text-ink tabular-nums">
              {event.seatsAvailable} seats
            </span>
            .
          </p>

          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-danger/40 bg-danger-bg p-3 text-sm font-medium text-danger-ink"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <Input
            label="Seats to add"
            type="number"
            name="seats"
            min="1"
            step="1"
            value={seatsInput}
            error={fieldError}
            required
            onChange={(e) => {
              setSeatsInput(e.target.value);
              if (fieldError) setFieldError(undefined);
              if (serverError) setServerError(null);
            }}
          />

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-edge pt-4">
            <Button variant="ghost" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Add Seats
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
