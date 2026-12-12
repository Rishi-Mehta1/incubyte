import crypto from 'crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from '../helpers/db';
import { authHeaderFor, createEvent, createUser } from '../helpers/factories';

interface ErrorBody {
  error: {
    code: string;
    message: string;
  };
}

describe('E3: DELETE /api/events/:id (Delete Event)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('authorization', () => {
    it('returns 401 when no token is provided', async () => {
      const event = await createEvent();

      const res = await request(app).delete(`/api/events/${event.id}`);
      const body = res.body as ErrorBody;

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
      expect(body.error.message).toEqual(expect.any(String));
    });

    it('returns 403 when authenticated as a normal user', async () => {
      const user = await createUser({ role: 'USER' });
      const event = await createEvent();

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set(authHeaderFor(user));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(403);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toEqual(expect.any(String));
    });
  });

  describe('validation and not found', () => {
    it('returns 400 when id param is not a valid UUID', async () => {
      const admin = await createUser({ role: 'ADMIN' });

      const res = await request(app)
        .delete('/api/events/not-a-uuid')
        .set(authHeaderFor(admin));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 when the event id does not exist', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const unknownId = crypto.randomUUID();

      const res = await request(app)
        .delete(`/api/events/${unknownId}`)
        .set(authHeaderFor(admin));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(404);
      expect(body.error.code).toBe('NOT_FOUND');
      expect(body.error.message).toEqual(expect.any(String));
    });
  });

  describe('successful deletion', () => {
    it('deletes an event with no bookings and returns 204', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const event = await createEvent();

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set(authHeaderFor(admin));

      expect(res.status).toBe(204);
      expect(res.text).toBe('');

      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored).toBeNull();
    });
  });

  describe('existing bookings conflict', () => {
    it('returns 409 and preserves the event when it has a confirmed booking', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const customer = await createUser({ role: 'USER' });
      const event = await createEvent({ priceCents: 2000 });

      await prisma.booking.create({
        data: {
          userId: customer.id,
          eventId: event.id,
          tickets: 2,
          totalPriceCents: 4000,
          status: 'confirmed',
        },
      });

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set(authHeaderFor(admin));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toBe('CONFLICT');
      expect(body.error.message).toMatch(/booking/i);

      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored).not.toBeNull();
    });

    it('returns 409 and preserves the event when it has a cancelled booking', async () => {
      const admin = await createUser({ role: 'ADMIN' });
      const customer = await createUser({ role: 'USER' });
      const event = await createEvent({ priceCents: 2000 });

      await prisma.booking.create({
        data: {
          userId: customer.id,
          eventId: event.id,
          tickets: 1,
          totalPriceCents: 2000,
          status: 'cancelled',
          cancelledAt: new Date(),
        },
      });

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set(authHeaderFor(admin));
      const body = res.body as ErrorBody;

      expect(res.status).toBe(409);
      expect(body.error.code).toBe('CONFLICT');
      expect(body.error.message).toMatch(/booking/i);

      const stored = await prisma.event.findUnique({ where: { id: event.id } });
      expect(stored).not.toBeNull();
    });
  });
});
