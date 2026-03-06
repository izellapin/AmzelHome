# AmzelHome — Project Scope

**Version:** 1.0
**Date:** 2026-03-05
**Author:** Gap analysis + planning session

---

## Product Vision

AmzelHome is an IKEA PAX-style 3D wardrobe configurator for end users, paired with a fully editable admin dashboard for product management.

**End-user product:** A browser-based room planner where a customer walks through a guided step-by-step flow — measure the room, add frames, choose doors, pick handles, configure interiors, preview in 3D, and add to cart.

**Admin product:** A protected back-office where staff manage every product variant (frames, doors, handles, interiors, colors), pricing tables, and dimensions — without touching code.

---

## Gap Analysis

### DONE — Fully Implemented

#### 3D Viewer
| Feature | Notes |
|---------|-------|
| Three.js scene with OrbitControls, shadows, ACES tone mapping | Full PBR lighting setup |
| Realistic hollow wardrobe frame rendering | Left/right/top/bottom/back panels with edge lines |
| L-shaped corner frame (left/right orientation) | 53 cm front + 100 cm depth arm |
| Door rendering — 5 styles | plain / mirror / glass / frosted-glass / wood-effect |
| Handle rendering — 4 types | bar-small / bar-large / knob-round / knob-square |
| Interior item rendering — 6 types | shelf / drawer / rail / basket / shoe-shelf / pull-out-tray |
| Frame selection highlight | Blue EdgesGeometry outline |
| Room geometry | Floor, back wall, left/right walls, baseboards |
| Room dimension labels | Width / Depth / Height CSS2DObject annotations |
| Frame width labels + total | Per-frame and total badges, CSS2DRenderer (zoom-invariant) |

#### Frame Placement & Drag
| Feature | Notes |
|---------|-------|
| Free-position drag on front wall | Mouse-move with plane intersection, ghost mesh preview |
| Wall snapping (left/right wall) | Frame crosses wall threshold → auto-rotates 90°, faces inward |
| Front-wall collision detection | Pushes ghost to nearest gap, stops at room bounds |
| Side-wall collision detection | Prevents overlap along Z axis on left/right walls |
| Corner arm footprint as obstacle | minZ = armEndZ prevents placement inside corner arm |

#### Room Setup
| Feature | Notes |
|---------|-------|
| Room size sliders (width / depth / height) | Updates 3D geometry and labels live |
| Room setup gate | User must set room size before frame configuration |

#### Product Configuration
| Feature | Notes |
|---------|-------|
| 4-step build flow (Frames → Doors → Handles → Interiors) | canAccessStep() guards per step |
| Cascade deletion | Removing a frame deletes its doors, handles, interiors |
| Global height/depth applied to all frames | Single dimension change propagates everywhere |
| Cart flow | PaxConfigurator → CartSidebar → Checkout (scaffolded) |

#### Pricing & Catalog
| Feature | Notes |
|---------|-------|
| Full pricing tables | FRAME_PRICES / DOOR_PRICES / HANDLE_PRICES / INTERIOR_PRICES |
| Real-time total price with color modifiers | calculateTotalPrice() used in PaxConfigurator footer |
| CatalogContext | Provides colors + handles to all components |

#### Infrastructure
| Feature | Notes |
|---------|-------|
| ASDLC agent pipeline | 16 agents, PostToolUse hooks, GitHub Actions CI |
| TypeScript strict compilation | tsc --noEmit on every file write |
| MemStorage backend | In-memory user CRUD, swap-ready for real DB |

**Total done: 25 features**

---

### MISSING / INCOMPLETE

#### State Integrity (Sprint 001 — READY)
| Feature | Why Needed |
|---------|-----------|
| ⚠️ Corner frame X recalculation on remove/reorder | `f.width` is undefined on CornerFrame → NaN positions |
| ⚠️ Duplicate-door guard in handleAddDoor | Same frame can silently accumulate multiple doors → stacked panels |
| ⚠️ Interior collision detection | Two shelves at the same Y overlap in 3D with no warning |
| ⚠️ Type assertions in handleUpdateGlobalDimensions | `as any` on Height/Depth enums disables TypeScript guards |

#### Door Model
| Feature | Why Needed |
|---------|-----------|
| Door hinge-side selection UI | Hinged door `hinge?: 'left' | 'right'` exists in schema but no UI |

#### UX Completeness
| Feature | Why Needed |
|---------|-----------|
| "Apply color to all frames" bulk action | IKEA default — users expect single-click color change |
| Summary / parts list before checkout | Shows full SKU list + quantities; increases conversion trust |
| Save configuration | Users can't return to an in-progress design |
| Share configuration link | URL-encoded or server-persisted shareable link |

#### Backend & Persistence
| Feature | Why Needed |
|---------|-----------|
| Configuration persistence (API + DB table) | All config is client-only; refresh loses everything |
| Product catalog API endpoints | Admin can't manage products without a data API |
| User authentication (full implementation) | Passport.js is scaffolded; session/token flow not complete |

#### Export
| Feature | Why Needed |
|---------|-----------|
| PDF quote export | Customer takeaway document with product list + pricing |
| Print-friendly view | Fallback for PDF |

#### Admin Dashboard (entirely absent)
| Feature | Why Needed |
|---------|-----------|
| Admin auth + routing (protected area) | Gate for all admin features |
| Frames CRUD (variants, dims, pricing) | Staff must be able to add/edit frame sizes without code changes |
| Doors CRUD (types, styles, colors, pricing) | Same — product catalog grows over time |
| Handles CRUD (types, lengths, colors, pricing) | Same |
| Interior items CRUD (types, dims, pricing) | Same |
| Colors management | Add/edit catalog colors, hex, price modifiers, appliesTo |
| Pricing management UI | Inline edit of all price tables |
| Media / image upload for products | Product photography per variant |

#### Checkout & Orders
| Feature | Why Needed |
|---------|-----------|
| Checkout form + Stripe payment | Stripe is configured but not wired |
| Order confirmation + email | Customer receipt |
| Order management in admin | Staff needs to view/process orders |

**Total missing: 27 features**

---

## Feature Areas

### 1. 3D Room & Frame Configurator

**What it does:** Real-time 3D visualization of the wardrobe inside the customer's room. Supports drag-to-position frames, wall snapping, corner frames, dimension labels, room geometry, and zoom-invariant labels.

**Acceptance criteria:**
- [ ] Every frame type (regular, corner, side-wall) renders correctly at all widths/heights/depths
- [ ] Dragging a frame shows a ghost mesh and snaps to valid positions without overlap
- [ ] Dragging to left/right wall boundary rotates the frame 90° and locks it to the wall surface
- [ ] Room walls, floor, baseboards update when room dimensions change
- [ ] Width, Depth, Height dimension labels are always visible and update with room size
- [ ] All frame, door, handle, and interior changes are reflected in 3D within one render frame
- [ ] No Three.js memory leaks (geometry/material disposed on rebuild)

**Dependencies:** Room Setup UX (room dims feed 3D), Product Configuration (frame/door/handle/interior data)

---

### 2. Product Customization

**What it does:** Step-by-step panel UI where users choose frames, doors, handles, and interior items. Each step is guarded by prerequisites. Selections drive both the 3D scene and the price calculator.

**Acceptance criteria:**
- [ ] Frames step: add regular (50/75/100 cm) and corner frames; set global height/depth; set per-frame color
- [ ] Doors step: add hinged door to any regular frame; select style, color, hinge side; one door per frame enforced
- [ ] Sliding doors: select pair spanning N frames; UI shows the spanning pair visually
- [ ] Handles step: assign handle type + color to any door
- [ ] Interiors step: add items to any frame with Y-position slider; collision prevented with inline error
- [ ] "Apply color to all frames" single-click action
- [ ] Price updates in real time in the footer as selections change

**Dependencies:** 3D Configurator (renders selections), Pricing & Catalog (prices + options), Backend (persists selection for save/load)

---

### 3. Admin Dashboard

**What it does:** A protected `/admin` area where authorized staff can manage every product in the catalog — no code changes required. Full CRUD for all product types, colors, pricing, and media.

**Acceptance criteria:**
- [ ] Admin routes are accessible only to authenticated users with the `admin` role
- [ ] Frames page: list all variants; add/edit/delete variants with width/height/depth/color/price fields; changes reflect immediately in the configurator
- [ ] Doors page: same CRUD for door types, styles, panel widths, colors, prices
- [ ] Handles page: CRUD for handle types, lengths, colors, prices
- [ ] Interior items page: CRUD for item types, dimensions, prices
- [ ] Colors page: add/edit/delete catalog colors with hex, price modifier, appliesTo
- [ ] Pricing page: inline editable price tables for all product types
- [ ] Media page: upload/replace product images per variant; images appear in the configurator UI
- [ ] All admin changes are persisted to the database and reflected to end users without restart

**Dependencies:** Backend API (all admin actions go through `/api/admin/*` routes), Data Layer (DB schema for all product tables), Auth (admin role check)

---

### 4. Data Layer

**What it does:** The database schema, migration strategy, API routes, and storage interface that persist configurations, the product catalog, users, and orders.

**Acceptance criteria:**
- [ ] `wardrobe_configurations` table: stores serialized BuildState as JSONB with userId FK, timestamps
- [ ] Product catalog tables: `catalog_frames`, `catalog_doors`, `catalog_handles`, `catalog_interiors`, `catalog_colors` — each with all variant fields and soft-delete
- [ ] `orders` table: references configuration, total price, status enum, timestamps
- [ ] All routes under `/api/` prefix with Zod input validation
- [ ] Response shape: `{ data }` for single, `{ data, meta }` for lists
- [ ] Error shape: `{ error: { code, message, details? } }`
- [ ] MemStorage is the default implementation; switching to PostgreSQL requires only a storage class swap

**Dependencies:** None (foundational — everything else depends on this)

---

### 5. UX Flow

**What it does:** The complete end-user journey from opening the app to completing a purchase.

**Flow:**
```
Home → Configure → Room Setup → Frames → Doors → Handles → Interiors → Summary → Cart → Checkout → Order Confirmation
```

**Acceptance criteria:**
- [ ] Home page has a clear CTA leading to room setup
- [ ] Room setup: width (100–600 cm), depth (100–500 cm), height (200–300 cm) sliders with live 3D preview
- [ ] "Your design" summary step shows full parts list: every frame SKU + qty, doors, handles, interiors, subtotals per category, grand total
- [ ] Save configuration: logged-in users can save and reload designs
- [ ] Guest users can share via a URL (config serialized in URL params or short link)
- [ ] Checkout: address + payment (Stripe) → order confirmed → email sent
- [ ] All steps work at 375px viewport width (mobile-first)

**Dependencies:** Product Customization, Backend (save/load), Export (summary PDF)

---

### 6. Export / Summary

**What it does:** Lets users download or share their wardrobe configuration as a printable document or link.

**Acceptance criteria:**
- [ ] PDF export: includes rendered 3D screenshot (or line drawing), full parts list with SKUs, total price, customer reference number
- [ ] Share link: short URL that opens the exact saved configuration for the recipient
- [ ] Print view: clean CSS print stylesheet, no UI chrome

**Dependencies:** Backend (configuration must be persisted to generate a shareable URL), UX Flow (triggered from Summary step)

---

## Out of Scope (v1)

- Mobile native app (PWA only)
- Multi-language / i18n
- AR / room scan via camera
- Supplier integration / real-time inventory
- B2B/wholesale pricing tiers
- Multi-product configurator (PAX only for v1)
- Sliding door pairs (deferred to v2 — requires architectural schema change)
