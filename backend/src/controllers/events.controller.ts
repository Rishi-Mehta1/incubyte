import type { RequestHandler } from 'express';
import { createEventSchema } from '../schemas/events.schema';
import { eventsService } from '../services/events.service';

export const eventsController = {
  createEvent: (async (req, res, next) => {
    try {
      const input = createEventSchema.parse(req.body);
      const event = await eventsService.createEvent(input);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,
};
