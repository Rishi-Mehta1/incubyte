import { Router } from 'express';
import { prisma } from '../lib/prisma';

export const apiRouter = Router();

apiRouter.get('/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (err) {
    next(err);
  }
});
