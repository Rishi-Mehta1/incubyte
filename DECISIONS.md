# Architecture & Product Decisions

These are my confirmed decisions for the Event Ticket Booking System, aligned with [docs/assessment.pdf](docs/assessment.pdf) and [AGENTS.md](AGENTS.md).

## 1. Backend Stack, Database, and ORM
- I chose **TypeScript + Express + PostgreSQL + Prisma ORM** (with **Zod** for request validation).
- Express keeps the layered architecture (`routes -> controllers -> services -> repositories`) explicit and lightweight without heavy framework magic, while PostgreSQL + Prisma gives me strong relational constraints, migrations, and transactional locking (`$transaction` / conditional atomic updates) to prevent overselling.

## 2. How Admins Get Created
- I decided that **admin accounts are created via an idempotent CLI/seed script** reading `ADMIN_EMAIL` and `ADMIN_PASSWORD` from environment variables.
- `POST /api/auth/register` always assigns the `USER` role and rejects or ignores any attempt to self-assign `ADMIN`. There is no HTTP endpoint for creating or promoting admins.

## 3. Started Events Visibility
- I decided that **`GET /api/events` returns only upcoming events (`startTime > now`) by default**, matching the spec's "all upcoming events" requirement, while supporting an optional `?includePast=true` query parameter for the Admin view and an optional UI toggle.
- In the UI, the **"Book" button is disabled** whenever an event is sold out (`seatsAvailable === 0`) or has already started (`startTime <= now`).

## 4. Money Type and Currency
- I chose **integer minor units (`INTEGER` in PostgreSQL)** end-to-end across the database and API (`priceCents`, `totalPriceCents`), using **USD cents** (e.g., `2500` represents `$25.00`).
- The frontend accepts decimal dollar inputs from admins (converting cleanly to integer cents before sending) and formats all API cent values as `$XX.XX` for display.

## 5. Timezones
- I chose **UTC everywhere in storage and on the wire**: PostgreSQL stores `TIMESTAMPTZ` in UTC, the API validates/normalizes ISO-8601 datetimes to UTC with Zod, and all responses serialize timestamps as ISO-8601 UTC (`...Z`) strings.
- The React frontend displays event and booking times in the user's browser local timezone and converts local date/time inputs to UTC ISO strings before submitting.

## 6. Search Parameters (`GET /api/events/search`)
- I decided to support the following query parameters, combined with `AND` logic and sorted by `startTime ASC`:
  - `name`: case-insensitive partial match
  - `venue`: case-insensitive partial match
  - `category`: case-insensitive exact match against the allowed categories
  - `from`, `to`: inclusive UTC ISO-8601 datetime bounds on `startTime`
  - `minPrice`, `maxPrice`: inclusive integer minor-unit (cents) bounds on `priceCents`
  - `includePast`: optional boolean defaulting to `false` (upcoming only by default)
- `/api/events/search` will be registered before `/api/events/:id` so Express never treats `"search"` as an `:id`.

## 7. Event Categories
- I chose a **strict lowercase enum** for `category`: `concert | conference | sports | theatre | other`, validated by Zod on create/update/search and presented as filter pills in the UI.

## 8. Auth Flow and JWT Transport
- I decided on **stateless Bearer JWTs** returned in JSON response bodies (`{ user, token }`) and sent via the `Authorization: Bearer <token>` header.
- Both `POST /api/auth/register` (`201`) and `POST /api/auth/login` (`200`) return `{ user, token }` so newly registered users are logged in immediately, avoiding cross-origin cookie issues across split deployments.

## 9. Event Deletion with Existing Bookings
- I decided that **`DELETE /api/events/:id` returns `409 Conflict`** if the event has any associated bookings (confirmed or cancelled), preserving user booking records and financial audit history.

## 10. UI Direction
- I chose an **Editorial Box-Office light theme** (warm neutral canvas, high-contrast ink, ticket-stub event cards with category pills and seat-availability indicators) built with **pure Tailwind CSS + Lucide icons** and **React Router** (`/events`, `/bookings`, `/admin`, `/login`, `/register`).
- Users select ticket counts and review a live calculated total inside a **Booking modal** triggered from each event card.

## 11. Repository & Deploy Layout
- I chose a **single monorepo** containing `backend/`, `frontend/`, `prompts/`, and `docs/`.
- **Local development** uses Docker Compose for PostgreSQL alongside separate backend and frontend dev servers.
- **Production deployment** uses a split layout: the React SPA on **Vercel** and the Express API + managed PostgreSQL on **Render or Railway**, wired via environment variables and CORS.
