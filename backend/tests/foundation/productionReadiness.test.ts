import express from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createShutdownHandler } from '../../src/lib/shutdown';
import { prisma } from '../../src/lib/prisma';
import { errorHandler } from '../../src/middleware/errorHandler';

interface ErrorBody {
  error: {
    code: string;
    message: string;
    stack?: string;
  };
}

describe('I5: Production Readiness Hardening', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('sets helmet security headers', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
  });

  it('enforces a comma-separated CORS allowlist from env', async () => {
    const app = createApp({
      corsOrigins: ['http://localhost:5173', 'https://events.example.com'],
    });

    const allowedRes = await request(app)
      .get('/api/events')
      .set('Origin', 'https://events.example.com');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('https://events.example.com');

    const blockedRes = await request(app)
      .get('/api/events')
      .set('Origin', 'https://evil.example.net');
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('enforces a 100kb JSON body size limit and rejects oversized payloads with 413', async () => {
    const app = createApp();
    const oversizedName = 'A'.repeat(120 * 1024);

    const res = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: oversizedName,
    });

    expect(res.status).toBe(413);
    expect((res.body as ErrorBody).error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rate limits /api/auth/* endpoints with 429 TOO_MANY_REQUESTS', async () => {
    const app = createApp({ authRateLimitMax: 3, authRateLimitWindowMs: 60_000 });

    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).post('/api/auth/login').send({
        email: 'missing@example.com',
        password: 'WrongPassword1!',
      });
      expect(res.status).toBe(401);
    }

    const limitedRes = await request(app).post('/api/auth/login').send({
      email: 'missing@example.com',
      password: 'WrongPassword1!',
    });

    expect(limitedRes.status).toBe(429);
    expect((limitedRes.body as ErrorBody).error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('returns 503 SERVICE_UNAVAILABLE from GET /api/health when the database query fails', async () => {
    const app = createApp();
    jest.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('Connection refused'));

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database unavailable',
      },
    });
  });

  it('logs HTTP requests without leaking Authorization headers, tokens, or passwords', async () => {
    const logMessages: string[] = [];
    const app = createApp({
      requestLogWriter: (line: string) => {
        logMessages.push(line);
      },
    });

    await request(app)
      .post('/api/auth/login')
      .set('Authorization', 'Bearer super-secret-jwt-token')
      .send({
        email: 'ada@example.com',
        password: 'SuperSecretPassword123!',
      });

    expect(logMessages).toHaveLength(1);
    const logged = logMessages[0] ?? '';
    expect(logged).toContain('POST');
    expect(logged).toContain('/api/auth/login');
    expect(logged).toContain('401');
    expect(logged).not.toContain('super-secret-jwt-token');
    expect(logged).not.toContain('SuperSecretPassword123!');
  });

  it('never exposes stack traces or internal details in error responses', async () => {
    const testApp = express();
    testApp.get('/boom', (_req, _res, next) => {
      const err = new Error('Sensitive internal DB failure');
      err.stack = 'Error: Sensitive internal DB failure\n    at secret/path.ts:99:1';
      next(err);
    });
    testApp.use(errorHandler);

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(testApp).get('/boom');
    consoleSpy.mockRestore();

    expect(res.status).toBe(500);
    const body = res.body as ErrorBody;
    expect(body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
    expect(JSON.stringify(body)).not.toContain('Sensitive internal DB failure');
    expect(body.error.stack).toBeUndefined();
  });

  it('gracefully closes the HTTP server, disconnects Prisma, and exits 0 on shutdown signal', async () => {
    const closeMock = jest.fn((cb: () => void) => cb());
    const disconnectMock = jest.fn(async () => {});
    const exitMock = jest.fn();
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    const shutdown = createShutdownHandler(
      { close: closeMock },
      disconnectMock,
      exitMock as unknown as (code: number) => never,
    );

    await shutdown('SIGTERM');

    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(disconnectMock).toHaveBeenCalledTimes(1);
    expect(exitMock).toHaveBeenCalledWith(0);
    logSpy.mockRestore();
  });
});
