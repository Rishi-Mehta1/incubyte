import type { Event, EventCategory, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface SearchEventsFilter {
  after?: Date;
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface CreateEventRecord {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startTime: Date;
  priceCents: number;
  seatsAvailable: number;
}

export interface UpdateEventRecord {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startTime?: Date;
  priceCents?: number;
  seatsAvailable?: number;
}

export const eventsRepository = {
  /**
   * Lists events ordered by startTime ascending, optionally restricted to events starting after `after`.
   */
  async findMany(filter: { after?: Date }): Promise<Event[]> {
    return prisma.event.findMany({
      where: filter.after ? { startTime: { gt: filter.after } } : undefined,
      orderBy: { startTime: 'asc' },
    });
  },

  /**
   * Searches events combining all supplied filters with AND logic, sorted ascending by startTime.
   */
  async search(filter: SearchEventsFilter): Promise<Event[]> {
    const conditions: Prisma.EventWhereInput[] = [];

    if (filter.after) {
      conditions.push({ startTime: { gt: filter.after } });
    }
    if (filter.name) {
      conditions.push({ name: { contains: filter.name, mode: 'insensitive' } });
    }
    if (filter.venue) {
      conditions.push({ venue: { contains: filter.venue, mode: 'insensitive' } });
    }
    if (filter.category) {
      conditions.push({ category: filter.category });
    }
    if (filter.from) {
      conditions.push({ startTime: { gte: filter.from } });
    }
    if (filter.to) {
      conditions.push({ startTime: { lte: filter.to } });
    }
    if (filter.minPrice !== undefined) {
      conditions.push({ priceCents: { gte: filter.minPrice } });
    }
    if (filter.maxPrice !== undefined) {
      conditions.push({ priceCents: { lte: filter.maxPrice } });
    }

    return prisma.event.findMany({
      where: conditions.length > 0 ? { AND: conditions } : undefined,
      orderBy: { startTime: 'asc' },
    });
  },

  /**
   * Finds an event by its UUID.
   */
  async findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  },

  /**
   * Finds an event by eventCode using case-insensitive comparison.
   */
  async findByEventCodeInsensitive(eventCode: string): Promise<Event | null> {
    return prisma.event.findFirst({
      where: {
        eventCode: {
          equals: eventCode,
          mode: 'insensitive',
        },
      },
    });
  },

  /**
   * Persists a new event record.
   */
  async create(data: CreateEventRecord): Promise<Event> {
    return prisma.event.create({ data });
  },

  /**
   * Updates an existing event record by ID.
   */
  async update(id: string, data: UpdateEventRecord): Promise<Event> {
    return prisma.event.update({ where: { id }, data });
  },

  /**
   * Returns true if the event has any associated bookings (confirmed or cancelled).
   */
  async hasBookings(eventId: string): Promise<boolean> {
    const booking = await prisma.booking.findFirst({
      where: { eventId },
      select: { id: true },
    });
    return booking !== null;
  },

  /**
   * Atomically increments seatsAvailable if the event exists and starts strictly after `currentTime`.
   * Returns null if no matching upcoming row was updated.
   */
  async incrementSeatsIfUpcoming(
    id: string,
    seats: number,
    currentTime: Date,
  ): Promise<Event | null> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.event.updateMany({
        where: {
          id,
          startTime: { gt: currentTime },
        },
        data: {
          seatsAvailable: { increment: seats },
        },
      });

      if (updated.count === 0) {
        return null;
      }

      return tx.event.findUnique({ where: { id } });
    });
  },

  /**
   * Deletes an event record by ID.
   */
  async deleteById(id: string): Promise<void> {
    await prisma.event.delete({ where: { id } });
  },
};
