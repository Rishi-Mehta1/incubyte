import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';

describe('Foundation: stub routers mounted once in app wiring', () => {
  const app = createApp();
  const sampleId = '00000000-0000-0000-0000-000000000001';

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
  ])('%s %s returns 501 NOT_IMPLEMENTED', async (method, url) => {
    const res = await (
      request(app)[method.toLowerCase() as 'get' | 'post' | 'put' | 'delete'](url)
    );

    expect(res.status).toBe(501);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_IMPLEMENTED',
        message: expect.any(String) as string,
      },
    });
  });
});
