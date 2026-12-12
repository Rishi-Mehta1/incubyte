import express from 'express';
import request from 'supertest';
import { signToken } from '../../src/lib/jwt';
import { authenticate } from '../../src/middleware/authenticate';
import { errorHandler } from '../../src/middleware/errorHandler';
import { requireRole } from '../../src/middleware/requireRole';

describe('Foundation: authenticate and requireRole middleware', () => {
  const app = express();

  app.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.get('/admin-only', authenticate, requireRole('admin'), (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.get('/role-without-auth', requireRole('admin'), (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.use(errorHandler);

  describe('authenticate', () => {
    it('returns 401 when Authorization header is missing', async () => {
      const res = await request(app).get('/protected');

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        error: {
          code: 'UNAUTHORIZED',
          message: expect.any(String) as string,
        },
      });
    });

    it('returns 401 when Authorization scheme is not Bearer', async () => {
      const token = signToken({ sub: 'user-1', role: 'USER' });
      const res = await request(app).get('/protected').set('Authorization', `Basic ${token}`);
      const body = res.body as { error: { code: string } };

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 401 when Bearer token is invalid', async () => {
      const res = await request(app)
        .get('/protected')
        .set('Authorization', 'Bearer not-a-valid-jwt');
      const body = res.body as { error: { code: string } };

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 401 when Bearer token is expired', async () => {
      const expired = signToken({ sub: 'user-1', role: 'USER' }, { expiresIn: '-5s' });
      const res = await request(app).get('/protected').set('Authorization', `Bearer ${expired}`);
      const body = res.body as { error: { code: string } };

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('attaches user to req and passes when Bearer token is valid', async () => {
      const token = signToken({ sub: 'user-1', role: 'USER' });
      const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        user: {
          id: 'user-1',
          role: 'USER',
        },
      });
    });
  });

  describe('requireRole', () => {
    it('returns 401 when no user is attached to the request', async () => {
      const res = await request(app).get('/role-without-auth');
      const body = res.body as { error: { code: string } };

      expect(res.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 403 when authenticated user does not have the required role', async () => {
      const userToken = signToken({ sub: 'user-1', role: 'USER' });
      const res = await request(app)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        error: {
          code: 'FORBIDDEN',
          message: expect.any(String) as string,
        },
      });
    });

    it('passes when authenticated user has the required admin role', async () => {
      const adminToken = signToken({ sub: 'admin-1', role: 'ADMIN' });
      const res = await request(app)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        user: {
          id: 'admin-1',
          role: 'ADMIN',
        },
      });
    });
  });
});
