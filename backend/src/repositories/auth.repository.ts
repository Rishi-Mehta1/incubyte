import type { User } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface CreateUserRecord {
  name: string;
  email: string;
  passwordHash: string;
}

export const authRepository = {
  /**
   * Finds a user by normalized email (case-insensitive fallback for legacy rows).
   */
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        email: {
          equals: email,
          mode: 'insensitive',
        },
      },
    });
  },

  /**
   * Creates a new user account; role always defaults to USER.
   */
  async createUser(data: CreateUserRecord): Promise<User> {
    return prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: 'USER',
      },
    });
  },

  /**
   * Creates an ADMIN user account (used exclusively by the idempotent admin seed).
   */
  async createAdmin(data: CreateUserRecord): Promise<User> {
    return prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: 'ADMIN',
      },
    });
  },
};
