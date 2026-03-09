# Investigation: V2 Remaining Gaps — Post Sprint-009
Date: 2026-03-07
Area: full

---

## Summary

After sprint-009, the PAX configurator has a complete 4-step build flow (frames/doors/handles/interiors), sliding door pairs, per-frame color, real analytics, and a working checkout + Stripe integration. Three user-visible bugs remain: `InteriorsPanel` shows `$` currency symbols on all 7 price labels; `HandlesPanel` lists sliding doors in the handle assignment dropdown (violating the design decision that sliding doors have no handles); and `SummaryPanel` uses `getDoorPrice()` directly for door line items, showing the wrong price for sliding doors instead of calling `getDoorPriceWithSpan()`. End-user authentication (register/login) is fully absent from `server/routes.ts` — only admin auth exists.

---

## Current State

### Configurator Flow
`PaxConfigurator.tsx` renders a room-setup screen followed by a 5-tab layout (Frames / Doors / Handles / Interiors / Summary). All four build steps and the summary are connected to shared business logic in `shared/buildState.ts` and `shared/pricing.ts`. Autosave runs every 30s once a config ID exists. The `handleAddDoors` guard at line 297 only checks `d.frameId` against existing `door.frameId` values, not against `spanFrameIds` — a sliding door can bypass the defense-in-depth duplicate check if a hinged door already on `frameId` was removed but span covers additional frames.

### Handles Panel
`HandlesPanel.tsx` renders every door in `doors[]` in the Select dropdown (line 84–88), including doors with `type === 'sliding'`. The boss resolution in sprint-009 explicitly decided: no handles on sliding doors. There is no filter. The label renders as `sliding - plain - white` which is confusing but not a crash.

### Interiors Panel
`InteriorsPanel.tsx` has 7 `$` currency symbol occurrences:
- Lines 107, 111, 115, 119, 123, 127: radio-group labels (e.g. `Shelf ${INTERIOR_PRICES.shelf}`)
- Line 152: price display at bottom (`${interiorPrice}`)

These are JSX template literals that render as literal `$10`, `$30`, etc. instead of `€10`, `€30`.

### Summary Panel
`SummaryPanel.tsx:81` computes door line item prices via `getDoorPrice(items[0])` directly. `getDoorPrice` reads `door.panelWidth ?? 50` — sliding doors have no `panelWidth`, so they fall back to the 50cm hinged door price (€55). The correct function `getDoorPriceWithSpan()` exists in `shared/pricing.ts` but is not called here. This is a display-only bug (the checkout total is correct since `PaxConfigurator.tsx` uses `calculateTotalPrice` which calls `getDoorPriceWithSpan`), but the Summary tab shows the wrong per-door price.

### Checkout Flow
`Checkout.tsx` is complete: two-step form (address → payment), Stripe Elements integration, simulate-payment fallback when `VITE_STRIPE_PUBLISHABLE_KEY` absent. One issue: `totalEur: totalFromParam || 0` at line 133 — if `totalFromParam` is `NaN` or `0` (URL param missing), the order is created with `€0.00`. The backend `orderSchema` validates `totalEur: z.number().positive()` so this would correctly reject the request, but the error message shown (`"Could not create order"`) is not actionable. A client-side guard would improve UX.

### Order Confirmation
`OrderConfirmation.tsx` shows a graceful fallback on error (line 34-41): if order fetch fails it still shows a success message, which is correct (Stripe redirect already happened). This is intentional behaviour.

### End-User Auth
`server/routes.ts` has only admin auth endpoints (`/api/admin/login`, `/api/admin/logout`, `/api/admin/session`). No user-facing register, login, or logout routes exist. `server/index.ts` does configure `passport-local` with `LocalStrategy` and `express-session`, and `users` table + `insertUserSchema` exist in `shared/schema.ts`. End-user auth is scaffolded at the infra level but has no API surface. There is no `/api/auth/register` or `/api/auth/login` route, and no client-side login/register pages.

### Backend — No Hard Gaps
All catalog, configuration, order, and analytics routes are wired. The `GET /api/admin/analytics` endpoint (added in sprint-009) correctly groups by month and returns top-5 configs. `MemStorage` implements the full `IStorage` interface. No missing route was found.

---

## Issues Found

- `client/src/components/InteriorsPanel.tsx:107` — `$` symbol: `Shelf ${INTERIOR_PRICES.shelf}` renders as `Shelf $10`
- `client/src/components/InteriorsPanel.tsx:111` — `$` symbol: `Drawer ${INTERIOR_PRICES.drawer}` renders as `Drawer $30`
- `client/src/components/InteriorsPanel.tsx:115` — `$` symbol: `Hanging Rail ${INTERIOR_PRICES.rail}` renders as `Hanging Rail $20`
- `client/src/components/InteriorsPanel.tsx:119` — `$` symbol: `Basket ${INTERIOR_PRICES.basket}` renders as `Basket $25`
- `client/src/components/InteriorsPanel.tsx:123` — `$` symbol: `Shoe Shelf ${INTERIOR_PRICES['shoe-shelf']}` renders as `Shoe Shelf $18`
- `client/src/components/InteriorsPanel.tsx:127` — `$` symbol: `Pull-out Tray ${INTERIOR_PRICES['pull-out-tray']}` renders as `Pull-out Tray $22`
- `client/src/components/InteriorsPanel.tsx:152` — `$` symbol: `${interiorPrice}` renders as `$10` (price display at bottom)
- `client/src/components/HandlesPanel.tsx:84-88` — sliding doors appear in handle assignment dropdown; boss decision was no handles on sliding doors; should filter `doors.filter(d => d.type !== 'sliding')`
- `client/src/components/SummaryPanel.tsx:81` — `getDoorPrice(items[0])` used for door line items; sliding doors have no `panelWidth` so fall back to 50cm hinged price (€55 instead of ~€190); should call `getDoorPriceWithSpan(items[0], frames)` — but `frames` prop is not currently passed to `SummaryPanel`
- `client/src/components/PaxConfigurator.tsx:297` — `handleAddDoors` guard only checks `existingFrameIds.has(d.frameId)`, not whether any existing sliding door's `spanFrameIds` contains `d.frameId`; a newly added hinged door to a frame already covered by a sliding span could bypass the check

---

## Tech Debt

- `client/src/components/InteriorsPanel.tsx:11` — imports `INTERIOR_PRICES` from `@shared/pricing` directly instead of driving prices from catalog (same pattern mismatch as old DoorsPanel before sprint-009 refactor)
- `client/src/components/SummaryPanel.tsx:8` — imports `getDoorPrice` directly; should import `getDoorPriceWithSpan` once `frames` prop is added
- `client/src/components/HandlesPanel.tsx:46` — `// eslint-disable-line react-hooks/exhaustive-deps` suppresses a real dependency warning; `handles` in dependency array changes on every catalog fetch causing loop if handles identity is not stable — acceptable with current pattern but worth noting

---

## Gaps

- **End-user auth**: No `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, or `GET /api/auth/me` routes exist. No client-side register/login page. `users` table and `passport-local` are scaffolded but never surfaced to end-users. Configurations are stored without `userId` (anonymous). Connecting users to their configurations requires auth first.
- **Sliding door summary pricing**: `SummaryPanel` missing `frames` prop; cannot call `getDoorPriceWithSpan()` without it. Sliding doors show wrong unit price in the summary breakdown (does not affect checkout total).
- **Handle door filter**: Sliding doors visible in handle dropdown — no handle assignment should be possible for `type === 'sliding'`.
- **Interior panel currency**: 7 `$` symbols instead of `€` across all interior item labels.

---

## Risk Areas

- `client/src/pages/Checkout.tsx:133` — `totalEur: totalFromParam || 0`: if URL param is missing or `0`, order creation with €0 is attempted; backend rejects it (`.positive()` validation) but error shown to user is generic. Low probability but bad UX at checkout.
- `server/storage.ts` — `MemStorage` loses all data on server restart; orders created in development are lost. Not a production risk if PostgreSQL is configured, but it means no order history persists in dev.
- No CSRF protection on `/api/orders` — Stripe payment intents can be triggered by third-party pages if session cookie is present. Low risk in current state (MemStorage, no real money without `STRIPE_SECRET_KEY`), but needs addressing before production.

---

## Recommendations

| Priority | Item | Why | Complexity |
|----------|------|-----|------------|
| 1 | Fix InteriorsPanel 7× `$` → `€` currency symbols | Customer-visible bug on every interior price label | S |
| 2 | Filter sliding doors from HandlesPanel dropdown | Boss-decided behaviour; currently violates sprint-009 design decision | S |
| 3 | Fix SummaryPanel door pricing — add `frames` prop, use `getDoorPriceWithSpan` | Shows wrong price in summary breakdown for sliding doors | S |
| 4 | Fix `handleAddDoors` guard in PaxConfigurator to also check `spanFrameIds` | Defense-in-depth gap; sliding span + hinged door on same frame possible | S |
| 5 | End-user auth — register/login/logout API + client pages | Required for saving configs to a user account; IKEA PAX parity requires account system | L |
| 6 | Add client-side `totalEur > 0` guard in Checkout before API call | UX: prevents confusing "Could not create order" error on zero-total edge case | S |

---

## Hand-off

```
/pm "Sprint 010 — Fix InteriorsPanel currency bugs, filter sliding doors from handles panel, fix SummaryPanel door pricing, fix handleAddDoors span guard, and end-user auth (register/login/logout/me)" --investigation investigation-2026-03-07-v2-remaining-gaps.md
```
