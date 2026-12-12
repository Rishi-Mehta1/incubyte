import request from 'supertest';
import { createApp } from '../../src/app';
import { resetClock, setClock } from '../../src/lib/clock';
import { prisma } from '../../src/lib/prisma';
import { bookingsRepository } from '../../src/repositories/bookingsRepository';
import { resetDb } from '../helpers/db';
import { authHeaderFor, createEvent, createUser } from '../helpers/factories';

describe('B4: Atomicity and concurrency', () => {
  const app = createApp();
  const fixedNow = new Date('2027-04-01T10:00:00.000Z');

  beforeEach(async () => {
    setClock(fixedNow);
    await resetDb();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    resetClock();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function assertSeatInvariant(eventId: string, initialSeats: number): Promise<void> {
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    const confirmedAggregate = await prisma.booking.aggregate({
      where: { eventId, status: 'confirmed' },
      _sum: { tickets: true },
    });
    const confirmedTickets = confirmedAggregate._sum.tickets ?? 0;

    expect(event.seatsAvailable).toBeGreaterThanOrEqual(0);
    expect(event.seatsAvailable + confirmedTickets).toBe(initialSeats);
  }

  it('allows exactly 5 successes and 15 rejections for 20 parallel 1-ticket bookings on 5 seats', async () => {
    const initialSeats = 5;
    const event = await createEvent({
      seatsAvailable: initialSeats,
      startTime: new Date('2027-04-02T10:00:00.000Z'),
    });
    const users = await Promise.all(Array.from({ length: 20 }, () => createUser()));

    const responses = await Promise.all(
      users.map((user) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set(authHeaderFor(user))
          .send({ tickets: 1 }),
      ),
    );

    const successes = responses.filter((res) => res.status === 201);
    const rejections = responses.filter((res) => res.status === 409);

    expect(successes).toHaveLength(5);
    expect(rejections).toHaveLength(15);
    expect(successes.length + rejections.length).toBe(20);

    const updatedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(updatedEvent.seatsAvailable).toBe(0);

    const bookingsCount = await prisma.booking.count({
      where: { eventId: event.id, status: 'confirmed' },
    });
    expect(bookingsCount).toBe(5);

    await assertSeatInvariant(event.id, initialSeats);
  });

  it('never oversells under parallel 2-ticket requests on odd seat count', async () => {
    const initialSeats = 5;
    const event = await createEvent({
      seatsAvailable: initialSeats,
      startTime: new Date('2027-04-02T10:00:00.000Z'),
    });
    const users = await Promise.all(Array.from({ length: 10 }, () => createUser()));

    const responses = await Promise.all(
      users.map((user) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set(authHeaderFor(user))
          .send({ tickets: 2 }),
      ),
    );

    const successes = responses.filter((res) => res.status === 201);
    const rejections = responses.filter((res) => res.status === 409);

    expect(successes).toHaveLength(2);
    expect(rejections).toHaveLength(8);

    const updatedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(updatedEvent.seatsAvailable).toBe(1);

    await assertSeatInvariant(event.id, initialSeats);
  });

  it('preserves seat invariant under mixed parallel ticket sizes', async () => {
    const initialSeats = 7;
    const event = await createEvent({
      seatsAvailable: initialSeats,
      startTime: new Date('2027-04-02T10:00:00.000Z'),
    });
    const ticketRequests = [2, 3, 2, 1, 2, 4, 2, 1, 3, 2];
    const users = await Promise.all(ticketRequests.map(() => createUser()));

    const responses = await Promise.all(
      ticketRequests.map((tickets, idx) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set(authHeaderFor(users[idx]!))
          .send({ tickets }),
      ),
    );

    for (const res of responses) {
      expect([201, 409]).toContain(res.status);
    }

    await assertSeatInvariant(event.id, initialSeats);
  });

  it('allows only one success when cancelling the same booking twice in parallel and restores seats once', async () => {
    const initialSeats = 10;
    const owner = await createUser();
    const event = await createEvent({
      seatsAvailable: initialSeats,
      startTime: new Date('2027-04-02T10:00:00.000Z'),
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeaderFor(owner))
      .send({ tickets: 3 });

    expect(bookRes.status).toBe(201);
    const bookingId = (bookRes.body as { booking: { id: string } }).booking.id;

    const cancelResponses = await Promise.all([
      request(app).post(`/api/bookings/${bookingId}/cancel`).set(authHeaderFor(owner)),
      request(app).post(`/api/bookings/${bookingId}/cancel`).set(authHeaderFor(owner)),
    ]);

    const successes = cancelResponses.filter((res) => res.status === 200);
    const conflicts = cancelResponses.filter((res) => res.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(1);

    const updatedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(updatedEvent.seatsAvailable).toBe(initialSeats);

    const updatedBooking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(updatedBooking.status).toBe('cancelled');

    await assertSeatInvariant(event.id, initialSeats);
  });

  it('maintains seat invariant under concurrent bookings and cancellations', async () => {
    const initialSeats = 10;
    const event = await createEvent({
      seatsAvailable: initialSeats,
      startTime: new Date('2027-04-02T10:00:00.000Z'),
    });

    const initialBookers = await Promise.all(Array.from({ length: 3 }, () => createUser()));
    const existingBookingIds: string[] = [];

    for (const booker of initialBookers) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set(authHeaderFor(booker))
        .send({ tickets: 2 });
      expect(res.status).toBe(201);
      existingBookingIds.push((res.body as { booking: { id: string } }).booking.id);
    }

    const newBookers = await Promise.all(Array.from({ length: 6 }, () => createUser()));

    const ops = [
      ...existingBookingIds.map((bookingId, idx) =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set(authHeaderFor(initialBookers[idx]!)),
      ),
      ...newBookers.map((user) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set(authHeaderFor(user))
          .send({ tickets: 2 }),
      ),
    ];

    const responses = await Promise.all(ops);
    for (const res of responses) {
      expect([200, 201, 409]).toContain(res.status);
    }

    await assertSeatInvariant(event.id, initialSeats);
  });

  it('rolls back the seat decrement when booking insert fails inside the transaction', async () => {
    const initialSeats = 10;
    const user = await createUser();
    const event = await createEvent({
      seatsAvailable: initialSeats,
      startTime: new Date('2027-04-02T10:00:00.000Z'),
    });

    jest
      .spyOn(bookingsRepository, 'createBookingRecord')
      .mockRejectedValueOnce(new Error('Simulated booking insert failure'));

    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(authHeaderFor(user))
      .send({ tickets: 3 });

    expect(res.status).toBe(500);
    expect(consoleErrorSpy).toHaveBeenCalled();

    const unchangedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(unchangedEvent.seatsAvailable).toBe(initialSeats);

    const bookingsCount = await prisma.booking.count({ where: { eventId: event.id } });
    expect(bookingsCount).toBe(0);

    await assertSeatInvariant(event.id, initialSeats);
  });
});
