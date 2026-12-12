import type { Booking, Event, EventCategory, User } from '../types/domain';

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface CreateEventRequest {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startTime: string;
  priceCents: number;
  seatsAvailable: number;
}

export type UpdateEventRequest = Partial<CreateEventRequest>;

export interface EventResponse {
  event: Event;
}

export interface EventListResponse {
  events: Event[];
}

export interface ListEventsQuery {
  includePast?: boolean;
}

export interface SearchEventsQuery {
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

export interface BookTicketsRequest {
  tickets: number;
}

export interface AddSeatsRequest {
  seats: number;
}

export interface BookingResponse {
  booking: Booking;
}

export interface BookingListResponse {
  bookings: Booking[];
}

export interface HealthResponse {
  status: 'ok';
  database: 'connected';
}
