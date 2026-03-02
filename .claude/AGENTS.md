# Agent Structure Schema

Visual diagram: see PLAYBOOK.md → Automation Layer, or open the FigJam board.

---

## Topology

```
Human
  │
  ├─── /pipeline ──────────────────────────────────────┐
  │         │                                           │
  │         ▼                                           ▼
  │    /discover ──► discoveries/              /search ──► search/
  │         │                                           │
  │         ▼                                           │
  │    /investigate ──► investigations/                 │
  │         │                                           │
  │         └──────────────────┬────────────────────────┘
  │                            ▼
  │                          /pm ──► sprints/ (DRAFT)
  │                            │
  │                            ▼  ← auto-chains
  │                          /boss
  │                            │
  ├─── ESCALATE ◄──────────────┤
  │    (human decision)        │ READY
  │                            ▼
  │         /estimate ──► /orchestrate ──► /refine-prompt ──► /implement
  │                                                                 │
  │                                              ┌──────────────────┤
  │                                              ▼                  ▼
  │                                           /review            /test
  │                                              │                  │
  │                                              └────────┬─────────┘
  │                                                       ▼
  │                                               /sprint-update
  │                                                       │ COMPLETE
  │                                                       ▼
  │                                               /retrospective
  │
  └─── /standup ──► reads sprints/ + git log
       /scene-audit ──► triggered if Scene3D.tsx changed
       /pricing-sync ──► triggered if pricing.ts / schema.ts changed

Always-On (no trigger needed):
  post-edit.sh ──► fires after every Edit/Write
  pre-bash.sh  ──► fires before every Bash (gates git commit)
  GitHub Actions ──► fires on every push / PR to main
```

---

## Agent Cards

### /pipeline
- **Role:** Full ASDLC runner — single command from idea to READY sprint
- **Input:** Feature description; optional `--discovery <filename>` to skip Phase 0
- **Chains to:** `/discover` → `/investigate` → `/pm` → `/boss`
- **Stops when:** Boss has ESCALATE questions needing human input
- **Artifacts:** Produces all artifacts from chained agents

---

### /discover
- **Role:** Requirements elicitation — structured Q&A before any planning or codebase work
- **Input:** Feature description (min 3 chars)
- **Output:** `.claude/artifacts/discoveries/discovery-YYYY-MM-DD-<slug>.md`
- **Sections:** Feature Description, Target User, Core Problem, Success Signal, Priority, Hard Constraints, Out of Scope, Requirements Summary
- **Feeds into:** `/pipeline --discovery <filename>`, `/investigate --discovery <filename>`, `/pm --discovery <filename>`
- **When to use:** Before every non-trivial feature — before `/investigate` and `/pm`

---

### /search
- **Role:** Market, competitor, UX pattern, and technical research
- **Input:** Free-text topic
- **Output:** `.claude/artifacts/search/search-YYYY-MM-DD-<slug>.md`
- **Feeds into:** `/pm` as context
- **When to use:** Before planning a feature that needs market/pattern context

---

### /investigate
- **Role:** Deep-dive technical analysis of a codebase area
- **Input:** Area keyword (`scene`, `state`, `pricing`, `backend`, `ui`) or `full`
- **Output:** `.claude/artifacts/investigations/investigation-YYYY-MM-DD-<slug>.md`
- **Sections:** Current State, Issues, Tech Debt, Gaps, Risk Areas, Recommendations
- **Feeds into:** `/pm --investigation <filename>`
- **When to use:** Before planning any non-trivial feature

---

### /scene-audit
- **Role:** Three.js memory and correctness auditor
- **Input:** *(reads `client/src/components/Scene3D.tsx` directly)*
- **Output:** Console findings (🔴/🟡/🟢)
- **Checks:** Animation loop cancellation, dispose coverage, ghost mesh cleanup, `dragStateRef` convention, geometry units, mesh origins
- **When to use:** After any change to `Scene3D.tsx`

---

### /pricing-sync
- **Role:** Verifies every product variant has a price entry
- **Input:** *(reads `shared/schema.ts` + `shared/pricing.ts` + panel components)*
- **Output:** PASS/FAIL per table with missing/stale keys listed
- **When to use:** After any change to `shared/pricing.ts` or `shared/schema.ts`

---

### /pm
- **Role:** Turns a requirement into a structured Sprint Brief
- **Input:** Requirement string + optional `--investigation <file>` + optional `--discovery <file>`
- **Output:** `.claude/artifacts/sprints/sprint-NNN.md` (Status: DRAFT)
- **Auto-chains to:** `/boss` immediately after saving
- **Sprint structure:** Epic → Stories → Tasks → Open Questions → Definition of Done
- **Open Questions rule:** Add when business/design/tech decision can't be determined from code alone

---

### /boss
- **Role:** Resolves Open Questions before they reach the human
- **Input:** Sprint file path or `"latest"`; optional `--discovery <file>` for additional context
- **Decision framework:**
  - Tech question with codebase precedent → RESOLVED (HIGH)
  - Product/UX with obvious answer → RESOLVED (HIGH/MEDIUM)
  - Revenue / legal / brand / novel architecture → ESCALATE
- **Output:** Updates sprint file with answers; status → `BOSS REVIEWED` → `READY`
- **Auto-chains to:** Prints `/orchestrate` command when all questions READY
- **Only asks human:** ESCALATE items with best-guess options

---

### /estimate
- **Role:** S/M/L complexity estimate before implementation
- **Input:** Task or story description
- **Dimensions:** LOC (1–3) + Cross-cutting (1–3) + Risk (1–3) + Tests needed (1–3)
- **Output:** Size + breakdown + risks + split recommendation if L
- **When to use:** Before adding a story to a sprint; if L → split first

---

### /orchestrate
- **Role:** Decomposes a story into ordered specialist sub-tasks
- **Input:** Story title or description
- **Output:** Numbered checklist with specialist, files, and dependencies per task
- **Specialists:** 3D / UI / State / Schema / Backend / QA
- **Rule:** Schema changes always first; QA always last

---

### /refine-prompt
- **Role:** Rewrites a vague idea into a precise, file-referenced implementation prompt
- **Input:** Rough idea
- **Output:** Refined prompt (ready to pass to `/implement`)
- **When to use:** Before every `/implement` call

---

### /implement
- **Role:** Implements with domain-convention routing
- **Input:** Refined task description
- **Convention routing:**
  - `Scene3D.tsx` → cm units, `dragStateRef.current`, dispose geometry/material
  - Panels → Radix + Tailwind + dark mode
  - `PaxConfigurator.tsx` / `shared/` → cascade deletion, `canAccessStep()` guards
  - `server/` → `/api/` prefix, storage interface, Drizzle ORM
- **Triggers:** `post-edit.sh` hook on every file write

---

### /review
- **Role:** Categorised code review of the current git diff
- **Input:** *(reads `git diff HEAD`)*
- **Categories:** Runtime crashes / 3D geometry / TypeScript / React / Business logic / Security
- **Output:** 🔴 Critical / 🟡 Warning / 🟢 Suggestion per finding with file:line
- **Gate:** 0 🔴 Critical required before marking sprint task done

---

### /test
- **Role:** Writes and runs Vitest tests for changed pure logic
- **Input:** *(reads `git diff HEAD`)*
- **Targets:** `shared/buildState.ts`, `shared/pricing.ts`, `shared/schema.ts`
- **Output:** Test files + `npx vitest run` results
- **Gate:** 0 failures required before marking sprint task done

---

### /sprint-update
- **Role:** Cross-references a commit against the active sprint and marks tasks done
- **Input:** Latest commit (default) or specific hash
- **Match confidence:** HIGH (message + files match) / MEDIUM (files match) / NO MATCH
- **Output:** Updated sprint file with `[x]` checkboxes + completion notes
- **Auto-chains to:** Prompts `/retrospective` when sprint becomes COMPLETE

---

### /standup
- **Role:** Daily briefing from git log + active sprint state
- **Input:** Optional date range (default: since yesterday)
- **Output:** Done / In Progress / Active Sprint / Blockers / Suggested next action
- **When to use:** Start of every working session

---

### /retrospective
- **Role:** Analyses a completed sprint for patterns and process improvements
- **Input:** Sprint file path or `"latest"`
- **Output:** Stats + What Went Well + Improvements + Recurring Patterns + Action Items
- **Bonus:** Proposes additions to `CLAUDE.md` Non-Negotiable Conventions if patterns warrant it

---

## Artifact Formats

### `discoveries/discovery-YYYY-MM-DD-<slug>.md`
```
# Discovery: <feature description>
Date / Status: COMPLETE
## Feature Description | Target User | Core Problem | Success Signal | Priority | Hard Constraints | Out of Scope | Requirements Summary
```

### `investigations/investigation-YYYY-MM-DD-<slug>.md`
```
# Investigation Report: <area>
Date / Files Examined
## Summary | Current State | Issues Found | Tech Debt | Gaps | Risk Areas | Recommendations | Hand-off
```

### `sprints/sprint-NNN.md`
```
# Sprint Brief NNN: <name>
Status: DRAFT → BOSS REVIEWED → READY → IN PROGRESS → COMPLETE
## Epic | Context | Stories | Task Breakdown | Open Questions | Dependencies | Definition of Done
## Retrospective  (appended on COMPLETE)
```

### `search/search-YYYY-MM-DD-<slug>.md`
```
# Search Report: <topic>
## Key Takeaways | Findings | Competitor Landscape | Recommendations | Open Questions | Sources
```

---

## Sprint Status Lifecycle

```
DRAFT ──► BOSS REVIEWED ──► READY ──► IN PROGRESS ──► COMPLETE
  │               │             │
 /pm           /boss       human clears
 saves       runs auto      ESCALATE
```

---

## Always-On Automation

| Layer | File | Trigger | Blocks? |
|-------|------|---------|---------|
| Hook | `.claude/hooks/post-edit.sh` | Every Edit/Write | No (reports only) |
| Hook | `.claude/hooks/pre-bash.sh` | Every Bash tool | Yes — blocks `git commit` on errors |
| CI | `.github/workflows/typecheck.yml` | Every push | Fails build |
| CI | `.github/workflows/test.yml` | Every push | Fails build |
| CI | `.github/workflows/pr-check.yml` | PR to `main` | Blocks merge |

### post-edit.sh checks
1. `tsc --noEmit` (always)
2. Scene3D.tsx: geometry constructor count vs `.dispose()` count
3. pricing.ts / schema.ts: HandleType and InteriorItemType key counts
4. Any .ts/.tsx: `console.log`, `@ts-ignore`, TODOs

### pre-bash.sh checks (gates git commit)
1. `tsc --noEmit` — blocks on errors
2. `console.log` in staged files — blocks
3. TODO/FIXME in staged files — blocks
4. `@ts-ignore` in staged files — warns (non-blocking)

### pr-check.yml checks
1. TypeScript
2. Vitest
3. `console.log` in changed files — fails
4. `@ts-ignore` in changed files — fails
5. `reusePort: true` in server/ — fails
6. Bare `isDragging` usage (not via `dragStateRef.current`) — fails
