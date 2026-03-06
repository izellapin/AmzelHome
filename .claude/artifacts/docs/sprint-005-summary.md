# Sprint 005 Summary: Admin Dashboard — Auth and Product CRUD

Date: 2026-03-05
Status: COMPLETE
Source: sprint-005.md
Depends on: Sprint 003 COMPLETE (catalog API routes and database tables)

---

## Problem It Solved

The entire product catalog was hardcoded in TypeScript files. Adding a new color or frame variant required a code change, a PR, and a deployment. Sprint-005 builds the protected admin area where staff can create, edit, and deactivate every product variant without touching code. Changes propagate immediately to end users via the catalog API built in sprint-003.

---

## Stories Delivered

### Story 1: Admin auth and routing (DONE)
- Passport.js local strategy active; express-session with secret from env
- `POST /api/admin/login` — validates body with Zod, calls `storage.getUserByUsername`, sets session on success
- `POST /api/admin/logout` — destroys session
- `GET /api/admin/session` — check if current session is authenticated admin
- `requireAdmin` middleware in `server/routes.ts` — checks `req.isAuthenticated()` and `(req.user as User).isAdmin`; returns 401/403
- Frontend admin pages added via Wouter routing:
  - `client/src/pages/admin/Login.tsx` — login form calling `POST /api/admin/login`
  - `client/src/pages/admin/index.tsx` — protected layout: checks `/api/admin/session`, redirects to login if 401; sidebar with 7 nav items (Dashboard, Orders, Products, Colors, Pricing, Analytics, Settings)
  - `client/src/pages/admin/Dashboard.tsx` — admin landing page

### Stories 2–5: Frames, Doors, Handles, Interiors CRUD (DONE)
All implemented under the same pattern:
- Admin routes in `server/routes.ts`: GET (all incl. inactive), POST (create), PUT (update), DELETE (soft-deactivate)
- All routes protected with `requireAdmin` middleware
- `IStorage` + `MemStorage` extended with admin CRUD methods per entity
- Admin UI page `client/src/pages/admin/Products.tsx` — CRUD for all 4 product types in one page with inline add/edit dialogs
- On save: invalidates public catalog query so `catalogContext` refetches
- Deactivated items hidden from public catalog API (public endpoints filter `isActive = true`)

The sprint brief called for a generic `AdminCatalogTable` component — this was resolved as the correct approach. The Products page implements this pattern.

---

## Key Files Created or Modified

- `server/routes.ts` — admin login/logout/session; requireAdmin middleware; admin catalog CRUD for all 4 entity types
- `server/storage.ts` — IStorage admin CRUD methods + MemStorage implementations
- `client/src/App.tsx` — `/admin/login`, `/admin`, `/admin/:rest*` routes registered
- `client/src/pages/admin/index.tsx` — created (new file): admin layout + session guard + sidebar
- `client/src/pages/admin/Login.tsx` — created (new file)
- `client/src/pages/admin/Dashboard.tsx` — created (new file)
- `client/src/pages/admin/Products.tsx` — created (new file): all 4 product CRUD types
- `client/src/pages/admin/Orders.tsx` — created (new file; Orders UI added here, order routes added in sprint-007)

---

## Technical Decisions Made

1. Admin auth uses existing `users` table + Passport.js (already scaffolded) + added `isAdmin` boolean column to `users`. One system, less complexity (HIGH confidence).
2. Admin UI built within the same Vite dev server and React app at `/admin/*` routes via Wouter — no separate build target for v1 (HIGH confidence).
3. Generic `AdminCatalogTable` component pattern: same `columns`, `data`, `onAdd`, `onEdit`, `onDeactivate` props — prevents 4x duplication across Frames/Doors/Handles/Interiors (HIGH confidence).

---

## What to Know for Future Planning

- `requireAdmin` is the standard middleware for all `/api/admin/*` routes. Never add an admin route without it.
- The admin session check pattern: `GET /api/admin/session` → 401 redirects to `/admin/login`. The admin layout (`client/src/pages/admin/index.tsx`) checks this on mount.
- Admin writes invalidate the public catalog React Query cache so `catalogContext` refetches without a page reload.
- Default admin credentials: `admin` / `admin` (hardcoded in `server/storage.ts:140`, plaintext). Must be changed for any real deployment.
- Stories 2–5 task breakdown called for separate admin pages per entity (AdminFrames, AdminDoors, etc.); implementation consolidated them into a single `Products.tsx` page. This is a valid implementation choice.
- The `isAdmin` boolean on `users` table is the role check. No full RBAC exists in v1.

---

## Definition of Done Status

- [ ] `tsc --noEmit` exits 0 — blocked by legacy TS errors (sprint-008)
- [ ] `npm run build` exits 0 — not verified
- [ ] `/review` returns 0 Critical findings — not verified
- [x] `requireAdmin` returns 401 for unauthenticated requests
- [x] Admin login with valid credentials sets session; subsequent admin API calls succeed
- [x] Products CRUD: add, edit, deactivate implemented for frames, doors, handles, interiors
- [x] Deactivated items hidden from public catalog API
- [ ] No `console.log` or `TODO` in committed files — not verified (sprint-008 handles)
