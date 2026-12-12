import { z } from 'zod';
import type { EventCategory } from '../types/domain';
import { extractFieldErrors } from './authSchemas';

const CATEGORY_VALUES = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;

export const adminEventFormSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(1, 'Event code is required.')
    .max(64, 'Event code must be 64 characters or fewer.'),
  name: z
    .string()
    .trim()
    .min(1, 'Event name is required.')
    .max(200, 'Event name must be 200 characters or fewer.'),
  venue: z
    .string()
    .trim()
    .min(1, 'Venue is required.')
    .max(200, 'Venue must be 200 characters or fewer.'),
  category: z.enum(CATEGORY_VALUES, { message: 'Select a valid category.' }),
  startTimeLocal: z
    .string()
    .trim()
    .min(1, 'Start date and time is required.')
    .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Enter a valid date and time.'),
  priceDollars: z
    .string()
    .trim()
    .min(1, 'Price is required.')
    .refine((val) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0;
    }, 'Price must be a non-negative dollar amount.'),
  seatsAvailable: z
    .string()
    .trim()
    .min(1, 'Available seats is required.')
    .refine((val) => {
      const n = Number(val);
      return Number.isInteger(n) && n >= 0;
    }, 'Seats must be a whole number of 0 or more.'),
});

export const addSeatsSchema = z.object({
  seats: z
    .string()
    .trim()
    .min(1, 'Number of seats is required.')
    .refine((val) => {
      const n = Number(val);
      return Number.isInteger(n) && n >= 1;
    }, 'Enter a whole number of at least 1 seat.'),
});

export type AdminEventField =
  | 'eventCode'
  | 'name'
  | 'venue'
  | 'category'
  | 'startTimeLocal'
  | 'priceDollars'
  | 'seatsAvailable';

export type AdminEventFieldErrors = Partial<Record<AdminEventField, string>>;

export function parseAdminEventErrors(error: z.ZodError): AdminEventFieldErrors {
  return extractFieldErrors<AdminEventField>(error);
}

/** Convert integer minor units (cents) to a decimal string for dollar inputs (e.g., 4500 -> "45.00"). */
export function centsToDollarInput(priceCents: number): string {
  return (priceCents / 100).toFixed(2);
}

/** Convert a validated dollar string to integer minor units (cents). */
export function dollarInputToCents(priceDollars: string): number {
  return Math.round(Number(priceDollars.trim()) * 100);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Format a UTC ISO timestamp as a local `YYYY-MM-DDTHH:mm` value for `<input type="datetime-local">`. */
export function utcIsoToLocalDatetimeInput(isoUtc: string): string {
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Convert a local `YYYY-MM-DDTHH:mm` string to a UTC ISO-8601 string. */
export function localDatetimeInputToUtcIso(localVal: string): string {
  return new Date(localVal).toISOString();
}

export interface AdminEventFormValues {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startTimeLocal: string;
  priceDollars: string;
  seatsAvailable: string;
}
