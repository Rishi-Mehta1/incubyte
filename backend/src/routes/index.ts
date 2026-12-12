import { Router } from 'express';
import { AppError } from '../errors/AppError';
import { prisma } from '../lib/prisma';
import { authRouter } from './auth';
import { bookingsRouter } from './bookings';
import { eventsRouter } from './events';

export const apiRouter = Router();

apiRouter.get('/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch {
    next(new AppError(503, 'SERVICE_UNAVAILABLE', 'Database unavailable'));
  }
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventsRouter);
apiRouter.use('/', bookingsRouter);
