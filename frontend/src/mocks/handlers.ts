import { http, HttpResponse } from 'msw';
import type { Booking, Event, EventCategory, User } from '../types/domain';
import { makeMockToken, mockDb, type MockUserRecord } from './data';

const VALID_CATEGORIES: EventCategory[] = ['concert', 'conference', 'sports', 'theatre', 'other'];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorJson(status: number, code: string, message: string) {
  return HttpResponse.json({ error: { code, message } }, { status });
}

function toPublicUser(record: MockUserRecord): User {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
  };
}

function toBookingWithEvent(booking: Booking): Booking {
  const event = mockDb.events.find((ev) => ev.id === booking.eventId);
  if (!event) return { ...booking };
  return {
    ...booking,
    event: {
      id: event.id,
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      startTime: event.startTime,
      priceCents: event.priceCents,
    },
  };
}

function authenticateRequest(request: Request): MockUserRecord | Response {
  const header = request.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    return errorJson(401, 'UNAUTHORIZED', 'Missing or invalid authorization token.');
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token.startsWith('mock-jwt.')) {
    return errorJson(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.');
  }
  const userId = token.slice('mock-jwt.'.length);
  const user = mockDb.users.find((u) => u.id === userId);
  if (!user) {
    return errorJson(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.');
  }
  return user;
}

function requireAdmin(request: Request): MockUserRecord | Response {
  const auth = authenticateRequest(request);
  if (auth instanceof Response) return auth;
  if (auth.role !== 'ADMIN') {
    return errorJson(403, 'FORBIDDEN', 'Admin permissions are required for this action.');
  }
  return auth;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim() === '') return false;
  return !Number.isNaN(Date.parse(value));
}

function validateAllowedKeys(body: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(body).every((key) => allowed.includes(key));
}

function isValidEventCategory(value: unknown): value is EventCategory {
  return typeof value === 'string' && VALID_CATEGORIES.includes(value as EventCategory);
}

export const handlers = [
  http.get('*/api/health', () => {
    return HttpResponse.json({ status: 'ok', database: 'connected' });
  }),

  http.post('*/api/auth/register', async ({ request }) => {
    const body = await readJsonBody(request);
    if (!body || !validateAllowedKeys(body, ['name', 'email', 'password'])) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid registration payload.');
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (name.length < 1 || name.length > 120) {
      return errorJson(400, 'VALIDATION_ERROR', 'Name must be between 1 and 120 characters.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return errorJson(400, 'VALIDATION_ERROR', 'A valid email address is required.');
    }
    if (password.length < 8 || password.length > 128) {
      return errorJson(400, 'VALIDATION_ERROR', 'Password must be between 8 and 128 characters.');
    }

    if (mockDb.users.some((u) => u.email.toLowerCase() === email)) {
      return errorJson(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
    }

    const newUser: MockUserRecord = {
      id: crypto.randomUUID(),
      name,
      email,
      password,
      role: 'USER',
    };
    mockDb.users.push(newUser);

    return HttpResponse.json(
      { user: toPublicUser(newUser), token: makeMockToken(newUser.id) },
      { status: 201 },
    );
  }),

  http.post('*/api/auth/login', async ({ request }) => {
    const body = await readJsonBody(request);
    if (!body || !validateAllowedKeys(body, ['email', 'password'])) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid login payload.');
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length === 0) {
      return errorJson(400, 'VALIDATION_ERROR', 'Email and password are required.');
    }

    const user = mockDb.users.find(
      (u) => u.email.toLowerCase() === email && u.password === password,
    );
    if (!user) {
      return errorJson(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    return HttpResponse.json({ user: toPublicUser(user), token: makeMockToken(user.id) });
  }),

  http.get('*/api/events', ({ request }) => {
    const url = new URL(request.url);
    const includePastRaw = url.searchParams.get('includePast');
    if (includePastRaw !== null && includePastRaw !== 'true' && includePastRaw !== 'false') {
      return errorJson(400, 'VALIDATION_ERROR', 'includePast must be true or false.');
    }
    const includePast = includePastRaw === 'true';
    const nowMs = Date.now();

    const events = mockDb.events
      .filter((ev) => includePast || Date.parse(ev.startTime) > nowMs)
      .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));

    return HttpResponse.json({ events });
  }),

  http.get('*/api/events/search', ({ request }) => {
    const url = new URL(request.url);
    const name = url.searchParams.get('name')?.trim().toLowerCase();
    const venue = url.searchParams.get('venue')?.trim().toLowerCase();
    const categoryRaw = url.searchParams.get('category')?.trim().toLowerCase();
    const fromRaw = url.searchParams.get('from');
    const toRaw = url.searchParams.get('to');
    const minPriceRaw = url.searchParams.get('minPrice');
    const maxPriceRaw = url.searchParams.get('maxPrice');
    const includePastRaw = url.searchParams.get('includePast');

    if (categoryRaw && !isValidEventCategory(categoryRaw)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid event category.');
    }
    if (fromRaw && !isValidIsoDate(fromRaw)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid from date.');
    }
    if (toRaw && !isValidIsoDate(toRaw)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid to date.');
    }
    if (includePastRaw !== null && includePastRaw !== 'true' && includePastRaw !== 'false') {
      return errorJson(400, 'VALIDATION_ERROR', 'includePast must be true or false.');
    }

    const minPrice = minPriceRaw !== null ? Number(minPriceRaw) : undefined;
    const maxPrice = maxPriceRaw !== null ? Number(maxPriceRaw) : undefined;
    if (
      (minPrice !== undefined && (!Number.isInteger(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined && (!Number.isInteger(maxPrice) || maxPrice < 0))
    ) {
      return errorJson(400, 'VALIDATION_ERROR', 'Price bounds must be non-negative integers.');
    }

    const includePast = includePastRaw === 'true';
    const nowMs = Date.now();
    const fromMs = fromRaw ? Date.parse(fromRaw) : undefined;
    const toMs = toRaw ? Date.parse(toRaw) : undefined;

    const events = mockDb.events
      .filter((ev) => {
        const startMs = Date.parse(ev.startTime);
        if (!includePast && startMs <= nowMs) return false;
        if (name && !ev.name.toLowerCase().includes(name)) return false;
        if (venue && !ev.venue.toLowerCase().includes(venue)) return false;
        if (categoryRaw && ev.category !== categoryRaw) return false;
        if (fromMs !== undefined && startMs < fromMs) return false;
        if (toMs !== undefined && startMs > toMs) return false;
        if (minPrice !== undefined && ev.priceCents < minPrice) return false;
        if (maxPrice !== undefined && ev.priceCents > maxPrice) return false;
        return true;
      })
      .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));

    return HttpResponse.json({ events });
  }),

  http.get('*/api/events/:id', ({ params }) => {
    const id = String(params.id);
    if (!UUID_REGEX.test(id)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid event ID format.');
    }
    const event = mockDb.events.find((ev) => ev.id === id);
    if (!event) {
      return errorJson(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }
    return HttpResponse.json({ event });
  }),

  http.post('*/api/events', async ({ request }) => {
    const admin = requireAdmin(request);
    if (admin instanceof Response) return admin;

    const body = await readJsonBody(request);
    const allowed = [
      'eventCode',
      'name',
      'venue',
      'category',
      'startTime',
      'priceCents',
      'seatsAvailable',
    ];
    if (!body || !validateAllowedKeys(body, allowed)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid create event payload.');
    }

    const eventCode = typeof body.eventCode === 'string' ? body.eventCode.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const venue = typeof body.venue === 'string' ? body.venue.trim() : '';
    const category = body.category;
    const startTime = body.startTime;
    const priceCents = body.priceCents;
    const seatsAvailable = body.seatsAvailable;

    if (
      eventCode.length < 1 ||
      eventCode.length > 64 ||
      name.length < 1 ||
      name.length > 200 ||
      venue.length < 1 ||
      venue.length > 200 ||
      !isValidEventCategory(category) ||
      !isValidIsoDate(startTime) ||
      typeof priceCents !== 'number' ||
      !Number.isInteger(priceCents) ||
      priceCents < 0 ||
      typeof seatsAvailable !== 'number' ||
      !Number.isInteger(seatsAvailable) ||
      seatsAvailable < 0
    ) {
      return errorJson(400, 'VALIDATION_ERROR', 'Please check all event fields and try again.');
    }

    if (mockDb.events.some((ev) => ev.eventCode.toLowerCase() === eventCode.toLowerCase())) {
      return errorJson(
        409,
        'DUPLICATE_EVENT_CODE',
        `An event with code "${eventCode}" already exists.`,
      );
    }

    const nowIso = new Date().toISOString();
    const created: Event = {
      id: crypto.randomUUID(),
      eventCode,
      name,
      venue,
      category,
      startTime: new Date(startTime).toISOString(),
      priceCents,
      seatsAvailable,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mockDb.events.push(created);

    return HttpResponse.json({ event: created }, { status: 201 });
  }),

  http.put('*/api/events/:id', async ({ request, params }) => {
    const admin = requireAdmin(request);
    if (admin instanceof Response) return admin;

    const id = String(params.id);
    if (!UUID_REGEX.test(id)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid event ID format.');
    }

    const existingIndex = mockDb.events.findIndex((ev) => ev.id === id);
    if (existingIndex === -1) {
      return errorJson(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }

    const body = await readJsonBody(request);
    const allowed = [
      'eventCode',
      'name',
      'venue',
      'category',
      'startTime',
      'priceCents',
      'seatsAvailable',
    ];
    if (!body || Object.keys(body).length === 0 || !validateAllowedKeys(body, allowed)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid update event payload.');
    }

    const existing = mockDb.events[existingIndex]!;
    const nextEventCode =
      body.eventCode !== undefined
        ? typeof body.eventCode === 'string'
          ? body.eventCode.trim()
          : ''
        : existing.eventCode;
    const nextName =
      body.name !== undefined
        ? typeof body.name === 'string'
          ? body.name.trim()
          : ''
        : existing.name;
    const nextVenue =
      body.venue !== undefined
        ? typeof body.venue === 'string'
          ? body.venue.trim()
          : ''
        : existing.venue;
    const nextCategory = body.category !== undefined ? body.category : existing.category;
    const nextStartTime = body.startTime !== undefined ? body.startTime : existing.startTime;
    const nextPriceCents = body.priceCents !== undefined ? body.priceCents : existing.priceCents;
    const nextSeats =
      body.seatsAvailable !== undefined ? body.seatsAvailable : existing.seatsAvailable;

    if (
      nextEventCode.length < 1 ||
      nextEventCode.length > 64 ||
      nextName.length < 1 ||
      nextName.length > 200 ||
      nextVenue.length < 1 ||
      nextVenue.length > 200 ||
      !isValidEventCategory(nextCategory) ||
      !isValidIsoDate(nextStartTime) ||
      typeof nextPriceCents !== 'number' ||
      !Number.isInteger(nextPriceCents) ||
      nextPriceCents < 0 ||
      typeof nextSeats !== 'number' ||
      !Number.isInteger(nextSeats) ||
      nextSeats < 0
    ) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid updated event fields.');
    }

    if (
      mockDb.events.some(
        (ev) => ev.id !== id && ev.eventCode.toLowerCase() === nextEventCode.toLowerCase(),
      )
    ) {
      return errorJson(
        409,
        'DUPLICATE_EVENT_CODE',
        `An event with code "${nextEventCode}" already exists.`,
      );
    }

    const updated: Event = {
      ...existing,
      eventCode: nextEventCode,
      name: nextName,
      venue: nextVenue,
      category: nextCategory,
      startTime: new Date(nextStartTime).toISOString(),
      priceCents: nextPriceCents,
      seatsAvailable: nextSeats,
      updatedAt: new Date().toISOString(),
    };
    mockDb.events[existingIndex] = updated;

    return HttpResponse.json({ event: updated });
  }),

  http.delete('*/api/events/:id', ({ request, params }) => {
    const admin = requireAdmin(request);
    if (admin instanceof Response) return admin;

    const id = String(params.id);
    if (!UUID_REGEX.test(id)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid event ID format.');
    }

    const existingIndex = mockDb.events.findIndex((ev) => ev.id === id);
    if (existingIndex === -1) {
      return errorJson(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }

    if (mockDb.bookings.some((b) => b.eventId === id)) {
      return errorJson(
        409,
        'EVENT_HAS_BOOKINGS',
        'Cannot delete an event that has existing bookings.',
      );
    }

    mockDb.events.splice(existingIndex, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('*/api/events/:id/book', async ({ request, params }) => {
    const user = authenticateRequest(request);
    if (user instanceof Response) return user;

    const id = String(params.id);
    if (!UUID_REGEX.test(id)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid event ID format.');
    }

    const body = await readJsonBody(request);
    if (
      !body ||
      !validateAllowedKeys(body, ['tickets']) ||
      typeof body.tickets !== 'number' ||
      !Number.isInteger(body.tickets) ||
      body.tickets < 1
    ) {
      return errorJson(400, 'VALIDATION_ERROR', 'Tickets must be an integer of at least 1.');
    }

    const event = mockDb.events.find((ev) => ev.id === id);
    if (!event) {
      return errorJson(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }

    if (Date.parse(event.startTime) <= Date.now()) {
      return errorJson(
        409,
        'EVENT_ALREADY_STARTED',
        'Cannot book tickets for an event that has already started.',
      );
    }

    if (event.seatsAvailable < body.tickets) {
      return errorJson(
        409,
        'INSUFFICIENT_SEATS',
        event.seatsAvailable === 0
          ? 'This event is sold out.'
          : `Only ${event.seatsAvailable} seats remaining.`,
      );
    }

    event.seatsAvailable -= body.tickets;
    event.updatedAt = new Date().toISOString();

    const booking: Booking = {
      id: crypto.randomUUID(),
      userId: user.id,
      eventId: event.id,
      tickets: body.tickets,
      totalPriceCents: event.priceCents * body.tickets,
      status: 'confirmed',
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
    };
    mockDb.bookings.push(booking);

    return HttpResponse.json({ booking: toBookingWithEvent(booking) }, { status: 201 });
  }),

  http.post('*/api/events/:id/add-seats', async ({ request, params }) => {
    const admin = requireAdmin(request);
    if (admin instanceof Response) return admin;

    const id = String(params.id);
    if (!UUID_REGEX.test(id)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid event ID format.');
    }

    const body = await readJsonBody(request);
    if (
      !body ||
      !validateAllowedKeys(body, ['seats']) ||
      typeof body.seats !== 'number' ||
      !Number.isInteger(body.seats) ||
      body.seats < 1
    ) {
      return errorJson(400, 'VALIDATION_ERROR', 'Seats must be an integer of at least 1.');
    }

    const event = mockDb.events.find((ev) => ev.id === id);
    if (!event) {
      return errorJson(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }

    if (Date.parse(event.startTime) <= Date.now()) {
      return errorJson(409, 'CONFLICT', 'Cannot add seats to an event that has already started.');
    }

    event.seatsAvailable += body.seats;
    event.updatedAt = new Date().toISOString();

    return HttpResponse.json({ event });
  }),

  http.get('*/api/bookings/me', ({ request }) => {
    const user = authenticateRequest(request);
    if (user instanceof Response) return user;

    const bookings = mockDb.bookings
      .filter((b) => b.userId === user.id)
      .sort((a, b) => Date.parse(b.bookedAt) - Date.parse(a.bookedAt))
      .map(toBookingWithEvent);

    return HttpResponse.json({ bookings });
  }),

  http.post('*/api/bookings/:id/cancel', ({ request, params }) => {
    const user = authenticateRequest(request);
    if (user instanceof Response) return user;

    const id = String(params.id);
    if (!UUID_REGEX.test(id)) {
      return errorJson(400, 'VALIDATION_ERROR', 'Invalid booking ID format.');
    }

    const booking = mockDb.bookings.find((b) => b.id === id);
    if (!booking) {
      return errorJson(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
    }

    if (booking.userId !== user.id) {
      return errorJson(403, 'FORBIDDEN', 'You can only cancel your own bookings.');
    }

    if (booking.status === 'cancelled') {
      return errorJson(409, 'BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled.');
    }

    const event = mockDb.events.find((ev) => ev.id === booking.eventId);
    if (event && Date.parse(event.startTime) <= Date.now()) {
      return errorJson(
        409,
        'EVENT_ALREADY_STARTED',
        'Cannot cancel a booking after the event has started.',
      );
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date().toISOString();
    if (event) {
      event.seatsAvailable += booking.tickets;
      event.updatedAt = booking.cancelledAt;
    }

    return HttpResponse.json({ booking: toBookingWithEvent(booking) });
  }),
];
