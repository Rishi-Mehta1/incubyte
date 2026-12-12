import type { RequestHandler } from 'express';
import { Router } from 'express';

const notImplemented: RequestHandler = (_req, res) => {
  res.status(501).json({
    error: {
      code: 'NOT_IMPLEMENTED',
      message: 'Endpoint not implemented yet',
    },
  });
};

export const bookingsRouter = Router();

bookingsRouter.post('/events/:id/book', notImplemented);
bookingsRouter.get('/bookings/me', notImplemented);
bookingsRouter.post('/bookings/:id/cancel', notImplemented);
