import { Prisma, type Event } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { now } from '../lib/clock';
import { eventsRepository } from '../repositories/events.repository';
import type {
  AddSeatsInput,
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from '../schemas/events.schema';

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

function isForeignKeyConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003';
}

function isRecordNotFoundError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

export const eventsService = {
  /**
   * Lists upcoming events (or all events if includePast=true) ordered by startTime ascending.
   */
  async listEvents(query: ListEventsQuery): Promise<EventDto[]> {
    const events = await eventsRepository.findMany({
      after: query.includePast ? undefined : now(),
    });
    return events.map(toEventDto);
  },

  /**
   * Searches events using AND-combined filters, excluding started events unless includePast=true.
   */
  async searchEvents(query: SearchEventsQuery): Promise<EventDto[]> {
    const events = await eventsRepository.search({
      after: query.includePast ? undefined : now(),
      name: query.name,
      venue: query.venue,
      category: query.category,
      from: query.from,
      to: query.to,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
    });
    return events.map(toEventDto);
  },

  /**
   * Retrieves a single event by UUID or throws 404 NOT_FOUND.
   */
  async getEventById(id: string): Promise<EventDto> {
    const event = await eventsRepository.findById(id);
    if (!event) {
      throw new AppError(404, 'NOT_FOUND', 'Event not found');
    }
    return toEventDto(event);
  },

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

  /**
   * Updates an existing event after validating existence, future startTime, and eventCode uniqueness.
   */
  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const existing = await eventsRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Event not found');
    }

    if (input.startTime !== undefined && input.startTime.getTime() <= now().getTime()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'startTime must be in the future');
    }

    if (input.eventCode !== undefined) {
      const conflict = await eventsRepository.findByEventCodeInsensitive(input.eventCode);
      if (conflict && conflict.id !== id) {
        throw new AppError(409, 'CONFLICT', `Event code '${input.eventCode}' already exists`);
      }
    }

    try {
      const updated = await eventsRepository.update(id, input);
      return toEventDto(updated);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new AppError(409, 'CONFLICT', `Event code '${input.eventCode ?? ''}' already exists`);
      }
      if (isRecordNotFoundError(err)) {
        throw new AppError(404, 'NOT_FOUND', 'Event not found');
      }
      throw err;
    }
  },

  /**
   * Atomically adds seats to an upcoming event; rejects missing or already-started events.
   */
  async addSeats(id: string, input: AddSeatsInput): Promise<EventDto> {
    const updated = await eventsRepository.incrementSeatsIfUpcoming(id, input.seats, now());
    if (!updated) {
      const existing = await eventsRepository.findById(id);
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Event not found');
      }
      throw new AppError(409, 'CONFLICT', 'Cannot add seats to an event that has already started');
    }

    return toEventDto(updated);
  },

  /**
   * Deletes an event if it exists and has no associated bookings (confirmed or cancelled).
   */
  async deleteEvent(id: string): Promise<void> {
    const existing = await eventsRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Event not found');
    }

    const hasBookings = await eventsRepository.hasBookings(id);
    if (hasBookings) {
      throw new AppError(409, 'CONFLICT', 'Cannot delete an event with existing bookings');
    }

    try {
      await eventsRepository.deleteById(id);
    } catch (err) {
      if (isForeignKeyConstraintError(err)) {
        throw new AppError(409, 'CONFLICT', 'Cannot delete an event with existing bookings');
      }
      if (isRecordNotFoundError(err)) {
        throw new AppError(404, 'NOT_FOUND', 'Event not found');
      }
      throw err;
    }
  },
};
