import crypto from 'crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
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

describe('I4: GET /api/events/:id (Get Event By ID)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns 200 with event details without requiring authentication', async () => {
    const event = await createEvent({
      eventCode: 'DETAIL-2027',
      name: 'Acoustic Evening',
      venue: 'Chamber Hall',
      category: 'concert',
      startTime: new Date('2027-08-10T19:30:00.000Z'),
      priceCents: 3200,
      seatsAvailable: 45,
    });

    const res = await request(app).get(`/api/events/${event.id}`);
    const body = res.body as { event: EventDto };

    expect(res.status).toBe(200);
    expect(body.event).toEqual({
      id: event.id,
      eventCode: 'DETAIL-2027',
      name: 'Acoustic Evening',
      venue: 'Chamber Hall',
      category: 'concert',
      startTime: '2027-08-10T19:30:00.000Z',
      priceCents: 3200,
      seatsAvailable: 45,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    });
  });

  it('also succeeds when called with a valid Bearer token', async () => {
    const user = await createUser();
    const event = await createEvent();

    const res = await request(app).get(`/api/events/${event.id}`).set(authHeaderFor(user));
    expect(res.status).toBe(200);
    expect((res.body as { event: EventDto }).event.id).toBe(event.id);
  });

  it('returns 400 VALIDATION_ERROR when id is not a valid UUID', async () => {
    const res = await request(app).get('/api/events/not-a-uuid');
    const body = res.body as ErrorBody;

    expect(res.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 NOT_FOUND when event does not exist', async () => {
    const missingId = crypto.randomUUID();

    const res = await request(app).get(`/api/events/${missingId}`);
    const body = res.body as ErrorBody;

    expect(res.status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });
});
