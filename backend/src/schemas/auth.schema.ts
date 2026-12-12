import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'name is required')
      .max(120, 'name must be at most 120 characters'),
    email: z
      .string()
      .trim()
      .email('email must be a valid email address')
      .transform((value) => value.toLowerCase()),
    password: z
      .string()
      .min(8, 'password must be at least 8 characters')
      .max(128, 'password must be at most 128 characters'),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email('email must be a valid email address')
      .transform((value) => value.toLowerCase()),
    password: z.string().min(1, 'password is required'),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
