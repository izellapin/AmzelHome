# Sprint Brief 006: Admin Dashboard — Colors, Pricing & Media
Date: 2026-03-05
Status: COMPLETE
Source Investigation: none
Source Discovery: none

> **Depends on:** Sprint 005 COMPLETE (admin auth + product CRUD must exist before adding colors, pricing tables, and media upload).
> **Parallelizable:** Stories 1, 2, and 3 are independent and can be worked in parallel.

---

## Epic

Complete the admin dashboard with color management, inline pricing table editing, and product image upload — giving staff full control over every catalog dimension without touching code.

---

## Context

Sprint 005 covers creating, editing, and deactivating product variants (frames, doors, handles, interiors). However, staff also need to manage the color catalog (hex values, price modifiers, which product types a color applies to), edit price tables directly in the UI, and upload product photography so the configurator can show real product images instead of colored 3D geometry.

---

## Stories

### Story 1: Colors management
**As a** staff member, **I want** to add, edit, and deactivate catalog colors, **so that** new finishes can go live without a code change.

**Acceptance Criteria:**
- [ ] `POST /api/admin/catalog/colors` — body: `{ id, name, hex, priceModifier, appliesTo }`; Zod-validated; requires admin session
- [ ] `PUT /api/admin/catalog/colors/:id` — updates any field
- [ ] `DELETE /api/admin/catalog/colors/:id` — soft delete (`isActive = false`)
- [ ] Admin UI `/admin/colors`: table with add/edit/deactivate; hex field shows a color swatch preview; `appliesTo` is a multi-select (frames / doors / interiors)
- [ ] Deactivated colors no longer appear in `GET /api/catalog/colors` (public endpoint)
- [ ] Color changes propagate to the configurator color pickers on next catalog fetch

**Complexity:** S
**Specialist:** Backend + UI

---

### Story 2: Inline pricing editor
**As a** staff member, **I want** to edit all product prices from a single admin page, **so that** pricing can be updated without changing TypeScript source files.

**Acceptance Criteria:**
- [ ] Admin UI `/admin/pricing`: displays all active catalog items (frames, doors, handles, interiors) in a single scrollable page organized by product type
- [ ] Each row has an inline editable price field (click to edit → input → blur saves via `PUT /api/admin/catalog/<entity>/:id`)
- [ ] Saving a price shows a brief "Saved" confirmation inline (no full page refresh)
- [ ] Invalid prices (negative, non-numeric, > 9999) show an inline validation error and do not save
- [ ] Price changes are reflected in the configurator total price on next session

**Complexity:** M
**Specialist:** UI + Backend

---

### Story 3: Product image upload
**As a** staff member, **I want** to upload a photo for each product variant, **so that** the configurator can show the actual product appearance instead of a solid-color 3D block.

**Acceptance Criteria:**
- [ ] Each catalog table (`catalog_frames`, `catalog_doors`, etc.) gains an `imageUrl` column (text nullable) via Drizzle migration
- [ ] `POST /api/admin/catalog/:entity/:id/image` accepts a multipart file upload; stores the file (initially to `/public/uploads/` on disk, swap-ready for S3); returns `{ data: { imageUrl } }`; updates the entity's `imageUrl`
- [ ] Admin UI: each product row in the admin table has an "Upload image" action; shows a thumbnail once uploaded
- [ ] Public catalog API responses include `imageUrl` in each entity
- [ ] In the configurator, if an entity has an `imageUrl`, show it as a thumbnail next to the selection option (e.g. next to the color swatch or handle name in the relevant Panel)
- [ ] Uploading a new image replaces the previous one

**Out of scope:** CDN/S3 integration (disk storage is acceptable for v1), image cropping/resizing.
**Complexity:** M
**Specialist:** Backend + UI

---

## Task Breakdown

### Story 1 — Colors
- [ ] Add admin color routes to `server/routes.ts`; extend `IStorage` + `MemStorage` with color CRUD
- [ ] Create `AdminColors.tsx` page; reuse `AdminCatalogTable` component from Sprint 005
- [ ] Add hex color swatch preview component (a `<div>` with `background-color: <hex>`)
- [ ] Add multi-select for `appliesTo` field using Radix `Select` or Checkbox group

### Story 2 — Pricing editor
- [ ] Create `AdminPricing.tsx` page; fetch all active catalog items via React Query
- [ ] Implement inline edit: on price cell click, replace with `<input type="number">`; on blur, call `PUT` if value changed
- [ ] Add optimistic update + error rollback using React Query `useMutation`
- [ ] Organize by sections: Frames / Doors / Handles / Interior Items with sticky section headers

### Story 3 — Image upload
- [ ] Add `imageUrl` column to all 4 catalog tables via Drizzle migration
- [ ] Add `multer` middleware for file upload handling in `server/index.ts`
- [ ] Add `POST /api/admin/catalog/:entity/:id/image` route; save to `public/uploads/<entity>/<id>.<ext>`; update DB
- [ ] In each admin table row, add "Upload image" button that opens a file input; on change POST the file; on success show thumbnail
- [ ] Update public catalog API responses to include `imageUrl`
- [ ] In FramesPanel/DoorsPanel/HandlesPanel/InteriorsPanel: if item has `imageUrl`, show a 32×32 thumbnail beside the option label

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | File storage: disk vs S3 for image uploads? | Story 3 | Tech | Disk (`public/uploads/`) for v1 — no AWS dependency to configure, files served by the existing Express static middleware, swap-ready for S3 by abstracting the storage path behind a `saveFile()` utility. | HIGH | RESOLVED |
| 2 | Should the pricing editor be a dedicated page or embedded within each product's admin table? | Story 2 | Design | Dedicated `/admin/pricing` page — allows staff to do a quick price review across all products without navigating between four tables. | HIGH | RESOLVED |

---

## Dependencies

- Sprint 005 COMPLETE (admin auth, admin layout, AdminCatalogTable component)
- Stories 1, 2, 3 are parallelizable

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] Story 1: add a new color → appears in configurator color picker; deactivate it → disappears
- [ ] Story 2: edit a frame price in admin → next configurator session reflects the new price
- [ ] Story 3: upload an image for a door style → image appears in DoorsPanel next to that option
- [ ] No `console.log` or `TODO` in committed files
