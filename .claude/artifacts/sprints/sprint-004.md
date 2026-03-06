# Sprint Brief 004: Summary View, Share Link & PDF Export
Date: 2026-03-05
Status: COMPLETE
Source Investigation: investigation-2026-02-26-pax-gap-analysis.md
Source Discovery: none

> **Depends on:** Sprint 003 Story 2 COMPLETE (config API — required for share link and save state).
> **Parallelizable:** Story 1 (Summary view) and Story 2 (PDF + share link) can be worked in parallel once Story 1's Summary step skeleton exists.

---

## Epic

Build the summary/parts-list step that shows shoppers a complete SKU breakdown before checkout, and add PDF export + share link so users can take away and share their design.

---

## Context

IKEA PAX always shows a full parts list (frame SKUs, door panels, handles, interior items with quantities and subtotals) before the customer adds to cart. AmzelHome skips this entirely — the "Add to Cart" button appears in the footer at all times. This is a significant trust gap: customers don't know what they're buying until they check out.

PDF export and share link both depend on the config being persisted (Sprint 003). The share link is simply the URL with `?config=<id>` appended, which Sprint 003 already sets up.

---

## Stories

### Story 1: Summary / parts-list step
**As a** shopper, **I want** to see a complete breakdown of every item in my wardrobe before adding to cart, **so that** I know exactly what I'm ordering and what it costs.

**Acceptance Criteria:**
- [ ] A new "Summary" step is the 5th tab in the configurator navigation (after Interiors)
- [ ] Summary shows four sections — Frames, Doors, Handles, Interior Items — each with:
  - Item name, dimensions, color
  - Quantity (identical items grouped and counted)
  - Unit price, line total
  - Section subtotal
- [ ] Grand total at the bottom matches the footer price shown in earlier steps
- [ ] "Add to Cart" button is moved from the persistent footer into the Summary step only; removed from the footer bar on steps 1–4
- [ ] Each section has an "Edit" link that navigates back to the relevant step
- [ ] Summary renders correctly at 375 px viewport

**Out of scope:** Real SKU codes (no SKU system yet), PDF (Story 2).
**Complexity:** M
**Specialist:** UI

---

### Story 2: PDF export and share link
**As a** shopper, **I want** to download a PDF of my design and copy a share link, **so that** I have a record and can get feedback from others.

**Acceptance Criteria:**
- [ ] "Export PDF" button in the Summary step generates a PDF containing: design name (or "My Wardrobe"), 3D scene screenshot (via `renderer.domElement.toDataURL()`), full parts list table, total price, generation date
- [ ] PDF is generated client-side using `jsPDF` + `html2canvas` — no server round-trip
- [ ] "Copy share link" button copies `window.location.href` (which contains `?config=<id>` from Sprint 003) to the clipboard
- [ ] A "Link copied" toast appears on copy success
- [ ] Opening the share link in a new browser tab loads the exact saved configuration (hydration logic from Sprint 003 Story 5)
- [ ] Both "Export PDF" and "Copy share link" are disabled (with explanatory tooltip) until the config has been saved at least once

**Out of scope:** Email sharing, server-side PDF rendering, QR code.
**Complexity:** M
**Specialist:** UI

---

## Task Breakdown

### Story 1 — Summary view
- [x] "Summary" kept UI-only (not added to BuildStep union per Boss answer) — controlled by local `activeTab` state in PaxConfigurator
- [x] Created `client/src/components/SummaryPanel.tsx` with full parts-list breakdown per section
- [x] Grouping: frames by (type/dims/color), doors by (style/width/color), handles by (type/color), interiors by kind — each with quantity + line total + subtotal
- [x] Summary tab added as 5th tab (grid-cols-5); disabled when no frames
- [x] "Add to Cart" button moved from PaxConfigurator footer into SummaryPanel; "Next" button in footer now navigates through to Summary
- [x] "Edit" links in SummaryPanel call `handleStepChange` to navigate back to each step

### Story 2 — PDF + share
- [x] `npm install jspdf html2canvas`
- [x] Added `getCanvasRef?: React.MutableRefObject<(() => string) | null>` prop to Scene3D; set after renderer creation
- [x] `canvasDataUrlRef` in PaxConfigurator bridges Scene3D → SummaryPanel
- [x] `handleExportPDF` in SummaryPanel: dynamic `import('jspdf')`, captures canvas via `getCanvasDataUrl`, renders title + image + parts table + total, saves as `amzelhome-wardrobe.pdf`
- [x] "Copy share link" button reads `window.location.href` → clipboard → toast
- [x] Both buttons disabled until `configId` is set (design must be saved first)

---

## Open Questions

| # | Question | Blocks | Category | Boss Answer | Confidence | Status |
|---|----------|--------|----------|-------------|------------|--------|
| 1 | Should "Summary" be added to the `BuildStep` union in `shared/schema.ts`, or stay a UI-only concept in `PaxConfigurator.tsx`? | Story 1 | Tech | UI-only — `BuildStep` is used in `canAccessStep()` which guards data access, not page routing. Adding "summary" to the union would require updating `canAccessStep` for a step that has no data constraint. Keep it as a local `activeTab` state in `PaxConfigurator.tsx`. | HIGH | RESOLVED |
| 2 | How does `SummaryPanel` access the 3D canvas for the PDF screenshot? `Scene3D.tsx` owns the renderer. | Story 2 | Tech | Prop callback — `PaxConfigurator.tsx` passes `getCanvasDataUrl={() => sceneRef.current?.renderer.domElement.toDataURL('image/jpeg', 0.85)}` as a prop to `SummaryPanel`. Clean, no shared refs across components. | HIGH | RESOLVED |

---

## Dependencies

- Sprint 003 Story 2 COMPLETE (config API — share link requires `?config=<id>` in URL)
- Sprint 003 Story 5 COMPLETE (save button in UI — "Copy share link" requires config to already be saved)
- Story 1 must have a skeleton (SummaryPanel with tab) before Story 2 can wire the PDF button into it
- After the skeleton, Stories 1 and 2 are parallelizable

## Definition of Done

- [ ] `tsc --noEmit` exits 0
- [ ] `npm run build` exits 0
- [ ] `/review` returns 0 🔴 Critical findings
- [ ] Story 1: Summary tab visible; parts list shows correct grouping and totals; "Add to Cart" only on Summary; "Edit" links navigate back to correct step
- [ ] Story 2: "Export PDF" downloads a PDF with screenshot + parts table; "Copy share link" copies URL and shows toast; both disabled until config is saved
- [ ] Share URL opened in a new tab loads the correct configuration
- [ ] No `console.log` or `TODO` in committed files
