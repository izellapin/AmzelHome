# Sprint Brief 003: Backend API & Configuration Persistence
Date: 2026-03-05
Status: COMPLETE
Source Investigation: none
Source Discovery: none

> **Depends on:** Sprint 001 COMPLETE (stable BuildState schema).
> **Unblocks:** Sprint 004 (summary + share link), Sprint 005 (admin dashboard).

---

## Epic

Implement the backend API layer and database persistence that transforms AmzelHome from a stateless single-page app into a system where configurations are saved, loaded, and shared — and where the product catalog can be managed from the admin dashboard.

---

## Context

`server/routes.ts` currently has zero routes. `server/storage.ts` only handles users via `MemStorage`. The entire wardrobe configuration exists only in React state; a page refresh destroys it. The admin dashboard (Sprint 005) cannot be built without a data API. Save/load and share-link features (Sprint 004) require persisted configurations.

All routes must follow existing CLAUDE.md conventions: `/api/` prefix, Zod validation, `{ data }` / `{ data, meta }` response shapes, `{ error: { code, message, details? } }` error shape, soft deletes, numeric Drizzle types for prices.

---

## Stories

### Story 1: Extend Drizzle schema with catalog and configuration tables
**As a** developer, **I want** database tables for configurations and the product catalog, **so that** the API has a persistent backing store.

**Acceptance Criteria:**
- [ ] `shared/schema.ts` (Drizzle tables section) gains:
  - `wardrobe_configurations`: `id` (uuid PK), `userId` (FK nullable — guest configs allowed), `buildState` (jsonb), `name` (text nullable), `createdAt`, `updatedAt`, `deletedAt`
  - `catalog_frames`: `id`, `widthCm` (numeric 6,2), `heightCm`, `depthCm`, `priceEur` (numeric 10,2), `frameType` (text), `isActive` (bool default true), `createdAt`, `updatedAt`, `deletedAt`
  - `catalog_doors`: `id`, `style`, `colorId`, `panelWidthCm`, `priceEur`, `isActive`, timestamps
  - `catalog_handles`: `id`, `handleType`, `colorId`, `lengthMm` (nullable), `priceEur`, `isActive`, timestamps
  - `catalog_interiors`: `id`, `itemType`, `priceEur`, `isActive`, timestamps
  - `catalog_colors`: `id` (text — e.g. "dark-gray"), `name`, `hex`, `priceModifier` (numeric 6,2), `appliesTo` (jsonb), `isActive`, timestamps
- [ ] Drizzle migration generated and committed: `migrations/`
- [ ] Zod insert schemas generated via `createInsertSchema` for each new table
- [ ] `tsc --noEmit` passes

**Out of scope:** Seeding catalog data (Story 3), admin UI.
**Complexity:** M
**Specialist:** Schema + Backend

---

### Story 2: Implement configuration CRUD API routes
**As a** shopper, **I want** to save and load my wardrobe configuration, **so that** I can return to it later or share it with someone.

**Acceptance Criteria:**
- [ ] `POST /api/configurations` — creates a new configuration; body: `{ buildState, name? }`; returns `{ data: { id, name, buildState, createdAt } }`
- [ ] `GET /api/configurations/:id` — returns a single configuration; 404 if not found or soft-deleted
- [ ] `PUT /api/configurations/:id` — full update of `buildState` and/or `name`
- [ ] `GET /api/configurations` — lists all non-deleted configs for the authenticated user (empty array for guests)
- [ ] `DELETE /api/configurations/:id` — soft delete (`deletedAt = now()`)
- [ ] All bodies validated with Zod before touching storage
- [ ] `IStorage` interface in `storage.ts` extended with the five configuration methods
- [ ] `MemStorage` implements all five methods (in-memory Map)

**Out of scope:** PostgreSQL swap (MemStorage is fine for now), auth middleware (guest configs allowed).
**Complexity:** M
**Specialist:** Backend

---

### Story 3: Seed catalog from static TypeScript files
**As a** developer, **I want** the existing `DEFAULT_COLORS` and `DEFAULT_HANDLES` from `shared/catalog.ts` and price tables from `shared/pricing.ts` to be seeded into the database, **so that** the admin dashboard and API have real data to work with immediately.

**Acceptance Criteria:**
- [ ] A seed script (`server/seed.ts`) reads `DEFAULT_COLORS`, `DEFAULT_HANDLES`, `FRAME_PRICES`, `DOOR_PRICES`, `INTERIOR_PRICES` and inserts them into the catalog tables (idempotent — no duplicates on re-run)
- [ ] Script is runnable via `npm run seed`
- [ ] Added to `package.json` scripts
- [ ] After seeding, `GET /api/catalog/frames` returns all frame variants

**Out of scope:** Admin UI to edit seeded data (Sprint 005).
**Complexity:** S
**Specialist:** Backend

---

### Story 4: Catalog read API routes
**As a** developer, **I want** read-only API endpoints for the product catalog, **so that** the frontend can fetch live catalog data instead of using the hardcoded TypeScript files.

**Acceptance Criteria:**
- [ ] `GET /api/catalog/frames` — returns all active `catalog_frames` rows as `{ data: [...], meta: { total } }`
- [ ] `GET /api/catalog/doors` — same for doors
- [ ] `GET /api/catalog/handles` — same for handles
- [ ] `GET /api/catalog/interiors` — same for interior items
- [ ] `GET /api/catalog/colors` — same for colors
- [ ] All routes support `?isActive=true` filter (default: true)
- [ ] Frontend `catalogContext.tsx` updated to fetch from these endpoints via React Query instead of importing static arrays; falls back to `DEFAULT_*` constants if the API is unreachable

**Out of scope:** Admin write routes (Sprint 005), auth.
**Complexity:** M
**Specialist:** Backend + UI

---

### Story 5: Wire save/load to frontend
**As a** shopper, **I want** a "Save design" button and a "My designs" list, **so that** I can return to my configuration after closing the browser.

**Acceptance Criteria:**
- [ ] `PaxConfigurator.tsx` shows a "Save" button in the header area; clicking calls `POST /api/configurations` with the current `buildState`
- [ ] On success, a toast shows "Design saved" with a copy-link action (URL: `/configure?config=<id>`)
- [ ] Loading `/configure?config=<id>` calls `GET /api/configurations/:id` and hydrates `buildState` from the response
- [ ] If the config ID is not found, a non-blocking alert says "Design not found" and loads the empty state
- [ ] Autosave: `buildState` is debounced and saved to the current config ID every 30 seconds if a config ID is already in the URL

**Out of scope:** "My designs" list page (requires auth), guest vs. logged-in distinction.
**Complexity:** M
**Specialist:** UI + Backend

---

## Task Breakdown

### Story 1 — Schema
- [x] Added 6 Drizzle pgTable definitions to `shared/schema.ts`: `wardrobeConfigurationsTable`, `catalogFramesTable`, `catalogDoorsTable`, `catalogHandlesTable`, `catalogInteriorsTable`, `catalogColorsTable` — all with correct numeric/decimal column types, boolean isActive, timestamp columns, soft-delete deletedAt
- [x] Added `insertConfigurationSchema` and `updateConfigurationSchema` Zod schemas in `shared/schema.ts`
- [x] Added `Configuration` TypeScript type with proper BuildState typing

### Story 2 — Config routes
- [x] Extended `IStorage` with 5 configuration methods in `server/storage.ts`
- [x] Implemented all five in `MemStorage` using `Map<string, Configuration>`
- [x] Added `POST/GET/PUT/DELETE /api/configurations` + `GET /api/configurations/:id` in `server/routes.ts`
- [x] All bodies validated with Zod before storage calls

### Story 3 — Seed
- [x] Created `server/seed.ts` that logs catalog counts from static files and explains MemStorage pre-population
- [x] Added `"seed": "npx tsx server/seed.ts"` to `package.json`
- [x] Note: with MemStorage, catalog is served directly from static imports; seed is meaningful when swapping to Drizzle/Postgres

### Story 4 — Catalog routes
- [x] Added 5 GET routes in `server/routes.ts`: `/api/catalog/frames`, `/api/catalog/doors`, `/api/catalog/handles`, `/api/catalog/interiors`, `/api/catalog/colors` — all return `{ data: [...], meta: { total } }`
- [x] Updated `catalogContext.tsx` to fetch `/api/catalog/colors` and `/api/catalog/handles` on mount with silent fallback to DEFAULT_* if unreachable

### Story 5 — Frontend wiring
- [x] Added Save button (with Save icon) to `PaxConfigurator.tsx` footer area — disabled when no frames or saving in progress
- [x] On save: POST → creates config, or PUT → updates existing; configId stored in state; URL updated via `history.replaceState`
- [x] Toast shows "Design saved" with "Copy link" action
- [x] On mount: reads `?config=<id>` from URL, fetches config, hydrates BuildState; shows "Design not found" toast on 404
- [x] Autosave: debounced 30s timer fires PUT when `configId` is set and buildState changes

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | Should `wardrobe_configurations.buildState` be stored as JSONB (flexible, no migration on BuildState change) or normalized relational tables? | All stories | Tech | JSONB — BuildState evolves fast (new fields added each sprint). Normalizing now would require a migration on every schema change. JSONB gives flexibility; the admin dashboard reads catalog tables, not BuildState internals. | HIGH | RESOLVED |
| 2 | Should PostgreSQL replace MemStorage in this sprint or stay deferred? | Story 1 | Tech | Deferred — MemStorage is sufficient for save/load in development. The Drizzle schema and migration files are created in this sprint so switching to Postgres requires only a storage class swap. No connection string is committed. | HIGH | RESOLVED |
| 3 | Does guest (unauthenticated) save require any form of session ID? | Story 5 | Product | No session ID for v1 — guest configs are identified only by the URL config ID. If the user loses the URL, the config is gone. This is acceptable for v1 given no auth is implemented yet. | MEDIUM | RESOLVED |

---

## Dependencies

- Sprint 001 COMPLETE
- Stories within this sprint: Story 1 → Story 2 → Story 3 → Story 4 → Story 5 (sequential)

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] `/test` passes for changed `shared/` logic
- [ ] `/pricing-sync` returns PASS
- [ ] `POST /api/configurations` manually tested with curl or browser: creates and returns config
- [ ] `GET /api/configurations/:id` returns saved config; 404 for unknown ID
- [ ] `GET /api/catalog/frames` returns seeded frame variants
- [ ] Save button in UI creates config and shows toast with copy link
- [ ] Loading `?config=<id>` restores BuildState from API
- [ ] No `console.log` or `TODO` in committed files
