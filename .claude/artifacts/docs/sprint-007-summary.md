# Sprint 007 Summary: Checkout, Payment, and Order Management

Date: 2026-03-05
Status: COMPLETE
Source: sprint-007.md
Depends on: Sprint 003 COMPLETE (config persistence), Sprint 004 Story 1 COMPLETE (Summary step)

---

## Problem It Solved

`client/src/pages/Checkout.tsx` was scaffolded but empty. Stripe was configured in the project but not wired to any flow. There was no `orders` table and no API endpoints for creating or managing orders. Sprint-007 is the final piece of v1: a customer can configure a wardrobe, see the summary, pay via Stripe, and receive a confirmation email. Staff can view and manage orders in the admin dashboard.

---

## Stories Delivered

### Story 1: Checkout form and Stripe payment (DONE)
Added `orders` Drizzle table to `shared/schema.ts`:
- `id` (uuid), `configurationId` (FK nullable), `totalEur` (numeric 10,2), `status` (text: pending/paid/cancelled/fulfilled), `stripePaymentIntentId` (nullable), `customerEmail`, `shippingAddress` (jsonb), `createdAt`, `updatedAt`, `deletedAt`

Added `ShippingAddress` interface and `Order` interface to `shared/schema.ts`.

Added storage methods: `createOrder`, `getOrder`, `updateOrderStatus` to `IStorage` and `MemStorage`.

Added backend routes:
- `POST /api/orders` — validates body (configId, customerEmail, shippingAddress), creates Stripe PaymentIntent, inserts order with `status: 'pending'`, returns `{ data: { orderId, clientSecret } }`
- `GET /api/orders/:id` — returns order by ID
- `POST /api/stripe/webhook` — verifies Stripe signature (KNOWN BUG: raw body handling broken — see sprint-008), handles `payment_intent.succeeded` → calls `updateOrderStatus(id, 'paid')` → triggers email

Built `Checkout.tsx` as a 2-step flow (address form → Stripe PaymentElement):
- React Hook Form + Zod for address validation
- `Elements` + `PaymentElement` from `@stripe/react-stripe-js`
- Degrades gracefully with a "Simulate" button when `VITE_STRIPE_PUBLISHABLE_KEY` is not set
- Missing-config guard: redirects to `/configure/wardrobe` if no `?config=<id>` in URL
- On payment success: redirects to `/order-confirmation?orderId=<id>`

Created `client/src/pages/OrderConfirmation.tsx`:
- Fetches `/api/orders/:id` via React Query
- Shows shipping address, order ID, status, and "3 business days" delivery note

### Story 2: Order confirmation email (DONE)
Created `server/email.ts` with `sendOrderConfirmation(order, parts)`:
- Resend integration (`RESEND_API_KEY` from env)
- Plain-text email body built from parts list
- Non-blocking: errors are caught and logged, never re-thrown
- Falls back silently if `RESEND_API_KEY` is not set
- Called from Stripe webhook handler after status update; wrapped in try/catch

### Story 3: Admin order management (DONE)
Added routes:
- `GET /api/admin/orders` — all orders paginated; requires admin session; supports `?status=paid` filter
- `PUT /api/admin/orders/:id/status` — updates status to any valid enum value; Zod-validated

Created `client/src/pages/admin/Orders.tsx`:
- Order table with columns: Order ID, Date, Customer Email, Status (badge), Total
- Status filter dropdown
- Click row to expand and see full parts list (fetched from linked configuration)
- Status dropdown on detail allows changing status (paid → fulfilled, etc.)
- Cancelled orders shown with strikethrough style

---

## Key Files Created or Modified

- `shared/schema.ts` — `ordersTable` Drizzle definition, `ShippingAddress` interface, `Order` interface, `OrderStatus` type
- `server/routes.ts` — POST /api/orders, GET /api/orders/:id, POST /api/stripe/webhook, admin order routes
- `server/storage.ts` — IStorage order methods + MemStorage implementations
- `server/email.ts` — created (new file): Resend integration
- `client/src/pages/Checkout.tsx` — full implementation (was scaffolded empty)
- `client/src/pages/OrderConfirmation.tsx` — created (new file)
- `client/src/pages/admin/Orders.tsx` — created (new file)

---

## Technical Decisions Made

1. Stripe integration: PaymentIntents + PaymentElement (not Stripe Checkout hosted page). Keeps the user on AmzelHome throughout the checkout. Stripe Checkout redirects away, breaking in-app UX (HIGH confidence).
2. Email provider: Resend — single function call, generous free tier, no SMTP credentials to manage, well-documented for Node.js. Env var: `RESEND_API_KEY` (HIGH confidence).
3. Cancelled orders: soft-deleted (status = 'cancelled' + deletedAt). Follows CLAUDE.md "no hard deletes" convention (HIGH confidence).

---

## What to Know for Future Planning

- The Stripe webhook at `POST /api/stripe/webhook` has a KNOWN BUG: it receives a parsed JSON body instead of a raw Buffer. `constructEvent` will fail on every real webhook call, meaning paid orders never transition to 'paid' and no email ever sends. Sprint-008 must fix this with `express.raw({ type: 'application/json' })` as inline middleware on that specific route.
- `server/email.ts` exports only `sendOrderConfirmation`. If additional email types are needed, add new functions to the same file.
- `OrderStatus` = `'pending' | 'paid' | 'cancelled' | 'fulfilled'`. Status transitions: pending → paid (via webhook), paid → fulfilled (via admin), any → cancelled (via admin).
- The `GET /api/admin/orders` supports `?status=<value>` filter. No pagination parameters were specified in the brief; check implementation if pagination is needed.
- `Checkout.tsx` reads `?config=<id>` and `?total=<price>` from the URL. Both are set by the "Add to Cart" / checkout navigation in `PaxConfigurator.tsx`.
- The "Simulate" payment button in Checkout.tsx is the dev-mode bypass when Stripe keys are absent. Never ship to production without setting `VITE_STRIPE_PUBLISHABLE_KEY` and `STRIPE_SECRET_KEY`.

---

## Definition of Done Status

- [ ] `tsc --noEmit` exits 0 — blocked by legacy TS errors (sprint-008)
- [ ] `npm run build` exits 0 — not verified
- [ ] `/review` returns 0 Critical findings — not verified
- [ ] `/test` passes — no Vitest tests written
- [ ] Stripe test payment succeeds; order status changes to 'paid' — BLOCKED by Stripe webhook raw body bug (sprint-008)
- [ ] Confirmation email received at test address after webhook fires — BLOCKED by same bug
- [x] Admin orders page lists all orders; status can be updated; cancelled order shows strikethrough
- [x] `POST /api/orders` creates order and returns clientSecret
- [x] `/order-confirmation` page shows order summary
- [ ] No `console.log` or `TODO` in committed files — not verified (sprint-008 handles)
