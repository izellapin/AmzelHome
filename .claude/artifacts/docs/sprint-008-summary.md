# Sprint 008 Summary: v1 Finalization — TypeScript, Stripe Webhook, Tests, and Commit

Date: 2026-03-07
Status: READY (not yet implemented)
Source: sprint-008.md
Investigation: investigation-2026-03-07-project-finalization.md

---

## Problem It Solves

All seven planned sprint features are implemented in working-directory code but have never been committed to git. Three blockers prevent a clean build and correct runtime behavior: (1) 10 TypeScript errors from 6 pre-PAX Corp-era prototype files that are not imported by any active route, (2) a debug `console.log` that will be caught by the pre-commit hook, and (3) the Stripe webhook handler receives a JSON-parsed body instead of a raw Buffer, making production signature verification always fail — meaning paid orders never transition to 'paid' and confirmation emails never send. No Vitest tests exist.

---

## Stories to Be Delivered

### Story 1: Delete Corp-era legacy files and clear TypeScript (PENDING)
Files to delete:
- `client/src/components/CartSidebar.tsx` (imports `config.corps`, `config.components` — nonexistent on current BuildState)
- `client/src/components/WardrobeConfigurator.tsx` (imports `Corp`, `ComponentItem`, `CorpDimensions` — nonexistent types)
- `client/src/components/CorpArrangement.tsx` (imports `Corp`, `ComponentItem` — nonexistent)
- `client/src/components/CorpSelector.tsx` (imports `CorpDimensions`, `CorpType` — nonexistent)
- `client/src/components/ComponentPalette.tsx` (only importer is WardrobeConfigurator)
- `client/src/components/ProductSelector.tsx` (only importer is `examples/ProductSelector.tsx`)
- `client/src/components/examples/` (entire directory — 10 files, prototype/demo code)

Edit: Remove `console.log('[collision] occupied ranges:', occupied);` from `client/src/components/Scene3D.tsx:442`

None of these files are imported in `App.tsx`, `ConfigureWardrobe.tsx`, `Home.tsx`, or any active admin page — safe to delete.

### Story 2: Fix Stripe webhook raw body handling (PENDING)
Apply `express.raw({ type: 'application/json' })` as inline route-level middleware on the `/api/stripe/webhook` handler in `server/routes.ts`. This is the Stripe-recommended Express pattern.

Change: `app.post("/api/stripe/webhook", async (req, res) => {`
To: `app.post("/api/stripe/webhook", express.raw({ type: 'application/json' }), async (req, res) => {`

Also import `express` as a value import in `routes.ts` (currently only `type Express` is imported).

This keeps `server/index.ts` unchanged. All other `/api/*` routes continue to receive parsed JSON via the global `express.json()`.

### Story 3: Write Vitest tests for `shared/buildState.ts` (PENDING)
Create `shared/buildState.test.ts` with tests for:
- `canAccessStep` — 6 cases (each step with/without prerequisite met)
- `calculateTotalWidth` — 3 cases (regular only, corner only, mixed with side-wall exclusion)
- `hasInteriorCollision` — 5 cases (no overlap, exact overlap, partial overlap, rail no-collision, cross-frame no-collision)
- `removeFrameCascade` — 1 case (verify doors/handles/interiors cascade)
- `canPlaceCornerFrame` — 4 cases (2 rejections, 2 acceptances)
- `validateFrameContinuity` — 3 cases (empty, all match, mixed)

### Story 4: Review, commit, and mark all sprints complete (PENDING)
- Run `/review` → fix any Critical findings
- Commit Story 1: `chore: delete Corp-era legacy files, clear TS errors`
- Commit Story 2: `fix: Stripe webhook raw body — verify signature correctly`
- Commit Story 3: `test: Vitest tests for shared/buildState helpers`
- Commit remaining sprint work in logical groups: shared/, server/, client/src/lib, client/src/pages, client/src/components, .claude/artifacts
- Push to `Amar` branch
- Verify GitHub Actions CI passes (tsc + vitest + hygiene)

### Story 5: Document deployment environment variables (PENDING)
Add `## Production Deployment` section to `CLAUDE.md` with:
- Env vars table (PORT, SESSION_SECRET, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, VITE_STRIPE_PUBLISHABLE_KEY, RESEND_API_KEY, FROM_EMAIL)
- Warning about default admin credentials (`admin`/`admin`) — must change for production
- MemStorage → PostgreSQL swap note

---

## Key Files to Create or Modify

- `shared/buildState.test.ts` — create (new file)
- `client/src/components/Scene3D.tsx` — remove console.log at line 442
- `server/routes.ts` — add inline `express.raw()` middleware on webhook route; add value import for express
- Delete 7 files listed in Story 1
- `CLAUDE.md` — add Production Deployment section

---

## Technical Decisions Made (from Boss resolution)

1. Multi-item cart is out of scope for v1. `CartContext` stays (Home.tsx badge consumes it). `CartSidebar` has zero active importers — delete it. Direct checkout (`configure → save → /checkout`) is the v1 purchase flow (MEDIUM confidence).
2. `ProductSelector.tsx` is safe to delete — only imported by `examples/ProductSelector.tsx` which is itself in the deleted `examples/` directory (HIGH confidence).
3. Stripe webhook fix: route-level inline `express.raw({ type: 'application/json' })` in `server/routes.ts`. This is the Stripe-recommended Express pattern. Keeps `server/index.ts` clean. Only one raw-body endpoint exists in v1 scope (HIGH confidence).

---

## What to Know for Future Planning

- After sprint-008, `tsc --noEmit` exits 0 and the pre-commit hook stops blocking commits.
- After story 2, the Stripe payment flow is fully functional end-to-end: `POST /api/orders` → Stripe PaymentIntent → `stripe.confirmPayment` on client → `payment_intent.succeeded` webhook → order status 'paid' → Resend email.
- After story 4, all sprint work is in git. The `Amar` branch reflects the true implementation state.
- `CartContext` (`client/src/lib/cartContext.tsx`) remains in the codebase even after CartSidebar deletion. The Home.tsx badge uses it. It is not dead code.
- Any future sprint adding a new body to `shared/buildState.ts` must also update `shared/buildState.test.ts`.
- There are no Drizzle migration files. Any plan for real PostgreSQL deployment must add a step to run `drizzle-kit generate` and apply migrations.
- After sprint-008, v1 is complete. Remaining known gaps for v2: sliding door pairs, bcrypt password hashing, S3 image storage, SKU system, HTML email templates, print-friendly CSS, Drizzle PostgreSQL connection.

---

## Definition of Done Status (all pending — not yet started)

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 Critical findings
- [ ] `npx vitest run` passes (all tests green)
- [ ] No `console.log` in committed files
- [ ] No `TODO` / `FIXME` in committed files
- [ ] All 5 story acceptance criteria checked off
- [ ] GitHub Actions CI passes on `Amar` branch (tsc + vitest + hygiene)
- [ ] All sprint-002 through sprint-007 sprint files updated with accurate status
