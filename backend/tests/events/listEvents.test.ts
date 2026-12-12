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

const FIXED_NOW = new Date('2027-03-01T12:00:00.000Z');

describe('E4: GET /api/events (List Events)', () => {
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
      const res = await request(app).get('/api/events');
      const body = res.body as ErrorBody;

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('allows any authenticated user (USER or ADMIN)', async () => {
      const user = await createUser({ role: 'USER' });
      const admin = await createUser({ role: 'ADMIN' });

      const userRes = await request(app).get('/api/events').set(authHeaderFor(user));
      const adminRes = await request(app).get('/api/events').set(authHeaderFor(admin));

      expect(userRes.status).toBe(200);
      expect(userRes.body).toEqual({ events: [] });
      expect(adminRes.status).toBe(200);
      expect(adminRes.body).toEqual({ events: [] });
    });
  });

  describe('upcoming events filtering, sorting, and sold-out visibility', () => {
    it('returns only events with startTime strictly after now, sorted ascending by startTime', async () => {
      const user = await createUser({ role: 'USER' });

      await createEvent({
        eventCode: 'PAST-1',
        startTime: new Date('2027-03-01T11:59:59.000Z'),
      });
      await createEvent({
        eventCode: 'EXACT-NOW',
        startTime: FIXED_NOW,
      });
      const later = await createEvent({
        eventCode: 'UPCOMING-LATER',
        startTime: new Date('2027-03-03T18:00:00.000Z'),
        seatsAvailable: 40,
      });
      const sooner = await createEvent({
        eventCode: 'UPCOMING-SOONER',
        startTime: new Date('2027-03-01T12:00:01.000Z'),
        seatsAvailable: 15,
      });

      const res = await request(app).get('/api/events').set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((event) => event.id)).toEqual([sooner.id, later.id]);
      expect(body.events[0]).toEqual({
        id: sooner.id,
        eventCode: 'UPCOMING-SOONER',
        name: sooner.name,
        venue: sooner.venue,
        category: sooner.category,
        startTime: '2027-03-01T12:00:01.000Z',
        priceCents: sooner.priceCents,
        seatsAvailable: 15,
        createdAt: sooner.createdAt.toISOString(),
        updatedAt: sooner.updatedAt.toISOString(),
      });
    });

    it('includes sold-out upcoming events with seatsAvailable of 0', async () => {
      const user = await createUser({ role: 'USER' });
      const soldOut = await createEvent({
        eventCode: 'SOLD-OUT',
        startTime: new Date('2027-03-02T15:00:00.000Z'),
        seatsAvailable: 0,
      });

      const res = await request(app).get('/api/events').set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events).toHaveLength(1);
      expect(body.events[0]?.id).toBe(soldOut.id);
      expect(body.events[0]?.seatsAvailable).toBe(0);
    });

    it('excludes an event once the clock advances to or past its startTime', async () => {
      const user = await createUser({ role: 'USER' });
      const first = await createEvent({
        eventCode: 'FIRST',
        startTime: new Date('2027-03-01T14:00:00.000Z'),
      });
      const second = await createEvent({
        eventCode: 'SECOND',
        startTime: new Date('2027-03-01T16:00:00.000Z'),
      });

      const beforeRes = await request(app).get('/api/events').set(authHeaderFor(user));
      expect((beforeRes.body as { events: EventDto[] }).events.map((e) => e.id)).toEqual([
        first.id,
        second.id,
      ]);

      setClock(new Date('2027-03-01T14:00:00.000Z'));

      const afterRes = await request(app).get('/api/events').set(authHeaderFor(user));
      expect(afterRes.status).toBe(200);
      expect((afterRes.body as { events: EventDto[] }).events.map((e) => e.id)).toEqual([
        second.id,
      ]);
    });
  });

  describe('includePast query parameter', () => {
    it('includes started events sorted ascending when includePast=true', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const past = await createEvent({
        eventCode: 'PAST',
        startTime: new Date('2027-02-20T18:00:00.000Z'),
      });
      const exactNow = await createEvent({
        eventCode: 'NOW',
        startTime: FIXED_NOW,
      });
      const future = await createEvent({
        eventCode: 'FUTURE',
        startTime: new Date('2027-03-05T18:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events')
        .query({ includePast: 'true' })
        .set(authHeaderFor(admin));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((event) => event.id)).toEqual([past.id, exactNow.id, future.id]);
    });

    it('excludes started events when includePast=false', async () => {
      const user = await createUser({ role: 'USER' });
      await createEvent({
        eventCode: 'PAST',
        startTime: new Date('2027-02-20T18:00:00.000Z'),
      });
      const future = await createEvent({
        eventCode: 'FUTURE',
        startTime: new Date('2027-03-05T18:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events')
        .query({ includePast: 'false' })
        .set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((event) => event.id)).toEqual([future.id]);
    });

    it('returns 400 when includePast is not a valid boolean', async () => {
      const user = await createUser({ role: 'USER' });

      const res = await request(app)
        .get('/api/events')
        .query({ includePast: 'maybe' })
        .set(authHeaderFor(user));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
