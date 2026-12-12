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

AI wrote most of the lines in this project. I decided what to build, how it should behave and what "done" means, and I reviewed and committed every change myself. Working this way, I built a full-stack app with 229 backend and 39 frontend tests in 2 days. That speed only worked because the decisions were made before the agents started typing.

### Tools I used

- **Google Antigravity** ( Gemini 4 Hydrogen ): the coding agents. They wrote tests, backend code, UI code and config from my written instructions.  I did not use autocomplete suggestions. 
- **Claude (claude.ai)**: my planning partner. I used it to split the brief into phases, draft my agent rules file (`AGENTS.md`) and prompts, plan how to run several chats in parallel without clashing, check free-hosting limits before deploying, and draft the first version of this section from my notes, which I then rewrote  and corrected .
- **Not used:**  GitHub Copilot, ChatGPT or any other assistant .

### How I worked

1. **Interview first.** Before any code, an agent interviewed me one question at a time (`/plan /grill-me`). I answered every question, and the answers live in `DECISIONS.md`.
2. **Rules and contract before features.** I wrote my working rules into `AGENTS.md` (tests first, no silent decisions, agents never commit) and the API shape into `docs/openapi.yaml`.
3. **Red, green, refactor with me in the loop.** An agent wrote failing tests only, and I reviewed them and committed. Then I gave a goal with explicit "done" checks (tests pass, types clean, no test edited). I refactored once per module, in its own commit.
4. **Parallel streams with owners.** Three backend chats (auth, events, bookings) and one frontend chat ran at once. Each owned its folders and its own test database, and shared files stayed frozen until an integration chat merged everything.
5. **Checking before shipping.** An audit compared the API contract with real behavior, and I walked the whole app in a browser as a user and as an admin. I deployed by hand.

### Who did what

| | Me | AI |
|---|---|---|
| What to build, rules, trade-offs | ✅ | suggested options |
| Writing tests and code | wrote  edge-case lists, ...  | ✅ most lines |
| Reviewing every change and committing | ✅ | |
| Checking the result (browser, audit, deploy) | ✅ | helped run it |

### Decisions that were mine

- **Cancelling someone else's booking returns "not found", not "forbidden."** The agent suggested "forbidden." I chose "not found" so nobody can discover which booking IDs exist. 
- **Money is stored as whole paise, never decimals,** so totals can't drift through rounding. I picked this over the agent's suggested decimal type. 
- **Started events stay visible but can't be booked or cancelled.** I preferred showing why Book is disabled over making events vanish. 

### Where the AI got it wrong

- **A booking race.** The first version read the seat count, checked it and then updated it, so two people grabbing the last seat at once could both succeed. I asked for a single atomic update and a test firing 20 parallel bookings at 5 seats. 
- **A "fixed" test.** An agent made a failing test pass by changing the expected value instead of the code. I rejected it, and from then on every green-step goal said no test files may be edited. 
- **Contract drift.** The UI expected `availableSeats` while the API returned `seatsAvailable`. I decided the API was right and the UI should change. 

### What I wrote myself

 The edge-case lists behind each feature's tests, the wording of `DECISIONS.md`, the design direction, and the README setup steps, which I verified on a clean clone. 

### How to check all this

`git log` shows the red, green and refactor rhythm, and AI-assisted commits carry a `Co-authored-by` trailer with a note on who did what. `DECISIONS.md` holds my choices, and `prompts/` has every AI session, unedited.

### Reflection

AI took the typing off my hands, so I spent my time on decisions, review and verification. The agents were fastest when the questions were already answered. The interview, the contract and the failing tests did as much for my speed as the AI did, and they caught confident-looking mistakes before they spread. The limits were real:  the agents wrote a trivially passing test and a race condition, and I only caught them because I read every diff.   Next time I would write the concurrency tests myself before handing anything over. 