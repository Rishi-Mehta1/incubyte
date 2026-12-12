import crypto from 'crypto';
import type { Event, EventCategory, Role, User } from '@prisma/client';
import { now } from '../../src/lib/clock';
import { signToken } from '../../src/lib/jwt';
import { hashPassword } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';

export interface CreateUserOverrides {
  name?: string;
  email?: string;
  password?: string;
  role?: Role | 'user' | 'admin';
}

export interface CreateEventOverrides {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startTime?: Date;
  priceCents?: number;
  seatsAvailable?: number;
}

function normalizeRole(role?: Role | 'user' | 'admin'): Role {
  if (!role) return 'USER';
  return role.toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER';
}

/**
 * Persists a test user in the database with a hashed password (defaults to USER role).
 */
export async function createUser(overrides: CreateUserOverrides = {}): Promise<User> {
  const unique = crypto.randomUUID();
  const role = normalizeRole(overrides.role);
  const passwordHash = await hashPassword(overrides.password ?? 'StrongPass123!');

  return prisma.user.create({
    data: {
      name: overrides.name ?? `Test User ${unique.slice(0, 6)}`,
      email: overrides.email ?? `user-${unique}@example.com`,
      passwordHash,
      role,
    },
  });
}

/**
 * Persists a test event in the database with sensible upcoming defaults.
 */
export async function createEvent(overrides: CreateEventOverrides = {}): Promise<Event> {
  const unique = crypto.randomUUID().slice(0, 8).toUpperCase();
  const defaultStartTime = new Date(now().getTime() + 24 * 60 * 60 * 1000);

  return prisma.event.create({
    data: {
      eventCode: overrides.eventCode ?? `EVT-${unique}`,
      name: overrides.name ?? `Test Event ${unique}`,
      venue: overrides.venue ?? 'Main Auditorium',
      category: overrides.category ?? 'concert',
      startTime: overrides.startTime ?? defaultStartTime,
      priceCents: overrides.priceCents ?? 2500,
      seatsAvailable: overrides.seatsAvailable ?? 50,
    },
  });
}

/**
 * Builds an Authorization header carrying a valid Bearer JWT for the given user.
 */
export function authHeaderFor(user: Pick<User, 'id' | 'role'>): { Authorization: string } {
  const token = signToken({ sub: user.id, role: user.role });
  return { Authorization: `Bearer ${token}` };
}
