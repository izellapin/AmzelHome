# AmzelHome — Claude Code Instructions

## Dev Server
```
PORT=5001 npm run dev
```
App: http://localhost:5001

## Agent Commands

### Full Pipeline
| Command | When to use |
|---------|-------------|
| `/pipeline <feature>` | Run full Discovery → Planning chain automatically in one command |

### Discovery
| Command | When to use |
|---------|-------------|
| `/discover <feature>` | **Start here** — interactive Q&A elicits requirements before any planning |
| `/search <topic>` | Market research, competitor analysis, UX patterns, technical solutions |
| `/investigate <area>` | Deep-dive any codebase area — produces Investigation Report |
| `/scene-audit` | Audit `Scene3D.tsx` for memory leaks, geometry bugs, convention violations |
| `/pricing-sync` | Verify all product variants have prices; catch stale or missing entries |

### Planning
| Command | When to use |
|---------|-------------|
| `/pm <requirement>` | Turn a requirement into a Sprint Brief — Boss runs automatically after |
| `/boss <sprint-file>` | Resolve open questions; only escalates what it genuinely can't answer |
| `/estimate <task>` | S/M/L complexity estimate with risk breakdown before committing to a task |

### Implementation
| Command | When to use |
|---------|-------------|
| `/orchestrate <task>` | Decompose a story into ordered specialist sub-tasks |
| `/refine-prompt <idea>` | Sharpen a vague idea into a precise, file-referenced prompt |
| `/implement <task>` | Implement with automatic domain convention routing |

### Quality & Tracking
| Command | When to use |
|---------|-------------|
| `/review` | After any changes — categorised findings before commit |
| `/test` | After changing `shared/` logic — writes and runs Vitest tests |
| `/sprint-update` | After a commit — marks matching sprint tasks as done |
| `/standup` | Daily briefing — git log + active sprint status + suggested next action |
| `/retrospective` | When a sprint completes — analyse quality, accuracy, patterns |

**Full lifecycle:** see `PLAYBOOK.md`

## Automation (always active)
- **PostToolUse**: after every Edit/Write → `tsc --noEmit` + domain checks (Scene3D dispose, pricing sync, console.log/TODO scan)
- **PreToolUse**: before every `git commit` → blocks if TypeScript errors, `console.log`, or TODO/FIXME in staged files
- **GitHub Actions**: typecheck + vitest + hygiene checks on every push and PR to main

## Non-Negotiable Conventions
- Always `dragStateRef.current.isDragging` — never bare `isDragging`
- Removing a frame MUST cascade: delete all doors/handles/interiors with that `frameId`
- 3D geometry units are centimetres
- New frame types need entries in `shared/pricing.ts` FRAME_PRICES
- No real DB connection exists — server uses `MemStorage` (in-memory)
- `reusePort: true` is removed from `server/index.ts` — do NOT re-add it (macOS breaks)

## UI Conventions
- Every data-driven component must handle three states: Loading (`<Skeleton>`), Error (actionable + retry), Empty (helpful copy)
- No inline styles — Tailwind utility classes only; no hardcoded hex colours
- Mobile-first: every layout works at 375px

## Backend Conventions (apply when implementing `server/`)
- All routes under `/api/` prefix
- Every endpoint validates input with Zod — no raw `req.body` access
- No hard deletes — use `deletedAt` timestamp (soft deletion)
- No `Float` for money or measurements — use `numeric` with explicit precision in Drizzle
- Timestamps on every new table: `createdAt` and `updatedAt`
- Consistent response shapes: `{ data }` for single, `{ data, meta }` for lists
- Consistent error format: `{ error: { code, message, details? } }`
- HTTP status codes: 400 validation / 401 auth / 403 forbidden / 404 not found / 409 conflict / 422 business rule

## Key Files Quick Reference
- Types → `shared/schema.ts`
- Business logic → `shared/buildState.ts`
- Pricing → `shared/pricing.ts`
- 3D scene → `client/src/components/Scene3D.tsx`
- Configurator state → `client/src/components/PaxConfigurator.tsx`
- Step panels → `client/src/components/{Frames,Doors,Handles,Interiors}Panel.tsx`
- Backend routes → `server/routes.ts`

## Production Deployment

### Required Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | no | HTTP port (default 5000) |
| `SESSION_SECRET` | **yes** | Express session secret — use a long random string, never the dev default |
| `DATABASE_URL` | **yes** | PostgreSQL connection string (e.g. `postgres://user:pass@host/db`) |
| `STRIPE_SECRET_KEY` | no | Stripe secret key (`sk_live_...`) — payment endpoints return 501 if absent |
| `STRIPE_WEBHOOK_SECRET` | no | Stripe webhook signing secret (`whsec_...`) — webhook returns 501 if absent |
| `VITE_STRIPE_PUBLISHABLE_KEY` | no | Stripe publishable key (`pk_live_...`) — required for Stripe.js in the browser; payment form degrades to simulate mode if absent |
| `RESEND_API_KEY` | no | Resend API key for transactional email — email silently skipped if absent |
| `FROM_EMAIL` | no | Sender address for order emails (default `onboarding@resend.dev`) |

### Switching from MemStorage → PostgreSQL
1. Set `DATABASE_URL` to a real PostgreSQL connection string.
2. Replace `MemStorage` in `server/storage.ts` with the `DatabaseStorage` class (swap the exported `storage` instance).
3. Run `npm run db:push` to apply the Drizzle schema to the database.
4. Seed initial data: `npm run seed`.

### Admin Credentials Warning
The default admin account is seeded by `server/seed.ts`. **Change the password immediately** after first deployment — the seed script uses a hardcoded value.
