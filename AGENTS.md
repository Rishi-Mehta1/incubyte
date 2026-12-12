# Event Ticket Booking System: agent rules
Source of truth: /docs/assessment.pdf. Stack and choices: /DECISIONS.md.

WORKFLOW
1. Backend is strict TDD, one feature at a time. Red: write failing tests only, run them, show the output, stop. Green: only when I say so, write the minimum code to pass. Refactor: only when I say so. Never edit a test to make it pass.
2. Never commit, push, reset or rebase. I make every commit. After each step, suggest a commit message and say whether it is red, green or refactor.
3. Don't make product or architecture decisions silently. Offer 2-3 options with a recommendation and wait. I log confirmed decisions in DECISIONS.md in my own words.
4. If the spec is ambiguous, flag it. Don't guess.

STANDARDS
Layered (routes, controllers, services, repositories), SOLID, small functions, comments that explain why. zod validation, consistent error shape {error:{code,message}}, money as integer minor units, times in UTC. Atomic booking and cancelling (no overselling under concurrent requests). Admin role can't be self-assigned at register. Register /events/search before /events/:id. Every spec business rule gets its own tests.

README: plain, friendly language, what the app does for a user first. Leave the "My AI Usage" section empty for me to write.
PARALLEL WORK RULES (several chats edit this working tree at the same time)
- Each chat owns specific folders, stated in its first message. Edit only those. Never touch a file you don't own, even to fix lint or formatting.
- Shared files (app wiring, DB schema, package.json and lockfile, jest config, tests/helpers, docs/openapi.yaml, DECISIONS.md) are frozen outside the chat that owns them. If you need a change there, STOP and tell me exactly what and why.
- Never run repo-wide formatters or linters with --fix, or git checkout/stash/restore/clean, or anything that rewrites files you didn't create.
- Run only your own tests, against your own test database, with --runInBand. A full-suite failure may come from another chat being mid-red; report it and move on.
- End every step with: (a) files created or changed, split into "mine" and "shared"; (b) the exact command you ran and its result; (c) a proposed commit message, marked red, green or refactor.
- If the spec leaves something open and DECISIONS.md doesn't answer it, STOP and ask me. Never invent.
