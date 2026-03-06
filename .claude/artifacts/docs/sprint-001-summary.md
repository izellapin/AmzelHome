# Sprint 001 Summary: Configurator Correctness and Guardrails

Date: 2026-02-26
Status: COMPLETE
Source: sprint-001.md
Investigation: investigation-2026-02-26-pax-gap-analysis.md

---

## Problem It Solved

The 3D scene already rendered doors, handles, and interior geometry — but the `BuildState` driving that scene could become invalid before reaching the renderer. A single frame could silently accumulate multiple doors (stacked geometry in 3D), two shelves could land at the same Y position (overlapping boards), and removing or reordering a corner frame produced NaN X positions because `f.width` is undefined on `CornerFrame`. Two `as any` casts suppressed TypeScript's enum guards on `Height` and `Depth`.

---

## Stories Delivered

### Story 1: Corner frame X recalculation (DONE)
Fixed `handleRemoveFrame` and `handleReorderFrames` in `PaxConfigurator.tsx` to use `getFrameWidth(f)` instead of `f.width`. `getFrameWidth` was exported from `shared/buildState.ts` (which already had the equivalent logic in `calculateTotalWidth`) so both `Scene3D.tsx` and `PaxConfigurator.tsx` share one source of truth.

### Story 2: Duplicate-door guard (DONE)
`handleAddDoors` now filters `newDoors` to exclude any `frameId` already present in `buildState.doors`. `DoorsPanel.tsx` hides the add form and shows "This frame already has doors. Remove them below to reconfigure." when `alreadyHasDoors` is true.

### Story 3: Interior collision detection (DONE)
Added `INTERIOR_ITEM_HEIGHTS` constant and `hasInteriorCollision(interiors, frameId, newY, newKind)` to `shared/buildState.ts`. `InteriorsPanel.tsx` calls the helper before `onAddInterior` and shows an inline `AlertCircle` error on collision. Error clears automatically when the user changes type or slider position.

Note: the sprint task "Write Vitest tests for the helper" remains `[ ]` — not done. This is carried into sprint-008.

### Story 4: Type assertion cleanup (DONE)
`handleUpdateGlobalDimensions` in `PaxConfigurator.tsx` changed from `newHeight as any` / `newDepth as any` to `newHeight as Height` / `newDepth as Depth`. `Height` and `Depth` types are now imported.

---

## Key Files Created or Modified

- `shared/buildState.ts` — added `INTERIOR_ITEM_HEIGHTS`, `hasInteriorCollision`; exported `getFrameWidth`
- `client/src/components/PaxConfigurator.tsx` — corner frame X fix; duplicate-door guard; type assertion cleanup; imported `Height`, `Depth`
- `client/src/components/DoorsPanel.tsx` — add form hidden when `alreadyHasDoors`
- `client/src/components/InteriorsPanel.tsx` — collision check with inline error UI

---

## Technical Decisions Made

1. `getFrameWidth` exported from `shared/buildState.ts` (not duplicated in `Scene3D.tsx`) — single source of truth for frame width logic (HIGH confidence).
2. Interior collision error shown as inline message under the Add button, not a Radix Toast — consistent with existing `getStepDisabledReason()` inline pattern (MEDIUM confidence).

---

## What to Know for Future Planning

- `getFrameWidth` is the canonical function for determining a frame's spatial width. Import it from `shared/buildState.ts` whenever you need frame width in business logic.
- `hasInteriorCollision` is the canonical collision guard. Any new interior item type must define its height in `INTERIOR_ITEM_HEIGHTS`.
- Rail items have a height of 0 in `INTERIOR_ITEM_HEIGHTS` — they are never treated as colliders.
- The `DoorsPanel.tsx` pattern for guarding duplicate additions (hide form, show message) is the established UX for one-per-frame constraints.
- `Height` and `Depth` must be used as typed unions, not `number`, throughout the codebase.

---

## Definition of Done Status

- [ ] `tsc --noEmit` exits 0 — not verified clean (sprint-008 addresses 10 remaining TS errors from other files)
- [ ] `npm run build` exits 0 — not verified
- [ ] `/review` returns 0 Critical findings — not verified
- [ ] `/test` passes for changed `shared/` logic — NOT DONE (Vitest tests not written; carried to sprint-008)
- [ ] No `console.log` in committed files — a `console.log` exists in Scene3D.tsx (sprint-008 removes it)
- [ ] No `TODO` / `FIXME` in committed files — not verified
- [x] All 4 story acceptance criteria checked off (manually verified per sprint-001.md task list)
- [x] Corner frame remove + reorder fix applied
- [x] Duplicate door guard applied
- [x] Interior collision error shown inline
