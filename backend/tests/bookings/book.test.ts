import request from 'supertest';
import { createApp } from '../../src/app';
import { resetClock, setClock } from '../../src/lib/clock';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from '../helpers/db';
import { authHeaderFor, createEvent, createUser } from '../helpers/factories';

describe('B1: POST /api/events/:id/book', () => {
  const app = createApp();
  const fixedNow = new Date('2027-01-15T12:00:00.000Z');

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
    const event = await createEvent({ seatsAvailable: 10 });

    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 2 });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: expect.any(String) as string,
      },
    });
  });

  it('returns 201 with stored booking using clock bookedAt and decreases seatsAvailable by tickets', async () => {
    const user = await createUser();
    const event = await createEvent({
      priceCents: 3500,
      seatsAvailable: 10,
      startTime: new Date('2027-01-16T12:00:00.000Z'),
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeaderFor(user))
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    const body = res.body as {
      booking: {
        id: string;
        userId: string;
        eventId: string;
        tickets: number;
        totalPriceCents: number;
        status: string;
        bookedAt: string;
        cancelledAt: string | null;
      };
    };

    expect(body.booking).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      totalPriceCents: 10500,
      status: 'confirmed',
      bookedAt: fixedNow.toISOString(),
      cancelledAt: null,
    });
    expect(body.booking.id).toEqual(expect.any(String));

    const storedBooking = await prisma.booking.findUnique({ where: { id: body.booking.id } });
    expect(storedBooking).not.toBeNull();
    expect(storedBooking?.userId).toBe(user.id);
    expect(storedBooking?.eventId).toBe(event.id);
    expect(storedBooking?.tickets).toBe(3);
    expect(storedBooking?.totalPriceCents).toBe(10500);
    expect(storedBooking?.status).toBe('confirmed');
    expect(storedBooking?.bookedAt.toISOString()).toBe(fixedNow.toISOString());
    expect(storedBooking?.cancelledAt).toBeNull();

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(7);
  });

  it('succeeds when tickets equals seatsAvailable and leaves 0 seats', async () => {
    const user = await createUser();
    const event = await createEvent({
      priceCents: 2000,
      seatsAvailable: 4,
      startTime: new Date('2027-01-16T12:00:00.000Z'),
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeaderFor(user))
      .send({ tickets: 4 });

    expect(res.status).toBe(201);
    const body = res.body as { booking: { tickets: number; totalPriceCents: number } };
    expect(body.booking.tickets).toBe(4);
    expect(body.booking.totalPriceCents).toBe(8000);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(0);
  });

  it.each([
    ['0', { tickets: 0 }],
    ['-1', { tickets: -1 }],
    ['1.5', { tickets: 1.5 }],
    ['"2"', { tickets: '2' }],
    ['null', { tickets: null }],
    ['missing', {}],
  ])(
    'rejects invalid tickets (%s) with 400 and leaves seats unchanged',
    async (_label, payload) => {
      const user = await createUser();
      const event = await createEvent({
        seatsAvailable: 5,
        startTime: new Date('2027-01-16T12:00:00.000Z'),
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set(authHeaderFor(user))
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: expect.stringMatching(/.+/) as string,
        },
      });

      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(5);
      expect(await prisma.booking.count()).toBe(0);
    },
  );

  it('rejects non-UUID event id with 400 VALIDATION_ERROR', async () => {
    const user = await createUser();

    const res = await request(app)
      .post('/api/events/not-a-uuid/book')
      .set(authHeaderFor(user))
      .send({ tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.stringMatching(/.+/) as string,
      },
    });
  });

  it('rejects seatsAvailable + 1 tickets with 409 and leaves seats unchanged', async () => {
    const user = await createUser();
    const event = await createEvent({
      seatsAvailable: 3,
      startTime: new Date('2027-01-16T12:00:00.000Z'),
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeaderFor(user))
      .send({ tickets: 4 });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: expect.any(String) as string,
        message: expect.stringMatching(/.+/) as string,
      },
    });

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects booking a sold-out event with 409', async () => {
    const user = await createUser();
    const event = await createEvent({
      seatsAvailable: 0,
      startTime: new Date('2027-01-16T12:00:00.000Z'),
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeaderFor(user))
      .send({ tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: expect.any(String) as string,
        message: expect.stringMatching(/.+/) as string,
      },
    });

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(0);
    expect(await prisma.booking.count()).toBe(0);
  });

  it.each([
    ['past event', new Date('2027-01-15T11:59:59.000Z')],
    ['event starting right now', new Date('2027-01-15T12:00:00.000Z')],
  ])('rejects booking a %s with 409 and leaves seats unchanged', async (_label, startTime) => {
    const user = await createUser();
    const event = await createEvent({
      seatsAvailable: 10,
      startTime,
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeaderFor(user))
      .send({ tickets: 2 });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: expect.any(String) as string,
        message: expect.stringMatching(/.+/) as string,
      },
    });

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('returns 404 when event does not exist', async () => {
    const user = await createUser();
    const missingId = '00000000-0000-0000-0000-000000000099';

    const res = await request(app)
      .post(`/api/events/${missingId}/book`)
      .set(authHeaderFor(user))
      .send({ tickets: 1 });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.stringMatching(/.+/) as string,
      },
    });
  });

  it('preserves booking totalPriceCents if event priceCents changes later', async () => {
    const user = await createUser();
    const event = await createEvent({
      priceCents: 4000,
      seatsAvailable: 10,
      startTime: new Date('2027-01-16T12:00:00.000Z'),
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeaderFor(user))
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    const bookingId = (res.body as { booking: { id: string } }).booking.id;

    await prisma.event.update({
      where: { id: event.id },
      data: { priceCents: 9900 },
    });

    const storedBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(storedBooking?.totalPriceCents).toBe(8000);
  });
});
