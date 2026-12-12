import { Prisma, type Event } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { now } from '../lib/clock';
import { eventsRepository } from '../repositories/events.repository';
import type { CreateEventInput } from '../schemas/events.schema';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: Event['category'];
  startTime: string;
  priceCents: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

function toEventDto(event: Event): EventDto {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startTime: event.startTime.toISOString(),
    priceCents: event.priceCents,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

export const eventsService = {
  /**
   * Validates business rules (future startTime, unique eventCode) and creates a new event.
   */
  async createEvent(input: CreateEventInput): Promise<EventDto> {
    if (input.startTime.getTime() <= now().getTime()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'startTime must be in the future');
    }

    const existing = await eventsRepository.findByEventCodeInsensitive(input.eventCode);
    if (existing) {
      throw new AppError(409, 'CONFLICT', `Event code '${input.eventCode}' already exists`);
    }

    try {
      const created = await eventsRepository.create(input);
      return toEventDto(created);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new AppError(409, 'CONFLICT', `Event code '${input.eventCode}' already exists`);
      }
      throw err;
    }
  },
};
