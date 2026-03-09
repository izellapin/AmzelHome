# Investigation: UX Bugs & Admin Architecture — Post User Review
Date: 2026-03-07
Area: full

---

## Summary

User review surfaced 10 issues across three areas: Scene3D rendering bugs (shoe-shelf axis, side-wall interiors/doors, drag-drop gating, camera behaviour), admin product architecture (flat catalog entries need product+variant+stock model), and admin Pricing page duplication. All 10 are derivable from the codebase and require no new external dependencies. Three are S-complexity fixes; four are M-complexity; three are L-complexity (product/variant model, door rendering on side walls, and camera final behaviour).

---

## Current State

### Drag-Drop System
`Scene3D.tsx` registers `onMouseDown/Move/Up` in the setup effect (empty dependency array, line 613–616). The handlers read `framesRef.current`, `dragStateRef.current`, and `pendingDragRef.current`. The `Scene3DProps` interface (lines 62–78) has no `activeTab` or `currentStep` prop. Drag is therefore always active regardless of which tab is selected in `PaxConfigurator.tsx`. The actual free-positioning logic (collision detection, ghost mesh, wall switching) is correct — the issue is that drag fires on Doors/Handles/Interiors tabs too.

### Side-Wall Frame Rendering
`Scene3D.tsx` sorts frames into `frontFrames`, `rightSideFrames`, `leftSideFrames` and iterates `sortedFrames` (lines 886–889). The right-side branch at line 904 returns early after rendering the frame group — no interior or door rendering. The left-side branch at line 921 does the same. Interior rendering (lines 943–987) and door rendering (lines 989–1130) live exclusively inside the front-wall `frame.type === 'regular'` block (line 939). Result: any interior item or door added to a side-wall frame renders correctly in state but is completely invisible in the 3D scene.

### Shoe-Shelf Rotation Bug
`Scene3D.tsx:976`: `shoeShelfMesh.rotation.z = 0.26`. Rotating on the world Z-axis tilts the shelf sideways (visible as a diagonal slant in the front view). The intended behaviour for a shoe shelf is a forward tilt (angled shelf), which requires rotation on the X-axis: `shoeShelfMesh.rotation.x = 0.26`.

### Camera Behaviour
- **Initial position**: line 172 sets `camera.position.set(-80, 100, 300)`, `camera.lookAt(0, 100, 0)`. This gives a left-wall-corner perspective before any frames exist.
- **Empty-state effect**: the `useEffect([frames])` at line 1321 fires immediately on mount with `frames.length === 0` and sets camera to `(0, 100, 250)` looking at `(0, 100, 0)` — 250 cm depth, centred on origin.
- **Frame-add repositioning**: when the first frame is added, `cameraKey` changes from `0:0`, and the camera goes to `cameraX = minX − 80`, `distance = 300` (lines 1361–1363). Subsequent frame adds also trigger repositioning since `frames.length` and `totalFrontWidth` both change. The fixed `distance = 300` causes the camera to zoom back in to 300 regardless of how far the user had previously panned/zoomed.
- `skipCameraUpdateRef.current` prevents jumps during drag (correct), but it is never set when adding frames via the UI.

### Admin Products Architecture
`client/src/pages/admin/Products.tsx` defines four flat catalog interfaces (`CatalogFrameEntry`, `CatalogDoorEntry`, `CatalogHandleEntry`, `CatalogInteriorEntry`). Each entry is a single row with `priceEur` inline. There is no product/variant grouping and no `stock` field. For PAX parity, frames should be a product (e.g., "PAX Frame") with `(height × depth)` combinations as variants, each with stock. Doors should be a product (e.g., "VIKEDAL Door — Mirror") with widths as variants and stock.

### Admin Pricing Page
`client/src/pages/admin/Pricing.tsx` (283 lines) provides inline price editing for all four catalog categories by calling the same `PUT /api/admin/catalog/{entity}/{id}` endpoints as the Products page. It is purely redundant — if price editing moves into the product/variant detail in Products.tsx (as it should), Pricing.tsx has no remaining purpose.

---

## Issues Found

- `client/src/components/Scene3D.tsx:62–78` — `Scene3DProps` has no `activeTab` prop; drag always active on all tabs
- `client/src/components/Scene3D.tsx:904–937` — side-wall frame rendering blocks return early without rendering interiors or doors
- `client/src/components/Scene3D.tsx:976` — `shoeShelfMesh.rotation.z = 0.26` tilts shelf sideways; should be `rotation.x`
- `client/src/components/Scene3D.tsx:1331–1333` — camera key changes on every frame add (`frames.length` component), triggering zoom on frame add; should only trigger on first frame (0→1 transition)
- `client/src/components/Scene3D.tsx:1361–1363` — `distance = 300` is fixed, does not scale with wardrobe width; wide wardrobes zoom in
- `client/src/components/Scene3D.tsx:172` — initial camera `(-80, 100, 300)` is left-corner offset; acceptable but pre-empted by the effect on line 1369 anyway
- `client/src/pages/admin/Products.tsx` — no `stock` field on any catalog entry; no product/variant grouping
- `client/src/pages/admin/Pricing.tsx` — entire page duplicates price editing from Products.tsx; should be removed

## Tech Debt

- `client/src/components/Scene3D.tsx:976` — `rotation.z = 0.26` is a magic number with no comment explaining intended angle
- `client/src/pages/admin/Pricing.tsx` — 283-line file that becomes dead code once prices live on product variants
- `client/src/pages/admin/Products.tsx` — flat `priceEur` inline on catalog entries instead of on variants

---

## Gaps

- Side-wall frames: no door rendering in 3D scene (doors can be saved in state but never rendered for side-wall frames)
- Side-wall frames: no interior rendering in 3D scene
- Scene3D: no tab awareness — drag fires outside Frames tab
- Admin: no stock field on any catalog variant
- Admin: no product+variant grouping for frames or doors

---

## Risk Areas

- Removing admin/Pricing.tsx removes the nav link too — `client/src/pages/admin/index.tsx` must be updated and the Pricing route in `client/src/App.tsx` must be deleted
- Adding door rendering to side-wall frames requires rotating door meshes by ±90°; sliding door span logic reads `frame.x` as Z-axis on side walls, making span width calculation non-trivial
- Stock tracking requires a new `stock` column on catalog variant tables — Drizzle migration and storage interface update needed

---

## Recommendations

| Priority | Item | Why | Complexity |
|----------|------|-----|------------|
| 1 | Fix shoe-shelf rotation: `rotation.z` → `rotation.x` at Scene3D.tsx:976 | Visible geometry bug on every shoe-shelf interior item | S |
| 2 | Disable drag-drop outside Frames tab: add `activeTab` prop to Scene3DProps, gate `onMouseDown` | Drag fires during Doors/Handles/Interiors steps — confusing UX | S |
| 3 | Fix camera: no zoom on frame add — only reposition on 0→1 transition; scale `distance` to total width | Every frame add jumps camera position | M |
| 4 | Render interiors on side-wall frames in Scene3D | Items saved in state are invisible in 3D — broken UX | M |
| 5 | Render doors on side-wall frames in Scene3D | Doors assigned to side-wall frames are invisible in 3D | M |
| 6 | Admin: add `stock` field to catalog variant entries (schema + storage + API + Products.tsx UI) | PAX parity requires per-variant stock tracking | L |
| 7 | Admin: product+variant grouping for frames (Frame product → height×depth variants) and doors (style → width variants) | Current flat list shows 18+ frame rows with no logical grouping | L |
| 8 | Remove admin/Pricing.tsx; move price editing into Products.tsx variant detail | Duplicate page adds maintenance cost | S |

---

## Hand-off

```
/pm "Sprint 011 — Fix shoe-shelf rotation, disable drag outside Frames tab, fix camera zoom-on-frame-add, render interiors and doors on side-wall frames in Scene3D, add stock field to catalog variants, product+variant grouping for frames and doors in admin, remove admin Pricing page" --investigation investigation-2026-03-07-ux-bugs.md
```
