# Sprint Brief 010: Bug Fixes & End-User Auth
Date: 2026-03-07
Status: READY
Source Investigation: investigation-2026-03-07-v2-remaining-gaps.md
Source Discovery: none

> **Goal:** Close four customer-visible bugs left by sprint-009 and add end-user account auth so customers can register, log in, and own their saved configurations.

---

## Epic

Fix all remaining currency, pricing, and sliding-door guard bugs from sprint-009 and ship end-user registration/login so configurations are owned by authenticated accounts.

---

## Context

Investigation `investigation-2026-03-07-v2-remaining-gaps.md` identified four bugs introduced or revealed in sprint-009: `InteriorsPanel.tsx` shows `$` on all 7 price labels (JSX template literal syntax error); `HandlesPanel.tsx` lists `type='sliding'` doors in the handle dropdown, violating the sprint-009 boss decision; `SummaryPanel.tsx` calls `getDoorPrice()` for door line items (wrong for sliding doors — should be `getDoorPriceWithSpan()`); and `PaxConfigurator.tsx:297` `handleAddDoors` guard only checks `frameId`, not `spanFrameIds`, leaving a defense-in-depth hole. All four are S-complexity fixes. End-user auth is the only remaining L-complexity gap before IKEA PAX parity: the `users` table and `passport-local` session strategy are already wired in `server/index.ts`, but no register/login/logout/me API routes or client-side pages exist. Configurations are currently stored anonymously (`userId` nullable); auth is additive — existing anonymous saves continue to work.

---

## Stories

### Story 1: Fix sliding-door and currency bugs
**As a** configurator user, **I want** all prices displayed in euros and handles only assignable to hinged doors, **so that** the interface is accurate and consistent with the product design.

**Acceptance Criteria:**
- [ ] Given `InteriorsPanel.tsx` currently renders `Shelf ${INTERIOR_PRICES.shelf}`, when the fix is applied, then the label reads `Shelf €10` (and similarly for all 6 other interior item labels at lines 107, 111, 115, 119, 123, 127, and the price display at line 152)
- [ ] Given `HandlesPanel.tsx` renders all doors in the Select dropdown, when the fix is applied, then only doors with `type === 'hinged'` appear in the dropdown; sliding doors are silently excluded
- [ ] Given `SummaryPanel.tsx` calls `getDoorPrice(items[0])` for door line items (line 81), when a sliding door is in the build, then the summary shows the correct sliding door price; fix requires adding `frames: Frame[]` prop to `SummaryPanel` and calling `getDoorPriceWithSpan(items[0], frames)` — import `getDoorPriceWithSpan` from `@shared/pricing`
- [ ] Given `PaxConfigurator.tsx` `handleAddDoors` guard (line 297) only checks `existingFrameIds.has(d.frameId)`, when the fix is applied, then the guard also checks that none of the `d.spanFrameIds ?? [d.frameId]` values appear in any existing door's `spanFrameIds ?? [door.frameId]` set
- [ ] After all fixes, `tsc --noEmit` exits 0 and `npx vitest run` passes

**Out of scope:** Mobile layout changes, catalog-driven interior pricing, Checkout zero-total guard (separate story or next sprint).
**Complexity:** S
**Specialist:** UI

---

### Story 2: End-user auth — register, login, logout, me
**As a** new or returning user, **I want** to create an account and log in, **so that** my saved wardrobe configurations are linked to my account and accessible across sessions.

**Acceptance Criteria:**
- [ ] Given `POST /api/auth/register` with `{ username, password }` (min 3 chars each), when called with a unique username, then a new user is created (password bcrypt-hashed) and `{ data: { id, username } }` is returned; if username already exists return 409 with `{ error: { code: "CONFLICT", message: "Username already taken" } }`
- [ ] Given `POST /api/auth/login` with `{ username, password }`, when credentials are valid, then the session is established (passport `req.login`) and `{ data: { id, username } }` is returned; invalid credentials return 401
- [ ] Given `POST /api/auth/logout`, when called with an active session, then `req.logout()` is called and `{ data: { ok: true } }` is returned
- [ ] Given `GET /api/auth/me`, when a session exists, then `{ data: { id, username } }` is returned; when no session, return 401
- [ ] Given a client-side `/login` page, when a user submits valid credentials, then they are redirected to `/configure/wardrobe` and a success toast is shown
- [ ] Given a client-side `/register` page, when a user submits a new username + password, then their account is created, they are logged in, and redirected to `/configure/wardrobe`
- [ ] Given the Header component, when a user is logged in, then their username is shown with a logout button; when not logged in, then Login and Register links are shown
- [ ] Given `POST /api/configurations` with an active user session, when the request is made, then `userId` is set from `req.user.id` (overriding any client-provided `userId`)
- [ ] After changes, `tsc --noEmit` exits 0

**Out of scope:** OAuth (Google/GitHub), email verification, password reset, admin-managed user creation, protecting existing anonymous configurations, mobile layout.
**Complexity:** L
**Specialist:** Backend

---

## Task Breakdown

### Story 1 — Bug fixes
- [ ] `client/src/components/InteriorsPanel.tsx:107` — change `Shelf ${INTERIOR_PRICES.shelf}` to `Shelf €{INTERIOR_PRICES.shelf}` (and same for lines 111, 115, 119, 123, 127)
- [ ] `client/src/components/InteriorsPanel.tsx:152` — change `${interiorPrice}` to `€{interiorPrice}`
- [ ] `client/src/components/HandlesPanel.tsx:84` — add `.filter(d => d.type !== 'sliding')` on the `doors` array before mapping to SelectItems
- [ ] `client/src/components/SummaryPanel.tsx` — add `frames: Frame[]` to `SummaryPanelProps`; import `getDoorPriceWithSpan` from `@shared/pricing`; replace `getDoorPrice(items[0])` at line 81 with `getDoorPriceWithSpan(items[0], frames)`
- [ ] `client/src/components/PaxConfigurator.tsx:295-304` — update `handleAddDoors` guard to build a `coveredFrameIds` set from all existing doors' `spanFrameIds ?? [d.frameId]`, then filter new doors whose `spanFrameIds ?? [d.frameId]` intersection is non-empty
- [ ] Pass `frames={buildState.frames}` to `<SummaryPanel>` in `PaxConfigurator.tsx`
- [ ] Run `tsc --noEmit` + `npx vitest run`

### Story 2 — End-user auth
- [ ] `server/routes.ts` — add `POST /api/auth/register`: validate with Zod `{ username: z.string().min(3), password: z.string().min(3) }`; check username uniqueness via `storage.getUserByUsername`; hash password with `bcrypt.hash(password, 10)`; call `storage.createUser`; call `req.login`; return 201 `{ data: { id, username } }`
- [ ] `server/routes.ts` — add `POST /api/auth/login`: use `passport.authenticate('local', ...)` (same pattern as admin login at line 108); return `{ data: { id, username } }`
- [ ] `server/routes.ts` — add `POST /api/auth/logout`: call `req.logout(() => res.json({ data: { ok: true } }))`
- [ ] `server/routes.ts` — add `GET /api/auth/me`: if `req.isAuthenticated()` return `{ data: { id, username } }`; else 401
- [ ] `server/routes.ts` — update `POST /api/configurations` to set `userId: (req.user as User | undefined)?.id` from session when available
- [ ] `server/index.ts` — verify bcrypt is available; add `import bcrypt from 'bcrypt'` to routes if needed; update `LocalStrategy` to support non-admin users (current strategy may gate on `isAdmin` — verify and remove that gate for end-user login)
- [ ] `client/src/pages/Login.tsx` — new page: username + password form, calls `POST /api/auth/login`, on success redirects to `/configure/wardrobe`
- [ ] `client/src/pages/Register.tsx` — new page: username + password + confirm-password form, calls `POST /api/auth/register`, on success redirects to `/configure/wardrobe`
- [ ] `client/src/App.tsx` — add routes for `/login` and `/register`
- [ ] `client/src/components/Header.tsx` — add `GET /api/auth/me` query; if logged in show username + logout button; if not logged in show Login / Register links
- [ ] `client/src/lib/authContext.tsx` — optional: create auth context if Header and other components need to share user state
- [ ] Run `tsc --noEmit`

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | Should `GET /api/configurations` and `PUT/DELETE /api/configurations/:id` be protected so only the owning user (or anonymous session that created it) can modify their configuration? Currently these routes are fully public — any client knowing a config ID can update or delete it (IDOR). Fixing this requires either session-based ownership check or accepting the current open model. | Story 2 | Security | Yes — add ownership check to `PUT/DELETE /api/configurations/:id`: if `req.user` exists and `config.userId` is non-null, verify `req.user.id === config.userId` (return 403 if mismatch). Anonymous configs (`userId == null`) remain editable by anyone with the ID — preserving the existing share-link behaviour. This follows CLAUDE.md `403 forbidden` pattern already used in `requireAdmin` at `server/routes.ts:48`. | MEDIUM | RESOLVED |
| 2 | For the Header auth UI: should the Login/Register links appear on every page (including the admin panel), or only on the customer-facing pages (Home, ConfigureWardrobe, Checkout)? | Story 2 | Design | Customer-facing pages only. `Header.tsx` is already only imported in customer pages (`Checkout.tsx:6`, `OrderConfirmation.tsx:5`) — admin pages use a separate `AdminLayout` (verified `client/src/App.tsx:12`). Adding login/register to `Header.tsx` automatically scopes it to customer pages; no change needed to admin layout. | HIGH | RESOLVED |

---

## Dependencies

- Story 1 is fully independent.
- Story 2 depends on `bcrypt` being installed — verify with `npm list bcrypt`; add if absent.
- Story 2 auth routes must be added before the client Login/Register pages are wired.

---

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] `npx vitest run` passes (all tests green)
- [ ] No `console.log` or `console.warn` in committed files
- [ ] No `TODO` / `FIXME` in committed files
- [ ] InteriorsPanel shows `€` not `$` on all 7 price labels
- [ ] Sliding doors do not appear in HandlesPanel dropdown
- [ ] SummaryPanel shows correct sliding door price in breakdown
- [ ] `handleAddDoors` guard covers `spanFrameIds`
- [ ] `POST /api/auth/register` and `POST /api/auth/login` return 2xx for valid inputs
- [ ] Header shows login/logout state based on session
- [ ] All story acceptance criteria checked off
