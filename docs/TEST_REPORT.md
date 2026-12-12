# Backend Test Report

Verified test results, per-scope counts, coverage output, and execution commands for the Event Ticket Booking System backend (`backend/`).

## Summary

- **Root sequential suite (`npm test`)**: **20 suites passed, 222 tests passed** across the three isolated module databases (`etb_test_auth`, `etb_test_events`, `etb_test_bookings`).
- **Full coverage suite (`npm run test:coverage`)**: **22 suites passed, 229 tests passed** (includes `tests/e2e/e2e.test.ts` and `tests/health.test.ts` in addition to the three module scopes).
- **Static checks & build**: `npm run typecheck`, `npm run lint`, and `npm run build` all passed with exit code `0`.

## Test Counts by Scope

| Scope / Command | Test Paths | Target Database | Suites | Tests | Result |
| --- | --- | --- | ---: | ---: | --- |
| `npm run test:auth` | `tests/auth`, `tests/foundation` | `etb_test_auth` | 9 | 73 | Passed (8.729 s) |
| `npm run test:events` | `tests/events` | `etb_test_events` | 7 | 113 | Passed (16.563 s) |
| `npm run test:bookings` | `tests/bookings` | `etb_test_bookings` | 4 | 36 | Passed (7.486 s) |
| **Root `npm test` (sequential)** | All 3 scopes sequentially (`--runInBand`) | `etb_test_*` | **20** | **222** | **Passed** |
| **Full `npm run test:coverage`** | All `tests/**/*.test.ts` (adds `tests/e2e` [1 suite, 5 tests] & `tests/health.test.ts` [1 suite, 2 tests]) | `event_booking_test` (from `.env.test`) | **22** | **229** | **Passed (31.06 s)** |

## How to Run

All commands below are executed from `backend/` (`cd backend`). Every test runner (`tests/runScope.ts`, `tests/globalSetup.ts`, `tests/setup.ts`, `tests/helpers/db.ts`) refuses to run against any database whose name lacks `"test"`.

```bash
# Run the three isolated scopes sequentially with --runInBand
npm test

# Run individual module scopes against dedicated test databases
npm run test:auth
npm run test:events
npm run test:bookings

# Run all 22 suites sequentially with code coverage across src/**/*.ts
npm run test:coverage

# Typecheck, lint, and compile production build
npm run typecheck
npm run lint
npm run build

# Production database migrations and idempotent seeding
npm run migrate:deploy
npm run seed
```

## Real Coverage Output (`npm run test:coverage`)

```text
------------------------|---------|----------|---------|---------|-------------------------------
File                    | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s             
------------------------|---------|----------|---------|---------|-------------------------------
All files               |   93.16 |    74.67 |   93.39 |   93.07 |                               
 src                    |     100 |    91.66 |     100 |     100 |                               
  app.ts                |     100 |    91.66 |     100 |     100 | 46                            
 src/config             |      90 |       50 |     100 |      90 |                               
  env.ts                |      90 |       50 |     100 |      90 | 5                             
 src/controllers        |   97.43 |        0 |     100 |   97.43 |                               
  auth.controller.ts    |     100 |      100 |     100 |     100 |                               
  bookingsController.ts |      92 |        0 |     100 |      92 | 8,23                          
  events.controller.ts  |     100 |      100 |     100 |     100 |                               
 src/errors             |     100 |      100 |     100 |     100 |                               
  AppError.ts           |     100 |      100 |     100 |     100 |                               
 src/lib                |   85.24 |    66.66 |   82.35 |   84.74 |                               
  clock.ts              |     100 |      100 |     100 |     100 |                               
  jwt.ts                |   84.21 |       80 |     100 |   84.21 | 37,42,51                      
  password.ts           |     100 |       50 |     100 |     100 | 4                             
  prisma.ts             |     100 |       40 |     100 |     100 | 6-8                           
  shutdown.ts           |      70 |    33.33 |    62.5 |      70 | 12,19,27-29,36                
 src/middleware         |   92.75 |    74.07 |     100 |    92.3 |                               
  authenticate.ts       |     100 |      100 |     100 |     100 |                               
  errorHandler.ts       |      84 |    66.66 |     100 |   83.33 | 56-63,68                      
  notFoundHandler.ts    |     100 |      100 |     100 |     100 |                               
  requestLogger.ts      |   91.66 |       50 |     100 |   91.66 | 8                             
  requireRole.ts        |     100 |      100 |     100 |     100 |                               
 src/repositories       |     100 |    95.23 |     100 |     100 |                               
  auth.repository.ts    |     100 |      100 |     100 |     100 |                               
  bookingsRepository.ts |     100 |      100 |     100 |     100 |                               
  events.repository.ts  |     100 |     92.3 |     100 |     100 | 78                            
 src/routes             |     100 |      100 |     100 |     100 |                               
  auth.ts               |     100 |      100 |     100 |     100 |                               
  bookings.ts           |     100 |      100 |     100 |     100 |                               
  events.ts             |     100 |      100 |     100 |     100 |                               
  index.ts              |     100 |      100 |     100 |     100 |                               
 src/schemas            |     100 |    93.75 |     100 |     100 |                               
  auth.schema.ts        |     100 |      100 |     100 |     100 |                               
  bookingsSchemas.ts    |     100 |      100 |     100 |     100 |                               
  events.schema.ts      |     100 |    93.75 |     100 |     100 | 90                            
 src/services           |   85.81 |     62.5 |   83.33 |   85.71 |                               
  adminSeed.service.ts  |     100 |    83.33 |     100 |     100 | 29                            
  auth.service.ts       |   85.71 |       50 |      75 |   85.71 | 30,55-58                      
  bookingsService.ts    |     100 |      100 |     100 |     100 |                               
  events.service.ts     |   75.38 |    59.37 |   72.72 |   75.38 | 42-50,109-112,140-146,183-189 
  seed.service.ts       |     100 |       50 |     100 |     100 | 159                           
------------------------|---------|----------|---------|---------|-------------------------------
Test Suites: 22 passed, 22 total
Tests:       229 passed, 229 total
Snapshots:   0 total
Time:        31.06 s, estimated 35 s
Ran all test suites.
```

> Note: `src/server.ts`, `src/scripts/seedAdmin.ts`, and `src/scripts/seed.ts` are CLI/process entrypoints and are not imported by Jest test suites; their underlying logic (`createApp`, `createShutdownHandler`, `seedAdminFromEnv`, `seedDatabase`) is unit/integration tested directly.
