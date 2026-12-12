import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError';
import { bookTicketsBodySchema, uuidParamSchema } from '../schemas/bookingsSchemas';
import { bookingsService } from '../services/bookingsService';

function getAuthenticatedUserId(req: Parameters<RequestHandler>[0]): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const bookingsController = {
  /**
   * GET /api/bookings/me
   */
  getMyBookings: (async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req);
      const bookings = await bookingsService.getMyBookings(userId);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,

  /**
   * POST /api/events/:id/book
   */
  bookTickets: (async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req);
      const { id: eventId } = uuidParamSchema.parse(req.params);
      const { tickets } = bookTicketsBodySchema.parse(req.body);

      const booking = await bookingsService.bookTickets(userId, eventId, tickets);
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,

  /**
   * POST /api/bookings/:id/cancel
   */
  cancelBooking: (async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req);
      const { id: bookingId } = uuidParamSchema.parse(req.params);

      const booking = await bookingsService.cancelBooking(userId, bookingId);
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  }) as RequestHandler,
};
