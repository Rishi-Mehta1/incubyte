import request from 'supertest';
import { createApp } from '../../src/app';
import { resetClock, setClock } from '../../src/lib/clock';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from '../helpers/db';
import { authHeaderFor, createEvent, createUser } from '../helpers/factories';

describe('B3: POST /api/bookings/:id/cancel', () => {
  const app = createApp();
  const fixedNow = new Date('2027-03-01T10:00:00.000Z');

  beforeEach(async () => {
    setClock(fixedNow);
    await resetDb();
  });

  afterEach(() => {
    resetClock();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns 401 without an authorization token', async () => {
    const owner = await createUser();
    const event = await createEvent({ seatsAvailable: 10 });
    const booking = await prisma.booking.create({
      data: {
        userId: owner.id,
        eventId: event.id,
        tickets: 2,
        totalPriceCents: 5000,
        status: 'confirmed',
        bookedAt: fixedNow,
      },
    });

    const res = await request(app).post(`/api/bookings/${booking.id}/cancel`);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: expect.any(String) as string,
      },
    });
  });

  it('returns 400 VALIDATION_ERROR for non-UUID booking id', async () => {
    const user = await createUser();

    const res = await request(app).post('/api/bookings/not-a-uuid/cancel').set(authHeaderFor(user));

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.stringMatching(/.+/) as string,
      },
    });
  });

  it('returns 404 when booking does not exist', async () => {
    const user = await createUser();
    const missingBookingId = '00000000-0000-0000-0000-000000000099';

    const res = await request(app)
      .post(`/api/bookings/${missingBookingId}/cancel`)
      .set(authHeaderFor(user));

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.stringMatching(/.+/) as string,
      },
    });
  });

  it('cancels the owner booking before event start, restores seats, and sets status to cancelled', async () => {
    const owner = await createUser();
    const event = await createEvent({
      priceCents: 2500,
      seatsAvailable: 7,
      startTime: new Date('2027-03-02T10:00:00.000Z'),
    });
    const booking = await prisma.booking.create({
      data: {
        userId: owner.id,
        eventId: event.id,
        tickets: 3,
        totalPriceCents: 7500,
        status: 'confirmed',
        bookedAt: new Date('2027-02-28T10:00:00.000Z'),
      },
    });

    const cancelTime = new Date('2027-03-01T15:30:00.000Z');
    setClock(cancelTime);

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(authHeaderFor(owner));

    expect(res.status).toBe(200);
    const body = res.body as {
      booking: {
        id: string;
        userId: string;
        eventId: string;
        tickets: number;
        totalPriceCents: number;
        status: string;
        cancelledAt: string | null;
      };
    };

    expect(body.booking).toMatchObject({
      id: booking.id,
      userId: owner.id,
      eventId: event.id,
      tickets: 3,
      totalPriceCents: 7500,
      status: 'cancelled',
      cancelledAt: cancelTime.toISOString(),
    });

    const updatedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(updatedBooking?.status).toBe('cancelled');
    expect(updatedBooking?.cancelledAt?.toISOString()).toBe(cancelTime.toISOString());

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(10);
  });

  it('succeeds when cancelling a booking for a sold-out event and restores seats', async () => {
    const owner = await createUser();
    const event = await createEvent({
      seatsAvailable: 0,
      startTime: new Date('2027-03-02T10:00:00.000Z'),
    });
    const booking = await prisma.booking.create({
      data: {
        userId: owner.id,
        eventId: event.id,
        tickets: 4,
        totalPriceCents: 10000,
        status: 'confirmed',
        bookedAt: fixedNow,
      },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(authHeaderFor(owner));

    expect(res.status).toBe(200);
    expect((res.body as { booking: { status: string } }).booking.status).toBe('cancelled');

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(4);
  });

  it('rejects cancelling another user booking with 403 and leaves booking and seats unchanged', async () => {
    const owner = await createUser();
    const otherUser = await createUser();
    const event = await createEvent({
      seatsAvailable: 5,
      startTime: new Date('2027-03-02T10:00:00.000Z'),
    });
    const booking = await prisma.booking.create({
      data: {
        userId: owner.id,
        eventId: event.id,
        tickets: 2,
        totalPriceCents: 5000,
        status: 'confirmed',
        bookedAt: fixedNow,
      },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(authHeaderFor(otherUser));

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: {
        code: 'FORBIDDEN',
        message: expect.stringMatching(/.+/) as string,
      },
    });

    const unchangedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(unchangedBooking?.status).toBe('confirmed');
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(5);
  });

  it('rejects an admin cancelling someone else booking with 403', async () => {
    const owner = await createUser({ role: 'USER' });
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent({
      seatsAvailable: 5,
      startTime: new Date('2027-03-02T10:00:00.000Z'),
    });
    const booking = await prisma.booking.create({
      data: {
        userId: owner.id,
        eventId: event.id,
        tickets: 2,
        totalPriceCents: 5000,
        status: 'confirmed',
        bookedAt: fixedNow,
      },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(authHeaderFor(admin));

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: {
        code: 'FORBIDDEN',
        message: expect.stringMatching(/.+/) as string,
      },
    });

    const unchangedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(unchangedBooking?.status).toBe('confirmed');
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(5);
  });

  it.each([
    ['past event', new Date('2027-03-01T09:59:59.000Z')],
    ['event starting right now', new Date('2027-03-01T10:00:00.000Z')],
  ])(
    'rejects cancelling when %s with 409 and leaves seats unchanged',
    async (_label, startTime) => {
      const owner = await createUser();
      const event = await createEvent({
        seatsAvailable: 8,
        startTime,
      });
      const booking = await prisma.booking.create({
        data: {
          userId: owner.id,
          eventId: event.id,
          tickets: 2,
          totalPriceCents: 5000,
          status: 'confirmed',
          bookedAt: new Date('2027-02-20T10:00:00.000Z'),
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set(authHeaderFor(owner));

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: {
          code: 'EVENT_ALREADY_STARTED',
          message: expect.stringMatching(/.+/) as string,
        },
      });

      const unchangedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
      expect(unchangedBooking?.status).toBe('confirmed');
      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(8);
    },
  );

  it('rejects a second cancel of an already cancelled booking with 409 without restoring seats twice', async () => {
    const owner = await createUser();
    const event = await createEvent({
      seatsAvailable: 10,
      startTime: new Date('2027-03-02T10:00:00.000Z'),
    });
    const booking = await prisma.booking.create({
      data: {
        userId: owner.id,
        eventId: event.id,
        tickets: 3,
        totalPriceCents: 7500,
        status: 'cancelled',
        bookedAt: new Date('2027-02-28T10:00:00.000Z'),
        cancelledAt: new Date('2027-02-28T12:00:00.000Z'),
      },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(authHeaderFor(owner));

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'BOOKING_ALREADY_CANCELLED',
        message: expect.stringMatching(/.+/) as string,
      },
    });

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(10);
  });
});
