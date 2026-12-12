import type { Booking, Event, User } from '../types/domain';

export interface MockUserRecord extends User {
  password: string;
}

export interface MockDatabase {
  users: MockUserRecord[];
  events: Event[];
  bookings: Booking[];
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const SEED_USER_ID = '11111111-1111-4111-8111-111111111111';
export const SEED_ADMIN_ID = '22222222-2222-4222-8222-222222222222';
export const SEED_OTHER_USER_ID = '33333333-3333-4333-8333-333333333333';

export const SEED_EVENT_UPCOMING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
export const SEED_EVENT_LOW_SEATS_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
export const SEED_EVENT_SOLDOUT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
export const SEED_EVENT_STARTED_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';

export const SEED_BOOKING_CONFIRMED_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
export const SEED_BOOKING_CANCELLED_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
export const SEED_BOOKING_OTHER_USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3';
export const SEED_BOOKING_STARTED_EVENT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4';

export function makeMockToken(userId: string): string {
  return `mock-jwt.${userId}`;
}

function createSeedDatabase(): MockDatabase {
  const now = Date.now();
  const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

  const users: MockUserRecord[] = [
    {
      id: SEED_USER_ID,
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'StrongPass123!',
      role: 'USER',
    },
    {
      id: SEED_ADMIN_ID,
      name: 'Box Office Admin',
      email: 'admin@boxoffice.local',
      password: 'AdminPass123!',
      role: 'ADMIN',
    },
    {
      id: SEED_OTHER_USER_ID,
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'StrongPass123!',
      role: 'USER',
    },
  ];

  const events: Event[] = [
    {
      id: SEED_EVENT_UPCOMING_ID,
      eventCode: 'CONF-2027-01',
      name: 'Systems Engineering Summit',
      venue: 'Grand Hall',
      category: 'conference',
      startTime: iso(5 * DAY_MS),
      priceCents: 4500,
      seatsAvailable: 68,
      createdAt: iso(-10 * DAY_MS),
      updatedAt: iso(-10 * DAY_MS),
    },
    {
      id: SEED_EVENT_LOW_SEATS_ID,
      eventCode: 'JAZZ-2027-08',
      name: 'Midnight Brass Quintet',
      venue: 'Civic Conservatory',
      category: 'concert',
      startTime: iso(12 * DAY_MS),
      priceCents: 7500,
      seatsAvailable: 5,
      createdAt: iso(-9 * DAY_MS),
      updatedAt: iso(-9 * DAY_MS),
    },
    {
      id: SEED_EVENT_SOLDOUT_ID,
      eventCode: 'THTR-2027-04',
      name: 'The Glass Menagerie',
      venue: 'Lyric Rep Theatre',
      category: 'theatre',
      startTime: iso(20 * DAY_MS),
      priceCents: 6200,
      seatsAvailable: 0,
      createdAt: iso(-8 * DAY_MS),
      updatedAt: iso(-8 * DAY_MS),
    },
    {
      id: SEED_EVENT_STARTED_ID,
      eventCode: 'SPRT-2027-02',
      name: 'Metropolitan Finals',
      venue: 'Harbor Arena',
      category: 'sports',
      startTime: iso(-2 * HOUR_MS),
      priceCents: 12000,
      seatsAvailable: 18,
      createdAt: iso(-14 * DAY_MS),
      updatedAt: iso(-14 * DAY_MS),
    },
  ];

  const bookings: Booking[] = [
    {
      id: SEED_BOOKING_CONFIRMED_ID,
      userId: SEED_USER_ID,
      eventId: SEED_EVENT_UPCOMING_ID,
      tickets: 2,
      totalPriceCents: 9000,
      status: 'confirmed',
      bookedAt: iso(-3 * DAY_MS),
      cancelledAt: null,
    },
    {
      id: SEED_BOOKING_CANCELLED_ID,
      userId: SEED_USER_ID,
      eventId: SEED_EVENT_LOW_SEATS_ID,
      tickets: 3,
      totalPriceCents: 22500,
      status: 'cancelled',
      bookedAt: iso(-5 * DAY_MS),
      cancelledAt: iso(-2 * DAY_MS),
    },
    {
      id: SEED_BOOKING_OTHER_USER_ID,
      userId: SEED_OTHER_USER_ID,
      eventId: SEED_EVENT_UPCOMING_ID,
      tickets: 1,
      totalPriceCents: 4500,
      status: 'confirmed',
      bookedAt: iso(-1 * DAY_MS),
      cancelledAt: null,
    },
    {
      id: SEED_BOOKING_STARTED_EVENT_ID,
      userId: SEED_USER_ID,
      eventId: SEED_EVENT_STARTED_ID,
      tickets: 1,
      totalPriceCents: 12000,
      status: 'confirmed',
      bookedAt: iso(-4 * DAY_MS),
      cancelledAt: null,
    },
  ];

  return { users, events, bookings };
}

export const mockDb: MockDatabase = createSeedDatabase();

export function resetMockDb(): void {
  const fresh = createSeedDatabase();
  mockDb.users = fresh.users;
  mockDb.events = fresh.events;
  mockDb.bookings = fresh.bookings;
}
