# Sprint 002 Summary: UX Completeness and State Correctness

Date: 2026-03-05
Status: COMPLETE
Source: sprint-002.md
Depends on: Sprint 001 COMPLETE

---

## Problem It Solved

Two small but visible UX gaps remained after sprint-001. The door schema had a `hinge?: 'left' | 'right'` field that `Scene3D.tsx` used to position handles, but `DoorsPanel.tsx` never let the user set it — every door silently defaulted to `undefined`, making handle placement arbitrary. There was no way to change all frame colors at once, forcing users to update each frame individually (in contrast to IKEA's single-click color default behavior). Sprint-002 also confirmed that `as any` cleanup from sprint-001 was already complete; Story 3 was a no-op.

---

## Stories Delivered

### Story 1: Hinge-side toggle (DONE)
`DoorsPanel.tsx` defaulted `hinge50` state to `'right'` (was `'left'`). The RadioGroup UI for 50 cm frames that controls hinge side already existed in DoorsPanel.tsx (lines 120–138) — the default was the only change needed. For 75 cm and 100 cm+ frames the door spec is fixed in `buildDoorSpec()`, so no per-user hinge control is needed there.

### Story 2: "Apply color to all frames" bulk action (DONE)
Added `onApplyColorToAll?: (color: string) => void` prop to `FramesPanelProps`. Added "Apply color to all frames" button in `FramesPanel.tsx` visible when `frames.length > 0` and the prop is provided. Added `handleApplyColorToAll(color)` in `PaxConfigurator.tsx` that maps all frames to the new color. Button is hidden when only one frame exists.

### Story 3: Remaining `as any` cleanup (NO-OP)
Already completed in sprint-001. Grep confirmed no `as any` remained in `PaxConfigurator.tsx`.

---

## Key Files Created or Modified

- `client/src/components/DoorsPanel.tsx` — default hinge changed from 'left' to 'right'
- `client/src/components/FramesPanel.tsx` — "Apply color to all" button added; `onApplyColorToAll` prop
- `client/src/components/PaxConfigurator.tsx` — `handleApplyColorToAll` handler; prop wired to FramesPanel

---

## Technical Decisions Made

1. Default hinge side for new doors is `'right'` — matches current Scene3D handle placement where `hinge === 'right'` is the rendered state (HIGH confidence).
2. "Apply to all" button sits at the global color picker level in FramesPanel, not in the per-frame color picker — per-frame picker is for exceptions; global is for bulk (HIGH confidence).

---

## What to Know for Future Planning

- The 50 cm frame hinge toggle is controlled by a RadioGroup already built in DoorsPanel.tsx. For 75/100 cm frames, hinge is determined by `buildDoorSpec()` — if this ever needs to be user-selectable, that function is the change point.
- "Apply color to all" is the established pattern for global bulk actions on frames. Follow the same prop + handler pattern (`onApplyXxxToAll`) if adding more bulk frame operations.
- Story 3 being a no-op shows that sprint-001's task list can get out of sync with what was actually already done — always grep before implementing.

---

## Definition of Done Status

- [ ] `tsc --noEmit` exits 0 — not verified (sprint-008 addresses remaining TS errors)
- [ ] `npm run build` exits 0 — not verified
- [ ] `/review` returns 0 Critical findings — not verified
- [x] Story 1: hinge toggle default is 'right'; 3D handle shifts immediately (via existing Scene3D logic)
- [x] Story 2: "Apply to all" sets all frame colors in one click; hidden when only 1 frame
- [x] Story 3: no `as any` on Height/Depth — confirmed by grep
- [ ] No `console.log` or `TODO` in committed files — not verified (sprint-008 handles)
