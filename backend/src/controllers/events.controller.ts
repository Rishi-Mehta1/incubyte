import type { RequestHandler } from 'express';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../schemas/events.schema';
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

  listEvents: (async (req, res, next) => {
    try {
      const query = listEventsQuerySchema.parse(req.query);
      const events = await eventsService.listEvents(query);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,

  searchEvents: (async (req, res, next) => {
    try {
      const query = searchEventsQuerySchema.parse(req.query);
      const events = await eventsService.searchEvents(query);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,

  getEventById: (async (req, res, next) => {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      const event = await eventsService.getEventById(id);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,

  updateEvent: (async (req, res, next) => {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      const input = updateEventSchema.parse(req.body);
      const event = await eventsService.updateEvent(id, input);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,

  deleteEvent: (async (req, res, next) => {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      await eventsService.deleteEvent(id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,

  addSeats: (async (req, res, next) => {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      const input = addSeatsSchema.parse(req.body);
      const event = await eventsService.addSeats(id, input);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,
};
