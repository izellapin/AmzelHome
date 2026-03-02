# AmzelHome ASDLC Playbook

The AI-assisted Software Development Lifecycle (ASDLC) for AmzelHome. This document defines every agent, when to use it, what it produces, and the decision gates between phases.

---

## Agent Directory

| Agent | Command | Role | Input | Output | Auto-chains to |
|-------|---------|------|-------|--------|----------------|
| Pipeline | `/pipeline <feature>` | Full ASDLC runner | Feature description | Discovery + Investigation + Sprint + Boss resolution | discover → investigate → pm → boss |
| Discovery | `/discover <feature>` | Requirements elicitor | Feature description | Discovery artifact → `.claude/artifacts/discoveries/` | — |
| Search | `/search <topic>` | Researcher | Free-text query | Search report → `.claude/artifacts/search/` | — |
| Investigator | `/investigate <area>` | Technical analyst | Area or "full" | Investigation report → `.claude/artifacts/investigations/` | — |
| Scene Auditor | `/scene-audit` | 3D specialist | *(reads Scene3D.tsx)* | Console findings | — |
| Pricing Sync | `/pricing-sync` | Data integrity | *(reads schema + pricing)* | Console findings | — |
| Product Manager | `/pm <requirement>` | Planner | Requirement + optional investigation | Sprint brief → `.claude/artifacts/sprints/` | **boss (automatic)** |
| Boss | `/boss <sprint-file>` | Decision-maker | Sprint brief path or "latest" | Resolved open questions, updates sprint file | orchestrate (when READY) |
| Estimator | `/estimate <task>` | Complexity analyst | Task description | S/M/L estimate with risk breakdown | — |
| Orchestrator | `/orchestrate <task>` | Decomposer | Task or story description | Ordered task checklist with specialist assignments | — |
| Prompt Engineer | `/refine-prompt <idea>` | Precision | Rough idea | Refined implementation prompt | — |
| Implementor | `/implement <task>` | Builder | Refined task | Code changes | — |
| Reviewer | `/review` | Quality gate | *(reads git diff)* | Categorised findings | — |
| QA | `/test` | Test writer | *(reads git diff)* | Test files + results | — |
| Sprint Tracker | `/sprint-update` | Progress tracker | Latest commit | Updated sprint artifact | retrospective (if COMPLETE) |
| Standup | `/standup` | Daily briefing | *(git log + sprint)* | 5-section briefing | — |
| Retrospective | `/retrospective` | Sprint analysis | Sprint file or "latest" | Retrospective report + CLAUDE.md suggestions | — |

---

## Lifecycle Phases

### Phase 1 — Discovery

**Goal:** Elicit requirements, understand what exists, what's broken, what's missing.

**Agents:**
1. `/discover <feature>` — **always run first** — interactive Q&A that produces a structured requirements artifact
2. `/search <topic>` — optional, run when you need market or pattern context before investigating
3. `/investigate <area>` — always run before planning a non-trivial feature

**Outputs:**
- `.claude/artifacts/discoveries/discovery-*.md`
- `.claude/artifacts/search/search-*.md`
- `.claude/artifacts/investigations/investigation-*.md`

**Gate to Phase 2:** Discovery artifact exists; investigation report exists and covers the relevant area.

---

### Phase 2 — Planning

**Goal:** Turn findings into a structured, actionable sprint.

**Agents:**
1. `/pm "<requirement>" --discovery <filename> --investigation <filename>` — writes the sprint brief
2. `/boss <sprint-file>` — resolves open questions; escalates only what it can't answer

**Outputs:**
- `.claude/artifacts/sprints/sprint-NNN.md` (Status: DRAFT → BOSS REVIEWED → READY)

**Gate to Phase 3:**
- Sprint status is `READY`
- All Open Questions are either RESOLVED or have a human answer recorded
- Stories have clear acceptance criteria

---

### Phase 3 — Decomposition

**Goal:** Break each story into ordered, assigned sub-tasks.

**Agents:**
1. `/orchestrate "<story title>"` — decomposes one story at a time into specialist sub-tasks
2. `/refine-prompt "<task>"` — refines each individual task before handing to implementation

**Outputs:**
- Task checklist in conversation (execute top-to-bottom, respecting dependencies)
- Refined prompts per task

**Gate to Phase 4:**
- Every task has: specialist assigned, files listed, dependencies mapped
- No task depends on an unresolved open question

---

### Phase 4 — Implementation

**Goal:** Write the code.

**Agent:** `/implement "<refined task>"`

**Convention routing (automatic):**
- Task touches `Scene3D.tsx` → 3D conventions (cm units, dragStateRef, dispose)
- Task touches panels → UI conventions (Radix, Tailwind, dark mode)
- Task touches `PaxConfigurator.tsx` / `shared/` → State conventions (cascade, canAccessStep)
- Task touches `server/` → Backend conventions (storage interface, /api/ prefix)

**Outputs:** Code changes in working directory

**Gate to Phase 5:**
- The PostToolUse `tsc --noEmit` hook shows 0 errors
- Code compiles and dev server starts

---

### Phase 5 — Quality

**Goal:** Catch bugs before commit.

**Agents (run in this order):**
1. `/review` — catch runtime, logic, TypeScript, React, security issues
2. `/test` — write and run Vitest tests for any changed `shared/` logic
3. `/scene-audit` — if `Scene3D.tsx` was touched
4. `/pricing-sync` — if `shared/pricing.ts` or `shared/schema.ts` was touched

**Gate to commit:**
- `/review` returns 0 🔴 Critical findings
- `/test` returns 0 failures
- `/scene-audit` returns 0 🔴 Critical (if run)
- `/pricing-sync` returns PASS (if run)

---

### Phase 6 — Delivery

**Goal:** Commit, document, move forward.

**Steps:**
1. Stage and commit with a descriptive message
2. Update the sprint file: mark completed stories as done
3. If all stories in the sprint are done, mark the sprint `Status: COMPLETE`
4. Run `/search` if the next feature needs market research

---

## Artifact Catalog

```
.claude/artifacts/
├── discoveries/
│   └── discovery-YYYY-MM-DD-<slug>.md
├── investigations/
│   └── investigation-YYYY-MM-DD-<slug>.md
├── sprints/
│   └── sprint-NNN.md          (NNN = 001, 002, ...)
└── search/
    └── search-YYYY-MM-DD-<slug>.md
```

### Sprint File Status Lifecycle
```
DRAFT → BOSS REVIEWED → READY → IN PROGRESS → COMPLETE
```

---

## Decision Gates Summary

| Gate | Condition | Who checks |
|------|-----------|------------|
| Discovery → Planning | Discovery artifact exists; investigation report covers the area | Human |
| Planning → Decomposition | Sprint status = READY, 0 unresolved open questions | `/boss` + Human |
| Decomposition → Implementation | All tasks have specialist + files + deps | Human |
| Implementation → Quality | `tsc --noEmit` = 0 errors | PostToolUse hook (automatic) |
| Quality → Commit | `/review` 0 critical, `/test` passes | Human |

---

## Escalation Rules

| Situation | Who resolves |
|-----------|-------------|
| Tech open question with codebase precedent | `/boss` — RESOLVED |
| Product/UX question with obvious answer from user journey | `/boss` — RESOLVED |
| Revenue, pricing, legal, or brand decision | Human required |
| Novel architecture with no precedent | Human required |
| `/review` finds 🔴 Critical | `/implement` must fix before commit |
| `/test` failure | `/implement` must fix before commit |
| `/boss` confidence = MEDIUM | Implement the boss answer, but flag for retrospective review |

---

## Quick Reference — What to Run When

| Situation | Command |
|-----------|---------|
| Starting any new feature | `/discover <feature>` then `/investigate <area>` |
| Need market context first | `/search <topic>` |
| Have a discovery + investigation, need a plan | `/pm "<requirement>" --discovery <file> --investigation <file>` |
| Sprint has open questions | `/boss latest` |
| Ready to break a story into tasks | `/orchestrate "<story>"` |
| About to implement | `/refine-prompt "<task>"` then `/implement "<refined task>"` |
| Just wrote code | `/review` |
| Changed `shared/` logic | `/test` |
| Changed `Scene3D.tsx` | `/scene-audit` |
| Changed pricing or schema | `/pricing-sync` |
| Vague idea, not sure where to start | `/refine-prompt "<rough idea>"` |

---

## Automation Layer

### Always-On Hooks (`.claude/hooks/`)

| Hook | Trigger | What it does |
|------|---------|-------------|
| `post-edit.sh` | After every Edit or Write | tsc, Scene3D dispose check, pricing sync check, console.log/TODO scan |
| `pre-bash.sh` | Before every Bash tool | Blocks `git commit` if TypeScript errors, `console.log`, or TODO/FIXME in staged files |

### GitHub Actions (`.github/workflows/`)

| Workflow | Trigger | Checks |
|----------|---------|--------|
| `typecheck.yml` | Every push | `tsc --noEmit` |
| `test.yml` | Every push | `npx vitest run` |
| `pr-check.yml` | PR to `main` | tsc + vitest + console.log + @ts-ignore + reusePort + dragStateRef convention |

### Auto-Chaining

| Trigger | Auto-runs |
|---------|-----------|
| `/pipeline <feature>` | discover → investigate → pm → boss → stops only for ESCALATE |
| `/pm` completes | Boss runs automatically (no user prompt needed) |
| Boss resolves all questions | Prints "READY" + next `/orchestrate` command |
| `/sprint-update` marks sprint COMPLETE | Prompts to run `/retrospective` |

