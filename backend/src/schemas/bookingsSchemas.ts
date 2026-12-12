import { z } from 'zod';

/**
 * Validates `:id` path parameters for booking and event routes.
 */
export const uuidParamSchema = z.object({
  id: z.string().uuid('id must be a valid UUID'),
});

/**
 * Validates the request payload for booking event tickets.
 */
export const bookTicketsBodySchema = z
  .object({
    tickets: z
      .number({
        required_error: 'tickets is required',
        invalid_type_error: 'tickets must be a whole number of at least 1',
      })
      .int('tickets must be a whole number')
      .min(1, 'tickets must be at least 1'),
  })
  .strict();

export type BookTicketsInput = z.infer<typeof bookTicketsBodySchema>;
