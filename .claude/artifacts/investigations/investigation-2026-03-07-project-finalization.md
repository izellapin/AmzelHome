# Investigation Report: Project Finalization — True Implementation State
Date: 2026-03-07
Area: full
Sprint coverage: sprint-002 through sprint-007

---

## Summary

All seven planned sprint features are implemented in working-directory code but have never been committed to git. The application is functionally complete for v1 — backend API, admin dashboard, checkout, order email, and summary panel all exist and are wired. The single blocking issue preventing a clean build is 10 TypeScript errors from six pre-PAX prototype files (Corp/Kallax-era legacy) that are dead code not referenced by any active route.

---

## Current State

### Backend (`server/`)
- **`server/routes.ts`** — 471 lines, fully implemented. Contains: admin auth (login/logout/session), orders (POST /api/orders, GET /api/orders/:id, POST /api/stripe/webhook), configurations CRUD (POST/GET/PUT/DELETE /api/configurations), public catalog reads (/api/catalog/frames|doors|handles|interiors|colors), admin catalog CRUD for all 5 entity types, admin order management (GET/PUT /api/admin/orders), and image upload (POST /api/admin/catalog/:entity/:id/image).
- **`server/storage.ts`** — 455 lines, MemStorage implements all IStorage methods: Users, Orders, Configurations, Catalog (Frames/Doors/Handles/Interiors/Colors), Image upload. Auto-seeded from `shared/catalog.ts` and `shared/pricing.ts` on startup.
- **`server/email.ts`** — Resend integration, non-blocking (errors caught and logged, never re-thrown). Falls back silently if `RESEND_API_KEY` not set.
- **`server/seed.ts`** — Summary/documentation file, not wired into startup (MemStorage self-seeds).

### Frontend — User Flow
- **`client/src/App.tsx`** — All routes registered: `/`, `/configure/wardrobe`, `/checkout`, `/order-confirmation`, `/admin/login`, `/admin`, `/admin/:rest*`.
- **`client/src/pages/Checkout.tsx`** — Full implementation: 2-step flow (address → payment), Stripe `Elements` + `PaymentElement`, degrades gracefully with "Simulate" button when no Stripe key. Calls `POST /api/orders`, reads `clientSecret`, calls `stripe.confirmPayment`. Missing-config guard redirects to `/configure/wardrobe`.
- **`client/src/pages/OrderConfirmation.tsx`** — React Query fetch of `/api/orders/:id`, shows shipping address, order ID, status, and "3 business days" message.
- **`client/src/components/SummaryPanel.tsx`** — Complete parts-list with quantity-grouped line items, per-category subtotals, grand total, Copy Link (requires saved configId), Export PDF (jsPDF with optional 3D screenshot), Add to Cart button.
- **`client/src/components/PaxConfigurator.tsx`** — Has a `summary` step tab wired to SummaryPanel. Save/load via `POST /api/configurations` and `PUT /api/configurations/:id`. Autosave every 30s when configId exists. Checkout navigates to `/checkout?config=<id>&total=<price>`.
- **`client/src/lib/catalogContext.tsx`** — Fetches `/api/catalog/colors` and `/api/catalog/handles` on mount; falls back to static defaults from `shared/catalog.ts`; persists to localStorage.

### Frontend — Admin
- **`client/src/pages/admin/index.tsx`** — Protected layout: checks `/api/admin/session`, redirects unauthenticated to `/admin/login`. Sidebar with 7 nav items: Dashboard, Orders, Products, Colors, Pricing, Analytics, Settings.
- **`client/src/pages/admin/Login.tsx`** — Login form calling `POST /api/admin/login`.
- **`client/src/pages/admin/Orders.tsx`** — Order table with status filter, click to expand, status update via `PUT /api/admin/orders/:id/status`.
- **`client/src/pages/admin/Products.tsx`** — CRUD for all 4 product types (frames, doors, handles, interiors) with inline add/edit dialogs.
- **`client/src/pages/admin/Colors.tsx`** — Full color CRUD with hex picker, price modifier, appliesTo.
- **`client/src/pages/admin/Pricing.tsx`** — Inline pricing editor.
- **`client/src/pages/admin/Analytics.tsx`** — Analytics dashboard (extent unknown — not read in full).
- **`client/src/pages/admin/Settings.tsx`** — Settings page (extent unknown — not read in full).
- **`client/src/pages/admin/Dashboard.tsx`** — Admin dashboard landing.

### Shared
- **`shared/catalog.ts`** — `DEFAULT_COLORS`, `DEFAULT_HANDLES` — static catalog used as seed data.
- **`shared/pricing.ts`** — `FRAME_PRICES`, `CORNER_FRAME_PRICES`, `DOOR_PRICES`, `HANDLE_PRICES`, `INTERIOR_PRICES` lookup tables.

---

## Issues Found

- `client/src/components/CartSidebar.tsx:24` — `config.corps` does not exist on `WardrobeConfiguration` (current type has only `buildState`). This is the old Corp-era shape. CartSidebar is **not imported anywhere in the active application** — only `examples/CartSidebar.tsx` imports it.
- `client/src/components/CartSidebar.tsx:25` — `config.components` same issue.
- `client/src/components/CartSidebar.tsx:86` — Same `corps` access causes implicit `any` parameters.
- `client/src/components/WardrobeConfigurator.tsx:8` — Imports `Corp, ComponentItem, CorpDimensions` from `@shared/schema`; none of these types exist in the current schema. WardrobeConfigurator is **not imported anywhere in the active application**.
- `client/src/components/CorpArrangement.tsx:5` — Imports `Corp, ComponentItem` from schema; same non-existent types.
- `client/src/components/CorpSelector.tsx:7` — Imports `CorpDimensions, CorpType` from schema; same non-existent types.
- `client/src/components/examples/CartSidebar.tsx:47` — Old `mockCartItems` uses stale `CartItem` shape missing `configuration` field.
- `client/src/components/examples/KallaxConfigurator.tsx:1` — Imports `../KallaxConfigurator` which does not exist.
- `client/src/components/Scene3D.tsx:442` — `console.log('[collision] occupied ranges:', occupied)` left from debugging. Must be removed before commit.
- `server/storage.ts:140` — Admin password seeded as plaintext `'admin'`. Acceptable for dev/demo; must be documented or changed for production.

---

## Tech Debt

- `client/src/components/CartSidebar.tsx` — Dead code: not used in any active route or page. Whole file should be deleted or fully rewritten for the BuildState shape.
- `client/src/components/WardrobeConfigurator.tsx` — Dead code: not imported in any active page. Pre-PAX prototype.
- `client/src/components/CorpArrangement.tsx` — Dead code: only imported by WardrobeConfigurator which is itself dead.
- `client/src/components/CorpSelector.tsx` — Dead code: only imported by WardrobeConfigurator.
- `client/src/components/ComponentPalette.tsx` — Dead code: only imported by WardrobeConfigurator.
- `client/src/components/examples/` — Entire directory (10 files) is prototype/demo code with `console.log` stubs and mock data. Not imported anywhere in the active app.
- `client/src/components/ProductSelector.tsx` — Not verified as imported anywhere.
- `client/src/lib/cartContext.tsx` — Exists but CartSidebar (its primary consumer) is dead. Verify if Cart flow is still needed.
- `server/storage.ts:140` — Plaintext `'admin'` password hardcoded. Dev-only; must change for any real deployment.

---

## Gaps

- **Password hashing**: `MemStorage._seedAdmin()` stores `password: 'admin'` in plaintext. Passport.js `LocalStrategy` presumably compares plaintext. No bcrypt in the auth flow. For v1 this is a known limitation; acceptable only because it's MemStorage (in-memory, dev-only).
- **Cart flow clarification**: `CartSidebar.tsx` exists but is not used in the active user flow. `PaxConfigurator` bypasses a cart entirely and navigates directly to `/checkout`. If a persistent cart (multiple items) is a v1 requirement, it is missing. If direct checkout is acceptable, CartSidebar can be deleted.
- **Stripe webhook raw body**: `server/routes.ts:185` registers the webhook handler after `app.use(express.json())` is likely already applied in `server/index.ts`. Stripe webhooks require raw body for signature verification — if `express.json()` parses first, webhook signature will always fail. This must be verified in `server/index.ts`.
- **PDF share link**: `SummaryPanel.tsx:107` copies `window.location.href` as the share link, which only works if the URL already has `?config=<id>`. PaxConfigurator sets this URL param on save (`url.searchParams.set("config", savedId!)`). But if the user hasn't saved, the button is disabled — this is correct behavior per the disabled check at line 224.
- **No vitest tests**: sprint-001 task "Write Vitest tests for hasInteriorCollision helper" is still `- [ ]`. No test files found in the repository.
- **No migrations**: `shared/schema.ts` defines Drizzle tables but no migration files exist in `/migrations/`. MemStorage doesn't need them, but real PostgreSQL deployment would require running migrations first.

---

## Risk Areas

- `server/routes.ts:185-217` — Stripe webhook raw body issue: if `express.json()` runs before this handler, `constructEvent` will fail on every real webhook, meaning paid orders will never transition to `'paid'` status and no confirmation email will ever be sent. This is the highest-risk item for the checkout flow.
- `server/storage.ts:140` — Hardcoded `'admin'`/`'admin'` credentials. Anyone who knows the URL can log in to the admin panel in development. Acceptable for demo; critical for any real deployment.
- `client/src/lib/catalogContext.tsx:16-17` — Colors and handles are persisted to `localStorage`. If the API returns updated data, it overwrites localStorage. But if localStorage has stale data and the API is unreachable, users see stale catalog options with wrong prices. This is a known tradeoff of the current design.
- `client/src/components/PaxConfigurator.tsx:478-480` — Legacy `onAddToCart` path is called when `configId` is null and checkout is triggered. This fires the old cart prop rather than navigating to checkout. This code path is unreachable in the current `ConfigureWardrobe.tsx` if no `onAddToCart` prop is passed — but it's a silent no-op if triggered.

---

## Recommendations

| Priority | Item | Why | Complexity |
|----------|------|-----|------------|
| 1 | Delete 6 stale legacy files (CartSidebar, WardrobeConfigurator, CorpArrangement, CorpSelector, ComponentPalette + entire examples/) | Clears all 10 TypeScript errors; unblocks `tsc --noEmit`; removes ~1000 lines of dead code | S |
| 2 | Remove `console.log` in Scene3D.tsx:442 | Required before commit per CLAUDE.md and pre-commit hook | S |
| 3 | Verify Stripe webhook raw body handling in server/index.ts | If broken, no order ever moves to 'paid'; email never sends | S |
| 4 | Commit all sprint work with meaningful messages | 17 modified + 10 untracked files; nothing shipped until committed | S |
| 5 | Clarify cart flow: delete CartSidebar or rewrite for BuildState | Cart exists but is dead code; creates confusion and TS errors | S |
| 6 | Write Vitest tests for shared/buildState.ts helpers | sprint-001 open task; required by Definition of Done | M |
| 7 | Document admin default credentials and env vars for deployment | STRIPE_SECRET_KEY, VITE_STRIPE_PUBLISHABLE_KEY, RESEND_API_KEY, FROM_EMAIL | S |
| 8 | End-to-end smoke test: configure → save → checkout → order confirmation | Verify complete user journey works before marking v1 DONE | M |

---

## Hand-off

```
/pm "v1 finalization: clear TypeScript errors by deleting stale legacy files, verify Stripe webhook raw body, commit all sprint work, write shared/buildState tests, and confirm end-to-end checkout flow" --investigation investigation-2026-03-07-project-finalization.md
```
