import { z } from 'zod';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;

const eventFields = {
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
};

export const eventIdParamSchema = z.object({
  id: z.string().uuid('id must be a valid UUID'),
});

export const createEventSchema = z.object(eventFields).strict();

export const updateEventSchema = z
  .object(eventFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

const includePastField = z
  .enum(['true', 'false'])
  .optional()
  .transform((value) => value === 'true');

function nonNegativeIntQuerySchema(fieldName: string) {
  return z
    .string()
    .regex(/^\d+$/, `${fieldName} must be a non-negative integer`)
    .transform((value) => Number.parseInt(value, 10))
    .refine((value) => Number.isSafeInteger(value), `${fieldName} is out of range`)
    .optional();
}

function isoDateTimeQuerySchema(fieldName: string) {
  return z
    .string()
    .datetime({ offset: true, message: `${fieldName} must be a valid ISO-8601 datetime` })
    .transform((value) => new Date(value))
    .optional();
}

export const listEventsQuerySchema = z.object({
  includePast: includePastField,
});

export const searchEventsQuerySchema = z
  .object({
    name: z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : undefined)),
    venue: z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : undefined)),
    category: z.preprocess(
      (value) =>
        typeof value === 'string'
          ? value.trim() === ''
            ? undefined
            : value.trim().toLowerCase()
          : value,
      z.enum(EVENT_CATEGORIES).optional(),
    ),
    from: isoDateTimeQuerySchema('from'),
    to: isoDateTimeQuerySchema('to'),
    minPrice: nonNegativeIntQuerySchema('minPrice'),
    maxPrice: nonNegativeIntQuerySchema('maxPrice'),
    includePast: includePastField,
  })
  .superRefine((data, ctx) => {
    if (data.from && data.to && data.from.getTime() > data.to.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['from'],
        message: 'from must not be after to',
      });
    }

    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice must not exceed maxPrice',
      });
    }
  });

export const addSeatsSchema = z
  .object({
    seats: z.number().int('seats must be a whole number').min(1, 'seats must be at least 1'),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
