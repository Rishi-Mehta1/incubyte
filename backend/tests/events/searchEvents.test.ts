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

const FIXED_NOW = new Date('2027-04-01T12:00:00.000Z');

describe('E5: GET /api/events/search (Search Events)', () => {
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

  describe('authorization and routing precedence', () => {
    it('returns 401 when no token is provided', async () => {
      const res = await request(app).get('/api/events/search');
      const body = res.body as ErrorBody;

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('is never captured by /:id route parameter', async () => {
      const user = await createUser({ role: 'USER' });
      const upcoming = await createEvent({
        eventCode: 'ROUTE-CHECK',
        startTime: new Date('2027-04-10T18:00:00.000Z'),
      });

      const res = await request(app).get('/api/events/search').set(authHeaderFor(user));
      const body = res.body as { events?: EventDto[] };

      expect(res.status).toBe(200);
      expect(Array.isArray(body.events)).toBe(true);
      expect(body.events?.map((e) => e.id)).toEqual([upcoming.id]);
    });
  });

  describe('default behavior and past-event exclusion', () => {
    it('behaves like list when no filters are supplied (upcoming only, sorted ascending by startTime)', async () => {
      const user = await createUser({ role: 'USER' });

      await createEvent({
        eventCode: 'PAST-EVT',
        startTime: new Date('2027-03-20T18:00:00.000Z'),
      });
      await createEvent({
        eventCode: 'NOW-EVT',
        startTime: FIXED_NOW,
      });
      const second = await createEvent({
        eventCode: 'SECOND-EVT',
        startTime: new Date('2027-04-12T18:00:00.000Z'),
      });
      const first = await createEvent({
        eventCode: 'FIRST-EVT',
        startTime: new Date('2027-04-05T18:00:00.000Z'),
        seatsAvailable: 0,
      });

      const res = await request(app).get('/api/events/search').set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((e) => e.id)).toEqual([first.id, second.id]);
    });

    it('excludes past events even when from precedes now unless includePast=true', async () => {
      const user = await createUser({ role: 'USER' });

      const past = await createEvent({
        eventCode: 'PAST-CONF',
        name: 'Past Summit',
        startTime: new Date('2027-03-15T18:00:00.000Z'),
      });
      const future = await createEvent({
        eventCode: 'FUTURE-CONF',
        name: 'Future Summit',
        startTime: new Date('2027-04-15T18:00:00.000Z'),
      });

      const defaultRes = await request(app)
        .get('/api/events/search')
        .query({ name: 'summit', from: '2027-03-01T00:00:00.000Z' })
        .set(authHeaderFor(user));
      expect(defaultRes.status).toBe(200);
      expect((defaultRes.body as { events: EventDto[] }).events.map((e) => e.id)).toEqual([
        future.id,
      ]);

      const includePastRes = await request(app)
        .get('/api/events/search')
        .query({ name: 'summit', from: '2027-03-01T00:00:00.000Z', includePast: 'true' })
        .set(authHeaderFor(user));
      expect(includePastRes.status).toBe(200);
      expect((includePastRes.body as { events: EventDto[] }).events.map((e) => e.id)).toEqual([
        past.id,
        future.id,
      ]);
    });
  });

  describe('individual filters', () => {
    it('filters by name using case-insensitive partial match', async () => {
      const user = await createUser({ role: 'USER' });
      const jazz = await createEvent({
        eventCode: 'JAZZ-1',
        name: 'Midnight Jazz Festival',
        startTime: new Date('2027-04-10T20:00:00.000Z'),
      });
      await createEvent({
        eventCode: 'ROCK-1',
        name: 'Rock Arena Live',
        startTime: new Date('2027-04-11T20:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events/search')
        .query({ name: 'jAzZ' })
        .set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((e) => e.id)).toEqual([jazz.id]);
    });

    it('filters by venue using case-insensitive partial match', async () => {
      const user = await createUser({ role: 'USER' });
      const hall = await createEvent({
        eventCode: 'HALL-1',
        venue: 'Grand Symphony Hall',
        startTime: new Date('2027-04-10T20:00:00.000Z'),
      });
      await createEvent({
        eventCode: 'STADIUM-1',
        venue: 'National Stadium',
        startTime: new Date('2027-04-11T20:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events/search')
        .query({ venue: 'symphony' })
        .set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((e) => e.id)).toEqual([hall.id]);
    });

    it('filters by category using case-insensitive exact match', async () => {
      const user = await createUser({ role: 'USER' });
      const theatre = await createEvent({
        eventCode: 'THEATRE-1',
        category: 'theatre',
        startTime: new Date('2027-04-10T20:00:00.000Z'),
      });
      await createEvent({
        eventCode: 'CONCERT-1',
        category: 'concert',
        startTime: new Date('2027-04-11T20:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events/search')
        .query({ category: 'THEATRE' })
        .set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((e) => e.id)).toEqual([theatre.id]);
    });

    it('filters by inclusive date range (from and to)', async () => {
      const user = await createUser({ role: 'USER' });
      await createEvent({
        eventCode: 'BEFORE-RANGE',
        startTime: new Date('2027-04-09T23:59:59.000Z'),
      });
      const atStart = await createEvent({
        eventCode: 'AT-START',
        startTime: new Date('2027-04-10T00:00:00.000Z'),
      });
      const inMiddle = await createEvent({
        eventCode: 'IN-MIDDLE',
        startTime: new Date('2027-04-15T12:00:00.000Z'),
      });
      const atEnd = await createEvent({
        eventCode: 'AT-END',
        startTime: new Date('2027-04-20T23:59:59.000Z'),
      });
      await createEvent({
        eventCode: 'AFTER-RANGE',
        startTime: new Date('2027-04-21T00:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events/search')
        .query({
          from: '2027-04-10T00:00:00.000Z',
          to: '2027-04-20T23:59:59.000Z',
        })
        .set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((e) => e.id)).toEqual([atStart.id, inMiddle.id, atEnd.id]);
    });

    it('filters by inclusive price range (minPrice and maxPrice)', async () => {
      const user = await createUser({ role: 'USER' });
      await createEvent({
        eventCode: 'CHEAP',
        priceCents: 999,
        startTime: new Date('2027-04-10T18:00:00.000Z'),
      });
      const atMin = await createEvent({
        eventCode: 'AT-MIN',
        priceCents: 1000,
        startTime: new Date('2027-04-11T18:00:00.000Z'),
      });
      const inRange = await createEvent({
        eventCode: 'IN-RANGE',
        priceCents: 2500,
        startTime: new Date('2027-04-12T18:00:00.000Z'),
      });
      const atMax = await createEvent({
        eventCode: 'AT-MAX',
        priceCents: 5000,
        startTime: new Date('2027-04-13T18:00:00.000Z'),
      });
      await createEvent({
        eventCode: 'EXPENSIVE',
        priceCents: 5001,
        startTime: new Date('2027-04-14T18:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '1000', maxPrice: '5000' })
        .set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((e) => e.id)).toEqual([atMin.id, inRange.id, atMax.id]);
    });
  });

  describe('combining filters with AND', () => {
    it('returns only events matching all provided filters together', async () => {
      const user = await createUser({ role: 'USER' });
      const match = await createEvent({
        eventCode: 'MATCH',
        name: 'Tech Conference Alpha',
        venue: 'Expo Center East',
        category: 'conference',
        startTime: new Date('2027-05-10T10:00:00.000Z'),
        priceCents: 3000,
      });
      await createEvent({
        eventCode: 'WRONG-CAT',
        name: 'Tech Conference Beta',
        venue: 'Expo Center East',
        category: 'concert',
        startTime: new Date('2027-05-11T10:00:00.000Z'),
        priceCents: 3000,
      });
      await createEvent({
        eventCode: 'WRONG-PRICE',
        name: 'Tech Conference Gamma',
        venue: 'Expo Center East',
        category: 'conference',
        startTime: new Date('2027-05-12T10:00:00.000Z'),
        priceCents: 9000,
      });
      await createEvent({
        eventCode: 'WRONG-VENUE',
        name: 'Tech Conference Delta',
        venue: 'Small Room',
        category: 'conference',
        startTime: new Date('2027-05-13T10:00:00.000Z'),
        priceCents: 3000,
      });

      const res = await request(app)
        .get('/api/events/search')
        .query({
          name: 'tech',
          venue: 'expo',
          category: 'conference',
          from: '2027-05-01T00:00:00.000Z',
          to: '2027-05-31T23:59:59.000Z',
          minPrice: '2000',
          maxPrice: '4000',
        })
        .set(authHeaderFor(user));
      const body = res.body as { events: EventDto[] };

      expect(res.status).toBe(200);
      expect(body.events.map((e) => e.id)).toEqual([match.id]);
    });
  });

  describe('validation', () => {
    it.each([
      ['invalid category', { category: 'festival' }],
      ['invalid from date', { from: 'not-a-date' }],
      ['invalid to date', { to: '2027-13-45' }],
      [
        'from after to',
        { from: '2027-05-20T00:00:00.000Z', to: '2027-05-10T00:00:00.000Z' },
      ],
      ['negative minPrice', { minPrice: '-1' }],
      ['fractional minPrice', { minPrice: '10.5' }],
      ['non-numeric maxPrice', { maxPrice: 'abc' }],
      ['minPrice greater than maxPrice', { minPrice: '5000', maxPrice: '1000' }],
      ['invalid includePast', { includePast: 'yes' }],
    ])('returns 400 for %s', async (_label, query) => {
      const user = await createUser({ role: 'USER' });

      const res = await request(app)
        .get('/api/events/search')
        .query(query)
        .set(authHeaderFor(user));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message.length).toBeGreaterThan(0);
    });
  });
});
