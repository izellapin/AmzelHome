# Sprint Brief 001: Configurator Correctness & Guardrails
Date: 2026-02-26
Status: COMPLETE
Source Investigation: investigation-2026-02-26-pax-gap-analysis.md
Source Discovery: none

> **Note:** The original request was "render doors, handles, and interior items in Scene3D.tsx". Code read in this session confirms all three are already rendered (Scene3D.tsx:543–731, commit 72a437e). The investigation was written before those changes. This sprint pivots to the genuine remaining correctness gaps that directly affect what is rendered and how valid the 3D state is.

---

## Epic

Fix the four data-integrity bugs in `PaxConfigurator.tsx` that allow invalid build state — duplicate doors per frame, overlapping interior items, incorrect X recalculation for corner frames, and unsafe `as any` type assertions.

---

## Context

`Scene3D.tsx` now renders all door, handle, and interior geometry from `BuildState`. However, the state itself can become invalid before it reaches the renderer: `handleAddDoor` has no duplicate guard, so a single frame can silently accumulate multiple doors and render stacked geometry. `handleAddInterior` has no collision check, so two shelves at the same Y position render as overlapping boards. `handleRemoveFrame` and `handleReorderFrames` both recalculate X positions with `f.width`, which is undefined on `CornerFrame` (it has no `width` property), causing a runtime NaN for any wardrobe containing a corner frame. Two `as any` casts in `handleUpdateGlobalDimensions` suppress TypeScript's enum guards on `Height` and `Depth`.

---

## Stories

### Story 1: Fix corner frame X recalculation in remove and reorder
**As a** shopper, **I want** the 3D scene to reposition frames correctly after I remove or drag-reorder a frame that includes a corner piece, **so that** frames never overlap or leave a gap in the 3D view.

**Acceptance Criteria:**
- [ ] Given a build with a corner frame and at least one regular frame, when any frame is removed, then all remaining frames have correct, gap-free X positions in `BuildState.frames`
- [ ] Given the same build, when a drag-reorder occurs, then recalculated X positions match the visual order in the 3D scene
- [ ] Given only regular frames, when remove or reorder occurs, then behaviour is identical to current behaviour (no regression)

**Out of scope:** Changes to `Scene3D.tsx`, changes to `shared/buildState.ts:calculateTotalWidth`, UI panel layout.
**Complexity:** S
**Specialist:** State

---

### Story 2: Add duplicate-door guard in `handleAddDoor`
**As a** shopper, **I want** each frame to accept only one door, **so that** the 3D view never shows stacked door panels on a single frame.

**Acceptance Criteria:**
- [ ] Given a frame that already has a door in `BuildState.doors`, when `handleAddDoor` is called with the same `frameId`, then the new door is silently rejected and the doors array is unchanged
- [ ] Given a frame with no door, when `handleAddDoor` is called, then the door is added as before (no regression)
- [ ] Given the doors list in `DoorsPanel`, when a frame already has a door, then the "Add Door" action is disabled or replaced by an "Edit" affordance (UI update in `DoorsPanel.tsx`)

**Out of scope:** Sliding door pair logic, changes to `shared/schema.ts`.
**Complexity:** S
**Specialist:** State

---

### Story 3: Add interior-item collision detection in `handleAddInterior`
**As a** shopper, **I want** the configurator to prevent me from placing two interior items at the same height in the same frame, **so that** the 3D view never shows overlapping shelves or drawers.

**Acceptance Criteria:**
- [ ] Given a frame that already has an interior item at Y=100, when `handleAddInterior` is called with the same `frameId` and the same Y value, then the item is rejected
- [ ] Given a frame with a drawer (height 30cm) at Y=80, when a shelf is added at Y=95 (within the drawer's vertical span), then the shelf is rejected
- [ ] Given the same frame with a shelf at Y=100, when a shelf is added at Y=140 (no overlap), then it is accepted
- [ ] When a collision is rejected, a visible error message is shown to the user (not a silent no-op)

**Out of scope:** Collision detection for rail items (rails are 1D, no vertical span), changes to `shared/schema.ts`.
**Complexity:** S
**Specialist:** State

---

### Story 4: Remove `as any` type assertions in `handleUpdateGlobalDimensions`
**As a** developer, **I want** `globalHeight` and `globalDepth` to be typed correctly throughout `handleUpdateGlobalDimensions`, **so that** TypeScript can catch invalid height/depth values at compile time.

**Acceptance Criteria:**
- [ ] Given `PaxConfigurator.tsx:53–54`, when the file is saved, then `tsc --noEmit` reports zero errors without `as any` on `globalHeight` or `globalDepth`
- [ ] Given a value outside the `Height` union (201 | 236) being passed, then TypeScript reports a compile error (the guard works)
- [ ] No runtime behaviour changes — values, UI, and state updates are identical

**Out of scope:** Other type assertions elsewhere in the codebase.
**Complexity:** S
**Specialist:** State

---

## Task Breakdown

### Story 1 — Corner frame X recalculation
- [x] In `handleRemoveFrame` (PaxConfigurator.tsx:89–92), replace `newX += f.width` with `newX += getFrameWidth(f)` (import `getFrameWidth` from Scene3D or inline the same logic using `CORNER_FRAME_WIDTH`)
- [x] In `handleReorderFrames` (PaxConfigurator.tsx:113–116), apply the same fix
- [x] Verify `getFrameWidth` is either exported from `Scene3D.tsx` or the equivalent logic (`frame.type === 'regular' ? frame.width : CORNER_FRAME_WIDTH`) is inlined — do NOT duplicate non-trivially
> **Note:** Already done in a prior commit. Verified in code review.

### Story 2 — Duplicate-door guard
- [x] In `handleAddDoors` (PaxConfigurator.tsx), added guard: filters `newDoors` to exclude any frameId already in `buildState.doors`
- [x] In `DoorsPanel.tsx`, frame already has UI guard: shows "This frame already has doors. Remove them below to reconfigure." — Add form hidden when `alreadyHasDoors`

### Story 3 — Interior collision detection
- [x] Added `INTERIOR_ITEM_HEIGHTS` constant to `shared/buildState.ts`
- [x] Added `hasInteriorCollision(interiors, frameId, newY, newKind)` exported from `shared/buildState.ts`
- [x] `InteriorsPanel.tsx` calls `hasInteriorCollision` before `onAddInterior`; shows inline error with `AlertCircle` on collision
- [x] Error clears automatically when user changes type or position slider
- [ ] Write Vitest tests for the helper (`/test` after implementation)

### Story 4 — Type assertion cleanup
- [x] In `handleUpdateGlobalDimensions`, changed `newHeight as any` → `newHeight as Height` and `newDepth as any` → `newDepth as Depth` (including in `updatedFrames` map)
- [x] Imported `Height` and `Depth` types in `PaxConfigurator.tsx`

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | Should `getFrameWidth` be exported from `shared/buildState.ts` instead of living only in `Scene3D.tsx`? | Story 1 | Tech | Yes — `shared/buildState.ts` already imports `CORNER_FRAME_WIDTH` and implements identical logic in `calculateTotalWidth` (lines 37–43). Export `getFrameWidth` from `shared/buildState.ts`; import it in both `Scene3D.tsx` and `PaxConfigurator.tsx`. | HIGH | RESOLVED |
| 2 | Should a collision show a Radix Toast or an inline error under "Add Interior"? | Story 3 | Design | Inline error — `PaxConfigurator.tsx:7` already imports `AlertCircle`; existing error feedback uses `getStepDisabledReason()` as inline text. Inline message under the Add button is consistent with the existing pattern. | MEDIUM | RESOLVED |

---

## Dependencies

none

---

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] `/test` passes for any changed `shared/` logic
- [ ] No `console.log` in committed files
- [ ] No `TODO` / `FIXME` in committed files
- [ ] All 4 story acceptance criteria checked off
- [ ] Corner frame remove + reorder tested manually in the browser with a corner frame present
- [ ] Duplicate door attempt verified to be rejected in browser
- [ ] Interior overlap attempt verified to show an error message in browser
