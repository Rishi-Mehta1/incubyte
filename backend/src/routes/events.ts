import type { RequestHandler } from 'express';
import { Router } from 'express';
import { eventsController } from '../controllers/events.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/requireRole';

const notImplemented: RequestHandler = (_req, res) => {
  res.status(501).json({
    error: {
      code: 'NOT_IMPLEMENTED',
      message: 'Endpoint not implemented yet',
    },
  });
};

export const eventsRouter = Router();

eventsRouter.post('/', authenticate, requireRole('ADMIN'), eventsController.createEvent);
eventsRouter.get('/', authenticate, eventsController.listEvents);
// Registered before /:id so "search" is never matched as an :id parameter.
eventsRouter.get('/search', authenticate, eventsController.searchEvents);
eventsRouter.get('/:id', notImplemented);
eventsRouter.put('/:id', authenticate, requireRole('ADMIN'), eventsController.updateEvent);
eventsRouter.delete('/:id', authenticate, requireRole('ADMIN'), eventsController.deleteEvent);
eventsRouter.post(
  '/:id/add-seats',
  authenticate,
  requireRole('ADMIN'),
  eventsController.addSeats,
);
