import { now } from '../lib/clock';
import {
  bookingsRepository,
  type BookingWithEventRecord,
} from '../repositories/bookingsRepository';

export interface SerializedBooking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceCents: number;
  status: 'confirmed' | 'cancelled';
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    startTime: string;
    priceCents: number;
  };
}

function serializeBooking(record: BookingWithEventRecord): SerializedBooking {
  return {
    id: record.id,
    userId: record.userId,
    eventId: record.eventId,
    tickets: record.tickets,
    totalPriceCents: record.totalPriceCents,
    status: record.status,
    bookedAt: record.bookedAt.toISOString(),
    cancelledAt: record.cancelledAt ? record.cancelledAt.toISOString() : null,
    event: {
      id: record.event.id,
      eventCode: record.event.eventCode,
      name: record.event.name,
      venue: record.event.venue,
      category: record.event.category,
      startTime: record.event.startTime.toISOString(),
      priceCents: record.event.priceCents,
    },
  };
}

export const bookingsService = {
  /**
   * Returns all bookings for the authenticated user, ordered newest first.
   */
  async getMyBookings(userId: string): Promise<SerializedBooking[]> {
    const bookings = await bookingsRepository.findBookingsByUserId(userId);
    return bookings.map(serializeBooking);
  },

  /**
   * Books tickets for an upcoming event using the injectable clock for timestamps.
   */
  async bookTickets(userId: string, eventId: string, tickets: number): Promise<SerializedBooking> {
    const booking = await bookingsRepository.bookTicketsAtomically({
      userId,
      eventId,
      tickets,
      bookedAt: now(),
    });

    return serializeBooking(booking);
  },

  /**
   * Cancels the caller's confirmed booking before event start and restores event seats.
   */
  async cancelBooking(userId: string, bookingId: string): Promise<SerializedBooking> {
    const booking = await bookingsRepository.cancelBookingAtomically({
      userId,
      bookingId,
      cancelledAt: now(),
    });

    return serializeBooking(booking);
  },
};
