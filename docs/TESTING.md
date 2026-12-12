# Backend Testing & Foundation Guide

This document defines the shared test infrastructure, database isolation, helpers, and foundation primitives available to all backend modules (`auth`, `events`, `bookings`).

## Scoped Test Databases & Scripts

Each backend module runs its Jest suites sequentially (`--runInBand`) against its own dedicated PostgreSQL database so parallel chats never interfere with each other's data.

| Scope | npm Script | Test Path Pattern | Database Name |
| --- | --- | --- | --- |
| Auth & Foundation | `npm run test:auth` | `tests/auth`, `tests/foundation` | `etb_test_auth` |
| Events | `npm run test:events` | `tests/events` | `etb_test_events` |
| Bookings | `npm run test:bookings` | `tests/bookings` | `etb_test_bookings` |
| All Scopes (Sequential) | `npm test` | Runs `test:auth`, `test:events`, `test:bookings` sequentially (`--runInBand`) | `etb_test_*` |
| Full Coverage | `npm run test:coverage` | All `tests/**/*.test.ts` (`--runInBand --coverage`, `src/**/*.ts`) | `DATABASE_URL` from `.env.test` |

### Automatic Database Creation & Guardrails

- `tests/runScope.ts` validates `DATABASE_URL` via `assertTestDatabaseUrl()` before spawning Jest and refuses to run if the database name lacks `"test"`.
- `tests/globalSetup.ts` runs once before Jest starts:
  - Validates `DATABASE_URL` via `assertTestDatabaseUrl()` and **refuses to run** if the database name does not contain `"test"`.
  - Connects to the `postgres` maintenance database and creates the target database (`etb_test_auth`, `etb_test_events`, or `etb_test_bookings`) if missing.
  - Runs `npx prisma migrate deploy` against the target database.
- `tests/setup.ts` loads `backend/.env.test` (without overriding an already-set `DATABASE_URL`) and re-checks `assertTestDatabaseUrl()`.

## Test Helpers

### `tests/helpers/db.ts`

```ts
export function assertTestDatabaseUrl(databaseUrl?: string): string;
export async function resetDb(): Promise<void>;
```

- `assertTestDatabaseUrl(databaseUrl)`: extracts the database name and throws unless it contains `"test"`.
- `resetDb()`: truncates `"bookings"`, `"events"`, and `"users"` with `RESTART IDENTITY CASCADE`. Call in `beforeEach` for integration tests.

### `tests/helpers/factories.ts`

```ts
export interface CreateUserOverrides {
  name?: string;
  email?: string;
  password?: string;
  role?: Role | 'user' | 'admin';
}

export interface CreateEventOverrides {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startTime?: Date;
  priceCents?: number;
  seatsAvailable?: number;
}

export async function createUser(overrides?: CreateUserOverrides): Promise<User>;
export async function createEvent(overrides?: CreateEventOverrides): Promise<Event>;
export function authHeaderFor(user: Pick<User, 'id' | 'role'>): { Authorization: string };
```

- `createUser({ role })`: creates a persisted `User` (defaults to `role: 'USER'`, unique email, hashed password `'StrongPass123!'`).
- `createEvent(overrides)`: creates a persisted `Event` (defaults to upcoming `startTime` 24h after `now()`, `category: 'concert'`, `priceCents: 2500`, `seatsAvailable: 50`, unique `eventCode`).
- `authHeaderFor(user)`: returns `{ Authorization: 'Bearer <jwt>' }` signed with `sub: user.id` and `role: user.role`.

## Shared Foundation Primitives

### Injectable Clock (`src/lib/clock.ts`)

```ts
export function now(): Date;
export function setClock(provider: Date | (() => Date)): void;
export function resetClock(): void;
```

- Always use `now()` instead of `new Date()` in services (e.g., filtering upcoming events or rejecting bookings/cancellations for started events) so tests can freeze or advance time via `setClock(...)` and restore via `resetClock()`.

### Auth Middleware (`src/middleware/authenticate.ts`, `src/middleware/requireRole.ts`)

```ts
export const authenticate: RequestHandler;
export function requireRole(...allowedRoles: Array<Role | 'user' | 'admin'>): RequestHandler;
```

- `authenticate`: verifies `Authorization: Bearer <token>`, sets `req.user = { id, role }`, or passes `401 UNAUTHORIZED` to `errorHandler`.
- `requireRole('ADMIN')` (or `'admin'`): returns `401 UNAUTHORIZED` if `req.user` is missing, `403 FORBIDDEN` if the user's role is not allowed.

### Mounted Stub Routers (`src/routes/index.ts`)

- `eventsRouter` (`src/routes/events.ts`) is mounted once at `/api/events` (`POST /`, `GET /`, `GET /search`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `POST /:id/add-seats`).
- `bookingsRouter` (`src/routes/bookings.ts`) is mounted once at `/api` (`POST /events/:id/book`, `GET /bookings/me`, `POST /bookings/:id/cancel`).
