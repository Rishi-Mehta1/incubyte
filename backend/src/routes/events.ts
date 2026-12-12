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

export const eventsRouter = Router();

eventsRouter.post('/', notImplemented);
eventsRouter.get('/', notImplemented);
// Registered before /:id so "search" is never matched as an :id parameter.
eventsRouter.get('/search', notImplemented);
eventsRouter.get('/:id', notImplemented);
eventsRouter.put('/:id', notImplemented);
eventsRouter.delete('/:id', notImplemented);
eventsRouter.post('/:id/add-seats', notImplemented);
