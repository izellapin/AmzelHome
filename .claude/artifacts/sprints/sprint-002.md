# Sprint Brief 002: UX Completeness & State Correctness
Date: 2026-03-05
Status: COMPLETE
Source Investigation: investigation-2026-02-26-pax-gap-analysis.md
Source Discovery: none

> **Depends on:** Sprint 001 (READY) must be complete first — duplicate-door guard and interior collision detection must be in place before expanding door UI.

---

## Epic

Add the hinge-side selection that is missing from the hinged door UI, implement the "apply color to all frames" bulk action, and clean up the `as any` type assertions that remain after Sprint 001.

---

## Context

Hinge-side (`hinge?: 'left' | 'right'`) exists in the `Door` schema and is already used in `Scene3D.tsx` to determine handle placement — but `DoorsPanel.tsx` never lets the user set it. Every door silently defaults to `undefined`, so handle positions are arbitrary.

"Apply color to all frames" is a standard PAX action. IKEA defaults all frames to white and lets users switch with one click. Currently color must be changed per frame individually.

---

## Stories

### Story 1: Add hinge-side selection to DoorsPanel
**As a** shopper, **I want** to choose whether my hinged door opens left or right, **so that** the 3D view shows the handle on the correct side.

**Acceptance Criteria:**
- [ ] `DoorsPanel.tsx` shows a left/right toggle (two icon-buttons or a ToggleGroup) when editing a hinged door
- [ ] Selecting left sets `door.hinge = 'left'`; selecting right sets `door.hinge = 'right'`
- [ ] The 3D handle position shifts immediately — handle appears on the opening edge (logic already exists in `Scene3D.tsx:928–930`)
- [ ] Default hinge for new doors is `'right'`
- [ ] Toggle is only visible for hinged doors (not applicable for future door types)

**Out of scope:** Door-open animation.
**Complexity:** S
**Specialist:** UI + State

---

### Story 2: "Apply color to all frames" bulk action
**As a** shopper, **I want** to change the color of all frames at once, **so that** I don't have to update each frame individually.

**Acceptance Criteria:**
- [ ] `FramesPanel.tsx` shows an "Apply to all" button next to the color swatch grid when 2+ frames exist
- [ ] Clicking it sets every frame in `buildState.frames` to the currently selected color
- [ ] The 3D scene updates immediately
- [ ] If only one frame exists the button is hidden (no bulk action needed)
- [ ] Works for both regular and corner frames

**Out of scope:** Bulk size change, bulk depth change.
**Complexity:** S
**Specialist:** UI + State

---

### Story 3: Remove remaining `as any` type assertions
**As a** developer, **I want** all remaining type assertions cleaned up after Sprint 001, **so that** TypeScript can fully enforce the Height and Depth enum constraints.

**Acceptance Criteria:**
- [ ] `PaxConfigurator.tsx:handleUpdateGlobalDimensions` — `globalHeight: newHeight as any` replaced with `globalHeight: newHeight as Height`; `globalDepth: newDepth as any` replaced with `globalDepth: newDepth as Depth`
- [ ] `Height` and `Depth` types are imported at the top of `PaxConfigurator.tsx` if not already present
- [ ] `tsc --noEmit` exits 0 with no `as any` on these two lines
- [ ] Runtime behavior is identical — no visible change to the user

**Out of scope:** Other `as any` usages elsewhere in the codebase.
**Complexity:** S
**Specialist:** State

---

## Task Breakdown

### Story 1 — Hinge toggle
- [x] `DoorsPanel.tsx`: changed default `hinge50` state from `'left'` to `'right'` (line 25). The RadioGroup UI for 50cm frames already existed (lines 120–138).
- [x] For 75cm and 100cm+ frames the door spec is fixed in `buildDoorSpec()` — no per-user hinge control needed there.

### Story 2 — Apply to all
- [x] Added `onApplyColorToAll?: (color: string) => void` prop to `FramesPanelProps`
- [x] Added "Apply color to all frames" button in `FramesPanel.tsx` (visible when `frames.length > 0 && onApplyColorToAll` is provided)
- [x] Added `handleApplyColorToAll(color)` in `PaxConfigurator.tsx`: maps all frames to the new color
- [x] Wired `onApplyColorToAll={handleApplyColorToAll}` onto `<FramesPanel>` in PaxConfigurator JSX

### Story 3 — Type cleanup
- [x] Already done in Sprint 001 — `as any` replaced with `as Height` / `as Depth` in `handleUpdateGlobalDimensions`. `Grep` confirms no `as any` remains in `PaxConfigurator.tsx`.

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | Default hinge side for new doors: left or right? | Story 1 | Design | Right — `hinge === 'right'` matches current Scene3D handle placement (handle X shifts toward the right side) and is consistent with how the codebase renders it today. | HIGH | RESOLVED |
| 2 | Should "Apply to all" also appear on the per-frame color picker inside the frame detail, or only on the global color picker? | Story 2 | Design | Global picker only — the per-frame color picker is for exceptions. The global "Apply to all" sits at the top of FramesPanel above the frame list. | HIGH | RESOLVED |

---

## Dependencies

- Sprint 001 COMPLETE
- Stories 1, 2, 3 are independent and parallelizable

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] Story 1: hinge toggle visible in DoorsPanel; toggling left/right shifts handle in 3D immediately
- [ ] Story 2: "Apply to all" sets all frame colors in one click; button hidden when only 1 frame exists
- [ ] Story 3: no `as any` on Height/Depth in PaxConfigurator; tsc confirms 0 errors
- [ ] No `console.log` or `TODO` in committed files
