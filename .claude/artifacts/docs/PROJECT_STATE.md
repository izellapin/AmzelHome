# AmzelHome — Project State Master Document

Date generated: 2026-03-07
Branch: Amar
Prepared from: SCOPE.md, sprint-001 through sprint-008, investigation-2026-03-07-project-finalization.md, shared/schema.ts, shared/pricing.ts, shared/catalog.ts, server/routes.ts, client/src/App.tsx

---

## 1. Project Overview

AmzelHome is a browser-based IKEA PAX-style 3D wardrobe configurator. Customers design a wardrobe step-by-step with real-time 3D visualization, then save, share, and purchase their design. A protected admin dashboard gives staff full control over the product catalog.

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite |
| 3D rendering | Three.js + React Three Fiber + OrbitControls |
| State | React Context (cart, catalog) + React Query |
| Router | Wouter |
| UI components | Radix UI (49 components) + Tailwind CSS |
| Backend | Express.js + Node.js |
| Database | PostgreSQL + Drizzle ORM (schema defined; MemStorage used in dev) |
| Auth | Passport.js local strategy (session-based) |
| Payment | Stripe PaymentIntents + PaymentElement |
| Email | Resend (transactional) |
| Dev port | 5001 (`PORT=5001 npm run dev`) |

### Architecture

- All app state currently lives in React state (client-side). Persistence is via the configuration API (`POST/GET/PUT /api/configurations`).
- `MemStorage` is the active storage implementation — data is lost on server restart. The `IStorage` interface is the swap point for a real PostgreSQL connection.
- 3D geometry is in centimetres. The scene uses ACES tone mapping + shadows.
- Business logic and type definitions live in `shared/` and are imported by both client and server.
- All routes use `/api/` prefix, Zod validation, standardized response shapes.

---

## 2. Pre-Sprint Baseline

What was fully implemented before sprint work began (verified from SCOPE.md "DONE" section):

### 3D Viewer (complete)
- Three.js scene: OrbitControls, shadows, ACES tone mapping, full PBR lighting
- Realistic hollow wardrobe frame rendering (left/right/top/bottom/back panels + edge lines)
- L-shaped corner frame (left/right orientation, 53 cm front face + depth arm)
- Door rendering: 5 styles (plain / mirror / glass / frosted-glass / wood-effect)
- Handle rendering: 4 types (bar-small / bar-large / knob-round / knob-square)
- Interior item rendering: 6 types (shelf / drawer / rail / basket / shoe-shelf / pull-out-tray)
- Frame selection highlight (blue EdgesGeometry outline)
- Room geometry (floor, back wall, left/right walls, baseboards)
- Room dimension labels (Width / Depth / Height CSS2DObject annotations)
- Frame width labels + total (per-frame and total badges, CSS2DRenderer, zoom-invariant)

### Frame Placement and Drag (complete)
- Free-position drag on front wall (mouse-move with plane intersection, ghost mesh preview)
- Wall snapping (left/right wall) — frame crosses threshold, auto-rotates 90°, faces inward
- Front-wall collision detection (pushes ghost to nearest gap, stops at room bounds)
- Side-wall collision detection (prevents overlap along Z axis)
- Corner arm footprint as obstacle

### Room Setup (complete)
- Room size sliders (width / depth / height) with live 3D preview
- Room setup gate (must set room size before frame configuration)

### Product Configuration (complete)
- 4-step build flow: Frames → Doors → Handles → Interiors
- `canAccessStep()` guards per step
- Cascade deletion (removing a frame removes doors, handles, interiors for that frame)
- Global height/depth applied to all frames

### Pricing and Catalog (complete)
- `FRAME_PRICES`, `CORNER_FRAME_PRICES`, `DOOR_PRICES`, `HANDLE_PRICES`, `INTERIOR_PRICES`
- `calculateTotalPrice()` with color modifiers
- `CatalogContext` providing colors + handles to components

### Infrastructure (complete)
- ASDLC agent pipeline (16 agents, PostToolUse hooks, GitHub Actions CI)
- TypeScript strict compilation (`tsc --noEmit` on every file write)
- MemStorage backend (in-memory user CRUD)

---

## 3. Sprint History

| Sprint | Title | Status | Key Deliverables | Files Changed |
|--------|-------|--------|-----------------|---------------|
| 001 | Configurator Correctness and Guardrails | COMPLETE | Corner frame X recalc fix; duplicate-door guard; interior collision detection; type assertion cleanup | `shared/buildState.ts`, `PaxConfigurator.tsx`, `DoorsPanel.tsx`, `InteriorsPanel.tsx` |
| 002 | UX Completeness and State Correctness | COMPLETE | Hinge-side toggle (default right); "Apply color to all frames" bulk action; remaining `as any` cleanup | `DoorsPanel.tsx`, `FramesPanel.tsx`, `PaxConfigurator.tsx` |
| 003 | Backend API and Configuration Persistence | COMPLETE | 6 Drizzle table definitions; configuration CRUD API; catalog read API (5 endpoints); seed script; save/load UI with autosave; `catalogContext.tsx` fetch | `shared/schema.ts`, `server/routes.ts`, `server/storage.ts`, `server/seed.ts`, `PaxConfigurator.tsx`, `client/src/lib/catalogContext.tsx` |
| 004 | Summary View, Share Link, and PDF Export | COMPLETE | 5th Summary tab in configurator; parts-list with grouped quantities and subtotals; jsPDF export with 3D screenshot; copy share link | `client/src/components/SummaryPanel.tsx`, `PaxConfigurator.tsx`, `Scene3D.tsx` |
| 005 | Admin Dashboard — Auth and Product CRUD | COMPLETE | Admin login/logout (Passport.js); `requireAdmin` middleware; admin pages for Frames/Doors/Handles/Interiors CRUD; admin layout with sidebar | `server/routes.ts`, `server/storage.ts`, `client/src/pages/admin/` (Login, Products, Orders, Dashboard, index) |
| 006 | Admin Dashboard — Colors, Pricing, and Media | COMPLETE | Colors CRUD with hex picker; inline pricing editor; product image upload (multer, disk storage) | `server/routes.ts`, `server/storage.ts`, `client/src/pages/admin/Colors.tsx`, `client/src/pages/admin/Pricing.tsx` |
| 007 | Checkout, Payment, and Order Management | COMPLETE | `orders` table in schema; `POST /api/orders` with Stripe PaymentIntent; Stripe webhook; `Checkout.tsx` (2-step form); `/order-confirmation` page; Resend email; admin orders management | `shared/schema.ts`, `server/routes.ts`, `server/storage.ts`, `server/email.ts`, `client/src/pages/Checkout.tsx`, `client/src/pages/OrderConfirmation.tsx`, `client/src/pages/admin/Orders.tsx` |
| 008 | v1 Finalization — TypeScript, Stripe Webhook, Tests, and Commit | READY | Delete 7 legacy files; fix Stripe webhook raw body; Vitest tests for `shared/buildState.ts`; commit all sprints; document env vars | `shared/buildState.test.ts` (new), `server/routes.ts`, `client/src/components/Scene3D.tsx`, legacy file deletions |

---

## 4. Current Implementation Status

All sprint-001 through sprint-007 features are implemented in working-directory code. None of that work has been committed to git — the git status shows 17 modified + 10 untracked files.

### What is fully implemented (working directory)

**User-facing flow:**
- Room setup → 4-step configurator (Frames, Doors, Handles, Interiors) → Summary → Checkout → Order Confirmation
- Save design to API; URL updates to `?config=<id>`; autosave every 30 seconds
- Load design from URL (`?config=<id>`) on mount
- Copy share link from Summary step
- Export PDF (jsPDF + optional 3D screenshot)
- Add to Cart (navigates to `/checkout?config=<id>&total=<price>`)

**Backend API (server/routes.ts — 471 lines):**
- Admin auth (login, logout, session check)
- Configuration CRUD (POST/GET/PUT/DELETE /api/configurations)
- Public catalog reads (/api/catalog/frames|doors|handles|interiors|colors)
- Admin catalog CRUD for all 5 entity types
- Admin order management (GET/PUT /api/admin/orders)
- Image upload (POST /api/admin/catalog/:entity/:id/image)
- Orders (POST /api/orders, GET /api/orders/:id)
- Stripe webhook (POST /api/stripe/webhook)

**Admin dashboard:**
- Login / logout
- Orders management (table, status filter, status update)
- Products CRUD (Frames, Doors, Handles, Interiors)
- Colors management (hex picker, price modifier, appliesTo)
- Inline pricing editor
- Dashboard, Analytics, Settings pages

**Frontend routes registered in App.tsx:**
- `/` — Home
- `/configure/wardrobe` — ConfigureWardrobe
- `/checkout` — Checkout
- `/order-confirmation` — OrderConfirmation
- `/admin/login` — AdminLogin
- `/admin` and `/admin/:rest*` — AdminLayout (all admin sub-pages)

### What is NOT yet done (sprint-008 blockers)

- `tsc --noEmit` fails with 10 errors (6 legacy files importing removed types)
- `console.log('[collision] occupied ranges:', occupied)` remains in `Scene3D.tsx:442`
- Stripe webhook raw body bug: `constructEvent` will fail when `express.json()` parses body before the webhook handler
- No Vitest test files exist in the repository
- All sprint work is uncommitted

---

## 5. Known Issues

### Blocking (prevents clean build / correct runtime)

| ID | Issue | File | Severity |
|----|-------|------|----------|
| TS-001 | `CartSidebar.tsx` references `config.corps`, `config.components` — types removed from schema | `client/src/components/CartSidebar.tsx` | Blocking |
| TS-002 | `WardrobeConfigurator.tsx` imports `Corp`, `ComponentItem`, `CorpDimensions` — nonexistent types | `client/src/components/WardrobeConfigurator.tsx` | Blocking |
| TS-003 | `CorpArrangement.tsx` imports `Corp`, `ComponentItem` — nonexistent | `client/src/components/CorpArrangement.tsx` | Blocking |
| TS-004 | `CorpSelector.tsx` imports `CorpDimensions`, `CorpType` — nonexistent | `client/src/components/CorpSelector.tsx` | Blocking |
| TS-005 | `examples/CartSidebar.tsx` uses stale CartItem shape | `client/src/components/examples/CartSidebar.tsx` | Blocking |
| TS-006 | `examples/KallaxConfigurator.tsx` imports `../KallaxConfigurator` — file does not exist | `client/src/components/examples/KallaxConfigurator.tsx` | Blocking |
| BUG-001 | Stripe webhook receives parsed JSON body instead of raw Buffer; `constructEvent` signature always fails | `server/routes.ts:185` | Critical runtime |
| LOG-001 | `console.log('[collision] occupied ranges:', occupied)` in production code | `client/src/components/Scene3D.tsx:442` | Pre-commit blocker |

### Non-blocking (tech debt)

| ID | Issue | File | Impact |
|----|-------|------|--------|
| DEBT-001 | Admin password seeded as plaintext `'admin'` | `server/storage.ts:140` | Security — dev only |
| DEBT-002 | No Vitest tests exist in the repository | — | Missing test coverage |
| DEBT-003 | No Drizzle migration files in `/migrations/` | — | Needed before real PostgreSQL swap |
| DEBT-004 | `catalogContext.tsx` persists to localStorage — stale data on API failure | `client/src/lib/catalogContext.tsx:16-17` | Stale catalog UX |
| DEBT-005 | Legacy `onAddToCart` path in PaxConfigurator unreachable but present | `PaxConfigurator.tsx:478-480` | Silent no-op dead code |
| DEBT-006 | `CartSidebar.tsx` + `WardrobeConfigurator.tsx` + `CorpArrangement.tsx` + `CorpSelector.tsx` + `ComponentPalette.tsx` + `ProductSelector.tsx` + entire `examples/` directory — dead code | Various | Dead code + TS errors |

---

## 6. Feature Gap vs IKEA PAX

Features IKEA PAX has that AmzelHome does not yet have (post sprint-007):

| Feature | Notes |
|---------|-------|
| Sliding door pairs | Requires architectural schema change (a door spanning N frames). Explicitly deferred to v2 in SCOPE.md. |
| Real SKU codes | No SKU system. Summary shows descriptions, not IKEA-style article numbers. |
| VAT calculation | Checkout shows flat price; no tax calculation. |
| Multiple shipping options | Single flat delivery note only. |
| Print-friendly view | PDF export exists but no CSS print stylesheet. |
| Multi-item cart | Direct checkout (one config) only. Multi-cart flow is dead code (CartSidebar). |
| Guest session ID | Guest configs identified only by URL. Losing the URL loses the config. |
| Password hashing | Plaintext `'admin'` in MemStorage. bcrypt deferred to v2. |
| CDN/S3 image storage | Images stored on disk in `public/uploads/`; no cloud storage. |
| HTML email template | Plain-text confirmation email only. |
| Automated shipping updates | No post-order status notifications to customer. |
| AR / room scan | Out of scope v1. |
| Multi-language | Out of scope v1. |

---

## 7. Environment Variables Required

For production deployment (not committed anywhere — must be set in the host environment):

| Variable | Purpose | Required | Example |
|----------|---------|----------|---------|
| `PORT` | Server listen port | No (defaults to 5000) | `5001` |
| `SESSION_SECRET` | Express-session signing secret | Yes | `a-long-random-string` |
| `STRIPE_SECRET_KEY` | Stripe server-side key (PaymentIntents) | Yes for payments | `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signature verification | Yes for paid status | `whsec_...` |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe client-side key (PaymentElement) | Yes for payments | `pk_live_...` |
| `RESEND_API_KEY` | Resend transactional email | Yes for emails | `re_...` |
| `FROM_EMAIL` | Sender address for confirmation emails | Yes for emails | `orders@amzelhome.com` |

Dev notes:
- When `STRIPE_SECRET_KEY` / `VITE_STRIPE_PUBLISHABLE_KEY` are absent, Checkout.tsx falls back to a "Simulate" button.
- When `RESEND_API_KEY` is absent, `server/email.ts` logs but does not throw.
- Default admin credentials are `admin` / `admin` (MemStorage seed). Must be changed for any real deployment.
- MemStorage loses all data on server restart. Switching to PostgreSQL requires implementing `IStorage` and setting `DATABASE_URL`.

---

## 8. Data Model Summary

Key types from `shared/schema.ts`:

### BuildState
```
BuildState {
  step: 'frames' | 'doors' | 'handles' | 'interiors'
  frames: Frame[]
  doors: Door[]
  handles: Handle[]
  interiors: InteriorItem[]
  totalWidthCm: number
  globalHeight: 201 | 236
  globalDepth: 35 | 58
}
```

### Frame
- `RegularFrame`: type='regular', width: 50|75|100 cm
- `CornerFrame`: type='corner', orientation: 'left'|'right' (fixed 53 cm front face)
- Both have: id, depth (35|58), height (201|236), color (string), x (number), wall? ('front'|'left-side'|'right-side')

### Door
- id, frameId, type ('hinged'|'sliding'), panelWidth?, hinge? ('left'|'right'), style (5 options), color

### Handle
- id, doorId, type (CatalogHandle.id), color

### InteriorItem
- id, frameId, kind ('shelf'|'drawer'|'rail'|'basket'|'shoe-shelf'|'pull-out-tray'), y (cm), width, depth

### Database Tables (Drizzle, MemStorage-backed)
- `users` — id, username, password, isAdmin
- `wardrobe_configurations` — id, userId?, buildState (jsonb), name?, timestamps, deletedAt?
- `orders` — id, configurationId?, totalEur, status, stripePaymentIntentId?, customerEmail, shippingAddress (jsonb), timestamps
- `catalog_frames`, `catalog_doors`, `catalog_handles`, `catalog_interiors` — product catalog with isActive, timestamps
- `catalog_colors` — id, name, hex, priceModifier, appliesTo (jsonb), isActive, timestamps

---

## 9. API Route Inventory

All routes implemented in `server/routes.ts` (471 lines as of investigation):

### Public / User-facing
| Method | Route | Description |
|--------|-------|-------------|
| GET | /api/catalog/frames | All active frame catalog entries |
| GET | /api/catalog/doors | All active door catalog entries |
| GET | /api/catalog/handles | All active handle catalog entries |
| GET | /api/catalog/interiors | All active interior item catalog entries |
| GET | /api/catalog/colors | All active color catalog entries |
| POST | /api/configurations | Create new wardrobe configuration |
| GET | /api/configurations | List configs for authenticated user |
| GET | /api/configurations/:id | Get single configuration (404 if deleted) |
| PUT | /api/configurations/:id | Update buildState and/or name |
| DELETE | /api/configurations/:id | Soft delete configuration |
| POST | /api/orders | Create order + Stripe PaymentIntent; returns clientSecret |
| GET | /api/orders/:id | Get order by ID |
| POST | /api/stripe/webhook | Stripe webhook — `payment_intent.succeeded` sets status to 'paid' and triggers email |

### Admin (requireAdmin middleware — 401/403 if not authenticated)
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/admin/login | Passport.js local strategy login |
| POST | /api/admin/logout | Destroy session |
| GET | /api/admin/session | Check if session is authenticated admin |
| GET | /api/admin/catalog/frames | All frames including inactive |
| POST | /api/admin/catalog/frames | Create frame variant |
| PUT | /api/admin/catalog/frames/:id | Update frame variant |
| DELETE | /api/admin/catalog/frames/:id | Soft deactivate frame |
| GET/POST/PUT/DELETE | /api/admin/catalog/doors | Same pattern for doors |
| GET/POST/PUT/DELETE | /api/admin/catalog/handles | Same pattern for handles |
| GET/POST/PUT/DELETE | /api/admin/catalog/interiors | Same pattern for interiors |
| GET/POST/PUT/DELETE | /api/admin/catalog/colors | Same pattern for colors |
| POST | /api/admin/catalog/:entity/:id/image | Upload product image (multer, disk) |
| GET | /api/admin/orders | All orders, paginated, filterable by status |
| PUT | /api/admin/orders/:id/status | Update order status |

---

## 10. Agent Planning Context

Key facts for any agent planning future sprints:

**State and conventions:**
- `dragStateRef.current.isDragging` — never bare `isDragging` (non-negotiable)
- Removing a frame MUST cascade: delete all doors, handles, interiors with matching `frameId`
- 3D geometry units are centimetres
- New frame types need entries in `shared/pricing.ts` FRAME_PRICES
- `reusePort: true` is removed from `server/index.ts` — do NOT re-add (macOS breaks)
- All routes under `/api/` prefix; all bodies validated with Zod; no raw `req.body` access
- Soft deletes only — use `deletedAt` timestamp; no hard deletes
- Money and measurements: use `numeric` with explicit precision in Drizzle — no `Float`

**Current blockers (sprint-008 must resolve these before any merge to main):**
- 10 TypeScript errors in 6 dead-code files — must delete those files
- `console.log` in `Scene3D.tsx:442` — must remove
- Stripe webhook raw body bug in `server/routes.ts` — fix before any real payment testing
- Zero Vitest tests — `shared/buildState.test.ts` must be created

**Storage:**
- `MemStorage` is active; PostgreSQL is not connected. The `IStorage` interface in `server/storage.ts` is the swap boundary.
- MemStorage auto-seeds from `shared/catalog.ts` and `shared/pricing.ts` on startup.
- No migration files exist in `/migrations/` — needed before real PostgreSQL.

**Auth:**
- Admin session via Passport.js local strategy.
- Hardcoded `admin`/`admin` credentials in `server/storage.ts:140` — dev only.
- No bcrypt — passwords stored plaintext in MemStorage (v2 concern).

**Frontend patterns:**
- Every data-driven component must handle Loading (`<Skeleton>`), Error (actionable + retry), Empty states
- No inline styles — Tailwind utility classes only
- Mobile-first: every layout at 375px

**Out of scope for v1 (do not plan unless v2):**
- Sliding door pairs
- Multi-language / i18n
- AR / room scan
- Supplier integration
- B2B pricing
- Multi-product configurator (PAX only)

**What sprint-008 delivers (to get to v1 shipped):**
1. Delete 7 legacy files (CartSidebar, WardrobeConfigurator, CorpArrangement, CorpSelector, ComponentPalette, ProductSelector, examples/)
2. Remove console.log from Scene3D.tsx:442
3. Fix Stripe webhook to use `express.raw({ type: 'application/json' })` as inline middleware
4. Write Vitest tests for `shared/buildState.ts` helpers
5. Commit all 17 modified + 10 untracked files with meaningful messages
6. Document production environment variables
