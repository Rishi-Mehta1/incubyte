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

const FIXED_NOW = new Date('2027-01-15T12:00:00.000Z');

describe('E2: PUT /api/events/:id (Update Event)', () => {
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

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .send({ name: 'Updated Name' });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
      expect(body.error.message).toEqual(expect.any(String));
    });

    it('returns 403 when authenticated as a normal user', async () => {
      const user = await createUser({ role: 'USER' });
      const event = await createEvent();

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeaderFor(user))
        .send({ name: 'Updated Name' });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(403);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toEqual(expect.any(String));
    });
  });

  describe('not found', () => {
    it('returns 404 when the event id does not exist', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const unknownId = crypto.randomUUID();

      const res = await request(app)
        .put(`/api/events/${unknownId}`)
        .set(authHeaderFor(admin))
        .send({ name: 'Updated Name' });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(404);
      expect(body.error.code).toBe('NOT_FOUND');
      expect(body.error.message).toEqual(expect.any(String));
    });
  });

  describe('successful updates', () => {
    it('updates provided fields, persists changes, and returns 200', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent({
        eventCode: 'ORIG-2027',
        name: 'Original Name',
        venue: 'Old Venue',
        category: 'concert',
        startTime: new Date('2027-06-01T18:00:00.000Z'),
        priceCents: 3000,
        seatsAvailable: 100,
      });

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeaderFor(admin))
        .send({
          eventCode: '  upd-2027  ',
          name: 'Updated Summit',
          venue: 'New Arena',
          category: 'conference',
          startTime: '2027-07-10T20:00:00+02:00',
          priceCents: 5500,
          seatsAvailable: 0,
        });
      const body = res.body as { event: EventDto };

      expect(res.status).toBe(200);
      expect(body.event).toEqual({
        id: event.id,
        eventCode: 'UPD-2027',
        name: 'Updated Summit',
        venue: 'New Arena',
        category: 'conference',
        startTime: '2027-07-10T18:00:00.000Z',
        priceCents: 5500,
        seatsAvailable: 0,
        createdAt: event.createdAt.toISOString(),
        updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/) as string,
      });

      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored?.eventCode).toBe('UPD-2027');
      expect(stored?.name).toBe('Updated Summit');
      expect(stored?.seatsAvailable).toBe(0);
    });

    it('supports partial updates without altering omitted fields', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent({
        eventCode: 'KEEP-CODE',
        name: 'Keep Name',
        venue: 'Keep Venue',
        category: 'theatre',
        priceCents: 4000,
        seatsAvailable: 25,
      });

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeaderFor(admin))
        .send({ priceCents: 0 });
      const body = res.body as { event: EventDto };

      expect(res.status).toBe(200);
      expect(body.event.priceCents).toBe(0);
      expect(body.event.eventCode).toBe('KEEP-CODE');
      expect(body.event.name).toBe('Keep Name');
      expect(body.event.seatsAvailable).toBe(25);
    });

    it('allows re-sending the event own eventCode without conflict', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent({ eventCode: 'SELF-2027' });

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeaderFor(admin))
        .send({ eventCode: '  self-2027  ', name: 'Renamed Event' });
      const body = res.body as { event: EventDto };

      expect(res.status).toBe(200);
      expect(body.event.eventCode).toBe('SELF-2027');
      expect(body.event.name).toBe('Renamed Event');
    });
  });

  describe('duplicate eventCode conflict', () => {
    it('returns 409 when changing eventCode to another event code', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      await createEvent({ eventCode: 'TAKEN-2027' });
      const target = await createEvent({ eventCode: 'MINE-2027' });

      const res = await request(app)
        .put(`/api/events/${target.id}`)
        .set(authHeaderFor(admin))
        .send({ eventCode: 'TAKEN-2027' });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toEqual(expect.any(String));
      expect(body.error.message).toMatch(/code|exist|duplicate/i);
    });

    it('returns 409 when changing eventCode to another event code differing only in whitespace or case', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      await createEvent({ eventCode: 'TAKEN-2027' });
      const target = await createEvent({ eventCode: 'MINE-2027' });

      const res = await request(app)
        .put(`/api/events/${target.id}`)
        .set(authHeaderFor(admin))
        .send({ eventCode: '  taken-2027  ' });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toEqual(expect.any(String));
      expect(body.error.message).toMatch(/code|exist|duplicate/i);
    });
  });

  describe('validation', () => {
    it('returns 400 when id param is not a valid UUID', async () => {
      const admin = await createUser({ role: 'ADMIN' });

      const res = await request(app)
        .put('/api/events/not-a-uuid')
        .set(authHeaderFor(admin))
        .send({ name: 'Valid Name' });
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when request body is empty', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent();

      const res = await request(app).put(`/api/events/${event.id}`).set(authHeaderFor(admin)).send({});
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when unknown properties are sent', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent();

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeaderFor(admin))
        .send({ name: 'Valid', extraField: true });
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
      ['uppercase category', { category: 'SPORTS' }],
      ['malformed startTime', { startTime: 'not-a-date' }],
      ['past startTime', { startTime: '2027-01-15T11:59:59.000Z' }],
      ['startTime equal to now', { startTime: FIXED_NOW.toISOString() }],
      ['negative priceCents', { priceCents: -1 }],
      ['fractional priceCents', { priceCents: 12.5 }],
      ['string priceCents', { priceCents: '2500' }],
      ['negative seatsAvailable', { seatsAvailable: -1 }],
      ['fractional seatsAvailable', { seatsAvailable: 4.5 }],
      ['string seatsAvailable', { seatsAvailable: '50' }],
    ])('returns 400 for %s', async (_label, payload) => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent();

      const res = await request(app)
        .put(`/api/events/${event.id}`)
        .set(authHeaderFor(admin))
        .send(payload);
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message.length).toBeGreaterThan(0);
    });
  });
});
