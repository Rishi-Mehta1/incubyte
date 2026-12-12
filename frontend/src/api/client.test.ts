import { describe, expect, it, vi } from 'vitest';
import {
  SEED_ADMIN_ID,
  SEED_BOOKING_CONFIRMED_ID,
  SEED_BOOKING_OTHER_USER_ID,
  SEED_BOOKING_STARTED_EVENT_ID,
  SEED_EVENT_LOW_SEATS_ID,
  SEED_EVENT_SOLDOUT_ID,
  SEED_EVENT_STARTED_ID,
  SEED_EVENT_UPCOMING_ID,
  SEED_USER_ID,
  makeMockToken,
} from '../mocks/data';
import { ApiError, createApiClient, resolveApiBaseUrl, shouldUseMsw } from './client';

describe('API configuration', () => {
  it('prefers VITE_API_URL, falls back to VITE_API_BASE_URL, and enables MSW when unset', () => {
    expect(resolveApiBaseUrl({ VITE_API_URL: 'https://api.example.com/' })).toBe(
      'https://api.example.com',
    );
    expect(resolveApiBaseUrl({ VITE_API_BASE_URL: 'http://localhost:4000/' })).toBe(
      'http://localhost:4000',
    );
    expect(resolveApiBaseUrl({})).toBe('');

    expect(shouldUseMsw({})).toBe(true);
    expect(shouldUseMsw({ VITE_API_URL: 'https://api.example.com' })).toBe(false);
    expect(shouldUseMsw({ VITE_API_URL: 'https://api.example.com', VITE_USE_MSW: 'true' })).toBe(
      true,
    );
  });
});

describe('Typed API client against MSW contract', () => {
  it('checks health, registers a new user, and rejects duplicate emails with 409', async () => {
    const client = createApiClient({ baseUrl: 'http://localhost:4000' });

    const health = await client.getHealth();
    expect(health).toEqual({ status: 'ok', database: 'connected' });

    const reg = await client.registerUser({
      name: 'Charles Babbage',
      email: 'charles@example.com',
      password: 'Password123!',
    });
    expect(reg.user.role).toBe('USER');
    expect(reg.token).toContain('mock-jwt.');

    await expect(
      client.registerUser({
        name: 'Duplicate',
        email: 'charles@example.com',
        password: 'Password123!',
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'EMAIL_ALREADY_EXISTS',
    });
  });

  it('does not trigger onUnauthorized when login fails with 401', async () => {
    const onUnauthorized = vi.fn();
    const client = createApiClient({ onUnauthorized });

    await expect(
      client.loginUser({ email: 'ada@example.com', password: 'wrong-password' }),
    ).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();

    const ok = await client.loginUser({
      email: 'ada@example.com',
      password: 'StrongPass123!',
    });
    expect(ok.user.email).toBe('ada@example.com');
  });

  it('triggers onUnauthorized when a protected endpoint returns 401', async () => {
    const onUnauthorized = vi.fn();
    const client = createApiClient({
      getToken: () => 'expired-token',
      onUnauthorized,
    });

    await expect(client.getMyBookings()).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('lists upcoming events by default and supports includePast and search filters', async () => {
    const client = createApiClient();

    const upcoming = await client.listEvents();
    expect(upcoming.events.some((e) => e.id === SEED_EVENT_STARTED_ID)).toBe(false);
    expect(upcoming.events.map((e) => e.eventCode)).toEqual([
      'CONF-2027-01',
      'JAZZ-2027-08',
      'THTR-2027-04',
    ]);

    const withPast = await client.listEvents({ includePast: true });
    expect(withPast.events.some((e) => e.id === SEED_EVENT_STARTED_ID)).toBe(true);

    const filtered = await client.searchEvents({
      category: 'concert',
      venue: 'conservatory',
      minPrice: 5000,
      maxPrice: 8000,
    });
    expect(filtered.events).toHaveLength(1);
    expect(filtered.events[0]?.id).toBe(SEED_EVENT_LOW_SEATS_ID);

    const single = await client.getEventById(SEED_EVENT_UPCOMING_ID);
    expect(single.event.eventCode).toBe('CONF-2027-01');

    await expect(client.getEventById('00000000-0000-4000-8000-000000000000')).rejects.toMatchObject(
      {
        status: 404,
        code: 'EVENT_NOT_FOUND',
      },
    );
  });

  it('books tickets, enforces sold-out and started rules, and cancels with seat restoration', async () => {
    const client = createApiClient({
      getToken: () => makeMockToken(SEED_USER_ID),
    });

    const before = await client.getEventById(SEED_EVENT_UPCOMING_ID);
    const booked = await client.bookEventTickets(SEED_EVENT_UPCOMING_ID, { tickets: 3 });
    expect(booked.booking.tickets).toBe(3);
    expect(booked.booking.totalPriceCents).toBe(3 * before.event.priceCents);
    expect(booked.booking.status).toBe('confirmed');

    const afterBook = await client.getEventById(SEED_EVENT_UPCOMING_ID);
    expect(afterBook.event.seatsAvailable).toBe(before.event.seatsAvailable - 3);

    await expect(
      client.bookEventTickets(SEED_EVENT_SOLDOUT_ID, { tickets: 1 }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'INSUFFICIENT_SEATS',
    });

    await expect(
      client.bookEventTickets(SEED_EVENT_STARTED_ID, { tickets: 1 }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'EVENT_ALREADY_STARTED',
    });

    const cancelled = await client.cancelBooking(booked.booking.id);
    expect(cancelled.booking.status).toBe('cancelled');
    expect(cancelled.booking.cancelledAt).not.toBeNull();

    const afterCancel = await client.getEventById(SEED_EVENT_UPCOMING_ID);
    expect(afterCancel.event.seatsAvailable).toBe(before.event.seatsAvailable);

    await expect(client.cancelBooking(booked.booking.id)).rejects.toMatchObject({
      status: 409,
      code: 'BOOKING_ALREADY_CANCELLED',
    });

    await expect(client.cancelBooking(SEED_BOOKING_OTHER_USER_ID)).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });

    await expect(client.cancelBooking(SEED_BOOKING_STARTED_EVENT_ID)).rejects.toMatchObject({
      status: 409,
      code: 'EVENT_ALREADY_STARTED',
    });

    const myBookings = await client.getMyBookings();
    expect(myBookings.bookings.some((b) => b.id === SEED_BOOKING_CONFIRMED_ID)).toBe(true);
  });

  it('enforces admin role and business rules for event create, update, add-seats, and delete', async () => {
    const userClient = createApiClient({
      getToken: () => makeMockToken(SEED_USER_ID),
    });
    const adminClient = createApiClient({
      getToken: () => makeMockToken(SEED_ADMIN_ID),
    });

    const futureIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    await expect(
      userClient.createEvent({
        eventCode: 'NEW-01',
        name: 'Unauthorized Event',
        venue: 'Nowhere',
        category: 'other',
        startTime: futureIso,
        priceCents: 1000,
        seatsAvailable: 10,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    await expect(
      adminClient.createEvent({
        eventCode: 'CONF-2027-01',
        name: 'Duplicate Code',
        venue: 'Hall B',
        category: 'conference',
        startTime: futureIso,
        priceCents: 1000,
        seatsAvailable: 10,
      }),
    ).rejects.toMatchObject({ status: 409, code: 'DUPLICATE_EVENT_CODE' });

    const created = await adminClient.createEvent({
      eventCode: 'NEW-2027-99',
      name: 'Indie String Quartet',
      venue: 'Chamber Studio',
      category: 'concert',
      startTime: futureIso,
      priceCents: 3500,
      seatsAvailable: 20,
    });
    expect(created.event.eventCode).toBe('NEW-2027-99');

    const updated = await adminClient.updateEvent(created.event.id, {
      venue: 'Chamber Studio B',
    });
    expect(updated.event.venue).toBe('Chamber Studio B');

    const added = await adminClient.addEventSeats(created.event.id, { seats: 15 });
    expect(added.event.seatsAvailable).toBe(35);

    await expect(adminClient.deleteEvent(SEED_EVENT_UPCOMING_ID)).rejects.toMatchObject({
      status: 409,
      code: 'EVENT_HAS_BOOKINGS',
    });

    await expect(adminClient.deleteEvent(created.event.id)).resolves.toBeUndefined();
  });

  it('wraps network errors in ApiError', async () => {
    const failingClient = createApiClient({
      fetchImpl: () => Promise.reject(new TypeError('Failed to fetch')),
    });

    try {
      await failingClient.getHealth();
      throw new Error('Expected rejection');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(0);
      expect((err as ApiError).code).toBe('NETWORK_ERROR');
    }
  });
});
