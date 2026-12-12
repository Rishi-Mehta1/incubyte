# Box Office — Event Ticket Booking System

**Box Office** lets you browse upcoming concerts, conferences, sports games, and theatre shows, check real-time seat availability, reserve tickets in seconds, and manage your passes in one place.

- **For attendees**: Search and filter upcoming events by name, venue, category, date range, or price; pick your ticket count with a live total; get an instant booking pass; and cancel upcoming bookings whenever plans change (releasing your seats right back to the box office).
- **For admins**: Create, edit, and remove events, add extra seats when capacity opens up, and review past and upcoming schedules from an admin console.

---

## Screenshots

### Upcoming Events Dashboard
![Upcoming Events Dashboard](docs/screenshots/events-dashboard.png)

### Admin Console
![Admin Console](docs/screenshots/admin-console.png)

---

## Tech Stack

- **Frontend (`frontend/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Zod, Lucide Icons, Vitest + React Testing Library + MSW (for tests).
- **Backend (`backend/`)**: Node.js, TypeScript, Express, Prisma ORM, PostgreSQL, Zod, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, rate limiting, Jest + Supertest.
- **API Contract**: [docs/openapi.yaml](docs/openapi.yaml)
- **Architecture Decisions**: [DECISIONS.md](DECISIONS.md)

---

## Running Locally

### Prerequisites

- **Node.js** (v20+ / v22+) and **npm**
- **Docker** (for local PostgreSQL via `docker-compose.yml`)

### 1. Start PostgreSQL

From the repository root:

```bash
docker compose up -d
```

This starts PostgreSQL 16 on `localhost:5433` with database `event_booking`.

### 2. Configure and Start the Backend (`http://localhost:4000`)

```bash
cd backend
cp .env.example .env
npm install
npm run prisma:deploy
npm run seed
npm run dev
```

- `npm run seed` is idempotent: it creates the default admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env` and seeds 12 sample upcoming events across all five categories (`concert`, `conference`, `sports`, `theatre`, `other`).
- Verify the API is ready at `http://localhost:4000/api/health`.

### 3. Configure and Start the Frontend (`http://localhost:5173`)

In a separate terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

- `frontend/.env` uses `VITE_API_URL=http://localhost:4000` (matching `CORS_ORIGIN=http://localhost:5173` in `backend/.env`).
- Open [http://localhost:5173](http://localhost:5173) in your browser.
- Design system specimens are also available at `/design`.

---

## Running Tests & Quality Checks

### Backend Tests

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for the full backend coverage report (22 suites, 229 tests).

```bash
cd backend
npm test              # Runs auth, events, and bookings suites sequentially against isolated test DBs
npm run test:coverage # Runs all 22 suites with coverage
npm run typecheck
npm run lint
npm run build
```

### Frontend Tests

See [frontend/TEST_REPORT.md](frontend/TEST_REPORT.md) for the frontend test summary (9 suites, 39 tests).

```bash
cd frontend
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
```

---

## Deployment Notes

- **Frontend (Vercel)**: `frontend/vercel.json` includes an SPA rewrite (`/(.*) -> /index.html`). Set `VITE_API_URL` in Vercel project environment variables to your deployed backend URL.
- **Backend (Render / Railway)**: Run `npm run build`, `npm run migrate:deploy`, optionally `npm run seed`, and `npm start` with `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` configured.

---

## Project Layout

```text
├── backend/       # Express + Prisma + PostgreSQL API and Jest test suites
├── frontend/      # React + Tailwind SPA and Vitest/RTL test suites
├── docs/          # OpenAPI contract, test reports, assessment spec, screenshots
├── prompts/       # Unedited AI session transcripts (.jsonl)
├── DECISIONS.md   # Confirmed architecture and product decisions
└── docker-compose.yml
```

---

## My AI Usage

