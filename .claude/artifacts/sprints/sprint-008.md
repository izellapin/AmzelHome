# Sprint Brief 008: v1 Finalization — TypeScript, Stripe Webhook, Tests & Commit
Date: 2026-03-07
Status: COMPLETE
Source Investigation: investigation-2026-03-07-project-finalization.md
Source Discovery: none

> **Goal:** Ship v1. All features are implemented but never committed. Three blockers prevent a clean build: stale legacy files cause 10 TypeScript errors, a debug `console.log` survived in Scene3D.tsx, and the Stripe webhook raw body will silently fail in production. Fix all three, add missing tests, then commit the complete sprint backlog.

---

## Epic

Delete Corp-era dead code to clear TypeScript, fix the Stripe webhook raw-body bug, write Vitest tests for `shared/buildState.ts`, and commit all seven sprints' worth of uncommitted work after a clean `/review` pass.

---

## Context

The investigation (`investigation-2026-03-07-project-finalization.md`) confirmed all sprint-002 through sprint-007 features exist in working-directory code but have never been committed to git. `tsc --noEmit` currently fails with 10 errors, all in pre-PAX Corp-era prototype files (`WardrobeConfigurator`, `CorpArrangement`, `CorpSelector`, `CartSidebar`, `ComponentPalette`, and the entire `examples/` directory) that are not imported by any active route. A debug `console.log` in `Scene3D.tsx:442` will be caught by the pre-commit hook. The Stripe webhook handler in `server/routes.ts:185` calls `constructEvent(req.body, sig, secret)` after `express.json()` has already parsed `req.body` into a JS object — making production webhook signature verification always fail, so paid orders never transition to `'paid'` and confirmation emails never send.

---

## Stories

### Story 1: Delete Corp-era legacy files and clear TypeScript
**As a** developer, **I want** all stale Corp/Kallax-era prototype files deleted, **so that** `tsc --noEmit` exits 0 and the pre-commit hook stops blocking commits.

**Acceptance Criteria:**
- [ ] Given the files listed below are deleted, when `tsc --noEmit` runs, then it exits 0 with no errors
- [ ] Given `client/src/components/CartSidebar.tsx` is deleted, when the active app is navigated, then no user-visible functionality breaks (it is not imported anywhere in the active app)
- [ ] Given `client/src/components/WardrobeConfigurator.tsx` is deleted, same condition
- [ ] Given `client/src/components/CorpArrangement.tsx` is deleted, same condition
- [ ] Given `client/src/components/CorpSelector.tsx` is deleted, same condition
- [ ] Given `client/src/components/ComponentPalette.tsx` is deleted, same condition
- [ ] Given `client/src/components/examples/` directory is deleted, same condition
- [ ] Given `Scene3D.tsx:442` `console.log('[collision] occupied ranges:', occupied)` is removed, when the pre-commit hook runs, then no `console.log` violation is flagged
- [ ] After deletions, `npm run build` exits 0

**Files to delete:**
- `client/src/components/CartSidebar.tsx`
- `client/src/components/WardrobeConfigurator.tsx`
- `client/src/components/CorpArrangement.tsx`
- `client/src/components/CorpSelector.tsx`
- `client/src/components/ComponentPalette.tsx`
- `client/src/components/ProductSelector.tsx` *(Q2 resolved: only importer is examples/ which is also being deleted)*
- `client/src/components/examples/` (entire directory — 10 files)

**File to edit:**
- `client/src/components/Scene3D.tsx:442` — remove `console.log('[collision] occupied ranges:', occupied);`

**Out of scope:** Rewriting CartSidebar for BuildState, changing any active component logic, touching any admin or server files.
**Complexity:** S
**Specialist:** QA

---

### Story 2: Fix Stripe webhook raw body handling
**As a** backend developer, **I want** the Stripe webhook endpoint to receive the raw request body, **so that** `stripe.webhooks.constructEvent` can verify the Stripe signature and paid orders correctly transition to `'paid'` status triggering the confirmation email.

**Acceptance Criteria:**
- [ ] Given `server/index.ts` applies `express.json()` globally at line 12, when the `/api/stripe/webhook` route is registered in `registerRoutes`, then it receives a raw Buffer body instead of a parsed JSON object
- [ ] Given `STRIPE_WEBHOOK_SECRET` is set in the environment, when a valid Stripe `payment_intent.succeeded` webhook arrives, then `constructEvent` does not throw a signature error
- [ ] Given the fix is applied, when any other `/api/*` route receives JSON, then `req.body` is still a parsed JS object (the fix must not break other routes)
- [ ] Given `STRIPE_WEBHOOK_SECRET` is NOT set (dev mode), when the webhook fires, then the `else` branch (`event = req.body`) continues to work as before

**Implementation approach (Q3 resolved):** Apply `express.raw({ type: 'application/json' })` as inline route-level middleware on the `/api/stripe/webhook` handler in `server/routes.ts`. Change `app.post("/api/stripe/webhook", async (req, res) => {` to `app.post("/api/stripe/webhook", express.raw({ type: 'application/json' }), async (req, res) => {`. Import `express` in `routes.ts` (already available via `type Express` — add value import). This keeps `server/index.ts` unchanged.

**Out of scope:** Changing the Stripe payment intent creation logic, changing order status transitions, changing the email sending logic.
**Complexity:** S
**Specialist:** Backend

---

### Story 3: Write Vitest tests for `shared/buildState.ts`
**As a** developer, **I want** Vitest unit tests for the business logic helpers in `shared/buildState.ts`, **so that** regressions in cascade deletion, collision detection, width calculation, and step access are caught automatically.

**Acceptance Criteria:**
- [ ] Given a test file at `shared/buildState.test.ts`, when `npx vitest run` runs, then all tests pass
- [ ] `canAccessStep` — tests for each step's prerequisite condition (frames empty → doors blocked; doors empty → handles blocked; etc.)
- [ ] `calculateTotalWidth` — tests with regular-only, corner-only, and mixed frame arrays; side-wall frames are excluded from total
- [ ] `hasInteriorCollision` — tests for: no collision when positions don't overlap, collision when new item Y falls inside existing item vertical span, no collision for rail items (height=0), no collision across different frameIds
- [ ] `removeFrameCascade` — tests that deleting a frame removes all associated doors, handles, and interiors
- [ ] `canPlaceCornerFrame` — tests that a second left corner is rejected, a second right corner is rejected, and opposite orientations are accepted
- [ ] `validateFrameContinuity` — tests that mixed heights/depths return false, matching return true
- [ ] When `npx vitest run` is added to CI (GitHub Actions), it runs without change (vitest is already in package.json)

**Out of scope:** UI component tests, integration tests, server-side tests, Scene3D tests.
**Complexity:** M
**Specialist:** QA

---

### Story 4: Review, commit, and mark all sprints complete
**As a** developer, **I want** all uncommitted sprint work reviewed and committed in logical batches, **so that** the git history reflects the actual implementation and `main` can be targeted for a release.

**Acceptance Criteria:**
- [ ] Given the changes from stories 1–3 above are applied, when `/review` runs, then it returns 0 🔴 Critical findings
- [ ] Given 17 modified + 10 untracked files, when committed, then all files are staged and committed with descriptive messages (at minimum: infrastructure commit, frontend commit, backend commit)
- [ ] Given the commit is pushed to the `Amar` branch, when GitHub Actions runs, then `tsc --noEmit` and `vitest run` both pass
- [ ] Sprint files sprint-002 through sprint-007 are updated: Status set to `IN PROGRESS` (or `COMPLETE` where all tasks are verified done)
- [ ] Sprint-008 tasks are marked done after each story completes

**Out of scope:** Merging to `main`, deployment to production, tag/release creation.
**Complexity:** M
**Specialist:** QA

---

### Story 5: Document deployment environment variables
**As a** developer preparing for production, **I want** a deployment checklist documenting all required environment variables, **so that** anyone setting up AmzelHome for production knows exactly what to configure.

**Acceptance Criteria:**
- [ ] A section `## Production Deployment` is added to `CLAUDE.md` (or a new `DEPLOYMENT.md` if CLAUDE.md is already at capacity)
- [ ] The following env vars are documented with name, purpose, required/optional, and example value: `PORT`, `SESSION_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `VITE_STRIPE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `FROM_EMAIL`
- [ ] Default admin credentials (`admin`/`admin`) are documented as dev-only and flagged as must-change for production
- [ ] The note is added that MemStorage is in-memory only (data lost on restart) and PostgreSQL swap requires only implementing `IStorage`

**Out of scope:** Actually implementing PostgreSQL, actually deploying to any host, bcrypt for passwords (v2 concern).
**Complexity:** S
**Specialist:** QA

---

## Task Breakdown

### Story 1 — Delete legacy files + console.log
- [ ] Verify none of the files to delete are imported in `App.tsx`, `ConfigureWardrobe.tsx`, `Home.tsx`, or any admin page (confirmed by investigation — safe to delete)
- [ ] Delete `client/src/components/CartSidebar.tsx`
- [ ] Delete `client/src/components/WardrobeConfigurator.tsx`
- [ ] Delete `client/src/components/CorpArrangement.tsx`
- [ ] Delete `client/src/components/CorpSelector.tsx`
- [ ] Delete `client/src/components/ComponentPalette.tsx`
- [ ] Delete `client/src/components/examples/` directory (all 10 files)
- [ ] Remove `console.log('[collision] occupied ranges:', occupied);` from `Scene3D.tsx:442`
- [ ] Run `tsc --noEmit` → verify exits 0
- [ ] Run `npm run build` → verify exits 0

### Story 2 — Stripe webhook raw body
- [ ] In `server/index.ts`, add a raw-body route registration for `/api/stripe/webhook` BEFORE `app.use(express.json())`, using `express.raw({ type: 'application/json' })`
- [ ] Alternatively, in `server/routes.ts` at the webhook handler, apply `express.raw()` as inline middleware on the specific route
- [ ] Verify that `req.body` in the webhook handler is a Buffer when `STRIPE_WEBHOOK_SECRET` is set
- [ ] Verify all other `/api/*` routes still receive `req.body` as parsed JSON

### Story 3 — Vitest tests
- [ ] Create `shared/buildState.test.ts`
- [ ] Import helpers: `canAccessStep`, `calculateTotalWidth`, `hasInteriorCollision`, `removeFrameCascade`, `canPlaceCornerFrame`, `validateFrameContinuity`
- [ ] Write tests for `canAccessStep` (6 cases: each step with/without prerequisite met)
- [ ] Write tests for `calculateTotalWidth` (3 cases: regular only, corner only, mixed including side-wall exclusion)
- [ ] Write tests for `hasInteriorCollision` (5 cases: no overlap, exact overlap, partial overlap, rail no-collision, cross-frame no-collision)
- [ ] Write tests for `removeFrameCascade` (1 case: verify doors/handles/interiors all cascade)
- [ ] Write tests for `canPlaceCornerFrame` (4 cases: 2 rejections, 2 acceptances)
- [ ] Write tests for `validateFrameContinuity` (3 cases: empty, all match, mixed)
- [ ] Run `npx vitest run` → all pass

### Story 4 — Review + commit
- [ ] Run `/review` → fix any 🔴 Critical findings
- [ ] Stage and commit Story 1 changes: `git add` specific files, commit "chore: delete Corp-era legacy files, clear TS errors"
- [ ] Stage and commit Story 2 changes: `git add server/index.ts server/routes.ts`, commit "fix: Stripe webhook raw body — verify signature correctly"
- [ ] Stage and commit Story 3 changes: `git add shared/buildState.test.ts`, commit "test: Vitest tests for shared/buildState helpers"
- [ ] Stage and commit all remaining sprint work (17 modified + 10 untracked): commit in logical groups (shared/, server/, client/src/lib, client/src/pages, client/src/components, .claude/artifacts)
- [ ] Push to `Amar` branch
- [ ] Verify GitHub Actions CI passes

### Story 5 — Deployment docs
- [ ] Check if `CLAUDE.md` has room for a deployment section (it does — currently ends at line ~55)
- [ ] Add `## Production Deployment` section to `CLAUDE.md` with env vars table
- [ ] Add admin credentials warning
- [ ] Add MemStorage → PostgreSQL swap note

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | Does v1 require a persistent multi-item cart (multiple wardrobe configurations in cart at once), or is the current flow (configure → save → direct checkout with one config) acceptable? CartSidebar.tsx exists for multi-cart but is dead code and causes TS errors. | Story 1 (deletion scope) | Product | Direct checkout is the v1 flow. `ConfigureWardrobe.tsx:10,18` passes `addToCart` to PaxConfigurator as a fallback-only path (when no configId exists). The active purchase flow goes configure → save → `/checkout?config=<id>`. `CartContext` stays (Home.tsx badge at line 41-44 consumes it). `CartSidebar` has zero active importers — delete it. Multi-item cart is out of scope for v1 (not in SCOPE.md requirements). | MEDIUM | RESOLVED |
| 2 | Should `ProductSelector.tsx` (in `client/src/components/`) be deleted? Investigation noted it was not verified as imported anywhere. Deleting it is safe if unimported, but needs confirmation. | Story 1 | Tech | Yes — delete. Verified by grep: `ProductSelector.tsx` is only imported by `examples/ProductSelector.tsx` (a file inside the `examples/` directory being deleted). After `examples/` is removed it has zero importers. Add `client/src/components/ProductSelector.tsx` to the deletion list in Story 1. | HIGH | RESOLVED |
| 3 | For the Stripe webhook fix: should raw body capture be done globally with a conditional (skip for non-webhook routes) or route-level with inline `express.raw()` middleware? Both work; inline is simpler but global is cleaner if more raw-body routes are added later. | Story 2 | Tech | Route-level inline `express.raw({ type: 'application/json' })` on the specific `/api/stripe/webhook` handler in `server/routes.ts`. This is the pattern Stripe's own Express docs recommend. It keeps `server/index.ts` clean (no webhook-aware logic in the app bootstrap), which matches the existing convention where all routing concerns live in `registerRoutes`. Only one raw-body endpoint exists in the v1 scope. | HIGH | RESOLVED |

---

## Dependencies

- Story 2 (Stripe webhook) can be implemented in parallel with Story 1 (file deletions) — no dependency between them
- Story 3 (tests) requires `shared/buildState.ts` to be in its final state — no changes to that file are expected in stories 1–2, so Story 3 can proceed in parallel
- Story 4 (review + commit) must come AFTER Stories 1–3 are complete
- Story 5 (docs) has no dependencies — can be done any time

---

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] `npx vitest run` passes (all tests green)
- [ ] No `console.log` in committed files
- [ ] No `TODO` / `FIXME` in committed files
- [ ] All 4 story acceptance criteria checked off
- [ ] GitHub Actions CI passes on the `Amar` branch (tsc + vitest + hygiene)
- [ ] All sprint-002 through sprint-007 sprint files updated with accurate status
