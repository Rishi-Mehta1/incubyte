import request from 'supertest';
import { createApp } from '../../src/app';
import { resetClock, setClock } from '../../src/lib/clock';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from '../helpers/db';
import { authHeaderFor, createEvent, createUser } from '../helpers/factories';

describe('B2: GET /api/bookings/me', () => {
  const app = createApp();
  const baseNow = new Date('2027-02-01T10:00:00.000Z');

  beforeEach(async () => {
    setClock(baseNow);
    await resetDb();
  });

  afterEach(() => {
    resetClock();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns 401 without an authorization token', async () => {
    const res = await request(app).get('/api/bookings/me');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: expect.any(String) as string,
      },
    });
  });

  it('returns an empty bookings array when the caller has no bookings', async () => {
    const user = await createUser();

    const res = await request(app).get('/api/bookings/me').set(authHeaderFor(user));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ bookings: [] });
  });

  it('returns only the caller bookings sorted newest first with full event summary', async () => {
    const caller = await createUser();
    const otherUser = await createUser();

    const olderEvent = await createEvent({
      eventCode: 'EVT-OLD',
      name: 'Jazz Night',
      venue: 'Blue Note',
      category: 'concert',
      startTime: new Date('2027-02-10T19:00:00.000Z'),
      priceCents: 3000,
      seatsAvailable: 20,
    });
    const newerEvent = await createEvent({
      eventCode: 'EVT-NEW',
      name: 'Systems Talk',
      venue: 'Tech Hub',
      category: 'conference',
      startTime: new Date('2027-02-15T09:00:00.000Z'),
      priceCents: 5000,
      seatsAvailable: 20,
    });

    const olderBooking = await prisma.booking.create({
      data: {
        userId: caller.id,
        eventId: olderEvent.id,
        tickets: 2,
        totalPriceCents: 6000,
        status: 'confirmed',
        bookedAt: new Date('2027-02-01T10:00:00.000Z'),
      },
    });

    await prisma.booking.create({
      data: {
        userId: otherUser.id,
        eventId: olderEvent.id,
        tickets: 1,
        totalPriceCents: 3000,
        status: 'confirmed',
        bookedAt: new Date('2027-02-01T11:00:00.000Z'),
      },
    });

    const cancelledAt = new Date('2027-02-01T12:30:00.000Z');
    const newerCancelledBooking = await prisma.booking.create({
      data: {
        userId: caller.id,
        eventId: newerEvent.id,
        tickets: 3,
        totalPriceCents: 15000,
        status: 'cancelled',
        bookedAt: new Date('2027-02-01T12:00:00.000Z'),
        cancelledAt,
      },
    });

    const res = await request(app).get('/api/bookings/me').set(authHeaderFor(caller));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      bookings: [
        {
          id: newerCancelledBooking.id,
          userId: caller.id,
          eventId: newerEvent.id,
          tickets: 3,
          totalPriceCents: 15000,
          status: 'cancelled',
          bookedAt: '2027-02-01T12:00:00.000Z',
          cancelledAt: '2027-02-01T12:30:00.000Z',
          event: {
            id: newerEvent.id,
            eventCode: 'EVT-NEW',
            name: 'Systems Talk',
            venue: 'Tech Hub',
            category: 'conference',
            startTime: '2027-02-15T09:00:00.000Z',
            priceCents: 5000,
          },
        },
        {
          id: olderBooking.id,
          userId: caller.id,
          eventId: olderEvent.id,
          tickets: 2,
          totalPriceCents: 6000,
          status: 'confirmed',
          bookedAt: '2027-02-01T10:00:00.000Z',
          cancelledAt: null,
          event: {
            id: olderEvent.id,
            eventCode: 'EVT-OLD',
            name: 'Jazz Night',
            venue: 'Blue Note',
            category: 'concert',
            startTime: '2027-02-10T19:00:00.000Z',
            priceCents: 3000,
          },
        },
      ],
    });
  });

  it('includes confirmed bookings for past/started events in caller history', async () => {
    const caller = await createUser();
    const pastEvent = await createEvent({
      startTime: new Date('2027-01-20T18:00:00.000Z'),
      priceCents: 1500,
    });

    await prisma.booking.create({
      data: {
        userId: caller.id,
        eventId: pastEvent.id,
        tickets: 1,
        totalPriceCents: 1500,
        status: 'confirmed',
        bookedAt: new Date('2027-01-10T10:00:00.000Z'),
      },
    });

    const res = await request(app).get('/api/bookings/me').set(authHeaderFor(caller));

    expect(res.status).toBe(200);
    const body = res.body as { bookings: Array<{ eventId: string; status: string }> };
    expect(body.bookings).toHaveLength(1);
    expect(body.bookings[0]).toMatchObject({
      eventId: pastEvent.id,
      status: 'confirmed',
    });
  });
});
