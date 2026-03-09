# Sprint Brief 011: Scene3D UX Fixes & Admin Product Architecture
Date: 2026-03-07
Status: READY
Source Investigation: investigation-2026-03-07-ux-bugs.md
Source Discovery: none

> **Goal:** Fix all Scene3D rendering and UX bugs surfaced in the first full user review (shoe-shelf, drag-drop, side-wall items, camera) and upgrade the admin product model to support per-variant stock tracking with product/variant grouping — removing the redundant Pricing page.

---

## Epic

Eliminate all rendering and UX bugs from the first user review and replace the flat admin catalog with a product+variant+stock model to reach PAX parity.

---

## Context

The first full user review of the configurator identified 10 issues. Five are in Scene3D.tsx: a shoe-shelf rotated on the wrong axis (Z instead of X), drag-drop active on all tabs instead of only the Frames tab, side-wall frame interiors and doors missing from the 3D render (items exist in state but are invisible), and camera jumping on every frame add instead of only the first. Three are in the admin panel: the flat catalog has no stock field, no product/variant grouping, and a separate Pricing page that duplicates price editing already present in Products. The investigation confirmed all fixes are self-contained within the existing stack. A `stockQty` integer column is added to all four catalog tables (`catalogFramesTable`, `catalogDoorsTable`, `catalogHandlesTable`, `catalogInteriorsTable`) for PAX-parity inventory completeness.

---

## Stories

### Story 1: Scene3D rendering and UX fixes
**As a** configurator user, **I want** the 3D scene to accurately show all interior items and doors on side-wall frames, with drag only active on the Frames tab, shoe shelves tilted correctly, and the camera staying steady after the first frame is placed, **so that** the visual accurately represents the wardrobe I am designing.

**Acceptance Criteria:**
- [ ] Given `shoeShelfMesh.rotation.z = 0.26` at `Scene3D.tsx:976`, when the fix is applied, then `shoeShelfMesh.rotation.z` is removed and `shoeShelfMesh.rotation.x = 0.26` is set; the shoe shelf appears as a forward-tilted angled shelf in the 3D view
- [ ] Given `Scene3DProps` has no `activeTab` prop (lines 62–78), when the fix is applied, then `activeTab: BuildStep | 'summary'` is added to `Scene3DProps`; `PaxConfigurator.tsx` passes `activeTab={activeTab}` to `<Scene3D>`; and `onMouseDown` in Scene3D skips drag initiation unless `activeTab === 'frames'`
- [ ] Given side-wall frame rendering (lines 904–937) returns early without interior rendering, when a side-wall frame has interior items, then those items are rendered in the 3D scene rotated 90° to match the frame orientation
- [ ] Given side-wall frame rendering (lines 904–937) returns early without door rendering, when a hinged door is assigned to a side-wall frame, then the door panel is rendered in the 3D scene at the correct rotated position; sliding doors remain front-wall only (guard in `buildState.ts:158–160` is unchanged)
- [ ] Given `cameraKey = '${frames.length}:${totalFrontWidth}'` at line 1331, when more than one frame exists, then adding another frame does NOT trigger camera repositioning; the camera only repositions on the 0→1 transition (first frame added) and uses `distance = Math.max(totalFrontWidth * 1.5, 500)` to give generous room for wardrobe growth
- [ ] After all fixes, `tsc --noEmit` exits 0 and the 3D scene renders without console errors

**Out of scope:** Mobile layout, corner frame door rendering (corner frames have no door support in the schema), sliding doors on side-wall frames, canvas screenshot accuracy.
**Complexity:** M
**Specialist:** 3D

---

### Story 2: Admin product/variant model with stock tracking
**As an** admin, **I want** to manage all catalog items as products with variants and a stock quantity per variant, and see frames grouped by width and doors grouped by style, **so that** I can track inventory at the variant level and use a clear product catalogue instead of a flat list of 20+ rows.

**Acceptance Criteria:**
- [ ] Given the four catalog tables in `shared/schema.ts` have no `stockQty` column, when the fix is applied, then `stockQty: integer("stock_qty").notNull().default(0)` is added to `catalogFramesTable`, `catalogDoorsTable`, `catalogHandlesTable`, and `catalogInteriorsTable`; `tsc --noEmit` exits 0
- [ ] Given `MemStorage` returns catalog entries without `stockQty`, when the fix is applied, then all four `GET /api/admin/catalog/*` and `GET /api/catalog/*` endpoints include `stockQty` in every entry; all four `PUT /api/admin/catalog/*/:id` endpoints accept and persist `stockQty`
- [ ] Given `Products.tsx` shows frames as a flat table of 18+ rows, when the fix is applied, then frames are grouped by `widthCm` (4 product groups: 50 cm, 75 cm, 100 cm, Corner); each group is expandable to show `heightCm × depthCm` variants with inline stock quantity editing (integer input, ≥ 0) and inline price editing (same pattern as existing `PriceCell`)
- [ ] Given `Products.tsx` shows doors as a flat table, when the fix is applied, then doors are grouped by `style` (5 product groups: plain, mirror, glass, frosted-glass, wood-effect); each group is expandable to show `panelWidthCm` variants with inline stock and price editing
- [ ] Given handles and interiors are shown as flat lists in Products.tsx, when the fix is applied, then handles show a `stockQty` editable field per entry and interiors show a `stockQty` editable field per entry (no grouping required for these — they have no size variants)
- [ ] Given stock quantity can be edited inline, when an admin saves a new stock value, then the relevant `PUT /api/admin/catalog/*/:id` is called with `{ stockQty: number }` and the value persists; a "Saved ✓" flash is shown
- [ ] After changes, `tsc --noEmit` exits 0

**Out of scope:** Stock enforcement at checkout (out-of-stock items still selectable in this sprint), low-stock alerts, bulk stock import.
**Complexity:** L
**Specialist:** Schema, Backend, UI

---

### Story 3: Remove admin Pricing page
**As an** admin, **I want** to manage prices only from the Products page, **so that** I do not maintain two separate pages that edit the same data.

**Acceptance Criteria:**
- [ ] Given `client/src/pages/admin/Pricing.tsx` exists (283 lines), when the fix is applied, then the file is deleted; no TypeScript errors remain
- [ ] Given the Pricing route exists in `client/src/App.tsx`, when the fix is applied, then the `/admin/pricing` route is removed from App.tsx
- [ ] Given the Pricing nav link exists in `client/src/pages/admin/index.tsx`, when the fix is applied, then the Pricing link is removed from the admin sidebar/nav; navigating to `/admin/pricing` returns the 404 page
- [ ] After changes, `tsc --noEmit` exits 0

**Out of scope:** Migrating inline price editing from Pricing.tsx to Products.tsx (Story 2 covers this; Story 3 only removes the file).
**Complexity:** S
**Specialist:** UI

---

## Task Breakdown

### Story 1 — Scene3D fixes
- [ ] `client/src/components/Scene3D.tsx:976` — change `shoeShelfMesh.rotation.z = 0.26` to `shoeShelfMesh.rotation.x = 0.26`
- [ ] `client/src/components/Scene3D.tsx:62–78` — add `activeTab?: BuildStep | 'summary'` to `Scene3DProps`; add `activeTabRef` (same pattern as `framesRef`); gate `pendingDragRef.current = {...}` in `onMouseDown` behind `if (activeTabRef.current !== 'frames') return`
- [ ] `client/src/components/PaxConfigurator.tsx` — pass `activeTab={activeTab}` to `<Scene3D>` (line ~494)
- [ ] `client/src/components/Scene3D.tsx:904–918` — after `frameGroup.add(frameGroup3D)` for right-side wall, add interior rendering block mirroring lines 943–987 with items rotated to match `frameGroup3D.rotation.y`; add hinged door rendering block at the correct rotated position
- [ ] `client/src/components/Scene3D.tsx:921–936` — same for left-side wall frames
- [ ] `client/src/components/Scene3D.tsx:1331–1333` — change camera key to `'first:' + (frames.length > 0 ? '1' : '0')`; update distance formula to `Math.max(totalFrontWidth * 1.5, 500)` (no-corner path line 1363; corner path line 1357)
- [ ] Run `tsc --noEmit`

### Story 2 — Admin product architecture
- [ ] `shared/schema.ts` — add `stockQty: integer("stock_qty").notNull().default(0)` to all four catalog tables
- [ ] `server/storage.ts` — update `MemStorage` seed data and `IStorage` interface to include `stockQty` on all four entity types; update all four `PUT /api/admin/catalog/*/:id` handlers to persist `stockQty`
- [ ] `server/routes.ts` — add optional `stockQty: z.number().int().min(0)` to Zod validation schemas for all four catalog entity PUT endpoints
- [ ] `client/src/pages/admin/Products.tsx` — group frames by `widthCm` (accordion), doors by `style` (accordion); add inline `StockCell` component (integer input ≥ 0, same UX as `PriceCell`); render `StockCell` per variant for frames and doors; add `StockCell` per row for handles and interiors
- [ ] Run `tsc --noEmit`

### Story 3 — Remove Pricing page
- [ ] Delete `client/src/pages/admin/Pricing.tsx`
- [ ] Remove Pricing import and route from `client/src/App.tsx`
- [ ] Remove Pricing nav link from `client/src/pages/admin/index.tsx`
- [ ] Run `tsc --noEmit`

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | After the 0→1 camera transition, should adding more frames ever reposition the camera, or remain static? | Story 1 | Design | Camera repositions ONLY on 0→1 transition. At that moment use `distance = Math.max(totalFrontWidth * 1.5, 500)` to give generous room for wardrobe growth. User controls camera after first frame is placed — PAX parity: IKEA's configurator doesn't auto-pan on frame add. | MEDIUM | RESOLVED |
| 2 | Should Frame width or a single "PAX Frame" be the product-level differentiator in admin grouping? | Story 2 | Product | Width = product differentiator (4 products: 50 cm, 75 cm, 100 cm, Corner), height×depth = variants. This matches IKEA PAX exactly — each PAX width is a separate product page with size options. User directive is explicit PAX parity. | HIGH | RESOLVED |
| 3 | Should `stockQty` be added only to frames and doors, or also to handles and interiors? | Story 2 | Product | Add `stockQty` to all four catalog tables. Handles and interiors are physical products that require stock tracking for PAX parity. A half-measure creates inconsistency in the admin and would require a second migration later. | MEDIUM | RESOLVED |

---

## Dependencies

- Story 1 is fully independent.
- Story 2 depends on `shared/schema.ts` changes completing before `server/storage.ts` and `Products.tsx` changes.
- Story 3 is independent of Story 2 — Pricing.tsx deletion can happen in parallel with Story 2.
- Sprint-010 Story 1 (currency bugs + handleAddDoors guard) and Story 2 (end-user auth) are not yet implemented — they remain on the Sprint 010 backlog and are independent of this sprint.

---

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] `npx vitest run` passes (all tests green)
- [ ] No `console.log` or `console.warn` in committed files
- [ ] No `TODO` / `FIXME` in committed files
- [ ] Shoe shelf renders as forward-tilted angled shelf (not sideways)
- [ ] Drag-drop does not activate on Doors / Handles / Interiors / Summary tabs
- [ ] Interior items render on side-wall frames in 3D
- [ ] Hinged doors render on side-wall frames in 3D
- [ ] Adding a 2nd, 3rd, ... frame does not move the camera
- [ ] `GET /api/admin/catalog/frames` includes `stockQty` on every entry
- [ ] `GET /api/admin/catalog/handles` includes `stockQty` on every entry
- [ ] Admin Products page shows frames grouped by width and doors grouped by style
- [ ] Admin Products page has inline stock quantity editing per variant
- [ ] `/admin/pricing` route returns 404
- [ ] All story acceptance criteria checked off
