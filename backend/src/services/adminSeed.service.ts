import { z } from 'zod';
import { hashPassword } from '../lib/password';
import { authRepository } from '../repositories/auth.repository';
import { toPublicUser, type PublicUserDto } from './auth.service';

const adminSeedEnvSchema = z.object({
  ADMIN_EMAIL: z
    .string({ required_error: 'ADMIN_EMAIL is required' })
    .trim()
    .email('ADMIN_EMAIL must be a valid email address')
    .transform((value) => value.toLowerCase()),
  ADMIN_PASSWORD: z
    .string({ required_error: 'ADMIN_PASSWORD is required' })
    .min(8, 'ADMIN_PASSWORD must be at least 8 characters')
    .max(128, 'ADMIN_PASSWORD must be at most 128 characters'),
  ADMIN_NAME: z.string().trim().min(1).max(120).optional(),
});

export interface AdminSeedResult {
  created: boolean;
  user: PublicUserDto;
}

/**
 * Idempotently seeds the initial ADMIN account from environment variables.
 * Refuses to promote an existing USER account that owns ADMIN_EMAIL.
 */
export async function seedAdminFromEnv(
  envSource: Record<string, string | undefined> = process.env,
): Promise<AdminSeedResult> {
  const parsed = adminSeedEnvSchema.safeParse({
    ADMIN_EMAIL: envSource.ADMIN_EMAIL,
    ADMIN_PASSWORD: envSource.ADMIN_PASSWORD,
    ADMIN_NAME: envSource.ADMIN_NAME,
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Invalid admin seed configuration: ${details}`);
  }

  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: name } = parsed.data;
  const existing = await authRepository.findByEmail(email);

  if (existing) {
    if (existing.role !== 'ADMIN') {
      throw new Error(`Cannot seed admin: non-admin account already exists for ${email}`);
    }
    return { created: false, user: toPublicUser(existing) };
  }

  const passwordHash = await hashPassword(password);
  const created = await authRepository.createAdmin({
    name: name ?? 'System Admin',
    email,
    passwordHash,
  });

  return { created: true, user: toPublicUser(created) };
}
