import { z } from 'zod';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;

export const createEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(1, 'eventCode is required')
      .max(64, 'eventCode must be at most 64 characters')
      .transform((value) => value.toUpperCase()),
    name: z
      .string()
      .trim()
      .min(1, 'name is required')
      .max(200, 'name must be at most 200 characters'),
    venue: z
      .string()
      .trim()
      .min(1, 'venue is required')
      .max(200, 'venue must be at most 200 characters'),
    category: z.enum(EVENT_CATEGORIES),
    startTime: z
      .string()
      .datetime({ offset: true, message: 'startTime must be a valid ISO-8601 datetime' })
      .transform((value) => new Date(value)),
    priceCents: z
      .number()
      .int('priceCents must be an integer')
      .min(0, 'priceCents must be at least 0'),
    seatsAvailable: z
      .number()
      .int('seatsAvailable must be an integer')
      .min(0, 'seatsAvailable must be at least 0'),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
