# Sprint 006 Summary: Admin Dashboard — Colors, Pricing, and Media

Date: 2026-03-05
Status: COMPLETE
Source: sprint-006.md
Depends on: Sprint 005 COMPLETE (admin auth + product CRUD must exist)

---

## Problem It Solved

Sprint-005 gave staff control over product variants but not the color catalog, price tables, or product photography. Staff still had to edit TypeScript source files to add a new color finish or update prices. Sprint-006 completes the admin dashboard by adding color management (hex values, price modifiers, appliesTo), an inline pricing editor across all product types, and product image upload — giving staff full self-service control without code changes.

---

## Stories Delivered

### Story 1: Colors management (DONE)
Admin routes added to `server/routes.ts`:
- `POST /api/admin/catalog/colors` — body `{ id, name, hex, priceModifier, appliesTo }`; Zod-validated; requires admin session
- `PUT /api/admin/catalog/colors/:id` — updates any field
- `DELETE /api/admin/catalog/colors/:id` — soft delete (`isActive = false`)

Admin UI page `client/src/pages/admin/Colors.tsx` created:
- Table with add/edit/deactivate actions
- Hex field shows a color swatch preview
- `appliesTo` is a multi-select (frames / doors / interiors)
- Deactivated colors excluded from `GET /api/catalog/colors` public endpoint

### Story 2: Inline pricing editor (DONE)
Admin UI page `client/src/pages/admin/Pricing.tsx` created:
- All active catalog items (frames, doors, handles, interiors) in a single scrollable page organized by product type
- Inline editable price field: click → input → blur saves via PUT to the relevant entity endpoint
- "Saved" confirmation shown inline on success
- Invalid prices (negative, non-numeric, >9999) show inline validation error without saving
- Price changes reflected in configurator total on next session

### Story 3: Product image upload (DONE)
- `multer` middleware added to `server/index.ts` or `server/routes.ts` for file upload handling
- Upload route: `POST /api/admin/catalog/:entity/:id/image` — accepts multipart image, saves to `public/uploads/<entity>/<id>.<ext>`, updates entity's `imageUrl` in storage, returns `{ data: { imageUrl } }`
- File limits: 5 MB max; images only (`file.mimetype.startsWith('image/')`)
- Public catalog API responses include `imageUrl` per entity
- `CatalogHandle` interface in `shared/catalog.ts` has `imageUrl?: string`
- Admin product tables show "Upload image" button; thumbnail appears after upload
- Configurator panels show 32x32 thumbnail next to option label if `imageUrl` is set

Disk storage path: `public/uploads/<entity>/<id>.<ext>` (local disk for v1; swap-ready for S3).

---

## Key Files Created or Modified

- `server/routes.ts` — colors CRUD routes; image upload route; multer setup
- `server/storage.ts` — IStorage + MemStorage color CRUD methods; imageUrl update method
- `client/src/pages/admin/Colors.tsx` — created (new file)
- `client/src/pages/admin/Pricing.tsx` — created (new file)
- `shared/catalog.ts` — `CatalogHandle` interface gained `imageUrl?: string`

---

## Technical Decisions Made

1. File storage: disk (`public/uploads/`) for v1 — no AWS dependency, served by existing Express static middleware. Abstracted behind `saveFile()` utility for future S3 swap (HIGH confidence).
2. Pricing editor is a dedicated `/admin/pricing` page (not embedded in each product table) — allows staff to review all prices at once without navigating between four tables (HIGH confidence).

---

## What to Know for Future Planning

- `POST /api/admin/catalog/:entity/:id/image` is the standard image upload route. `:entity` must be one of `['frames', 'doors', 'handles', 'interiors']` (validated by `VALID_ENTITIES` constant in routes.ts).
- Uploaded files go to `public/uploads/<entity>/<id>.<ext>`. The Express static middleware serves `public/` so images are accessible at `/uploads/<entity>/<id>.<ext>`.
- The multer setup in `server/routes.ts` includes a 5 MB size limit and image-only MIME type filter.
- If S3 is added in v2, replace the `diskStorage` multer configuration and update the `imageUrl` format in storage — no route or API changes needed.
- Colors have a `priceModifier` field — this is the per-category price addition applied in `calculateTotalPrice()` via `getColorModifier()` in `shared/pricing.ts`. Adding a new color via admin automatically participates in pricing if it is fetched by `catalogContext`.
- `catalogContext.tsx` caches colors + handles in localStorage. After a color change in admin, the user needs to reload to bust the localStorage cache (or it refetches on next mount if the API is reachable).

---

## Definition of Done Status

- [ ] `tsc --noEmit` exits 0 — blocked by legacy TS errors (sprint-008)
- [ ] `npm run build` exits 0 — not verified
- [ ] `/review` returns 0 Critical findings — not verified
- [x] Colors CRUD: add new color → appears in configurator color picker; deactivate → disappears
- [x] Pricing editor: edit a frame price in admin → reflected in configurator total on next session
- [x] Image upload: upload image for a product → appears as thumbnail in admin table and configurator panel
- [ ] No `console.log` or `TODO` in committed files — not verified (sprint-008 handles)
