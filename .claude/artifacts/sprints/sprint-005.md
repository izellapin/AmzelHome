# Sprint Brief 005: Admin Dashboard — Auth & Product CRUD
Date: 2026-03-05
Status: COMPLETE
Source Investigation: none
Source Discovery: none

> **Depends on:** Sprint 003 COMPLETE (catalog API routes and database tables must exist).
> **Parallelizable:** Stories 2–5 (Frames/Doors/Handles/Interiors CRUD) are parallelizable once Story 1 (auth + routing) is done.

---

## Epic

Build the protected admin area where staff can create, edit, and deactivate every product variant — frames, doors, handles, and interior items — without touching code. All changes must propagate immediately to the end-user configurator via the catalog API.

---

## Context

The entire product catalog is currently hardcoded in TypeScript files (`shared/catalog.ts`, `shared/pricing.ts`). Adding a new color or frame variant requires a code change, a PR, and a deployment. The admin dashboard eliminates this by storing all catalog data in the database (seeded in Sprint 003) and exposing CRUD endpoints that the admin UI reads and writes.

---

## Stories

### Story 1: Admin auth + routing
**As a** staff member, **I want** a protected `/admin` area that only I can access, **so that** customers cannot edit the product catalog.

**Acceptance Criteria:**
- [ ] `GET /admin/*` routes are protected: unauthenticated users are redirected to `/admin/login`
- [ ] Admin login: username + password checked against the `users` table; a session cookie is set on success (Passport.js local strategy already scaffolded)
- [ ] Admin role check: users with `username === 'admin'` (or a future `role` column) are allowed; others receive 403
- [ ] Admin layout component wraps all admin pages: sidebar nav with links to Frames / Doors / Handles / Interiors / Colors / Pricing
- [ ] Non-admin routes are unaffected
- [ ] Logout action clears the session and redirects to `/admin/login`

**Out of scope:** Full RBAC, OAuth, forgot-password flow.
**Complexity:** M
**Specialist:** Backend + UI

---

### Story 2: Admin — Frames management
**As a** staff member, **I want** to add, edit, and deactivate frame variants, **so that** new sizes and prices go live without a code change.

**Acceptance Criteria:**
- [ ] `GET /api/admin/catalog/frames` — returns all frames including inactive; requires admin session
- [ ] `POST /api/admin/catalog/frames` — creates a new frame variant; body: `{ widthCm, heightCm, depthCm, frameType, priceEur }`; validated with Zod
- [ ] `PUT /api/admin/catalog/frames/:id` — updates any field; validates body
- [ ] `DELETE /api/admin/catalog/frames/:id` — soft-delete (sets `isActive = false`)
- [ ] Admin UI page `/admin/frames`: table of all variants (active + inactive), "Add variant" form, inline edit per row, deactivate toggle
- [ ] Deactivated frames disappear from `GET /api/catalog/frames` (public endpoint respects `isActive`)
- [ ] Price changes appear in the configurator total price on next page load

**Out of scope:** Frame image upload (Sprint 006).
**Complexity:** M
**Specialist:** Backend + UI

---

### Story 3: Admin — Doors management
**As a** staff member, **I want** to add, edit, and deactivate door variants, **so that** new styles and colors can be launched without deployment.

**Acceptance Criteria:**
- [ ] `POST /api/admin/catalog/doors`, `PUT /api/admin/catalog/doors/:id`, `DELETE /api/admin/catalog/doors/:id` — same pattern as frames; body: `{ style, colorId, panelWidthCm, priceEur }`
- [ ] Admin UI `/admin/doors`: table with add/edit/deactivate; style and color dropdowns use catalog values
- [ ] Deactivated door variants hidden from public catalog API

**Complexity:** M
**Specialist:** Backend + UI
**Parallelizable:** Yes — same pattern as Story 2, independent data set

---

### Story 4: Admin — Handles management
**As a** staff member, **I want** to add, edit, and deactivate handle variants, **so that** the handle catalog stays current.

**Acceptance Criteria:**
- [ ] `POST /api/admin/catalog/handles`, `PUT`, `DELETE` — body: `{ handleType, colorId, lengthMm?, priceEur }`
- [ ] Admin UI `/admin/handles`: same table pattern; `lengthMm` field is optional (hidden for knobs)
- [ ] Deactivated handles hidden from public API

**Complexity:** S
**Specialist:** Backend + UI
**Parallelizable:** Yes

---

### Story 5: Admin — Interior items management
**As a** staff member, **I want** to add, edit, and deactivate interior item variants, **so that** new KOMPLEMENT accessories can be added to the catalog.

**Acceptance Criteria:**
- [ ] `POST /api/admin/catalog/interiors`, `PUT`, `DELETE` — body: `{ itemType, priceEur }`
- [ ] Admin UI `/admin/interiors`: same table pattern
- [ ] Deactivated interior items hidden from public API

**Complexity:** S
**Specialist:** Backend + UI
**Parallelizable:** Yes

---

## Task Breakdown

### Story 1 — Auth + routing
- [ ] Enable Passport.js local strategy in `server/index.ts`; configure express-session with a secret from env
- [ ] Add `POST /api/admin/login` route; validate body with Zod; call `storage.getUserByUsername`; set session on success
- [ ] Add `POST /api/admin/logout` route; destroy session
- [ ] Add `requireAdmin` middleware function to `server/routes.ts`; checks `req.isAuthenticated()` and username; returns 401/403
- [ ] Add frontend `/admin` pages using Wouter routing: AdminLogin, AdminLayout, AdminFrames, AdminDoors, AdminHandles, AdminInteriors
- [ ] AdminLayout: sidebar with nav links; wraps all admin pages with session check (redirect to login if 401)

### Stories 2–5 — CRUD (same pattern per entity)
- [ ] Add admin CRUD routes per entity in `server/routes.ts` under `/api/admin/catalog/<entity>`; all protected with `requireAdmin`
- [ ] Extend `IStorage` and `MemStorage` with admin CRUD methods per entity
- [ ] Create admin UI page per entity: data table (react-query), "Add" form dialog (Radix Dialog), inline edit (Radix Popover or inline input), deactivate toggle (Radix Switch)
- [ ] On save: invalidate the corresponding public catalog query so `catalogContext` refetches

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | Should admin auth use the existing `users` table and Passport.js or a separate admin credentials system? | Story 1 | Tech | Existing `users` table + Passport.js — it's already scaffolded. Add a simple `isAdmin` boolean column to `users` (Drizzle migration). One system, less complexity. | HIGH | RESOLVED |
| 2 | Should the admin UI be built on a separate port/app or within the same Vite dev server? | Story 1 | Tech | Same Vite dev server, same React app — admin pages at `/admin/*` routes via Wouter. No separate build target needed for v1. | HIGH | RESOLVED |
| 3 | Should Stories 2–5 reuse a generic CRUD table component or each build its own? | Stories 2–5 | Tech | Generic `AdminCatalogTable` component — same props: `columns`, `data`, `onAdd`, `onEdit`, `onDeactivate`. Prevents 4× duplication. | HIGH | RESOLVED |

---

## Dependencies

- Sprint 003 COMPLETE (catalog DB tables and routes must exist)
- Story 1 must complete before Stories 2–5 (admin middleware required)
- Stories 2–5 are parallelizable among themselves

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] Unauthenticated `GET /api/admin/catalog/frames` returns 401
- [ ] Admin login with valid credentials returns session cookie; subsequent admin API call succeeds
- [ ] Frames admin page: add new variant → appears in public `GET /api/catalog/frames`
- [ ] Deactivate a frame variant → disappears from public catalog; reactivate → reappears
- [ ] Same verified for doors, handles, and interior items
- [ ] No `console.log` or `TODO` in committed files
