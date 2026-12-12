import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Full name is required.')
    .max(120, 'Name must be 120 characters or fewer.'),
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export type LoginFieldErrors = Partial<Record<'email' | 'password', string>>;
export type RegisterFieldErrors = Partial<Record<'name' | 'email' | 'password', string>>;

export function extractFieldErrors<T extends string>(
  error: z.ZodError,
): Partial<Record<T, string>> {
  const result: Partial<Record<T, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in result)) {
      result[field as T] = issue.message;
    }
  }
  return result;
}
