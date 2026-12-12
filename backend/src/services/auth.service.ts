import { Prisma, type Role, type User } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { signToken } from '../lib/jwt';
import { comparePassword, hashPassword } from '../lib/password';
import { authRepository } from '../repositories/auth.repository';
import type { LoginInput, RegisterInput } from '../schemas/auth.schema';

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResult {
  user: PublicUserDto;
  token: string;
}

export function toPublicUser(user: User): PublicUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

export const authService = {
  /**
   * Registers a new USER account, hashes the password, and issues a signed Bearer JWT.
   */
  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await authRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);

    try {
      const user = await authRepository.createUser({
        name: input.name,
        email: input.email,
        passwordHash,
      });

      const token = signToken({ sub: user.id, role: user.role });
      return { user: toPublicUser(user), token };
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
      }
      throw err;
    }
  },

  /**
   * Authenticates an existing user or admin by email and password and issues a Bearer JWT.
   */
  async login(input: LoginInput): Promise<AuthResult> {
    const user = await authRepository.findByEmail(input.email);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    const valid = await comparePassword(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    const token = signToken({ sub: user.id, role: user.role });
    return { user: toPublicUser(user), token };
  },
};
