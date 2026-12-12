import { Router } from 'express';
import { eventsController } from '../controllers/events.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/requireRole';

export const eventsRouter = Router();

eventsRouter.post('/', authenticate, requireRole('ADMIN'), eventsController.createEvent);
eventsRouter.get('/', eventsController.listEvents);
// Registered before /:id so "search" is never matched as an :id parameter.
eventsRouter.get('/search', eventsController.searchEvents);
eventsRouter.get('/:id', eventsController.getEventById);
eventsRouter.put('/:id', authenticate, requireRole('ADMIN'), eventsController.updateEvent);
eventsRouter.delete('/:id', authenticate, requireRole('ADMIN'), eventsController.deleteEvent);
eventsRouter.post(
  '/:id/add-seats',
  authenticate,
  requireRole('ADMIN'),
  eventsController.addSeats,
);
