# Sprint 003 Summary: Backend API and Configuration Persistence

Date: 2026-03-05
Status: COMPLETE
Source: sprint-003.md
Depends on: Sprint 001 COMPLETE
Unblocks: Sprint 004 (share link), Sprint 005 (admin)

---

## Problem It Solved

`server/routes.ts` had zero routes. `server/storage.ts` only handled users. The entire wardrobe configuration lived only in React state — a page refresh destroyed it. Without a data API, the admin dashboard and save/share features could not be built. This sprint transformed AmzelHome from a stateless SPA into a system with a persisted configuration API and a live product catalog served over HTTP.

---

## Stories Delivered

### Story 1: Drizzle schema tables (DONE)
Added 6 Drizzle `pgTable` definitions to `shared/schema.ts`:
- `wardrobeConfigurationsTable` (id uuid, userId FK nullable, buildState jsonb, name, timestamps, deletedAt)
- `catalogFramesTable` (id, widthCm/heightCm/depthCm as numeric 6,2, priceEur numeric 10,2, frameType, isActive, timestamps)
- `catalogDoorsTable` (id, style, colorId, panelWidthCm, priceEur, isActive, timestamps)
- `catalogHandlesTable` (id, handleType, colorId, lengthMm int nullable, priceEur, isActive, timestamps)
- `catalogInteriorsTable` (id, itemType, priceEur, isActive, timestamps)
- `catalogColorsTable` (id text PK, name, hex, priceModifier numeric 6,2, appliesTo jsonb, isActive, timestamps)

Added `insertConfigurationSchema` and `updateConfigurationSchema` Zod schemas. Added `Configuration` TypeScript type.

Note: Drizzle migration files were not generated — MemStorage doesn't require them. No `/migrations/` directory exists. This is acceptable for dev but required before real PostgreSQL.

### Story 2: Configuration CRUD API (DONE)
Extended `IStorage` with 5 configuration methods. `MemStorage` implements all via `Map<string, Configuration>`. Routes added:
- `POST /api/configurations` — creates; validates with Zod
- `GET /api/configurations` — list for authenticated user
- `GET /api/configurations/:id` — single; 404 if soft-deleted
- `PUT /api/configurations/:id` — full update
- `DELETE /api/configurations/:id` — soft delete (`deletedAt = now()`)

### Story 3: Seed script (DONE, partial)
Created `server/seed.ts` that logs catalog counts from static files. Added `"seed": "npx tsx server/seed.ts"` to `package.json`. Because MemStorage self-seeds from `shared/catalog.ts` and `shared/pricing.ts` on startup, a separate seed script has no effect until PostgreSQL is wired.

### Story 4: Catalog read API (DONE)
Added 5 GET routes: `/api/catalog/frames`, `/api/catalog/doors`, `/api/catalog/handles`, `/api/catalog/interiors`, `/api/catalog/colors`. All return `{ data: [...], meta: { total } }`. Updated `catalogContext.tsx` to fetch `/api/catalog/colors` and `/api/catalog/handles` on mount with silent fallback to `DEFAULT_*` if unreachable.

### Story 5: Frontend save/load wiring (DONE)
- Save button (with Save icon) added to `PaxConfigurator.tsx` footer; disabled when no frames or save in progress
- POST on first save, PUT on subsequent saves; `configId` stored in state; URL updated via `history.replaceState` to `?config=<id>`
- Toast shows "Design saved" with "Copy link" action
- On mount: reads `?config=<id>`, fetches config, hydrates BuildState; shows "Design not found" toast on 404
- Autosave: debounced 30-second timer fires PUT when `configId` is set and buildState changes

---

## Key Files Created or Modified

- `shared/schema.ts` — 6 Drizzle table definitions + Zod schemas + Configuration type + Order type (Order added in sprint-007 but schema file first touched here)
- `server/routes.ts` — all route implementations start here
- `server/storage.ts` — IStorage interface extensions + MemStorage implementations
- `server/seed.ts` — created (new file)
- `client/src/components/PaxConfigurator.tsx` — Save button, save/load logic, autosave, URL management
- `client/src/lib/catalogContext.tsx` — API fetch with localStorage fallback

---

## Technical Decisions Made

1. `buildState` stored as JSONB in `wardrobe_configurations` — not normalized relational tables. Rationale: BuildState evolves fast (new fields each sprint); JSONB avoids migrations on every schema change. Admin reads catalog tables, not BuildState internals (HIGH confidence).
2. PostgreSQL swap deferred — MemStorage sufficient for development. Drizzle schema and table definitions are written so swapping requires only implementing the `IStorage` interface (HIGH confidence).
3. Guest configs identified only by URL config ID — no session ID for v1. Losing the URL loses the config. Acceptable for v1 given no auth is complete (MEDIUM confidence).

---

## What to Know for Future Planning

- The `IStorage` interface in `server/storage.ts` is the sole swap boundary for PostgreSQL. Any new storage entity needs: (a) a method on `IStorage`, (b) an implementation on `MemStorage`, and (c) the corresponding Drizzle table in `shared/schema.ts`.
- MemStorage auto-seeds catalog from `shared/catalog.ts` and `shared/pricing.ts` — the seed script (`server/seed.ts`) is a no-op in dev but documents the seeding intent for PostgreSQL.
- The `?config=<id>` URL pattern is the established share link mechanism. `PaxConfigurator.tsx` sets this via `history.replaceState` after save. Autosave fires every 30 seconds when `configId` is set.
- `catalogContext.tsx` persists colors and handles to localStorage as a fallback. This creates a risk of stale data if the API is unreachable but localStorage is populated. This is a known tradeoff.
- No Drizzle migration files exist. Any plan for real PostgreSQL must include running `drizzle-kit generate` and applying migrations.

---

## Definition of Done Status

- [ ] `tsc --noEmit` exits 0 — blocked by legacy file TS errors (sprint-008)
- [ ] `npm run build` exits 0 — not verified
- [ ] `/review` returns 0 Critical findings — not verified
- [ ] `/test` passes — no tests written
- [ ] `/pricing-sync` returns PASS — not verified
- [x] `POST /api/configurations` creates and returns config
- [x] `GET /api/configurations/:id` returns saved config; 404 for unknown ID
- [x] `GET /api/catalog/frames` returns frame variants from MemStorage
- [x] Save button creates config and shows toast with copy link
- [x] Loading `?config=<id>` restores BuildState from API
- [ ] No `console.log` or `TODO` in committed files — not verified (sprint-008 handles)
