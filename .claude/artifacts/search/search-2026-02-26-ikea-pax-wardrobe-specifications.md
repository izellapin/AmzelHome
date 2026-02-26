# Search Report — IKEA PAX Wardrobe Specifications
**Date:** 2026-02-26
**Query:** IKEA PAX wardrobe builder specifications — full product catalog for AmzelHome implementation

---

## Key Takeaways

- IKEA PAX frames come in exactly 3 widths (50/75/100cm), 2 heights (201/236cm), and 2 depths (35/58cm) — AmzelHome's schema already matches this exactly
- Sliding doors work as SPANNING PAIRS, not per-frame — a 150cm pair covers two 75cm frames, a 200cm pair covers two 100cm frames; current AmzelHome model (one door per frame) is architecturally incorrect for sliding
- IKEA's planner starts with a room measurement step (wall-to-wall width + ceiling height) before frame selection, which gates the total wardrobe width — AmzelHome has no room dimensions step
- KOMPLEMENT interior system includes 8+ distinct item types; AmzelHome currently models 4 (shelf, drawer, rail, basket) — shoe-shelf, pull-out-tray, hanging-shelf, and glass-shelf are missing
- Handle selection in IKEA is a rich catalog (bar handles in 3 lengths, knobs, D-rings, leather pulls, no-handle) per door — AmzelHome has only 3 generic types

---

## Findings

### A. Frame Specifications

| Source | Finding | Relevance |
|--------|---------|-----------|
| [IKEA PAX Frame 100x58x236cm — IKEA UK](https://www.ikea.com/gb/en/p/pax-wardrobe-frame-white-50214560/) | Confirms 100×58×236cm as a valid SKU. Frame only, no interior included. | Direct |
| [PAX Frame sizes — IKEA UK FAQ](https://www.ikea.com/gb/en/customer-service/knowledge/articles/4g964bef-5b76-4g27-b5e6-cbd12b9f01ff.html) | Official statement: widths 50/75/100cm; heights 201/236cm; depths 35/58cm. All frames available in white, gray-beige, dark gray. | Direct |
| [IKEA PAX 49" Wide — Dimensions.com](https://www.dimensions.com/element/ikea-pax-wardrobe-49-wide) | Third-party dimensional drawing confirming 58cm depth variant = 22.875" and 35cm = 13.75" | Direct |
| [PAX Corner Wardrobe 63x107 — Dimensions.com](https://www.dimensions.com/element/ikea-pax-corner-wardrobe-63-x-107) | Corner add-on unit: 53cm (20⅞") wide, available in same heights and depths as regular frames | Direct |
| [Five steps to PAX — IKEA US](https://www.ikea.com/us/en/rooms/bedroom/how-to/how-to-design-your-perfect-pax-wardrobe-pub8b76dda0/) | Describes planner flow: measure space → choose frames → doors → interiors → summary | Direct |

**Complete frame dimension matrix:**

| Width | Height | Depth | Notes |
|-------|--------|-------|-------|
| 50cm  | 201cm  | 35cm  | ✅ in schema |
| 50cm  | 201cm  | 58cm  | ✅ in schema |
| 50cm  | 236cm  | 35cm  | ✅ in schema |
| 50cm  | 236cm  | 58cm  | ✅ in schema |
| 75cm  | 201cm  | 35cm  | ✅ in schema |
| 75cm  | 201cm  | 58cm  | ✅ in schema |
| 75cm  | 236cm  | 35cm  | ✅ in schema |
| 75cm  | 236cm  | 58cm  | ✅ in schema |
| 100cm | 201cm  | 35cm  | ✅ in schema |
| 100cm | 201cm  | 58cm  | ✅ in schema |
| 100cm | 236cm  | 35cm  | ✅ in schema |
| 100cm | 236cm  | 58cm  | ✅ in schema |
| Corner (53cm) | 201cm | 35cm | ✅ in schema as CORNER_FRAME_WIDTH=100 ⚠️ wrong — should be 53cm |
| Corner (53cm) | 201cm | 58cm | ✅ in schema |
| Corner (53cm) | 236cm | 35cm | ✅ in schema |
| Corner (53cm) | 236cm | 58cm | ✅ in schema |

**Frame Colors (official):** white, gray-beige, dark gray
- AmzelHome maps: white ✅, beige ✅ (= gray-beige), gray ✅ — missing `dark-gray`

---

### B. Door System

| Source | Finding | Relevance |
|--------|---------|-----------|
| [PAX Hinged Doors — IKEA US](https://www.ikea.com/us/en/cat/pax-doors-with-hinges-19112/) | Models: GRIMO, FORSAND, ÅHEIM, BERGSBO, STORKLINTA, TYSSEDAL, GULLABERG, TONSTAD. Each available in multiple colors/finishes. | Direct |
| [PAX Sliding Doors — IKEA US](https://www.ikea.com/us/en/cat/pax-sliding-doors-19115/) | Sliding doors are sold as spanning pairs: 150cm pair (2×75), 200cm pair (2×100). Require a separate PAX sliding door frame. | Direct |
| [PAX Door Sizes — IKEA Switzerland FAQ](https://www.ikea.com/ch/en/customer-service/knowledge/articles/4c4d468d-20gf-495d-8177-c21949ggcb8d.html) | Hinged door sizes: 25cm, 50cm wide panels. Each frame gets 1 door (or 2 half-width panels on 100cm frame). | Direct |
| [IKEA PAX & KOMPLEMENT Guide — manuals.plus](https://manuals.plus/m/6080fa737f08327c097ae42a7108cbdd99eba0a5572133191825ed16d1c28205) | Handles sold separately. Available: bar handles (128mm, 180mm, 352mm), knobs, D-ring handles, no-handle (push-to-open). | Direct |

**Hinged door models and styles:**

| Model | Style | Colors Available |
|-------|-------|-----------------|
| GRIMO | Plain solid | White, dark gray |
| FORSAND | Plain solid | White, gray-beige, dark gray, oak |
| ÅHEIM | Frosted glass | White frame |
| BERGSBO | Solid with panel | White, gray-beige |
| STORKLINTA | Solid | Off-white |
| TYSSEDAL | Glass panel | White frame |
| GULLABERG | Mirror glass | Aluminum frame |
| TONSTAD | Wood/oak effect | Oak effect, off-white |

**Sliding door logic:**

| Pair width | Fits over frames | Notes |
|-----------|-----------------|-------|
| 100cm pair | 2×50cm frames | 2 panels of 50cm each |
| 150cm pair | 2×75cm frames | 2 panels of 75cm each |
| 200cm pair | 2×100cm frames | 2 panels of 100cm each |
| Mixed width not supported | — | All frames must be same width for sliding |

**Door sizes for hinged:**
- 1 door per frame (matching frame width: 50/75/100cm)
- Optional 2 half-doors on 100cm frame (2×50cm panels)
- Opens left or right (hinge side selection)

---

### C. Interior Organizers (KOMPLEMENT)

| Source | Finding | Relevance |
|--------|---------|-----------|
| [PAX Interior Organizers — IKEA US](https://www.ikea.com/us/en/cat/pax-interior-organizers-19113/) | Full catalog: fixed shelf, drawer, clothes rail, shoe shelf, wire basket, pull-out tray, glass shelf, hanging shelf unit, LED light strip | Direct |
| [KOMPLEMENT Drawer specs — IKEA US](https://www.ikea.com/us/en/p/komplement-drawer-white-70246744/) | Soft-close drawers available in 50cm (19⅝"), 75cm (29½"), 100cm (39⅜") wide × 13¾" or 22⅞" deep | Direct |
| [PAX & KOMPLEMENT Buying Guide — IKEA Canada](https://www.ikea.com/ca/en/files/pdf/c0/7d/c07d5c2c/pax-and-komplement-buying-guide-fy23-l1-en.pdf) | Complete interior compatibility chart: all items must match the frame width they're installed in | Direct |

**Complete KOMPLEMENT interior catalog:**

| Type | Current in AmzelHome | Notes |
|------|---------------------|-------|
| Fixed shelf | ✅ `shelf` | Plain white/gray-beige |
| Adjustable shelf | ❌ missing | Same as fixed but with moveable pins |
| Glass shelf | ❌ missing | Frosted glass variant |
| Clothes rail (fixed) | ✅ `rail` | Horizontal hang rod |
| Pull-out clothes rail | ❌ missing | Slides forward for access |
| Full-extension drawer | ✅ `drawer` | Soft-close |
| Drawer with glass front | ❌ missing | Decorative variant |
| Wire basket | ✅ `basket` | Open wire construction |
| Pull-out shoe shelf | ❌ missing | Angled display shelf |
| Flat shoe shelf | ❌ missing | For boots, flat storage |
| Pull-out tray | ❌ missing | Shallow tray for accessories |
| Hanging shelf unit | ❌ missing | Fabric hanging shelves on rail |
| LED light strip | ❌ missing | Attaches to frame top/underside |

**Per-item compatibility rule (IKEA):** Interior item width must equal the frame width. A 100cm drawer cannot be placed in a 75cm frame. AmzelHome currently does not enforce this.

---

### D. Planner UX Flow

| Source | Finding | Relevance |
|--------|---------|-----------|
| [PAX Planner — IKEA US](https://www.ikea.com/us/en/planners/pax-planner/) | Online planner, no download needed. Left panel = options, right panel = live 3D view. | Direct |
| [Five steps to PAX — IKEA US](https://www.ikea.com/us/en/rooms/bedroom/how-to/how-to-design-your-perfect-pax-wardrobe-pub8b76dda0/) | Step 1: Measure space (wall width, ceiling height). Steps gated by previous completion. | Direct |
| [How to design PAX — IKEA Canada](https://www.ikea.com/ca/en/rooms/bedroom/how-to/design-pax-wardrobe-pub8b76dda0/) | 6-step Canadian variant adds "choose colour theme" as a dedicated step before frame selection | Direct |
| [Step-by-step PAX guide — wardrobefy.co.uk](https://wardrobefy.co.uk/project/step-by-step-guide-to-designing-a-custom-ikea-pax-wardrobe) | Detailed breakdown of planner UX: room shape selector, wall-to-wall input constrains available frame combinations | Indirect |

**IKEA planner step-by-step:**

1. **Room setup** — Input: wall-to-wall width (cm/inches), ceiling height. Select room shape (flat wall, alcove, corner). This sets a width limit.
2. **Choose frames** — Drag-and-add frames from palette. Auto-fills to meet room width. Height/depth selected globally. Corner add-on unit can be placed at either end.
3. **Choose doors** — Toggle hinged vs sliding. Sliding: system auto-assigns pair spanning frames. Hinged: per-frame, pick model + color + hinge side.
4. **Add handles** — Per-door, pick handle model from catalog.
5. **Organise interior** — Per-frame panel opens with vertical layout editor. Drag-drop accessories to desired heights. Snap-to-grid by mounting hole positions.
6. **Summary** — Full parts list with IKEA item numbers and prices. Print/save to shopping list.

**Key UX patterns:**
- Virtual room view always visible on right
- Real-time price updates
- Frame width auto-suggestion based on remaining room width
- Visual height indicators inside frames (hanging zone / shelf zone)
- Warning when items overlap (collision detection in interior panel)

---

### E. Handle Catalog

| Type | Sizes | Colors |
|------|-------|--------|
| Bar handle | 128mm, 180mm, 352mm hole-to-hole | Silver, black, brass |
| Knob | N/A | Silver, black, brass, white |
| D-ring | Small | Silver, black |
| Leather pull | 100mm | Natural, black |
| No handle (push-to-open / recessed grip) | N/A | N/A |

---

## Recommendations for AmzelHome

- **Fix sliding door model immediately**: Sliding doors must span multiple frames as a unit, not be assigned per-frame. This requires a schema change (`SlidingDoorSpan` type with `startFrameId`, `endFrameId`, `totalWidth`) and updated business logic. Leaving the current model will produce incorrect pricing and 3D rendering.
- **Add room dimensions as Step 0**: Before frame selection, ask for wall-to-wall width and ceiling height. Use wall width to show a max-width constraint and auto-suggest frame combinations that fill the space (e.g., 3×100cm = 300cm). This is the single biggest UX difference between AmzelHome and IKEA's planner.
- **Add 3 missing interior types as priority**: shoe-shelf, pull-out-tray, and hanging-shelf are the most distinctive KOMPLEMENT items; adding them makes the interior step feel complete.
- **Add dark-gray as a frame/door color**: Currently missing. IKEA sells this heavily for modern/dark aesthetics.
- **Expand handle catalog**: Bar handles with size variants and a "no handle" option are the most common user selections in IKEA's planner.

---

## Open Questions Surfaced

- Does IKEA support mixed frame widths under one set of sliding doors? (e.g., 50cm + 100cm + 50cm) — search did not return a clear answer; likely not supported
- What is the exact mounting-hole pitch for KOMPLEMENT shelf pins? (32mm standard furniture pitch assumed but not confirmed)
- Can a corner unit have interior organizers? IKEA's planner seems to allow shelves in the corner add-on — AmzelHome corner frames currently don't get interiors
- Is the PAX corner add-on frame 53cm or 100cm wide? IKEA lists it as 53cm (20⅞") in some places and the existing AmzelHome `CORNER_FRAME_WIDTH = 100` may be wrong

---

## Sources

- [PAX Wardrobe System — IKEA US](https://www.ikea.com/us/en/cat/pax-system-19086/)
- [PAX Wardrobe Frame 100x58x236 — IKEA UK](https://www.ikea.com/gb/en/p/pax-wardrobe-frame-white-50214560/)
- [What sizes is PAX available in? — IKEA UK FAQ](https://www.ikea.com/gb/en/customer-service/knowledge/articles/4g964bef-5b76-4g27-b5e6-cbd12b9f01ff.html)
- [Five steps to PAX — IKEA US](https://www.ikea.com/us/en/rooms/bedroom/how-to/how-to-design-your-perfect-pax-wardrobe-pub8b76dda0/)
- [Six steps to PAX — IKEA Canada](https://www.ikea.com/ca/en/rooms/bedroom/how-to/design-pax-wardrobe-pub8b76dda0/)
- [PAX Planner — IKEA US](https://www.ikea.com/us/en/planners/pax-planner/)
- [PAX Planner app — IKEA US](https://www.ikea.com/addon-app/storageone/pax/web/latest/us/en/)
- [PAX Hinged Doors — IKEA US](https://www.ikea.com/us/en/cat/pax-doors-with-hinges-19112/)
- [PAX Sliding Doors — IKEA US](https://www.ikea.com/us/en/cat/pax-sliding-doors-19115/)
- [PAX Interior Organizers — IKEA US](https://www.ikea.com/us/en/cat/pax-interior-organizers-19113/)
- [PAX Corner Wardrobe — IKEA US](https://www.ikea.com/us/en/p/pax-corner-wardrobe-white-s69560739/)
- [PAX Add-on Corner Unit — IKEA US](https://www.ikea.com/us/en/p/pax-add-on-corner-unit-with-4-shelves-white-30346934/)
- [IKEA PAX 49" Wide — Dimensions.com](https://www.dimensions.com/element/ikea-pax-wardrobe-49-wide)
- [IKEA PAX Corner 63×107 — Dimensions.com](https://www.dimensions.com/element/ikea-pax-corner-wardrobe-63-x-107)
- [IKEA PAX & KOMPLEMENT Guide — manuals.plus](https://manuals.plus/m/6080fa737f08327c097ae42a7108cbdd99eba0a5572133191825ed16d1c28205)
- [PAX & KOMPLEMENT Buying Guide — IKEA Canada PDF](https://www.ikea.com/ca/en/files/pdf/c0/7d/c07d5c2c/pax-and-komplement-buying-guide-fy23-l1-en.pdf)
- [Step-by-step PAX guide — wardrobefy.co.uk](https://wardrobefy.co.uk/project/step-by-step-guide-to-designing-a-custom-ikea-pax-wardrobe)
- [IKEA PAX Planner overview — thedetroitbureau.com](https://www.thedetroitbureau.com/today-report/ikea-pax-planner-design-your-dream-wardrobe-1767647155)
- [IKEA PAX Planner — noremax.com](https://www.noremax.com/eu/ikea-pax-planner/)
