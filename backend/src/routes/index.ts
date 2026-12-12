import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authRouter } from './auth';
import { bookingsRouter } from './bookings';
import { eventsRouter } from './events';

export const apiRouter = Router();

apiRouter.get('/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (err) {
    next(err);
  }
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventsRouter);
apiRouter.use('/', bookingsRouter);
