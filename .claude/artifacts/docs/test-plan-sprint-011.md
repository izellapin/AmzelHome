# Test Plan — Sprint-011 Fixes
Date: 2026-03-09
Covers: Story 1 (Scene3D UX fixes) + Story 2 (Admin stock model) + Story 3 (Remove Pricing page)

---

## Setup

```
localStorage.clear()          # clear old wardrobe state before each scenario
PORT=5001 npm run dev         # start dev server
open http://localhost:5001    # configurator
open http://localhost:5001/admin  # admin panel (admin / admin)
```

---

## 1. Shoe-shelf rotation

**File fixed:** `Scene3D.tsx` — `rotation.z → rotation.x`

| # | Steps | Expected |
|---|-------|----------|
| 1.1 | Add one 50 cm frame → go to Interiors tab → add a **Shoe Shelf** at any Y | Shelf appears as a forward-tilted angled shelf (tilted toward viewer), NOT rotated sideways |
| 1.2 | Rotate the camera to view from the side | Tilt axis is X (shelf leans forward), depth is visible |

**Fail signal:** Shelf appears sideways / diagonal when viewed from the front.

---

## 2. Drag-drop gating (Frames tab only)

**File fixed:** `Scene3D.tsx` — `activeTabRef` + `onMouseDown` guard; `PaxConfigurator.tsx` — passes `activeTab`

| # | Steps | Expected |
|---|-------|----------|
| 2.1 | Add 2+ frames → stay on **Frames** tab → click-drag a frame left/right in the 3D canvas | Frame reorders (ghost mesh appears, frame snaps to new slot on release) |
| 2.2 | Add a door → click **Doors** tab → click-drag in the 3D canvas | Nothing moves — drag is completely inactive |
| 2.3 | Click **Handles** tab → click-drag in 3D canvas | Nothing moves |
| 2.4 | Click **Interiors** tab → click-drag in 3D canvas | Nothing moves |
| 2.5 | Click **Summary** tab → click-drag in 3D canvas | Nothing moves |
| 2.6 | Navigate back to **Frames** tab → drag a frame | Drag works again |

**Fail signal:** A frame can be dragged from the Doors/Handles/Interiors/Summary tab.

---

## 3. Side-wall frame interior items render in 3D

**File fixed:** `Scene3D.tsx` — `renderSideWallItems` helper called for left/right wall frames

Prerequisites: Corner frame must be placed (which creates a left-side or right-side side-wall slot).

| # | Steps | Expected |
|---|-------|----------|
| 3.1 | Add a **Left Corner** frame → add a **50 cm** right-side wall frame | The right-side wall frame is visible in the 3D scene (rotated 90°) |
| 3.2 | Go to Interiors → select the side-wall frame → add a **Shelf** | A shelf mesh appears inside the side-wall frame in 3D |
| 3.3 | Add a **Drawer** to the same side-wall frame | Drawer mesh appears at the correct Y position, no overlap with shelf |
| 3.4 | Add a **Rail** to the side-wall frame | Rail mesh appears (horizontal rod) |
| 3.5 | Add a **Shoe Shelf** to the side-wall frame | Shoe shelf appears forward-tilted inside the side-wall frame |
| 3.6 | Rotate camera — verify items are correctly positioned inside the frame volume | Items are inside the frame, not floating outside |

**Fail signal:** Interior items assigned to a side-wall frame are invisible in the 3D view.

---

## 4. Side-wall frame hinged doors render in 3D

**File fixed:** `Scene3D.tsx` — `renderSideWallItems` renders hinged doors for side-wall frames

| # | Steps | Expected |
|---|-------|----------|
| 4.1 | With a side-wall frame in state → go to Doors tab → add a **Hinged** door to the side-wall frame | A door panel mesh appears in 3D at the front face of the side-wall frame, rotated 90° to match the wall |
| 4.2 | Inspect from above (top-down camera) | Door is flush with the frame, oriented along the Z axis |
| 4.3 | Attempt to add a **Sliding** door — the UI should not allow selecting side-wall frames for a sliding span | Sliding door frame selector only shows front-wall frames |

**Fail signal:** Hinged door assigned to a side-wall frame is invisible in 3D.

---

## 5. Camera stays stable after first frame

**File fixed:** `Scene3D.tsx` — camera key only changes on 0→1 transition

| # | Steps | Expected |
|---|-------|----------|
| 5.1 | Fresh page (no frames) — observe camera | Camera is in empty-state position looking at origin |
| 5.2 | Add the **first** 50 cm frame | Camera repositions to frame the wardrobe (distance scales to `max(totalWidth × 1.5, 500)`) |
| 5.3 | Manually zoom/pan the camera using mouse | Camera stays at new user position |
| 5.4 | Add a **second** frame | Camera does NOT jump — stays at user's manually set position |
| 5.5 | Add a **third**, **fourth** frame | Camera still does NOT move on each add |
| 5.6 | Add a corner frame | Camera still does NOT move |

**Fail signal:** Camera jumps/zooms back to a fixed position every time a frame is added after the first.

---

## 6. Corner frame width label

**File fixed:** `Scene3D.tsx` — `cx` uses `CORNER_FRAME_BASE_WIDTH / 2` not full footprint

| # | Steps | Expected |
|---|-------|----------|
| 6.1 | Add a Left Corner frame (58 cm depth) | The "111 cm" width label appears centred above the 53 cm front face of the corner, not above the full 111 cm footprint |
| 6.2 | Add a 50 cm regular frame next to the corner | Regular frame label is centred above its 50 cm width as usual |

**Fail signal:** Corner frame label is visually offset — appears above empty space.

---

## 7. Corner arm geometry (left corner)

**File fixed:** `Scene3D.tsx` — `armPosZ` no longer includes stray `+8` offset

| # | Steps | Expected |
|---|-------|----------|
| 7.1 | Fresh localStorage → add a **Left Corner** frame (depth 58 cm) | The 100 cm arm extends along the left side wall from the back face into the room — arm is INSIDE the room box, flush with the left wall |
| 7.2 | Add a Right Corner frame | Right arm mirrors correctly on the right wall |
| 7.3 | Rotate camera to top-down view | Arms are symmetric; neither extends through the wall or into empty space |

**Fail signal:** Arm mesh extends outside the room walls or floats in empty space 8 cm away from the wall.

---

## 8. Old localStorage migration (left corner x-coordinate)

**File fixed:** `PaxConfigurator.tsx` — migration corrects `frame.x` from `0` to `depth` for stale left corner frames

| # | Steps | Expected |
|---|-------|----------|
| 8.1 | In browser devtools: `localStorage.setItem('amzel-build-state', JSON.stringify({buildState:{step:'frames',frames:[{id:'c1',type:'corner',orientation:'left',depth:58,height:201,color:'white',x:0}],doors:[],handles:[],interiors:[],totalWidthCm:0,globalHeight:201,globalDepth:58}}))` then hard-refresh | Left corner frame is placed correctly; arm geometry is inside the room (not outside) |
| 8.2 | Verify the frame `x` value in React DevTools or by adding a 50 cm frame — it should be placed to the right of the corner at `x = 58` | Frame is positioned correctly |

**Fail signal:** Corner arm appears to the left of the room wall / outside the room after page reload with old state.

---

## 9. Admin — stockQty on frames (grouped accordion)

**File fixed:** `server/storage.ts`, `server/routes.ts`, `client/src/pages/admin/Products.tsx`

Start: `/admin/products` (log in as admin/admin)

| # | Steps | Expected |
|---|-------|----------|
| 9.1 | Open Products page → Frames section | Frames are **grouped** into 4 accordion sections: "50 cm Frame", "75 cm Frame", "100 cm Frame", "Corner Frame" — NOT a flat list of 18+ rows |
| 9.2 | Click a group header to collapse it | Group rows hide; chevron rotates |
| 9.3 | Click again to expand | Rows appear again |
| 9.4 | Expand "50 cm Frame" — verify columns | Columns: image, **H × D**, Price, **Stock**, Status, actions |
| 9.5 | Click the Stock input for any row → type `25` → press Enter | Input shows `25`; "Saved ✓" flash appears for ~1.5 s |
| 9.6 | Hard-refresh the admin page → expand "50 cm Frame" | Stock value persists as `25` |
| 9.7 | Type a negative number in Stock → press Enter | Input resets to the previous valid value (negative not accepted) |
| 9.8 | `GET /api/admin/catalog/frames` in DevTools network tab | Each frame entry has `stockQty: 25` (or correct value) |

**Fail signal:** Frames shown as flat list / no stock column / stock value not persisted.

---

## 10. Admin — stockQty on doors (grouped accordion)

| # | Steps | Expected |
|---|-------|----------|
| 10.1 | Doors section shows 5 accordion groups: Plain, Mirror, Glass, Frosted Glass, Wood Effect | Groups visible; each group expandable |
| 10.2 | Expand "Mirror" → locate a variant | Columns: image, **Panel width**, Price, **Stock**, Status, actions |
| 10.3 | Edit stock to `10` → blur or press Enter | "Saved ✓" flash; value persists on refresh |

**Fail signal:** Doors shown as flat list / no stock column.

---

## 11. Admin — stockQty on handles and interiors

| # | Steps | Expected |
|---|-------|----------|
| 11.1 | Handles table has a **Stock** column header | Column visible between Price and Status |
| 11.2 | Edit stock for any handle → blur | Saved ✓ flash; persists |
| 11.3 | Interiors table has a **Stock** column header | Column visible |
| 11.4 | Edit stock for any interior → blur | Saved ✓ flash; persists |
| 11.5 | `GET /api/admin/catalog/handles` | Each handle entry includes `stockQty` field |
| 11.6 | `GET /api/admin/catalog/interiors` | Each interior entry includes `stockQty` field |

**Fail signal:** Stock column missing / not editable / not persisted.

---

## 12. Admin — Add new catalog item includes stockQty: 0

| # | Steps | Expected |
|---|-------|----------|
| 12.1 | Frames → Add → fill in dimensions, type, price → submit | New frame appears in the correct group with `stockQty: 0` |
| 12.2 | Edit its stock to `5` | Saves correctly |
| 12.3 | Doors → Add door → submit | New door in correct style group with `stockQty: 0` |
| 12.4 | Handles → Add handle → submit | New handle row with `stockQty: 0` visible |
| 12.5 | Interiors → Add item → submit | New interior row with `stockQty: 0` visible |

---

## 13. Admin Pricing page removed (Story 3)

| # | Steps | Expected |
|---|-------|----------|
| 13.1 | Admin sidebar — verify no "Pricing" nav link | Only: Dashboard, Orders, Products, Colors, Analytics, Settings |
| 13.2 | Navigate to `http://localhost:5001/admin/pricing` directly | Shows the 404 / not-found page |
| 13.3 | No TypeScript errors (`tsc --noEmit`) | Exits 0 |

**Fail signal:** Pricing link still visible / `/admin/pricing` loads a page.

---

## 14. Regression — existing configurator flow still works

| # | Steps | Expected |
|---|-------|----------|
| 14.1 | Add frames → add doors → add handles → add interiors → reach Summary | All 4 steps work; parts list shows correct items and prices |
| 14.2 | Remove a frame — verify cascade deletion | All doors, handles, interiors for that frame disappear |
| 14.3 | Add a sliding door spanning 2×50 cm frames | Sliding door added; occupies both frames in 3D |
| 14.4 | Add a corner frame when one already exists for that orientation | UI blocks adding a second left/right corner |
| 14.5 | `npx vitest run` | 39/39 tests green |

---

## Pass criteria (Definition of Done)

All items below must be true before marking sprint COMPLETE:

- [ ] Shoe shelf appears as forward-tilted angled shelf (not sideways)
- [ ] Drag-drop does NOT activate on Doors / Handles / Interiors / Summary tabs
- [ ] Interior items render on side-wall frames in 3D
- [ ] Hinged doors render on side-wall frames in 3D
- [ ] Adding a 2nd, 3rd, … frame does NOT move the camera
- [ ] Corner arm geometry is inside the room, not outside
- [ ] Old localStorage state is migrated correctly on page load
- [ ] `GET /api/admin/catalog/frames` includes `stockQty` on every entry
- [ ] `GET /api/admin/catalog/handles` includes `stockQty` on every entry
- [ ] Admin Products page shows frames grouped by width and doors grouped by style
- [ ] Admin Products page has inline stock quantity editing per variant with "Saved ✓" flash
- [ ] `/admin/pricing` route returns 404
- [ ] `tsc --noEmit` exits 0
- [ ] `npx vitest run` 39/39 green
- [ ] No `console.log` / `TODO` / `FIXME` in committed files
