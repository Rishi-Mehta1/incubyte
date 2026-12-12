import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { now, resetClock, setClock } from '../../src/lib/clock';
import { signToken, verifyToken } from '../../src/lib/jwt';
import { comparePassword, hashPassword } from '../../src/lib/password';
import { AppError } from '../../src/errors/AppError';
import { errorHandler } from '../../src/middleware/errorHandler';

describe('Foundation: env configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('throws when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;

    expect(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('../../src/config/env');
    }).toThrow();
  });

  it('throws when JWT_EXPIRES_IN is missing', () => {
    delete process.env.JWT_EXPIRES_IN;

    expect(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('../../src/config/env');
    }).toThrow();
  });

  it('loads validated env values when required variables are provided', () => {
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5433/etb_test_auth';
    process.env.JWT_SECRET = 'valid-test-jwt-secret-12345';
    process.env.JWT_EXPIRES_IN = '2h';

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { env } = require('../../src/config/env') as typeof import('../../src/config/env');

    expect(env.JWT_SECRET).toBe('valid-test-jwt-secret-12345');
    expect(env.JWT_EXPIRES_IN).toBe('2h');
  });
});

describe('Foundation: password hasher', () => {
  it('hashes plaintext into a different string and verifies matching vs non-matching passwords', async () => {
    const plain = 'StrongPass123!';
    const hash = await hashPassword(plain);

    expect(typeof hash).toBe('string');
    expect(hash).not.toBe(plain);
    expect(hash.length).toBeGreaterThan(20);

    await expect(comparePassword(plain, hash)).resolves.toBe(true);
    await expect(comparePassword('WrongPass123!', hash)).resolves.toBe(false);
  });
});

describe('Foundation: token service', () => {
  it('signs and verifies tokens containing subject and role claims', () => {
    const token = signToken({ sub: 'user-uuid-123', role: 'USER' });
    const payload = verifyToken(token);

    expect(payload).toMatchObject({
      sub: 'user-uuid-123',
      role: 'USER',
    });
  });

  it('rejects a tampered token', () => {
    const token = signToken({ sub: 'user-uuid-123', role: 'ADMIN' });
    const parts = token.split('.');
    const sig = parts[2] ?? '';
    const tamperedSig = (sig[0] === 'a' ? 'b' : 'a') + sig.slice(1);
    const tampered = `${parts[0]}.${parts[1]}.${tamperedSig}`;

    expect(() => verifyToken(tampered)).toThrow(AppError);
  });

  it('rejects an expired token', () => {
    const expiredToken = signToken({ sub: 'user-uuid-123', role: 'USER' }, { expiresIn: '-10s' });

    expect(() => verifyToken(expiredToken)).toThrow(AppError);
  });

  it('rejects a token signed with the wrong secret', () => {
    const wrongSecretToken = signToken(
      { sub: 'user-uuid-123', role: 'USER' },
      { secret: 'completely-different-secret-key' },
    );

    expect(() => verifyToken(wrongSecretToken)).toThrow(AppError);
  });
});

describe('Foundation: injectable clock', () => {
  afterEach(() => {
    resetClock();
  });

  it('returns current time by default and allows tests to freeze or override now()', () => {
    const fixed = new Date('2027-06-15T18:30:00.000Z');
    setClock(fixed);

    expect(now().toISOString()).toBe('2027-06-15T18:30:00.000Z');

    let tick = 0;
    setClock(() => new Date(fixed.getTime() + tick * 1000));
    expect(now().toISOString()).toBe('2027-06-15T18:30:00.000Z');
    tick = 5;
    expect(now().toISOString()).toBe('2027-06-15T18:30:05.000Z');

    resetClock();
    expect(Math.abs(now().getTime() - Date.now())).toBeLessThan(1000);
  });
});

describe('Foundation: error handler', () => {
  const testApp = express();
  testApp.get('/app-error', (_req, _res, next) => {
    next(new AppError(409, 'CONFLICT', 'Event code already exists'));
  });
  testApp.get('/zod-error', (_req, _res, next) => {
    const schema = z.object({ tickets: z.number().int().min(1) });
    const result = schema.safeParse({ tickets: 0 });
    if (!result.success) {
      next(result.error);
    }
  });
  testApp.get('/unexpected-error', (_req, _res, next) => {
    next(new Error('Database connection dropped'));
  });
  testApp.use(errorHandler);

  it('maps AppError to { error: { code, message } } with its statusCode', async () => {
    const res = await request(testApp).get('/app-error');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'CONFLICT',
        message: 'Event code already exists',
      },
    });
  });

  it('maps ZodError to 400 VALIDATION_ERROR', async () => {
    const res = await request(testApp).get('/zod-error');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.stringContaining('tickets') as string,
      },
    });
  });

  it('maps unexpected errors to 500 INTERNAL_SERVER_ERROR without leaking details', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(testApp).get('/unexpected-error');
    consoleSpy.mockRestore();

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  });
});
