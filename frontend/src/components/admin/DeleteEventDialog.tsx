import { AlertCircle, Trash2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { ApiError, apiClient } from '../../api/client';
import type { Event } from '../../types/domain';
import { Button } from '../ui/Button';

export interface DeleteEventDialogProps {
  event: Event;
  onClose: () => void;
  onDeleted: (event: Event) => void;
}

export function DeleteEventDialog({ event, onClose, onDeleted }: DeleteEventDialogProps) {
  const titleId = useId();
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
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

  const handleDelete = async () => {
    setServerError(null);
    setSubmitting(true);
    try {
      await apiClient.deleteEvent(event.id);
      onDeleted(event);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to delete event right now. Please try again.');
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
            Delete Event
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close delete confirmation"
            className="transition-editorial -m-1 rounded-[var(--radius-xs)] p-1.5 text-ink-muted hover:bg-surface-sunken hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-sm text-ink-secondary">
            Are you sure you want to delete <strong className="text-ink">{event.name}</strong> (
            <span className="font-mono text-xs">{event.eventCode}</span>)? Events with existing
            bookings cannot be deleted.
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

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-edge pt-4">
            <Button variant="ghost" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button variant="danger" loading={submitting} onClick={handleDelete}>
              <span className="inline-flex items-center gap-1.5">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Confirm Delete</span>
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
