import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from '../helpers/db';
import { authHeaderFor, createUser } from '../helpers/factories';

interface ErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

describe('Foundation: module routers mounted once in app wiring', () => {
  const app = createApp();
  const sampleId = '00000000-0000-0000-0000-000000000001';

  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.each([
    ['POST', '/api/events'],
    ['GET', '/api/events'],
    ['GET', '/api/events/search'],
    ['GET', `/api/events/${sampleId}`],
    ['PUT', `/api/events/${sampleId}`],
    ['DELETE', `/api/events/${sampleId}`],
    ['POST', `/api/events/${sampleId}/add-seats`],
    ['POST', `/api/events/${sampleId}/book`],
    ['GET', '/api/bookings/me'],
    ['POST', `/api/bookings/${sampleId}/cancel`],
  ])('%s %s is mounted and does not fall through to 404 NOT_FOUND', async (method, url) => {
    const res = await request(app)[method.toLowerCase() as 'get' | 'post' | 'put' | 'delete'](url);
    const body = res.body as ErrorBody;

    expect(res.status).not.toBe(404);
    expect(body.error?.code).not.toBe('NOT_FOUND');
  });

  it('registers GET /api/events/search before GET /api/events/:id so search is not shadowed', async () => {
    const user = await createUser({ role: 'USER' });
    const res = await request(app).get('/api/events/search').set(authHeaderFor(user));

    expect(res.status).toBe(200);
  });
});
