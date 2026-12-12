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

const FIXED_NOW = new Date('2027-01-15T12:00:00.000Z');
const VALID_START = '2027-05-20T18:00:00.000Z';

function buildValidPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    eventCode: 'CONF-2027-01',
    name: 'Systems Engineering Summit',
    venue: 'Grand Hall',
    category: 'conference',
    startTime: VALID_START,
    priceCents: 4500,
    seatsAvailable: 120,
    ...overrides,
  };
}

describe('E1: POST /api/events (Create Event)', () => {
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
      const res = await request(app).post('/api/events').send(buildValidPayload());
      const body = res.body as ErrorBody;

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
      expect(body.error.message).toEqual(expect.any(String));
    });

    it('returns 403 when authenticated as a normal user', async () => {
      const user = await createUser({ role: 'USER' });

      const res = await request(app)
        .post('/api/events')
        .set(authHeaderFor(user))
        .send(buildValidPayload());
      const body = res.body as ErrorBody;

      expect(res.status).toBe(403);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toEqual(expect.any(String));
    });
  });

  describe('successful creation', () => {
    it('creates an event as admin, persists it in PostgreSQL, and returns 201', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const payload = buildValidPayload();

      const res = await request(app).post('/api/events').set(authHeaderFor(admin)).send(payload);
      const body = res.body as { event: EventDto };

      expect(res.status).toBe(201);
      expect(body.event).toEqual({
        id: expect.any(String) as string,
        eventCode: 'CONF-2027-01',
        name: 'Systems Engineering Summit',
        venue: 'Grand Hall',
        category: 'conference',
        startTime: '2027-05-20T18:00:00.000Z',
        priceCents: 4500,
        seatsAvailable: 120,
        createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/) as string,
        updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/) as string,
      });

      const stored = await prisma.event.findUnique({ where: { id: body.event.id } });
      expect(stored).not.toBeNull();
      expect(stored?.eventCode).toBe('CONF-2027-01');
      expect(stored?.priceCents).toBe(4500);
      expect(stored?.seatsAvailable).toBe(120);
    });

    it('trims and uppercases eventCode and normalizes startTime offset to UTC', async () => {
      const admin = await createUser({ role: 'ADMIN' });

      const res = await request(app)
        .post('/api/events')
        .set(authHeaderFor(admin))
        .send(
          buildValidPayload({
            eventCode: '  summit-2027-ny  ',
            startTime: '2027-05-20T20:00:00+02:00',
          }),
        );
      const body = res.body as { event: EventDto };

      expect(res.status).toBe(201);
      expect(body.event.eventCode).toBe('SUMMIT-2027-NY');
      expect(body.event.startTime).toBe('2027-05-20T18:00:00.000Z');
    });

    it('accepts priceCents of 0, seatsAvailable of 0, and every allowed category', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const categories = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;

      for (const [index, category] of categories.entries()) {
        const res = await request(app)
          .post('/api/events')
          .set(authHeaderFor(admin))
          .send(
            buildValidPayload({
              eventCode: `CAT-${index}`,
              category,
              priceCents: 0,
              seatsAvailable: 0,
            }),
          );
        const body = res.body as { event: EventDto };

        expect(res.status).toBe(201);
        expect(body.event.category).toBe(category);
        expect(body.event.priceCents).toBe(0);
        expect(body.event.seatsAvailable).toBe(0);
      }
    });
  });

  describe('validation', () => {
    it.each([
      'eventCode',
      'name',
      'venue',
      'category',
      'startTime',
      'priceCents',
      'seatsAvailable',
    ])('returns 400 when required field %s is missing', async (field) => {
      const admin = await createUser({ role: 'ADMIN' });
      const payload = buildValidPayload();
      delete payload[field];

      const res = await request(app).post('/api/events').set(authHeaderFor(admin)).send(payload);
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message).toEqual(expect.any(String));
    });

    it('returns 400 when unknown properties are sent', async () => {
      const admin = await createUser({ role: 'ADMIN' });

      const res = await request(app)
        .post('/api/events')
        .set(authHeaderFor(admin))
        .send(buildValidPayload({ unexpectedField: 'nope' }));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['blank eventCode', { eventCode: '   ' }],
      ['overlong eventCode', { eventCode: 'A'.repeat(65) }],
      ['blank name', { name: '   ' }],
      ['overlong name', { name: 'N'.repeat(201) }],
      ['blank venue', { venue: '' }],
      ['overlong venue', { venue: 'V'.repeat(201) }],
      ['invalid category', { category: 'festival' }],
      ['uppercase category', { category: 'CONCERT' }],
      ['malformed startTime', { startTime: 'not-a-date' }],
      ['past startTime', { startTime: '2027-01-15T11:59:59.000Z' }],
      ['startTime equal to now', { startTime: FIXED_NOW.toISOString() }],
      ['negative priceCents', { priceCents: -1 }],
      ['fractional priceCents', { priceCents: 19.99 }],
      ['string priceCents', { priceCents: '4500' }],
      ['negative seatsAvailable', { seatsAvailable: -1 }],
      ['fractional seatsAvailable', { seatsAvailable: 10.5 }],
      ['string seatsAvailable', { seatsAvailable: '120' }],
    ])('returns 400 for %s', async (_label, overrides) => {
      const admin = await createUser({ role: 'ADMIN' });

      const res = await request(app)
        .post('/api/events')
        .set(authHeaderFor(admin))
        .send(buildValidPayload(overrides));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message.length).toBeGreaterThan(0);
    });
  });

  describe('duplicate eventCode conflict', () => {
    it('returns 409 with a clear message when eventCode already exists', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      await createEvent({ eventCode: 'CONF-2027-01' });

      const res = await request(app)
        .post('/api/events')
        .set(authHeaderFor(admin))
        .send(buildValidPayload({ eventCode: 'CONF-2027-01' }));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toEqual(expect.any(String));
      expect(body.error.message).toMatch(/code|exist|duplicate/i);
    });

    it('returns 409 when eventCode matches an existing code after trimming and uppercasing', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      await createEvent({ eventCode: 'CONF-2027-01' });

      const res = await request(app)
        .post('/api/events')
        .set(authHeaderFor(admin))
        .send(buildValidPayload({ eventCode: '  conf-2027-01  ' }));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toEqual(expect.any(String));
      expect(body.error.message).toMatch(/code|exist|duplicate/i);
    });
  });
});
