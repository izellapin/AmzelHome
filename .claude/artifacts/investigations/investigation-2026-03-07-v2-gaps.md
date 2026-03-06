# Investigation Report: v2 Feature Gaps — PAX System Completion
Date: 2026-03-07
Area: full (v2 feature gaps — sliding doors, user auth, UX polish, mobile, production readiness)
Status: COMPLETE

---

## Summary

AmzelHome v1 is feature-complete across 8 sprints: the 4-step PAX configurator (Frames → Doors → Handles → Interiors → Summary), full admin CRUD, Stripe checkout, order management, PDF export, and share links all exist and compile clean. Four meaningful gaps remain before the product is at IKEA PAX parity: (1) sliding door pairs spanning multiple frames are entirely absent despite `DoorType = 'hinged' | 'sliding'` existing in the schema, (2) end-user authentication is missing so saved designs cannot be tied to user accounts, (3) a currency bug ($-sign instead of €) is displayed in DoorsPanel, and (4) Admin Analytics uses hardcoded mock data rather than real order numbers.

---

## Current State

**Configurator (PaxConfigurator.tsx):** Full 4-step flow guarded by `canAccessStep()`. Room setup gate (width/depth/height sliders) before frame config. Save/autosave to `/api/configurations`, load from `?config=<id>` URL param, share link via clipboard. Redirects to `/checkout?config=<id>&total=<price>` on "Add to Cart".

**DoorsPanel.tsx:** Only hinged doors implemented. `buildDoorSpec()` at line 40 hardcodes `type: 'hinged' as const`. Style (plain/mirror/glass/frosted-glass/wood-effect), color, hinge-side selection are all present. No sliding door UI.

**Scene3D.tsx:** Renders door panels based on `door.style`; no conditional rendering path for `door.type === 'sliding'`.

**Checkout.tsx:** Full shipping form + Stripe PaymentElement. Reads `VITE_STRIPE_PUBLISHABLE_KEY` at line 17. Falls back to "Simulate successful payment" button when key is absent.

**Admin Dashboard:** Full CRUD for catalog (frames/doors/handles/interiors/colors). Image upload. Order management with status transitions. Analytics page (`admin/Analytics.tsx`) exists.

**Auth:** Admin login/logout/session via `/api/admin/login` using Passport.js local strategy. No end-user registration or login routes.

**Home page (Home.tsx + Hero.tsx + HowItWorks.tsx):** Hero with stock photo, "How It Works" 3-step section, single product card CTA. HowItWorks.tsx:9 mentions "KALLAX shelving configurator" — stale copy; KALLAX was removed from scope.

**Admin Analytics (admin/Analytics.tsx):** Static hardcoded `MONTHLY` array (lines 4–11) and `TOP_CONFIGS` array (lines 13–19) — no API calls, shows fabricated data.

---

## Issues Found

- `client/src/components/DoorsPanel.tsx:216` — Currency symbol bug: JSX `${totalPrice}` renders as literal `$` + `{totalPrice}` → displays "€135" as "$135". Should be `€{totalPrice.toFixed(2)}`.
- `client/src/components/HowItWorks.tsx:9` — Stale copy: "Select between wardrobe or KALLAX shelving configurator" — KALLAX configurator does not exist; PAX-only scope.
- `client/src/pages/admin/Analytics.tsx:4–19` — Hardcoded mock data (MONTHLY revenue and TOP_CONFIGS) passed off as real analytics; will mislead admin users.
- `client/src/components/PaxConfigurator.tsx:396` — `console.warn('[AmzelHome] Layout overflow: ...')` leaks to production console. Pre-commit hook blocks `console.log` but NOT `console.warn`.
- `client/src/components/DoorsPanel.tsx:40` — `type: 'hinged' as const` hardcoded; schema `DoorType = 'hinged' | 'sliding'` is never exercised by the UI.
- `shared/schema.ts:161` — `HandleType` and `HandleColor` marked `@deprecated` but still referenced in legacy contexts; not a breaking issue but misleading.

---

## Tech Debt

- `client/src/components/DoorsPanel.tsx:40` — `type: 'hinged' as const` prevents any future sliding-door code path from being reached without a refactor.
- `client/src/components/HowItWorks.tsx:9` — "KALLAX" product reference is dead copy.
- `client/src/pages/admin/Analytics.tsx:4–19` — Mock data should be replaced with a real `/api/admin/analytics` endpoint before production use.
- `client/src/components/PaxConfigurator.tsx:402–419` — `fetch()` used directly (not `apiRequest`) for config load; inconsistent with the rest of the codebase that uses `apiRequest` from `queryClient.ts`.
- `client/src/components/PaxConfigurator.tsx:467` — Silent autosave failure: `catch(() => { /* silent autosave failure */ })` — no user feedback if the server is unreachable.
- `CLAUDE.md` — Production env var table missing `VITE_STRIPE_PUBLISHABLE_KEY` which `Checkout.tsx:17` requires for real Stripe payments in the browser.
- `server/routes.ts:204–212` — Webhook handler scans ALL orders (`storage.listOrders()`) to find the one matching a PaymentIntent ID — O(n) linear search. Acceptable for MemStorage but will be slow with a real DB; needs an index on `stripePaymentIntentId`.

---

## Gaps

**1. Sliding door pairs (critical for IKEA PAX parity)**
- `DoorsPanel.tsx` only allows hinged doors. No UI for selecting "Sliding" type or choosing how many frames the pair spans.
- `shared/pricing.ts` has no `SLIDING_DOOR_PRICES` table.
- `shared/buildState.ts` has no `canAddSlidingDoor()` or spanning validation.
- `Scene3D.tsx` has no rendering path for `door.type === 'sliding'`.
- Schema is ready: `DoorType = 'hinged' | 'sliding'` and `Door.panelWidth` supports arbitrary cm values.

**2. End-user authentication**
- No `/register` or `/login` route for regular (non-admin) users.
- `wardrobeConfigurationsTable.userId` field exists in schema but `PaxConfigurator` never sets it (no session token to attach).
- No "My Designs" page listing a user's saved configurations.
- No password reset flow.

**3. Per-frame color editing after add**
- `FramesPanel` lets users set color at add-time and provides "Apply color to all frames" bulk action.
- No inline color picker in the frame list to change an individual frame's color after it has been added.

**4. Admin Analytics — no real data**
- `admin/Analytics.tsx` shows static mock numbers only. A `/api/admin/analytics` route does not exist in `server/routes.ts`.

**5. Mobile layout**
- `PaxConfigurator.tsx:493`: `lg:grid-cols-[1fr,400px]` — on viewports below `lg` (< 1024px), the layout collapses to a single column stacking the full 3D canvas above the panel. At 375px (required by CLAUDE.md mobile-first rule), the 3D canvas consumes the full screen height leaving the configuration panel scrolled below the fold.
- No mobile carousel or tab-based toggle between "3D view" and "Configure" panes.

**6. `VITE_STRIPE_PUBLISHABLE_KEY` missing from deployment docs**
- `Checkout.tsx:17` reads `import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY`. This variable is not listed in the `CLAUDE.md` Production Deployment table, so deployers will not know to set it and real payments will silently degrade to the "Simulate" button.

---

## Risk Areas

- **Sliding doors schema coupling** — Adding sliding doors requires changes to `shared/buildState.ts`, `shared/pricing.ts`, `DoorsPanel.tsx`, `SummaryPanel.tsx`, `Scene3D.tsx`, and `server/routes.ts`. High blast radius; needs careful orchestration to avoid breaking hinged door flow.
- **MemStorage data loss** — All configurations and orders are in-memory; a server restart before PostgreSQL is wired loses all user data. Risk: HIGH in any demo/staging scenario.
- **Analytics trust** — Admin users will see fabricated revenue figures in Analytics. If the app goes live without fixing this, business decisions may be based on fake data.
- **Currency display bug** — DoorsPanel showing `$` instead of `€` will confuse users about pricing; minor but destroys trust in a European e-commerce context.
- **console.warn in production** — PaxConfigurator layout overflow warning is logged to every end-user's browser console on room dimension change; not harmful but unprofessional.

---

## Recommendations

| Priority | Item | Why | Complexity |
|----------|------|-----|------------|
| 1 | Fix DoorsPanel currency bug ($→€) | Customer-facing price display is wrong; breaks trust | S |
| 2 | Fix HowItWorks stale KALLAX copy | Mentions a product that doesn't exist | S |
| 3 | Remove `console.warn` from PaxConfigurator | Production noise; hooks miss it | S |
| 4 | Document `VITE_STRIPE_PUBLISHABLE_KEY` in CLAUDE.md | Payments silently degrade without it | S |
| 5 | Sliding door pairs — full implementation | Biggest functional gap vs IKEA PAX | L |
| 6 | Per-frame inline color picker | UX improvement; IKEA lets you change per-frame color any time | S |
| 7 | Mobile layout — scene/configure toggle | Required by CLAUDE.md mobile-first rule | M |
| 8 | Real Admin Analytics endpoint | Current mock data will mislead staff | M |
| 9 | End-user auth (register/login/my-designs) | Needed for saved-design ownership | L |
| 10 | Analytics DB index on stripePaymentIntentId | Performance fix for production DB | S |

---

## Hand-off

```
/pm "Sprint 009 — Bug fixes, sliding doors v1, mobile UX, real analytics" \
  --investigation investigation-2026-03-07-v2-gaps.md
```
