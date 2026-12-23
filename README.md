# ReviseHeap
A collaborative DSA problem tracker and intelligent revision system.

## Revision Heap

The dashboard links to `/dashboard/revision-heap`, where saved questions are
shown in high-priority (descending RPS) and low-priority (ascending RPS)
orderings. The backend selects from these shared orderings with a persistent
3:1 high-to-low cycle; manually promoted questions are served first. Questions
marked No More Revision retain their history and can only re-enter through the
browser extension's solve flow. When a question has an active heap session,
the extension can submit its review directly to that session; otherwise it
records a normal revision. An open heap page refreshes its queue when focus
returns and periodically while visible. If the extension is unavailable, the
active session can still be completed from the dashboard.

The revision queue API is mounted at `/api/revision-heap`:

- `GET /summary` returns both orderings, priority groups, archived questions,
  queue counts, and any active session.
- `POST /next` atomically claims the next question for a 30-minute session.
- `POST /submit` records a revision outcome or marks the question No More
  Revision.
- `POST /release` releases an active session.
- `PATCH /questions/:id/priority` promotes or removes a question from the
  revision cycle.

## Cycle Pattern Revision

The dashboard links to `/dashboard/cycle-revision`, a user-owned checklist for
recurring pattern reviews. It is intentionally independent of saved questions
and Revision Heap scores. Starting the next cycle is always explicit; completed
cycles retain their progress history, while archived patterns are excluded from
the current cycle without deleting past records.

The authenticated API is mounted at `/api/cycle-revision`:

- `GET /summary` returns active and archived patterns, the current cycle, and
  completed cycle history.
- `POST /patterns` and `POST /patterns/bulk` add one or up to 50 patterns in
  one transaction; `PATCH /patterns/:id`, `POST /patterns/:id/archive`, and
  `POST /patterns/:id/restore` manage the user's collection.
- `PATCH /patterns/:id/progress` completes or reopens a pattern in the current
  cycle.
- `POST /cycles/start` starts the first cycle or starts the next cycle after
  the current active patterns are complete.

The dashboard's problem table also exposes the extension's "Very important"
flag for each saved problem and refreshes it when returning from the extension.
Its "What did you learn?" column displays the note captured by the extension.

After the PostgreSQL database is available, apply the Prisma migration from
`server/` with `pnpm exec prisma migrate deploy`. For hosted Postgres providers
with pooled and direct connection strings, set `DIRECT_URL` to the direct
connection string for Prisma migrations. The server runtime continues to use
`DATABASE_URL`.

From `server/`, run the priority calculation and queue policy tests with:

```powershell
pnpm exec tsx --test src/services/rpsCalculate.test.ts src/features/revision-heap/queue-policy.test.ts
```

The PostgreSQL concurrency/recovery integration test is opt-in:

```powershell
$env:RUN_REVISION_HEAP_DB_TESTS = "1"
pnpm exec tsx --test src/features/revision-heap/revision-heap.integration.test.ts
```

The Cycle Pattern Revision PostgreSQL integration test is opt-in:

```powershell
$env:RUN_CYCLE_REVISION_DB_TESTS = "1"
pnpm exec tsx --test src/features/cycle-revision/cycle-revision.integration.test.ts
```
