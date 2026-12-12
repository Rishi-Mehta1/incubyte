import { Router } from 'express';
import { bookingsController } from '../controllers/bookingsController';
import { authenticate } from '../middleware/authenticate';

export const bookingsRouter = Router();

bookingsRouter.post('/events/:id/book', authenticate, bookingsController.bookTickets);
bookingsRouter.get('/bookings/me', authenticate, bookingsController.getMyBookings);
bookingsRouter.post('/bookings/:id/cancel', authenticate, bookingsController.cancelBooking);
