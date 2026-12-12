import type { Booking, BookingStatus, EventCategory, Prisma } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { prisma } from '../lib/prisma';

export interface BookingEventSummaryRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startTime: Date;
  priceCents: number;
}

export interface BookingWithEventRecord extends Booking {
  event: BookingEventSummaryRecord;
}

export interface BookTicketsParams {
  userId: string;
  eventId: string;
  tickets: number;
  bookedAt: Date;
}

export interface CreateBookingRecordInput {
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: Date;
}

export interface CancelBookingParams {
  userId: string;
  bookingId: string;
  cancelledAt: Date;
}

const bookingEventSelect = {
  id: true,
  eventCode: true,
  name: true,
  venue: true,
  category: true,
  startTime: true,
  priceCents: true,
} as const;

export const bookingsRepository = {
  /**
   * Lists all bookings belonging to a user, newest first, including event summary fields.
   */
  async findBookingsByUserId(userId: string): Promise<BookingWithEventRecord[]> {
    return prisma.booking.findMany({
      where: { userId },
      orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
      include: {
        event: {
          select: bookingEventSelect,
        },
      },
    });
  },

  /**
   * Inserts a booking record inside an active Prisma transaction.
   * Exposed on the repository so transaction rollback tests can inject an insert failure.
   */
  async createBookingRecord(
    tx: Prisma.TransactionClient,
    data: CreateBookingRecordInput,
  ): Promise<BookingWithEventRecord> {
    return tx.booking.create({
      data,
      include: {
        event: {
          select: bookingEventSelect,
        },
      },
    });
  },

  /**
   * Atomically decrements event seats with a conditional UPDATE and creates the booking
   * inside one database transaction so concurrent requests cannot oversell.
   */
  async bookTicketsAtomically(params: BookTicketsParams): Promise<BookingWithEventRecord> {
    const { userId, eventId, tickets, bookedAt } = params;

    return prisma.$transaction(async (tx) => {
      // Conditional UPDATE acquires the row lock and validates start_time and seat count atomically.
      const updatedEvents = await tx.$queryRaw<BookingEventSummaryRecord[]>`
        UPDATE "events"
        SET "seats_available" = "seats_available" - ${tickets},
            "updated_at" = ${bookedAt}
        WHERE "id" = ${eventId}::uuid
          AND "start_time" > ${bookedAt}
          AND "seats_available" >= ${tickets}
        RETURNING
          "id",
          "event_code" AS "eventCode",
          "name",
          "venue",
          "category",
          "start_time" AS "startTime",
          "price_cents" AS "priceCents"
      `;

      const updatedEvent = updatedEvents[0];
      if (!updatedEvent) {
        const existingEvent = await tx.event.findUnique({
          where: { id: eventId },
          select: { id: true, startTime: true, seatsAvailable: true },
        });

        if (!existingEvent) {
          throw new AppError(404, 'NOT_FOUND', 'Event not found');
        }

        if (existingEvent.startTime <= bookedAt) {
          throw new AppError(
            409,
            'EVENT_ALREADY_STARTED',
            'Cannot book tickets for an event that has already started',
          );
        }

        if (existingEvent.seatsAvailable === 0) {
          throw new AppError(409, 'EVENT_SOLD_OUT', 'Event is sold out');
        }

        throw new AppError(
          409,
          'INSUFFICIENT_SEATS',
          `Only ${existingEvent.seatsAvailable} seat(s) available`,
        );
      }

      const totalPriceCents = updatedEvent.priceCents * tickets;

      return bookingsRepository.createBookingRecord(tx, {
        userId,
        eventId,
        tickets,
        totalPriceCents,
        status: 'confirmed',
        bookedAt,
      });
    });
  },

  /**
   * Atomically transitions a confirmed booking to cancelled with a conditional UPDATE
   * and restores its tickets to the event inside the same transaction.
   */
  async cancelBookingAtomically(params: CancelBookingParams): Promise<BookingWithEventRecord> {
    const { userId, bookingId, cancelledAt } = params;

    return prisma.$transaction(async (tx) => {
      // Conditional UPDATE prevents double-cancellation under parallel requests.
      const cancelledRows = await tx.$queryRaw<
        Array<{ id: string; eventId: string; tickets: number }>
      >`
        UPDATE "bookings" AS b
        SET "status" = 'cancelled',
            "cancelled_at" = ${cancelledAt}
        FROM "events" AS e
        WHERE b."id" = ${bookingId}::uuid
          AND b."event_id" = e."id"
          AND b."user_id" = ${userId}::uuid
          AND b."status" = 'confirmed'
          AND e."start_time" > ${cancelledAt}
        RETURNING b."id", b."event_id" AS "eventId", b."tickets"
      `;

      const cancelled = cancelledRows[0];
      if (!cancelled) {
        const existing = await tx.booking.findUnique({
          where: { id: bookingId },
          include: {
            event: {
              select: { startTime: true },
            },
          },
        });

        if (!existing) {
          throw new AppError(404, 'NOT_FOUND', 'Booking not found');
        }

        if (existing.userId !== userId) {
          throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings');
        }

        if (existing.status === 'cancelled') {
          throw new AppError(409, 'BOOKING_ALREADY_CANCELLED', 'Booking is already cancelled');
        }

        throw new AppError(
          409,
          'EVENT_ALREADY_STARTED',
          'Cannot cancel a booking after the event has started',
        );
      }

      await tx.$executeRaw`
        UPDATE "events"
        SET "seats_available" = "seats_available" + ${cancelled.tickets},
            "updated_at" = ${cancelledAt}
        WHERE "id" = ${cancelled.eventId}::uuid
      `;

      return tx.booking.findUniqueOrThrow({
        where: { id: cancelled.id },
        include: {
          event: {
            select: bookingEventSelect,
          },
        },
      });
    });
  },
};
