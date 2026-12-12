import type { Event, EventCategory } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface CreateEventRecord {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startTime: Date;
  priceCents: number;
  seatsAvailable: number;
}

export const eventsRepository = {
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
};
