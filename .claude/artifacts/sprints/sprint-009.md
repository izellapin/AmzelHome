# Sprint Brief 009: Sliding Doors, Bug Fixes & Real Analytics
Date: 2026-03-07
Status: READY
Source Investigation: investigation-2026-03-07-v2-gaps.md
Source Discovery: none

> **Goal:** Close the largest remaining gap vs IKEA PAX parity — sliding door pairs spanning multiple frames — while fixing three customer-visible bugs (currency symbol, stale copy, console.warn) and replacing Admin Analytics fake data with a real endpoint.

---

## Epic

Implement sliding door pairs with full UI/pricing/3D support, fix the DoorsPanel currency symbol bug, remove stale KALLAX copy, silence the production console.warn, document the missing Stripe env var, add a per-frame inline color picker, and wire Admin Analytics to real order data.

---

## Context

Investigation `investigation-2026-03-07-v2-gaps.md` confirmed that `DoorsPanel.tsx:40` hardcodes `type: 'hinged' as const`, leaving the schema's `DoorType = 'hinged' | 'sliding'` permanently unused. Sliding doors are IKEA PAX's primary door system and the most visible missing feature. Three other bugs were found: a `$` symbol instead of `€` in the door price display (`DoorsPanel.tsx:216`), a stale "KALLAX shelving configurator" mention in `HowItWorks.tsx:9`, and a `console.warn` at `PaxConfigurator.tsx:396` that leaks to every user's browser console. Admin Analytics (`admin/Analytics.tsx:4–19`) shows hardcoded mock revenue figures, which will mislead staff. Mobile is **explicitly out of scope** — desktop-only.

---

## Stories

### Story 1: Fix currency symbol, stale copy, and console.warn
**As a** configurator user, **I want** correct prices and accurate copy displayed, **so that** I trust the product and my browser console stays clean.

**Acceptance Criteria:**
- [ ] Given `DoorsPanel.tsx:216` currently renders `${totalPrice}`, when the fix is applied, then the door price displays as `€135.00` (euro symbol, two decimal places) not `$135`
- [ ] Given `HowItWorks.tsx:9` currently reads "Select between wardrobe or KALLAX shelving configurator", when the fix is applied, then it reads "Design your PAX wardrobe — choose frames, doors, handles, and interior fittings" (or similar PAX-only copy)
- [ ] Given `PaxConfigurator.tsx:396` currently calls `console.warn(...)` on layout overflow, when the fix is applied, then no message is logged to the browser console under normal use (the guard condition is retained — only the warn removed)
- [ ] Given `CLAUDE.md` Production Deployment env var table currently omits `VITE_STRIPE_PUBLISHABLE_KEY`, when the fix is applied, then it appears in the table with description "Stripe publishable key (`pk_live_...`) — required for Stripe.js in the browser; payment form degrades to simulate mode if absent"
- [ ] After all fixes, `tsc --noEmit` exits 0 and `npx vitest run` passes

**Out of scope:** Changing door pricing logic, modifying Stripe payment flow, mobile layout.
**Complexity:** S
**Specialist:** UI

---

### Story 2: Per-frame inline color picker
**As a** configurator user, **I want** to change the color of any individual frame after I've added it, **so that** I can mix frame colors without removing and re-adding frames.

**Acceptance Criteria:**
- [ ] Given a frame already in the list in `FramesPanel`, when I click a color swatch next to that frame row, then `frame.color` updates immediately and the 3D scene reflects the new color within one render frame
- [ ] Given the "Apply color to all frames" bulk action already exists, when I use the per-frame picker, then only that one frame changes (bulk action is unaffected)
- [ ] Given the frame list is rendered in `FramesPanel.tsx`, when the color picker is displayed, then it uses the same `catalogColors` filtered by `appliesTo.includes('frames')` as the add-frame form (no hardcoded colors)
- [ ] The per-frame color picker is a compact inline swatch row (≤ 6 swatches visible, wrapping if needed), not a full dropdown, consistent with existing Radix `RadioGroup` pattern
- [ ] After the change, `tsc --noEmit` exits 0

**Out of scope:** Per-door inline color change, per-handle inline color change, mobile layout.
**Complexity:** S
**Specialist:** UI

---

### Story 3: Sliding door pairs — schema, pricing, buildState
**As a** configurator user, **I want** to add a pair of sliding doors that spans multiple consecutive frames, **so that** my wardrobe can use the same sliding door system as the real IKEA PAX.

**Acceptance Criteria:**
- [ ] Given `shared/schema.ts` already has `DoorType = 'hinged' | 'sliding'`, when a sliding door is created, then `door.type === 'sliding'`, `door.frameId` holds the **first** frame id in the span, and a new field `door.spanFrameIds: string[]` contains all covered frame ids in order
- [ ] Given `shared/pricing.ts`, when a sliding door price is calculated, then `SLIDING_DOOR_PRICES` is keyed by total span width (e.g. 100 | 150 | 200 | 250 | 300 cm) and returns a base EUR price; color modifier is applied on top exactly as for hinged doors
- [ ] Given `shared/buildState.ts`, when `canAddSlidingDoor(state, spanFrameIds)` is called, then it returns false if: any frame in the span already has a door, the span includes a corner frame, the span is not a contiguous sequence of front-wall regular frames, or the total span width is not one of the supported sizes (100 | 150 | 200 | 250 | 300 cm)
- [ ] Given `removeFrameCascade`, when a frame in a sliding door's `spanFrameIds` is removed, then the entire sliding door (and any handle on it) is also removed — cascade must cover `spanFrameIds`, not just `frameId`
- [ ] After schema/pricing/buildState changes, `tsc --noEmit` exits 0 and `npx vitest run` passes (new tests for `canAddSlidingDoor` added to `shared/buildState.test.ts`)

**Out of scope:** Sliding doors on corner frames, sliding doors on side-wall frames, 3D rendering (covered in Story 4), UI panel (covered in Story 5).
**Complexity:** M
**Specialist:** Schema

---

### Story 4: Sliding door pairs — 3D rendering in Scene3D
**As a** configurator user, **I want** sliding doors to appear correctly in the 3D preview, **so that** I can visualise the finished wardrobe before ordering.

**Acceptance Criteria:**
- [ ] Given a sliding door spanning N frames, when rendered in `Scene3D.tsx`, then two door panels are shown: each panel is ~50% of the total span width, overlapping at the center by ~10 cm, at the same Z position as hinged door panels
- [ ] Given the existing hinged door rendering path uses `door.type` to select geometry, when `door.type === 'sliding'`, then a separate branch renders the two-panel sliding geometry (no regression to hinged path)
- [ ] Given door style options (plain/mirror/glass/frosted-glass/wood-effect), when a sliding door uses any style, then the material/color is applied identically to how hinged doors apply it
- [ ] Given a frame is removed that was part of a sliding door span, when the cascade runs, then no orphaned sliding door geometry remains in the scene on the next render
- [ ] After changes, `/scene-audit` returns 0 🔴 Critical findings (no geometry leaks, all geometries disposed)

**Out of scope:** Animated sliding motion, handle rendering on sliding doors (handles are not used on PAX sliding doors in real life — no handle slot on type=sliding).
**Complexity:** M
**Specialist:** 3D

---

### Story 5: Sliding door pairs — DoorsPanel UI
**As a** configurator user, **I want** a "Sliding Doors" tab in the Doors panel next to "Hinged Doors", **so that** I can choose between door types and configure a sliding pair across my selected frames.

**Acceptance Criteria:**
- [ ] Given the DoorsPanel, when rendered, then it has two tabs: "Hinged" (existing flow, unchanged) and "Sliding" (new flow)
- [ ] Given the "Sliding" tab, when a user selects consecutive front-wall regular frames by checkbox, then the total span width is computed and displayed (e.g. "3 × 100 cm = 300 cm span")
- [ ] Given an invalid selection (corner frame included, gap in span, unsupported total width, any frame already has a door), when the user attempts to add, then an inline error message explains why the selection is invalid and the "Add Sliding Doors" button is disabled
- [ ] Given a valid span selection, when style and color are chosen and "Add Sliding Doors" is clicked, then `onAddDoors` is called with a single `Door` object where `type='sliding'`, `frameId` = first frame id, `spanFrameIds` = all selected frame ids
- [ ] Given sliding doors already added, when shown in the "Current Doors" list, then each entry shows "Sliding pair · N cm span · [style] · [color]" with a remove button
- [ ] Given the existing hinged door flow in the "Hinged" tab, when sliding tab is active, then hinged tab state is preserved (no regression)
- [ ] After changes, `tsc --noEmit` exits 0

**Out of scope:** Per-panel color (both panels share one color), animated previews in panel, mobile layout.
**Complexity:** M
**Specialist:** UI

---

### Story 6: Real Admin Analytics endpoint
**As an** admin user, **I want** the Analytics page to show real revenue and order data, **so that** I can make business decisions based on accurate numbers.

**Acceptance Criteria:**
- [ ] Given a new `GET /api/admin/analytics` route in `server/routes.ts` protected by `requireAdmin`, when called, then it returns `{ data: { monthly: [{ month, revenue, orders }], topConfigurations: [{ name, orders, revenue }] } }` derived from `storage.listOrders()`
- [ ] Given `MemStorage`, when `listOrders()` is called, then the analytics endpoint groups orders by month (using `order.createdAt`) and sums `totalEur` to produce monthly revenue; top configurations are derived from `order.configurationId` (name = config name if set, else "Unnamed config")
- [ ] Given `admin/Analytics.tsx`, when mounted, then it fetches `/api/admin/analytics` using `apiRequest` + React Query, showing a `<Skeleton>` while loading and an actionable error state if the fetch fails
- [ ] Given no orders exist (MemStorage fresh start), when the analytics page loads, then it shows an empty-state message "No orders yet" rather than an error
- [ ] Given the hardcoded `MONTHLY` and `TOP_CONFIGS` arrays in `admin/Analytics.tsx:4–19`, when the fix is applied, then those static arrays are deleted and the UI is driven entirely by the API response
- [ ] After changes, `tsc --noEmit` exits 0

**Out of scope:** Date-range filtering, CSV export, revenue forecasting, PostgreSQL-specific aggregation queries.
**Complexity:** M
**Specialist:** Backend

---

## Task Breakdown

### Story 1 — Bug fixes
- [ ] `client/src/components/DoorsPanel.tsx:216` — change `${totalPrice}` to `€{totalPrice.toFixed(2)}`
- [ ] `client/src/components/HowItWorks.tsx:9` — replace KALLAX description with PAX-only copy
- [ ] `client/src/components/PaxConfigurator.tsx:396` — remove `console.warn(...)` line (keep the if-block guard logic if still useful, or remove entirely)
- [ ] `CLAUDE.md` — add `VITE_STRIPE_PUBLISHABLE_KEY` row to Production Deployment table
- [ ] Run `tsc --noEmit` + `npx vitest run` — verify 0 errors

### Story 2 — Per-frame inline color picker
- [ ] In `FramesPanel.tsx`, add a `onUpdateFrameColor?: (frameId: string, color: string) => void` prop
- [ ] Render an inline swatch row for each frame card in the list; use `catalogColors.filter(c => c.appliesTo.includes('frames'))`
- [ ] Wire `onUpdateFrameColor` to a new `handleUpdateFrameColor` in `PaxConfigurator.tsx` that sets `frame.color` for the matching frame id
- [ ] Pass `onUpdateFrameColor` from `PaxConfigurator` → `FramesPanel`
- [ ] Run `tsc --noEmit`

### Story 3 — Sliding doors schema + pricing + buildState
- [ ] `shared/schema.ts` — add `spanFrameIds?: string[]` to `Door` interface
- [ ] `shared/pricing.ts` — add `SLIDING_DOOR_PRICES: Record<100|150|200|250|300, number>` with realistic EUR base prices
- [ ] `shared/pricing.ts` — add `getSlidingDoorPrice(spanWidthCm: number): number` helper
- [ ] `shared/buildState.ts` — add `canAddSlidingDoor(state: BuildState, spanFrameIds: string[]): { ok: boolean; reason?: string }` with all validation rules
- [ ] `shared/buildState.ts` — update `removeFrameCascade` to also cascade-remove any door whose `spanFrameIds` includes the removed frameId
- [ ] `shared/buildState.test.ts` — add tests for `canAddSlidingDoor` (valid span, corner frame rejected, gap rejected, unsupported width rejected, frame-with-existing-door rejected)
- [ ] Run `tsc --noEmit` + `npx vitest run`

### Story 4 — Sliding doors 3D
- [ ] `client/src/components/Scene3D.tsx` — in the door rendering loop, add `if (door.type === 'sliding')` branch
- [ ] Compute `totalSpanWidth` from `door.spanFrameIds` (sum frame widths) in cm, convert to Three.js units
- [ ] Create two `BoxGeometry` panels: each `totalSpanWidth/2` wide, same height as frame, depth 2cm; offset left panel to start at span start, right panel at span end, both overlapping ~5 cm at center
- [ ] Apply same material selection logic as hinged doors (style → material map already exists)
- [ ] Dispose geometries on rebuild (follow existing dispose pattern)
- [ ] Run `/scene-audit` — verify 0 🔴 Critical

### Story 5 — Sliding doors UI (DoorsPanel)
- [ ] Wrap existing DoorsPanel content in a "Hinged" tab; add "Sliding" tab using Radix `Tabs`
- [ ] In "Sliding" tab: render a checklist of front-wall regular frames with checkboxes (filter out corner and side-wall frames)
- [ ] Compute span: verify contiguous order, sum widths, check supported sizes; show inline error if invalid
- [ ] Add style and color selectors (reuse hinged door style/color UI)
- [ ] "Add Sliding Doors" button calls `onAddDoors` with `[{ type: 'sliding', frameId: spanFrameIds[0], spanFrameIds, style, color }]`
- [ ] Current doors list: render sliding entries with "Sliding pair · Ncm" label and remove button
- [ ] Run `tsc --noEmit`

### Story 6 — Real analytics
- [ ] `server/routes.ts` — add `GET /api/admin/analytics` protected by `requireAdmin`
- [ ] Group `storage.listOrders()` results by `createdAt` month; compute `{ month: 'Jan', revenue: number, orders: number }[]`
- [ ] Group by `configurationId` for top configs; return top 5 by order count
- [ ] `client/src/pages/admin/Analytics.tsx` — delete static `MONTHLY` and `TOP_CONFIGS` arrays
- [ ] Add React Query `useQuery` call to `/api/admin/analytics` with loading skeleton and error state
- [ ] Handle empty state: show "No orders yet" when data arrays are empty
- [ ] Run `tsc --noEmit`

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | What are the exact EUR base prices for sliding door pairs? IKEA charges ~€130 for a 2-frame pair (100cm) to ~€250 for wider spans. Should we match IKEA pricing, use placeholder values, or leave as admin-configurable via the Pricing editor? | Story 3 | Product | Use these placeholder prices scaled from existing `DOOR_PRICES` in `shared/pricing.ts:24-45` (plain-100=€110 → sliding pairs at ~1.1× for the pair mechanism overhead): `100: 120, 150: 150, 200: 190, 250: 230, 300: 270`. Per-style multipliers apply (mirror/glass/frosted-glass/wood-effect same ratio as hinged). The admin Pricing editor can update values post-launch without code changes. | MEDIUM | RESOLVED |
| 2 | Should sliding doors support handles? IKEA PAX sliding doors have no handle slot — they use a built-in finger groove. The investigation recommends excluding handles from sliding doors. Confirm this is correct for our product. | Story 4, Story 5 | Product | No handles on sliding doors. `HANDLE_CATALOG` in `shared/pricing.ts:78-84` already includes `'none': { name: 'No Handle', description: 'Push-to-open', price: 0 }` — the product concept exists. In `HandlesPanel`, filter `doors` to only show `door.type === 'hinged'`; sliding doors are silently excluded. In the `Current Doors` list label in DoorsPanel, show "Push-to-open" instead of a handle slot. | HIGH | RESOLVED |
| 3 | For the per-frame color picker (Story 2), should the selected color swatch be shown as the frame card's background tint, or only as a highlighted radio button? Background tint gives richer visual feedback but requires a color-to-hex lookup at render time. | Story 2 | UX | Swatch row only — no background tint. CLAUDE.md states "No inline styles — Tailwind utility classes only". A full card background tint would need `style={{ background: hex }}` which violates that rule. The existing pattern in `DoorsPanel.tsx:196-210` uses colored circle swatches (`<span style={{ background: c.hex }} />` — a 14px circle, not a card fill) alongside RadioGroupItem — reuse that exact pattern for per-frame color rows. | HIGH | RESOLVED |

---

## Dependencies

- Story 3 (schema + pricing + buildState) must complete before Story 4 (3D) and Story 5 (UI) — both depend on `canAddSlidingDoor` and `spanFrameIds` type
- Story 1 and Story 2 are fully independent and can be implemented in parallel with Story 3
- Story 6 (analytics) is fully independent

---

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] `npx vitest run` passes (all tests green, new tests for `canAddSlidingDoor` included)
- [ ] No `console.log` or `console.warn` in committed files
- [ ] No `TODO` / `FIXME` in committed files
- [ ] `/scene-audit` returns 0 🔴 Critical (Scene3D was modified)
- [ ] DoorsPanel shows `€` not `$`
- [ ] HowItWorks contains no KALLAX reference
- [ ] Sliding doors appear in 3D preview across a multi-frame span
- [ ] Admin Analytics shows real order data (or empty state), not hardcoded numbers
- [ ] All story acceptance criteria checked off
