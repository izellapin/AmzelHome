# Sprint Brief 007: Checkout, Payment & Order Management
Date: 2026-03-05
Status: COMPLETE
Source Investigation: none
Source Discovery: none

> **Depends on:** Sprint 003 COMPLETE (config persistence — order must reference a saved configuration), Sprint 004 Story 1 COMPLETE (Summary step — checkout is triggered from Summary).
> **Parallelizable:** Story 1 (checkout form + Stripe) and Story 3 (admin order management) can start in parallel once Story 1's order table schema is in place.

---

## Epic

Complete the end-to-end purchase flow: checkout form, Stripe payment, order confirmation email, and an admin order management panel.

---

## Context

The checkout page (`client/src/pages/Checkout.tsx`) is scaffolded but empty. Stripe is configured in the project (Stripe client likely referenced somewhere) but not wired to any flow. There is no `orders` table in the database and no API endpoints for creating or reading orders.

This sprint is the final piece of the v1 product: a customer can configure a wardrobe, see the summary, pay, and receive confirmation.

---

## Stories

### Story 1: Checkout form and Stripe payment
**As a** shopper, **I want** to enter my shipping details and pay securely, **so that** I can complete my wardrobe purchase.

**Acceptance Criteria:**
- [ ] `shared/schema.ts` gains an `orders` Drizzle table: `id` (uuid), `configurationId` (FK → `wardrobe_configurations`), `totalEur` (numeric 10,2), `status` (text: pending / paid / cancelled / fulfilled), `stripePaymentIntentId` (text nullable), `customerEmail`, `shippingAddress` (jsonb), `createdAt`, `updatedAt`
- [ ] `POST /api/orders` — creates an order with `status: 'pending'`; returns `{ data: { orderId, clientSecret } }` where `clientSecret` is a Stripe PaymentIntent secret
- [ ] `POST /api/orders/:id/confirm` — called by the Stripe webhook on `payment_intent.succeeded`; sets `status: 'paid'`; triggers confirmation email (Story 2)
- [ ] `Checkout.tsx` page shows: delivery address form (name, address, city, postcode, country), order summary (pulled from `?config=<id>`), total price, Stripe `<PaymentElement>` embedded card form
- [ ] On payment success, redirect to `/order-confirmation?orderId=<id>` with a success message
- [ ] Checkout page is only accessible when a config ID is in the URL; missing config → redirect to `/configure`

**Out of scope:** Guest vs. account checkout distinction, VAT calculation, multiple shipping options.
**Complexity:** L
**Specialist:** Backend + UI

---

### Story 2: Order confirmation email
**As a** shopper, **I want** to receive a confirmation email after paying, **so that** I have a record of my purchase.

**Acceptance Criteria:**
- [ ] On `status → 'paid'` transition, the server sends an email to `order.customerEmail`
- [ ] Email contains: order ID, wardrobe parts list (frame names, colors, quantities), total price, estimated delivery note ("We'll be in touch within 3 business days")
- [ ] Email is sent via a transactional email provider (Resend or Nodemailer with SMTP from env vars)
- [ ] If email sending fails, the order status is still set to `paid` (email failure is non-blocking); the error is logged server-side
- [ ] An order confirmation page `/order-confirmation?orderId=<id>` shows the same summary in-browser

**Out of scope:** HTML email template design (plain text is acceptable for v1), automated shipping updates.
**Complexity:** M
**Specialist:** Backend

---

### Story 3: Admin order management
**As a** staff member, **I want** to see and manage all orders in the admin dashboard, **so that** I can track fulfilment and update order status.

**Acceptance Criteria:**
- [ ] `GET /api/admin/orders` — returns all orders paginated; requires admin session; supports `?status=paid` filter
- [ ] `PUT /api/admin/orders/:id/status` — updates `status` to any valid enum value; Zod-validated
- [ ] Admin UI `/admin/orders`: table with columns: Order ID, Date, Customer Email, Status (badge), Total; click row to see full parts list (fetched from linked configuration)
- [ ] Status dropdown on order detail allows changing status (paid → fulfilled, etc.)
- [ ] Cancelled orders shown with strikethrough style

**Complexity:** M
**Specialist:** Backend + UI
**Parallelizable:** Yes — can start once the `orders` table schema from Story 1 is committed

---

## Task Breakdown

### Story 1 — Checkout + Stripe
- [ ] Add `orders` table to `shared/schema.ts`; generate Drizzle migration
- [ ] Add `createOrder`, `getOrder`, `updateOrderStatus` to `IStorage` and `MemStorage`
- [ ] Add `POST /api/orders` route: validate body (configId, customerEmail, shippingAddress), create Stripe PaymentIntent, insert order with `status: 'pending'`, return `{ orderId, clientSecret }`
- [ ] Add Stripe webhook handler `POST /api/stripe/webhook`: verify signature, handle `payment_intent.succeeded` → call `updateOrderStatus(id, 'paid')`
- [ ] Build `Checkout.tsx`: delivery form (React Hook Form + Zod), order summary section, `Elements` + `PaymentElement` from `@stripe/react-stripe-js`, submit handler calls `POST /api/orders` then `confirmPayment`
- [ ] Add `/order-confirmation` page: reads `?orderId`, fetches order, shows summary

### Story 2 — Email
- [ ] Install `resend` or configure Nodemailer with SMTP env vars
- [ ] Create `server/email.ts` with `sendOrderConfirmation(order, parts)` function
- [ ] Call from the Stripe webhook handler after status update; wrap in try/catch; log errors without re-throwing
- [ ] Build plain-text email body from parts list

### Story 3 — Admin orders
- [ ] Add `GET /api/admin/orders` and `PUT /api/admin/orders/:id/status` to `server/routes.ts`
- [ ] Create `AdminOrders.tsx` page in admin layout
- [ ] Order detail modal: fetch linked configuration → render parts list

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | Which Stripe integration pattern: PaymentIntents on the server with PaymentElement on the client, or Stripe Checkout hosted page? | Story 1 | Tech | PaymentIntents + PaymentElement — keeps the user on AmzelHome throughout; allows embedding the order summary on the same page as payment. Stripe Checkout redirects away, which breaks the in-app UX. | HIGH | RESOLVED |
| 2 | Email provider: Resend, Nodemailer, or SendGrid? | Story 2 | Tech | Resend — simplest API (one function call), generous free tier, no SMTP credentials to manage, well-documented for Node.js. Add `RESEND_API_KEY` to env. | HIGH | RESOLVED |
| 3 | Should cancelled orders be hard-deleted or soft-deleted in the DB? | Story 3 | Tech | Soft-deleted — CLAUDE.md convention: no hard deletes; use `deletedAt` for removal. `status: 'cancelled'` is sufficient for order state; `deletedAt` hides it from normal list views if needed. | HIGH | RESOLVED |

---

## Dependencies

- Sprint 003 COMPLETE (configuration API — order references a config ID)
- Sprint 004 Story 1 COMPLETE (Summary step — "Checkout" CTA lives on the Summary page)
- Story 1 schema changes must be committed before Story 3 can start
- Story 1 webhook must be in place before Story 2 can plug in email sending

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] `/test` passes for any changed `shared/` logic
- [ ] Story 1: Stripe test payment succeeds; order status changes to `paid`; redirect to confirmation page works
- [ ] Story 2: confirmation email received at test address after paid webhook fires
- [ ] Story 3: admin orders page lists all orders; status can be updated; cancelled order shows strikethrough
- [ ] No `console.log` or `TODO` in committed files
