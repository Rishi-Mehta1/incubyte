# Frontend Test Report

Verified test results, static checks, and production build output for the Event Ticket Booking System frontend (`frontend/`).

## Summary

- **Vitest + React Testing Library (`npm test`)**: **9 test files passed, 39 tests passed** (with MSW intercepting all OpenAPI contract calls and business-rule errors in Node/jsdom).
- **Typecheck (`npm run typecheck`)**: `tsc -b --noEmit` passed with 0 errors.
- **Lint (`npm run lint`)**: `eslint .` passed with 0 errors or warnings.
- **Formatting (`npm run format:check`)**: `prettier --check .` passed.
- **Production Build (`npm run build`)**: `tsc -b && vite build` completed cleanly with **0 warnings** (`dist/index.html`, CSS, and JS bundles emitted; MSW excluded from production bundle).

## Test Suites

| Test File                                       | Scope                                                                                        |  Tests | Result     |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------- | -----: | ---------- |
| `src/api/errorMessages.test.ts`                 | OpenAPI/backend error-code mapping & raw JSON redaction                                      |      3 | Passed     |
| `src/api/client.test.ts`                        | Typed OpenAPI client, auth header, `401` callback, `409`/`403`/`404` handling                |      8 | Passed     |
| `src/api/serverWakeState.test.tsx`              | Slow initial request (>3s) wake-up banner & reset                                            |      1 | Passed     |
| `src/auth/AuthContext.test.tsx`                 | `localStorage` persistence, `401` forced logout, `RequireAuth`/`RequireAdmin`/`GuestOnly`    |      4 | Passed     |
| `src/pages/AuthPages.test.tsx`                  | Login & Register validation, password visibility toggle, inline server errors                |      5 | Passed     |
| `src/pages/EventsPage.test.tsx`                 | Ticket stubs, URL-synced filters, dollar/UTC conversions, loading/empty/error states         |      5 | Passed     |
| `src/components/tickets/BookingDialog.test.tsx` | Disabled `Book` tooltips, capped stepper, live total, booking pass confirmation              |      4 | Passed     |
| `src/pages/MyBookingsPage.test.tsx`             | Pass wallet, status tabs, `Cancel Booking` rules, `VOID` stamp, seat restoration             |      5 | Passed     |
| `src/pages/AdminPage.test.tsx`                  | Admin CRUD, inline duplicate-code `409`, add seats, started-event guards, `409` delete block |      4 | Passed     |
| **Total**                                       | **All frontend unit & integration suites**                                                   | **39** | **Passed** |

## Commands

Run from `frontend/`:

```bash
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
```
