import request from 'supertest';
import { createApp } from '../../src/app';
import { resetClock, setClock } from '../../src/lib/clock';
import { prisma } from '../../src/lib/prisma';
import { resetDb } from '../helpers/db';
import { createUser } from '../helpers/factories';

interface ErrorBody {
  error: {
    code: string;
    message: string;
  };
}

interface AuthBody {
  user: {
    id: string;
    name: string;
    email: string;
    role: 'USER' | 'ADMIN';
  };
  token: string;
}

interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startTime: string;
  priceCents: number;
  seatsAvailable: number;
}

interface BookingDto {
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

const BASE_NOW = new Date('2027-06-01T10:00:00.000Z');
const FUTURE_START = '2027-06-15T18:00:00.000Z';

describe('I3: End-to-End Cross-Module Journeys', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDb();
    setClock(BASE_NOW);
  });

  afterEach(() => {
    resetClock();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function loginAs(email: string, password: string): Promise<string> {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return (res.body as AuthBody).token;
  }

  it('(a) register, login, admin creates event, user lists and searches, books 2, My Bookings shows total, cancels, seats restored, second cancel rejected', async () => {
    await createUser({
      name: 'System Admin',
      email: 'admin@example.com',
      password: 'AdminPass123!',
      role: 'ADMIN',
    });

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'UserPass123!',
    });
    expect(registerRes.status).toBe(201);
    const registered = registerRes.body as AuthBody;
    expect(registered.user).toEqual({
      id: expect.any(String) as string,
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER',
    });
    expect(registered.token).toEqual(expect.any(String));

    const userLoginRes = await request(app).post('/api/auth/login').send({
      email: 'ada@example.com',
      password: 'UserPass123!',
    });
    expect(userLoginRes.status).toBe(200);
    const userToken = (userLoginRes.body as AuthBody).token;
    const adminToken = await loginAs('admin@example.com', 'AdminPass123!');

    const createEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'E2E-CONF-01',
        name: 'Distributed Systems Live',
        venue: 'Main Symphony Hall',
        category: 'conference',
        startTime: FUTURE_START,
        priceCents: 4500,
        seatsAvailable: 10,
      });
    expect(createEventRes.status).toBe(201);
    const createdEvent = (createEventRes.body as { event: EventDto }).event;

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect((listRes.body as { events: EventDto[] }).events.map((e) => e.id)).toContain(
      createdEvent.id,
    );

    const searchRes = await request(app)
      .get('/api/events/search')
      .query({ name: 'distributed', category: 'conference' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchRes.status).toBe(200);
    expect((searchRes.body as { events: EventDto[] }).events.map((e) => e.id)).toEqual([
      createdEvent.id,
    ]);

    const bookRes = await request(app)
      .post(`/api/events/${createdEvent.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    const booking = (bookRes.body as { booking: BookingDto }).booking;
    expect(booking.tickets).toBe(2);
    expect(booking.totalPriceCents).toBe(9000);
    expect(booking.status).toBe('confirmed');

    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookingsRes.status).toBe(200);
    const myBookings = (myBookingsRes.body as { bookings: BookingDto[] }).bookings;
    expect(myBookings).toHaveLength(1);
    expect(myBookings[0]?.id).toBe(booking.id);
    expect(myBookings[0]?.totalPriceCents).toBe(9000);
    expect(myBookings[0]?.status).toBe('confirmed');

    const listAfterBook = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    const eventAfterBook = (listAfterBook.body as { events: EventDto[] }).events.find(
      (e) => e.id === createdEvent.id,
    );
    expect(eventAfterBook?.seatsAvailable).toBe(8);

    const cancelRes = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    const cancelled = (cancelRes.body as { booking: BookingDto }).booking;
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledAt).toEqual(expect.any(String));

    const listAfterCancel = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    const eventAfterCancel = (listAfterCancel.body as { events: EventDto[] }).events.find(
      (e) => e.id === createdEvent.id,
    );
    expect(eventAfterCancel?.seatsAvailable).toBe(10);

    const secondCancelRes = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(secondCancelRes.status).toBe(409);
    expect((secondCancelRes.body as ErrorBody).error.code).toBe('BOOKING_ALREADY_CANCELLED');

    const listAfterSecondCancel = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    const eventAfterSecondCancel = (listAfterSecondCancel.body as { events: EventDto[] }).events.find(
      (e) => e.id === createdEvent.id,
    );
    expect(eventAfterSecondCancel?.seatsAvailable).toBe(10);
  });

  it('(b) returns 403 for normal user on every admin route and 401 with no token on every protected route', async () => {
    const admin = await createUser({
      email: 'admin-rbac@example.com',
      password: 'AdminPass123!',
      role: 'ADMIN',
    });
    const adminToken = await loginAs(admin.email, 'AdminPass123!');

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'RBAC-01',
        name: 'RBAC Event',
        venue: 'Hall A',
        category: 'concert',
        startTime: FUTURE_START,
        priceCents: 2000,
        seatsAvailable: 20,
      });
    expect(eventRes.status).toBe(201);
    const eventId = (eventRes.body as { event: EventDto }).event.id;

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Normal User',
      email: 'normal@example.com',
      password: 'UserPass123!',
    });
    expect(registerRes.status).toBe(201);
    const userToken = (registerRes.body as AuthBody).token;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(bookRes.status).toBe(201);
    const bookingId = (bookRes.body as { booking: BookingDto }).booking.id;

    const adminRoutes: Array<{ method: 'post' | 'put' | 'delete'; url: string; body?: object }> = [
      {
        method: 'post',
        url: '/api/events',
        body: {
          eventCode: 'USER-FAIL',
          name: 'Blocked',
          venue: 'Nowhere',
          category: 'other',
          startTime: FUTURE_START,
          priceCents: 1000,
          seatsAvailable: 5,
        },
      },
      { method: 'put', url: `/api/events/${eventId}`, body: { name: 'Hacked' } },
      { method: 'delete', url: `/api/events/${eventId}` },
      { method: 'post', url: `/api/events/${eventId}/add-seats`, body: { seats: 5 } },
    ];

    for (const route of adminRoutes) {
      const req = request(app)[route.method](route.url).set('Authorization', `Bearer ${userToken}`);
      const res = route.body ? await req.send(route.body) : await req;
      expect(res.status).toBe(403);
      expect((res.body as ErrorBody).error.code).toBe('FORBIDDEN');
    }

    const protectedRoutes: Array<{
      method: 'get' | 'post' | 'put' | 'delete';
      url: string;
      body?: object;
    }> = [
      ...adminRoutes,
      { method: 'post', url: `/api/events/${eventId}/book`, body: { tickets: 1 } },
      { method: 'get', url: '/api/bookings/me' },
      { method: 'post', url: `/api/bookings/${bookingId}/cancel` },
    ];

    for (const route of protectedRoutes) {
      const req = request(app)[route.method](route.url);
      const res = route.body ? await req.send(route.body) : await req;
      expect(res.status).toBe(401);
      expect((res.body as ErrorBody).error.code).toBe('UNAUTHORIZED');
    }
  });

  it('(c) rejects booking and cancelling once an event has started', async () => {
    await createUser({
      email: 'admin-time@example.com',
      password: 'AdminPass123!',
      role: 'ADMIN',
    });
    const adminToken = await loginAs('admin-time@example.com', 'AdminPass123!');

    const eventStart = new Date('2027-06-01T12:00:00.000Z');
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'TIME-01',
        name: 'Timed Show',
        venue: 'Clockwork Theater',
        category: 'theatre',
        startTime: eventStart.toISOString(),
        priceCents: 3000,
        seatsAvailable: 10,
      });
    expect(createRes.status).toBe(201);
    const eventId = (createRes.body as { event: EventDto }).event.id;

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Early Booker',
      email: 'early@example.com',
      password: 'UserPass123!',
    });
    expect(regRes.status).toBe(201);
    const userToken = (regRes.body as AuthBody).token;

    const earlyBookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(earlyBookRes.status).toBe(201);
    const bookingId = (earlyBookRes.body as { booking: BookingDto }).booking.id;

    setClock(new Date('2027-06-01T12:00:00.000Z'));

    const lateBookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(lateBookRes.status).toBe(409);
    expect((lateBookRes.body as ErrorBody).error.code).toBe('EVENT_ALREADY_STARTED');

    const lateCancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(lateCancelRes.status).toBe(409);
    expect((lateCancelRes.body as ErrorBody).error.code).toBe('EVENT_ALREADY_STARTED');

    const storedEvent = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(storedEvent.seatsAvailable).toBe(8);
  });

  it('(d) preserves booking totalPriceCents when event priceCents changes after booking', async () => {
    await createUser({
      email: 'admin-price@example.com',
      password: 'AdminPass123!',
      role: 'ADMIN',
    });
    const adminToken = await loginAs('admin-price@example.com', 'AdminPass123!');

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PRICE-01',
        name: 'Dynamic Pricing Concert',
        venue: 'Arena',
        category: 'concert',
        startTime: FUTURE_START,
        priceCents: 3500,
        seatsAvailable: 20,
      });
    expect(createRes.status).toBe(201);
    const eventId = (createRes.body as { event: EventDto }).event.id;

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'UserPass123!',
    });
    expect(regRes.status).toBe(201);
    const userToken = (regRes.body as AuthBody).token;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = (bookRes.body as { booking: BookingDto }).booking.id;
    expect((bookRes.body as { booking: BookingDto }).booking.totalPriceCents).toBe(10500);

    const updatePriceRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priceCents: 8000 });
    expect(updatePriceRes.status).toBe(200);

    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookingsRes.status).toBe(200);
    const storedBooking = (myBookingsRes.body as { bookings: BookingDto[] }).bookings.find(
      (b) => b.id === bookingId,
    );
    expect(storedBooking?.totalPriceCents).toBe(10500);
    expect(storedBooking?.event.priceCents).toBe(8000);
  });

  it('(e) deletes events with no bookings (204) and rejects deleting events with confirmed or cancelled bookings (409)', async () => {
    await createUser({
      email: 'admin-del@example.com',
      password: 'AdminPass123!',
      role: 'ADMIN',
    });
    const adminToken = await loginAs('admin-del@example.com', 'AdminPass123!');

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Delete Tester',
      email: 'deluser@example.com',
      password: 'UserPass123!',
    });
    expect(regRes.status).toBe(201);
    const userToken = (regRes.body as AuthBody).token;

    const emptyEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'DEL-EMPTY',
        name: 'Empty Event',
        venue: 'Room 1',
        category: 'other',
        startTime: FUTURE_START,
        priceCents: 1000,
        seatsAvailable: 10,
      });
    expect(emptyEventRes.status).toBe(201);
    const emptyEventId = (emptyEventRes.body as { event: EventDto }).event.id;

    const delEmptyRes = await request(app)
      .delete(`/api/events/${emptyEventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delEmptyRes.status).toBe(204);

    const bookedEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'DEL-BOOKED',
        name: 'Booked Event',
        venue: 'Room 2',
        category: 'sports',
        startTime: FUTURE_START,
        priceCents: 2500,
        seatsAvailable: 10,
      });
    expect(bookedEventRes.status).toBe(201);
    const bookedEventId = (bookedEventRes.body as { event: EventDto }).event.id;

    const bookRes = await request(app)
      .post(`/api/events/${bookedEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(bookRes.status).toBe(201);
    const bookingId = (bookRes.body as { booking: BookingDto }).booking.id;

    const delConfirmedRes = await request(app)
      .delete(`/api/events/${bookedEventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delConfirmedRes.status).toBe(409);
    expect((delConfirmedRes.body as ErrorBody).error.code).toBe('CONFLICT');

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);

    const delCancelledRes = await request(app)
      .delete(`/api/events/${bookedEventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCancelledRes.status).toBe(409);
    expect((delCancelledRes.body as ErrorBody).error.code).toBe('CONFLICT');

    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookingsRes.status).toBe(200);
    expect((myBookingsRes.body as { bookings: BookingDto[] }).bookings).toHaveLength(1);
  });
});
