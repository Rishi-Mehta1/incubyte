import crypto from 'crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
import { resetClock, setClock } from '../../src/lib/clock';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from '../helpers/db';
import { authHeaderFor, createEvent, createUser } from '../helpers/factories';

interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startTime: string;
  priceCents: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
  };
}

const FIXED_NOW = new Date('2027-05-01T12:00:00.000Z');

describe('E6: POST /api/events/:id/add-seats (Add Seats)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDb();
    setClock(FIXED_NOW);
  });

  afterEach(() => {
    resetClock();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('authorization', () => {
    it('returns 401 when no token is provided', async () => {
      const event = await createEvent();

      const res = await request(app).post(`/api/events/${event.id}/add-seats`).send({ seats: 10 });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 403 when authenticated as a normal user', async () => {
      const user = await createUser({ role: 'USER' });
      const event = await createEvent();

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(authHeaderFor(user))
        .send({ seats: 10 });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(403);
      expect(body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('validation and not found', () => {
    it('returns 400 when id param is not a valid UUID', async () => {
      const admin = await createUser({ role: 'ADMIN' });

      const res = await request(app)
        .post('/api/events/not-a-uuid/add-seats')
        .set(authHeaderFor(admin))
        .send({ seats: 10 });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 when the event id does not exist', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const unknownId = crypto.randomUUID();

      const res = await request(app)
        .post(`/api/events/${unknownId}/add-seats`)
        .set(authHeaderFor(admin))
        .send({ seats: 10 });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(404);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it.each([
      ['zero seats', { seats: 0 }],
      ['negative seats', { seats: -5 }],
      ['fractional seats', { seats: 1.5 }],
      ['string seats', { seats: '10' }],
      ['missing seats', {}],
      ['unknown extra property', { seats: 10, extra: true }],
    ])('returns 400 for %s', async (_label, payload) => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent({ seatsAvailable: 20 });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(authHeaderFor(admin))
        .send(payload);
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message.length).toBeGreaterThan(0);
    });
  });

  describe('started event conflict', () => {
    it('returns 409 when the event has already started and leaves seats unchanged', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const started = await createEvent({
        startTime: new Date('2027-05-01T11:59:59.000Z'),
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${started.id}/add-seats`)
        .set(authHeaderFor(admin))
        .send({ seats: 25 });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toBe('CONFLICT');

      const stored = await prisma.event.findUnique({ where: { id: started.id } });
      expect(stored?.seatsAvailable).toBe(10);
    });

    it('returns 409 when event startTime equals now', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const startingNow = await createEvent({
        startTime: FIXED_NOW,
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${startingNow.id}/add-seats`)
        .set(authHeaderFor(admin))
        .send({ seats: 5 });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toBe('CONFLICT');
    });
  });

  describe('successful seat additions and atomicity', () => {
    it('adds seats to an upcoming event and returns 200 with updated seatsAvailable', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent({
        startTime: new Date('2027-06-01T18:00:00.000Z'),
        seatsAvailable: 30,
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(authHeaderFor(admin))
        .send({ seats: 50 });
      const body = res.body as { event: EventDto };

      expect(res.status).toBe(200);
      expect(body.event.id).toBe(event.id);
      expect(body.event.seatsAvailable).toBe(80);

      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored?.seatsAvailable).toBe(80);
    });

    it('works on a sold-out upcoming event (seatsAvailable = 0)', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const soldOut = await createEvent({
        startTime: new Date('2027-06-01T18:00:00.000Z'),
        seatsAvailable: 0,
      });

      const res = await request(app)
        .post(`/api/events/${soldOut.id}/add-seats`)
        .set(authHeaderFor(admin))
        .send({ seats: 25 });
      const body = res.body as { event: EventDto };

      expect(res.status).toBe(200);
      expect(body.event.seatsAvailable).toBe(25);
    });

    it('applies two parallel seat additions atomically without losing either increment', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent({
        startTime: new Date('2027-06-01T18:00:00.000Z'),
        seatsAvailable: 10,
      });
      const headers = authHeaderFor(admin);

      const [firstRes, secondRes] = await Promise.all([
        request(app).post(`/api/events/${event.id}/add-seats`).set(headers).send({ seats: 20 }),
        request(app).post(`/api/events/${event.id}/add-seats`).set(headers).send({ seats: 30 }),
      ]);

      expect(firstRes.status).toBe(200);
      expect(secondRes.status).toBe(200);

      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored?.seatsAvailable).toBe(60);
    });
  });
});
