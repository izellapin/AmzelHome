# Investigation Report — AmzelHome vs IKEA PAX Gap Analysis
**Date:** 2026-02-26
**Area:** full — all configurator files cross-referenced against IKEA PAX specifications
**Companion search report:** `.claude/artifacts/search/search-2026-02-26-ikea-pax-wardrobe-specifications.md`

---

## Summary

AmzelHome has a functional 4-step wardrobe configurator (Frames → Doors → Handles → Interiors) with correct frame dimension enums and cascade deletion. However, the sliding door model is architecturally wrong (per-frame instead of per-spanning-pair), the 3D scene shows no interior items or doors, and the planner is missing IKEA's foundational "measure your space" step. Approximately 60% of KOMPLEMENT item types are missing from the schema.

---

## Current State

Read files: `shared/schema.ts`, `shared/buildState.ts`, `shared/pricing.ts`, `client/src/components/PaxConfigurator.tsx`, `client/src/components/FramesPanel.tsx`, `client/src/components/DoorsPanel.tsx`, `client/src/components/InteriorsPanel.tsx`.

**schema.ts** — defines `Width = 50|75|100`, `Height = 201|236`, `Depth = 35|58`, `FrameType = regular|corner`, `DoorType = hinged|sliding`, `HandleType = metal|leather|integrated`, `InteriorItemType = shelf|drawer|rail|basket`. Frame colors: `white|beige|gray`. Door colors: `white|beige|gray|black`. `BuildState` holds `globalHeight`, `globalDepth`, and arrays for frames/doors/handles/interiors.

**buildState.ts** — `canAccessStep()`, `getStepDisabledReason()`, `calculateTotalWidth()`, `canPlaceCornerFrame()`, `validateFrameContinuity()`, `removeFrameCascade()`. Cascade deletion is complete.

**pricing.ts** — `FRAME_PRICES[width][height][depth]`, `CORNER_FRAME_PRICES[height][depth]`, `DOOR_PRICES[style-width]`, `HANDLE_PRICES[type]`, `INTERIOR_PRICES[kind]`. All five lookup tables present and consistent.

**PaxConfigurator.tsx** — 4-tab layout. Left pane: `Scene3D`. Right pane: Tabs (Frames, Doors, Handles, Interiors). Footer: total width, total price, Add to Cart button. Global height/depth mutates all existing frames on change.

**FramesPanel.tsx** — Tabs: Regular (width + color selection) / Corner (orientation). Displays current frames list. No room-width constraint input.

**DoorsPanel.tsx** — Select-frame dropdown (regular frames only), then door type/style/color/panelWidth. Adds one door per frame. No sliding-pair logic.

**InteriorsPanel.tsx** — Select frame, then type (shelf/drawer/rail/basket) and y-position slider. Step is 3.2cm. No collision detection.

---

## Issues Found

- `shared/schema.ts:50` — `CORNER_FRAME_WIDTH = 100` but IKEA corner add-on unit is 53cm (20⅞"). Width is used for pricing and 3D positioning — incorrect value produces wrong price and geometry.
- `shared/schema.ts:54-61` — `Door` type has `frameId: string` which models one door per frame. Sliding doors in PAX span multiple frames as a pair (e.g., 150cm pair over two 75cm frames). The current model cannot represent this; adding a "sliding" door per individual frame is incorrect.
- `client/src/components/DoorsPanel.tsx:35` — `eligibleFrames = frames.filter(f => f.type === 'regular')` — this silently allows adding a sliding door to any single regular frame, which is architecturally wrong for the sliding pair model.
- `client/src/components/InteriorsPanel.tsx:42` — `const width = selectedFrame.type === 'regular' ? selectedFrame.width : selectedFrame.depth` — for corner frames this produces `depth` (35 or 58) as the interior item width, which is incorrect; a corner frame's interior should use the arm width.
- `client/src/components/InteriorsPanel.tsx:130-133` — `step={3.2}` on position slider is not a standard furniture mounting-hole pitch. Standard is 3.2cm but the label shows whole centimeters; mixing will produce non-integer y-positions (e.g., 96.0, 99.2, 102.4) that look odd in the parts list.
- `shared/buildState.ts:40-41` — `calculateTotalWidth` adds 50 for a corner frame ("only the 50cm front piece counts for horizontal width"). This is inconsistent with CORNER_FRAME_WIDTH=100 elsewhere and incorrect against IKEA spec (corner add-on is 53cm wide).

---

## Tech Debt

- `shared/buildState.ts:54` — `(f as any).orientation` — type assertion to access `orientation` on `Frame` type. Should use a type guard: `f.type === 'corner' && (f as CornerFrame).orientation`.
- `client/src/components/PaxConfigurator.tsx:53` — `globalHeight: newHeight as any` — type assertion on enum type. Should cast explicitly: `newHeight as Height`.
- `shared/schema.ts:77-78` — `width: Width | Cm` on `InteriorItem` — mixing a union of a branded type alias (`Width`) with a raw `number` (`Cm`) makes the type unclear. All interior widths should be `Cm` since items can be sized to any cm value.
- `shared/pricing.ts:56` — `const width = door.panelWidth || 50` — falls back to 50 if no panelWidth, which silently uses wrong price for sliding doors (sliding doors don't have panelWidth set).

---

## Gaps

Verified missing features (not implemented in any file):

**Schema gaps:**
- No `dark-gray` in frame/door color unions (`shared/schema.ts:35`)
- No `oak`, `birch`, `off-white` door color options (`shared/schema.ts:58`)
- No `SlidingDoorSpan` or equivalent type to represent a sliding door pair spanning multiple frames
- `InteriorItemType` missing: `shoe-shelf`, `pull-out-tray`, `hanging-shelf`, `glass-shelf` (`shared/schema.ts:70`)
- `HandleType` missing: `bar-128`, `bar-180`, `bar-352`, `knob`, `d-ring`, `none` (`shared/schema.ts:28`)
- Handle `color` missing: `brass`, `white` (`shared/schema.ts:67`) — `brass` is in pricing but not schema
- No `RoomDimensions` type for the wall-to-wall + ceiling input

**Planner UX gaps:**
- No Step 0 "Room setup": wall-to-wall width input, ceiling height input, room shape (flat/alcove/corner). IKEA starts here; AmzelHome starts directly at frame selection.
- No total-width validation against room width (no constraint on how many frames can be added)
- No frame color "apply to all" action — user must set color per frame individually
- No door hinge-side selection (left-open / right-open) for hinged doors
- No sliding door "pair" UI — should select which 2 (or more) frames the pair spans, not add per frame
- No interior collision detection — user can place two shelves at the same y-position
- No final summary/parts-list step before "Add to Cart" — IKEA shows full SKU list

**3D visualization gaps:**
- Doors are not rendered in `Scene3D.tsx` (no door geometry added to scene)
- Interior items (shelves, drawers, rails) are not rendered in `Scene3D.tsx`
- Handles are not rendered in `Scene3D.tsx`
- No visual zone indicators inside frames (hanging zone height, shelf zone)

**Pricing gaps:**
- `DOOR_PRICES` only covers hinged door sizes — no sliding door pair pricing (`shared/pricing.ts:23-33`)
- `HANDLE_PRICES` has only 3 entries vs 6+ needed (`shared/pricing.ts:35-39`)
- `INTERIOR_PRICES` missing 4 new item types (`shared/pricing.ts:41-46`)
- No price entry for `dark-gray` frame/door surcharge (IKEA charges more for dark finishes)

---

## Risk Areas

- **Sliding door architecture** — Current `Door.frameId` model cannot be migrated to a spanning-pair model without breaking the doors array. Any work done building out per-frame sliding door UI will be thrown away. Must fix schema before building door UI.
- **CORNER_FRAME_WIDTH = 100 propagates through pricing and 3D** — `getFramePrice` at `shared/pricing.ts:49-51` uses `CORNER_FRAME_PRICES[height][depth]` (no width involved), so pricing is safe. But `calculateTotalWidth` at `buildState.ts:40` uses 50 for corners. And 3D positioning will use the wrong width. Two different values (100 and 50) are used for the same thing — a fix requires choosing one canonical source.
- **Interior y-position conflicts** — No collision detection means users can add 5 shelves all at y=100cm. When this is rendered in 3D (future work) all would overlap visually. Should add a check in `handleAddInterior` in `PaxConfigurator.tsx:163`.
- **handleAddDoor allows duplicate doors per frame** — `PaxConfigurator.tsx:126-134` checks `targetFrame.type !== 'regular'` but does not check if a door already exists for that frame. A frame can accumulate multiple doors silently.

---

## Recommendations

| Priority | Item | Why | Complexity |
|----------|------|-----|------------|
| 1 | Fix `CORNER_FRAME_WIDTH` to 53cm and reconcile `calculateTotalWidth` | Wrong value in schema propagates to price display and 3D positioning | S |
| 2 | Redesign sliding door model: add `SlidingDoorSpan` type, remove sliding from per-frame `Door` | Architectural correctness; all future sliding door work depends on this | M |
| 3 | Add Step 0 "Room Setup" (wall-to-wall width + ceiling height input) | Biggest UX gap vs IKEA; gates frame count and creates realistic constraint | M |
| 4 | Add `dark-gray` to frame and door color unions + pricing | Missing color that IKEA promotes heavily | S |
| 5 | Add `shoe-shelf`, `pull-out-tray`, `hanging-shelf`, `glass-shelf` to `InteriorItemType` + pricing | Completes KOMPLEMENT catalog for MVP | S |
| 6 | Expand `HandleType` to `bar-128 | bar-180 | bar-352 | knob | d-ring | none` | Handles step feels bare with 3 options | S |
| 7 | Render interiors (shelves, rails, drawers) in `Scene3D.tsx` | Currently invisible in 3D — key differentiator for the configurator | M |
| 8 | Render doors in `Scene3D.tsx` | Doors are added but never shown in 3D view | M |
| 9 | Add interior collision detection in `PaxConfigurator.tsx:handleAddInterior` | Prevent invalid configurations silently | S |
| 10 | Add duplicate-door guard in `PaxConfigurator.tsx:handleAddDoor` | Prevents state corruption | S |
| 11 | Add final summary/parts list view before "Add to Cart" | Matches IKEA planner UX, increases conversion trust | L |
| 12 | Replace `(f as any).orientation` with type guard in `buildState.ts:54` | Tech debt / type safety | S |

---

## Hand-off

```
/pm "Implement IKEA PAX-equivalent wardrobe builder features based on gap analysis" \
  --investigation investigation-2026-02-26-pax-gap-analysis.md
```

This will generate a sprint brief covering Priorities 1–10 above, excluding cart/checkout and user profile logic per project scope.
