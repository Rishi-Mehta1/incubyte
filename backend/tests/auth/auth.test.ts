import request from 'supertest';
import { createApp } from '../../src/app';
import { verifyToken } from '../../src/lib/jwt';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from '../helpers/db';
import { createUser } from '../helpers/factories';

interface AuthResponseBody {
  user: {
    id: string;
    name: string;
    email: string;
    role: 'USER' | 'ADMIN';
  };
  token: string;
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
  };
}

describe('Auth: POST /api/auth/register and POST /api/auth/login', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('registers a USER, hashes the password, and returns 201 with { user, token }', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '  Ada Lovelace  ',
        email: '  Ada@Example.com ',
        password: 'StrongPass123!',
      });

      expect(res.status).toBe(201);
      const body = res.body as AuthResponseBody;
      expect(body.user).toEqual({
        id: expect.any(String) as string,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'USER',
      });
      expect(verifyToken(body.token)).toEqual({
        sub: body.user.id,
        role: 'USER',
      });

      const stored = await prisma.user.findUniqueOrThrow({ where: { id: body.user.id } });
      expect(stored.passwordHash).not.toBe('StrongPass123!');
      expect(stored.role).toBe('USER');
    });

    it('rejects duplicate email (case-insensitive) with 409 CONFLICT', async () => {
      await createUser({ email: 'ada@example.com' });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Ada Clone',
        email: 'ADA@EXAMPLE.COM',
        password: 'StrongPass123!',
      });

      expect(res.status).toBe(409);
      expect((res.body as ErrorBody).error.code).toBe('CONFLICT');
    });

    it('rejects attempts to self-assign ADMIN role with 400 VALIDATION_ERROR', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky Admin',
        email: 'sneaky@example.com',
        password: 'StrongPass123!',
        role: 'ADMIN',
      });

      expect(res.status).toBe(400);
      expect((res.body as ErrorBody).error.code).toBe('VALIDATION_ERROR');
      expect(await prisma.user.count()).toBe(0);
    });

    it.each([
      ['blank name', { name: '   ', email: 'a@example.com', password: 'StrongPass123!' }],
      ['invalid email', { name: 'Ada', email: 'not-an-email', password: 'StrongPass123!' }],
      ['short password', { name: 'Ada', email: 'a@example.com', password: 'short' }],
      ['missing password', { name: 'Ada', email: 'a@example.com' }],
    ])('returns 400 VALIDATION_ERROR for %s', async (_label, payload) => {
      const res = await request(app).post('/api/auth/register').send(payload);

      expect(res.status).toBe(400);
      expect((res.body as ErrorBody).error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in an existing user with 200 and returns { user, token }', async () => {
      const user = await createUser({
        name: 'Grace Hopper',
        email: 'grace@example.com',
        password: 'CorrectPass123!',
        role: 'ADMIN',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: '  GRACE@example.com ',
        password: 'CorrectPass123!',
      });

      expect(res.status).toBe(200);
      const body = res.body as AuthResponseBody;
      expect(body.user).toEqual({
        id: user.id,
        name: 'Grace Hopper',
        email: 'grace@example.com',
        role: 'ADMIN',
      });
      expect(verifyToken(body.token)).toEqual({
        sub: user.id,
        role: 'ADMIN',
      });
    });

    it('returns 401 UNAUTHORIZED for unknown email or wrong password', async () => {
      await createUser({ email: 'user@example.com', password: 'CorrectPass123!' });

      const wrongPasswordRes = await request(app).post('/api/auth/login').send({
        email: 'user@example.com',
        password: 'WrongPass123!',
      });
      expect(wrongPasswordRes.status).toBe(401);
      expect((wrongPasswordRes.body as ErrorBody).error.code).toBe('UNAUTHORIZED');

      const unknownUserRes = await request(app).post('/api/auth/login').send({
        email: 'missing@example.com',
        password: 'CorrectPass123!',
      });
      expect(unknownUserRes.status).toBe(401);
      expect((unknownUserRes.body as ErrorBody).error.code).toBe('UNAUTHORIZED');
    });

    it('returns 400 VALIDATION_ERROR for malformed login payload', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: '',
      });

      expect(res.status).toBe(400);
      expect((res.body as ErrorBody).error.code).toBe('VALIDATION_ERROR');
    });
  });
});
