import { AlertCircle, X } from 'lucide-react';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { ApiError, apiClient } from '../../api/client';
import {
  type AdminEventFieldErrors,
  type AdminEventFormValues,
  adminEventFormSchema,
  centsToDollarInput,
  dollarInputToCents,
  localDatetimeInputToUtcIso,
  parseAdminEventErrors,
  utcIsoToLocalDatetimeInput,
} from '../../pages/adminSchemas';
import { EVENT_CATEGORIES } from '../../pages/eventsQuery';
import type { Event, EventCategory } from '../../types/domain';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';

export interface AdminEventDialogProps {
  /** Provided when editing an existing event; omitted when creating a new event. */
  event?: Event;
  onClose: () => void;
  onSaved: (event: Event, mode: 'create' | 'edit') => void;
}

function getInitialValues(event?: Event): AdminEventFormValues {
  if (event) {
    return {
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      startTimeLocal: utcIsoToLocalDatetimeInput(event.startTime),
      priceDollars: centsToDollarInput(event.priceCents),
      seatsAvailable: String(event.seatsAvailable),
    };
  }
  return {
    eventCode: '',
    name: '',
    venue: '',
    category: 'concert',
    startTimeLocal: '',
    priceDollars: '',
    seatsAvailable: '',
  };
}

export function AdminEventDialog({ event, onClose, onSaved }: AdminEventDialogProps) {
  const isEdit = Boolean(event);
  const titleId = useId();
  const [values, setValues] = useState<AdminEventFormValues>(() => getInitialValues(event));
  const [fieldErrors, setFieldErrors] = useState<AdminEventFieldErrors>({});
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

  const updateField = <K extends keyof AdminEventFormValues>(
    field: K,
    nextVal: AdminEventFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: nextVal }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (serverError) {
      setServerError(null);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);

    const parsed = adminEventFormSchema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(parseAdminEventErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      eventCode: parsed.data.eventCode,
      name: parsed.data.name,
      venue: parsed.data.venue,
      category: parsed.data.category,
      startTime: localDatetimeInputToUtcIso(parsed.data.startTimeLocal),
      priceCents: dollarInputToCents(parsed.data.priceDollars),
      seatsAvailable: Number(parsed.data.seatsAvailable),
    };

    try {
      const response = event
        ? await apiClient.updateEvent(event.id, payload)
        : await apiClient.createEvent(payload);
      onSaved(response.event, isEdit ? 'edit' : 'create');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'DUPLICATE_EVENT_CODE') {
          setFieldErrors((prev) => ({ ...prev, eventCode: err.message }));
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Unable to save event right now. Please try again.');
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
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[var(--radius-lg)] border border-edge-strong bg-surface shadow-modal"
      >
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-edge-strong bg-surface-alt/75 px-5 py-4">
          <h2 id={titleId} className="font-display text-xl font-semibold text-ink sm:text-2xl">
            {isEdit ? `Edit Event — ${event?.eventCode}` : 'Create New Event'}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close event dialog"
            className="transition-editorial -m-1 rounded-[var(--radius-xs)] p-1.5 text-ink-muted hover:bg-surface-sunken hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 p-5">
          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-danger/40 bg-danger-bg p-3 text-sm font-medium text-danger-ink"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Event Code"
              name="eventCode"
              placeholder="CONF-2027-01"
              value={values.eventCode}
              error={fieldErrors.eventCode}
              required
              onChange={(e) => updateField('eventCode', e.target.value)}
            />
            <Select
              label="Category"
              name="category"
              value={values.category}
              error={fieldErrors.category}
              required
              options={EVENT_CATEGORIES}
              onChange={(e) => updateField('category', e.target.value as EventCategory)}
            />
          </div>

          <Input
            label="Event Name"
            name="name"
            placeholder="Systems Engineering Summit"
            value={values.name}
            error={fieldErrors.name}
            required
            onChange={(e) => updateField('name', e.target.value)}
          />

          <Input
            label="Venue"
            name="venue"
            placeholder="Grand Hall"
            value={values.venue}
            error={fieldErrors.venue}
            required
            onChange={(e) => updateField('venue', e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3 md:col-span-1">
              <Input
                label="Start Date & Time"
                type="datetime-local"
                name="startTimeLocal"
                value={values.startTimeLocal}
                error={fieldErrors.startTimeLocal}
                required
                onChange={(e) => updateField('startTimeLocal', e.target.value)}
              />
            </div>
            <Input
              label="Price (USD $)"
              type="number"
              name="priceDollars"
              min="0"
              step="0.01"
              placeholder="45.00"
              value={values.priceDollars}
              error={fieldErrors.priceDollars}
              required
              onChange={(e) => updateField('priceDollars', e.target.value)}
            />
            <Input
              label="Seats Available"
              type="number"
              name="seatsAvailable"
              min="0"
              step="1"
              placeholder="120"
              value={values.seatsAvailable}
              error={fieldErrors.seatsAvailable}
              required
              onChange={(e) => updateField('seatsAvailable', e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-edge pt-4">
            <Button variant="ghost" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {isEdit ? 'Save Changes' : 'Create Event'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
