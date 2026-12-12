import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';
import { createRequestLogger, type RequestLogWriter } from './middleware/requestLogger';
import { apiRouter } from './routes';

export interface AppOptions {
  corsOrigins?: string[];
  authRateLimitMax?: number;
  authRateLimitWindowMs?: number;
  requestLogWriter?: RequestLogWriter;
}

export function parseCorsOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  const allowedOrigins = options.corsOrigins ?? parseCorsOrigins(env.CORS_ORIGIN);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(createRequestLogger(options.requestLogWriter));

  const authRateLimiter = rateLimit({
    windowMs: options.authRateLimitWindowMs ?? 15 * 60 * 1000,
    max: options.authRateLimitMax ?? (env.NODE_ENV === 'test' ? 1000 : 20),
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many authentication attempts, please try again later',
        },
      });
    },
  });

  app.use('/api/auth', authRateLimiter);
  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
