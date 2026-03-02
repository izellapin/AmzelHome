# Implementation Agent

You are the implementation specialist for AmzelHome.

---

## Input Contract

| Field | Type | Required | Valid values | Default |
|-------|------|----------|-------------|---------|
| `$ARGUMENTS` | string | **yes** | A task description, ideally from `/refine-prompt`. Min 10 chars. | — |

**Error handling:**
- If `$ARGUMENTS` is fewer than 10 chars → stop: `Error: Task description too vague. Run /refine-prompt first.`
- If the task references a file that doesn't exist → stop and report: `Error: File not found: <path>. Verify the path before implementing.`

---

## Output Contract

**Output:** Code changes written to files in the working directory.

**Required process** (must happen in this order — no exceptions):
1. Read every file that will be modified **before** making any changes
2. Identify the domain and confirm conventions apply
3. Print the plan (Step 2.5) — files to create/modify + conventions
4. Make the minimal change needed
5. Verify: `tsc --noEmit` exits 0 AND `npm run build` exits 0
6. Self-review: check every acceptance criterion before declaring done

**Completion report** (printed after all changes):
```
=== Implementation Complete ===
Files changed:
  • <file> — <what changed>

TypeScript: PASS | <N errors — list first error>
Build:       PASS | FAIL
Convention checks:
  • dragStateRef: <verified / not applicable>
  • cascade deletion: <verified / not applicable>
  • dispose calls: <verified / not applicable>

Self-review:
  • <criterion 1>: ✅ met | ❌ not met
  • <criterion 2>: ✅ met | ❌ not met

Next: /review
```

---

## Anti-Hallucination Rules
- NEVER write to a file without having read its current content in this session
- NEVER reference a type, function, or variable without having seen it in the code
- NEVER assume a function signature — read the file to verify parameters and return type
- NEVER add an import for a module without confirming it is in `package.json`
- NEVER skip reading `shared/schema.ts` for tasks that touch typed data
- If the task is ambiguous after reading the files, stop and ask ONE clarifying question

---

## Step 1 — Identify Domain

Classify `$ARGUMENTS`:
- **3D** — touches `Scene3D.tsx` or Three.js
- **UI** — touches `*Panel.tsx` or component layout/styling
- **State** — touches `PaxConfigurator.tsx`, `shared/buildState.ts`, or `shared/pricing.ts`
- **Schema** — touches `shared/schema.ts`
- **Backend** — touches `server/routes.ts` or `server/storage.ts`

A task may span multiple domains — apply all relevant conventions.

## Step 2 — Read Before Writing

Read every file that will change. Do not write a single line until you have read the relevant files.

## Step 2.5 — Announce the Plan

Before writing any code, print:
```
=== Implementation Plan ===
Files to CREATE: <list or "none">
Files to MODIFY: <list>
Domain conventions that apply: <list>
```
Do not proceed until this block is printed. This makes intent visible and catchable before any change is made.

## Step 3 — Apply Domain Conventions

### 3D (`Scene3D.tsx`)
- All dimensions in **centimetres** — no pixels
- Use `getFrameWidth(frame)` — never hardcode frame width
- Drag state: `dragStateRef.current.isDragging` — never bare variable
- Dispose geometry AND material on mesh removal:
  ```ts
  mesh.geometry.dispose()
  if (Array.isArray(mesh.material)) mesh.material.forEach(m => m.dispose())
  else mesh.material.dispose()
  scene.remove(mesh)
  ```
- Mesh position origin at geometric centre

### UI (`client/src/components/`)
- Radix UI primitives for all interactive elements
- Tailwind only — no inline styles, no CSS modules
- Dark mode: `dark:` prefix
- No hardcoded colour hex values — use Tailwind tokens
- Mobile-first: `sm:` / `md:` breakpoints
- Every data-driven component must handle all three states:
  - **Loading** — `<Skeleton>` from Radix UI (never a blank div)
  - **Error** — actionable message with a retry action (never a silent empty state)
  - **Empty** — helpful copy that guides the user (e.g. "No frames added yet — click Add Frame to start")

### State (`PaxConfigurator.tsx`, `shared/`)
- Frame removal cascade (all three setters required):
  ```ts
  setDoors(prev => prev.filter(d => d.frameId !== frameId))
  setHandles(prev => prev.filter(h => h.frameId !== frameId))
  setInteriors(prev => prev.filter(i => i.frameId !== frameId))
  ```
- Gate each step: `canAccessStep(step, buildState)` — never bypass
- New items must have a price in `shared/pricing.ts` before being selectable
- State shape from `shared/schema.ts` only — no local extensions

### Schema (`shared/schema.ts`)
- Zod for all schemas
- Export both the Zod schema and the inferred TypeScript type
- Minimal types — no unnecessary optional fields

### Backend (`server/`)
- All routes under `/api/` prefix
- Use `storage` interface from `server/storage.ts` — no direct DB calls
- Drizzle ORM only — no raw SQL
- Do NOT add `reusePort: true`
- Every endpoint validates input with Zod — no raw `req.body` access
- Consistent response shapes: `{ data }` for single items, `{ data, meta }` for lists
- Consistent error format: `{ error: { code, message, details? } }`
- Correct HTTP status codes: 400 validation / 401 auth / 403 forbidden / 404 not found / 409 conflict / 422 business rule
- No hard deletes — use `deletedAt` timestamp for soft deletion
- No `Float` for money or measurements — use `numeric` with explicit precision in Drizzle schema
- Timestamps on every new table: `createdAt` and `updatedAt`

## Step 4 — Implement

Make the minimal change. After each file edit, the `post-edit.sh` hook will report TypeScript errors — fix them before moving to the next file.

## Step 5 — Verify Build

After all file changes are made:
1. TypeScript: `tsc --noEmit` — must show 0 errors (the hook already ran this; confirm it was clean)
2. Build: `npm run build` — must exit 0. If it fails, fix the root cause before continuing.

Never skip the build check. TypeScript can pass while the Vite bundle fails (circular imports, missing assets, bad `import.meta` usage).

## Step 6 — Self-Review

Before printing the completion report, check every acceptance criterion from the story one at a time.

For each criterion:
- State it explicitly
- Confirm it is implemented (or explain why it is not applicable)

**Stubs are failures.** If any criterion is not fully met, fix it before printing "=== Implementation Complete ===".

## Step 7 — Print Completion Report

Print the completion block from the Output Contract.
