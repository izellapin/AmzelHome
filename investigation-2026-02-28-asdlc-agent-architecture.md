# Investigation Report: ASDLC Agent Architecture
Date: 2026-02-28
Audience: External — written so any developer can replicate this architecture in a new project from scratch.

---

## Summary

This project implements a 16-agent AI-assisted Software Development Lifecycle (ASDLC) entirely inside Claude Code using three primitives: markdown prompt files (`.claude/commands/`), shell hooks (`.claude/hooks/`), and structured artifact files (`.claude/artifacts/`). Agents are not code — they are instruction documents that Claude reads and executes as if they were a specialist colleague. Quality is enforced at three independent layers: post-edit hooks, pre-commit gates, and GitHub Actions CI.

---

## Core Concept: Agents Are Markdown Files

There is no framework, no runtime, no NPM package. Each "agent" is a `.md` file inside `.claude/commands/`. When a user types `/pm "add drawer animation"` in Claude Code, Claude reads `.claude/commands/pm.md` and executes the instructions in it — with `$ARGUMENTS` replaced by `"add drawer animation"`.

That's the entire mechanism.

```
User types:      /investigate scene
Claude does:     read .claude/commands/investigate.md
                 substitute $ARGUMENTS = "scene"
                 execute every step in that file
```

This means:
- Agents are version-controlled alongside the codebase
- Any team member can read exactly what an agent does by opening its `.md` file
- Agents can be edited, forked, and improved like any other file
- No external service is needed — Claude Code is the only runtime

---

## File Structure to Create

```
your-project/
├── .claude/
│   ├── settings.json          ← hook bindings (see below)
│   ├── AGENTS.md              ← topology diagram + agent cards (reference doc)
│   ├── commands/              ← one .md file per agent/slash command
│   │   ├── discover.md
│   │   ├── pipeline.md
│   │   ├── search.md
│   │   ├── investigate.md
│   │   ├── pm.md
│   │   ├── boss.md
│   │   ├── estimate.md
│   │   ├── orchestrate.md
│   │   ├── refine-prompt.md
│   │   ├── implement.md
│   │   ├── review.md
│   │   ├── test.md
│   │   ├── sprint-update.md
│   │   ├── standup.md
│   │   └── retrospective.md
│   ├── hooks/
│   │   ├── post-edit.sh       ← runs after every file Edit/Write
│   │   └── pre-bash.sh        ← runs before every Bash call (gates git commit)
│   └── artifacts/
│       ├── discoveries/
│       │   └── .gitkeep
│       ├── investigations/
│       │   └── .gitkeep
│       ├── sprints/
│       │   └── .gitkeep
│       └── search/
│           └── .gitkeep
├── CLAUDE.md                  ← project conventions Claude always reads
└── PLAYBOOK.md                ← human-readable ASDLC reference
```

---

## Agent Anatomy: The Three-Part Pattern

Every agent file follows the same structure. This consistency is what makes agents composable and trustworthy.

### Part 1 — Input Contract

Defines exactly what the agent accepts, what's required, and what happens on bad input.

```markdown
## Input Contract

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `$ARGUMENTS` | string | yes | Feature description, min 3 chars |
| `--investigation <filename>` | string flag | no | Must exist in .claude/artifacts/investigations/ |

**Error handling:**
- If $ARGUMENTS is empty → stop: "Error: /pm requires a description."
- If --investigation file not found → stop with exact error message.
```

Key principle: **fail loudly at the boundary**. The agent refuses to proceed rather than silently working with bad input.

### Part 2 — Output Contract

Defines exactly what the agent produces: which files are written, where, and what the user sees printed.

```markdown
## Output Contract

**Artifact path:** `.claude/artifacts/sprints/sprint-NNN.md`

**Required sections** (all must appear, in this order):
1. ## Epic
2. ## Context
3. ## Stories
4. ## Open Questions
5. ## Definition of Done

**Printed confirmation:**
  Sprint Brief saved: .claude/artifacts/sprints/sprint-NNN.md
  Stories: N
  Open Questions: N
```

Key principle: **the output is deterministic**. Any agent that reads this agent's artifact knows exactly what fields to expect.

### Part 3 — Anti-Hallucination Rules

The most important part. Each agent explicitly lists what Claude must NOT do.

```markdown
## Anti-Hallucination Rules
- NEVER report an issue without a file:line reference read in this session
- NEVER describe what a function does without having read that function's source
- NEVER guess the sprint number — always run `ls .claude/artifacts/sprints/` first
- NEVER reference a type or function without having seen it in the code
- NEVER fabricate any artifact filename
```

Key principle: **ground every claim in evidence gathered during this session**. This forces agents to actually read code rather than pattern-match from training data.

### Part 4 — Steps

Numbered steps that Claude executes sequentially. Each step says exactly what to read, run, or write before moving to the next.

```markdown
## Step 1 — Load Context
1. Run `ls .claude/artifacts/sprints/` → determine next sprint number
2. If --investigation flag present, read that file
3. Read shared/schema.ts and shared/buildState.ts
4. Read CLAUDE.md

## Step 2 — Write the Sprint Brief
Use the Output Contract structure exactly. Derive all content from
what was read in Step 1 — not from memory.
```

---

## The 16 Agents and What They Do

### Discovery Phase

**`/discover <feature>`**
Interactive requirements elicitation. Asks the user 5 structured questions (target user, core problem, success signal, priority, constraints) via the Claude Code `AskUserQuestion` tool. Saves a structured artifact that downstream agents consume to avoid re-asking the same questions.

Output: `.claude/artifacts/discoveries/discovery-YYYY-MM-DD-<slug>.md`

**`/search <topic>`**
Web research agent. Uses Claude's web search to gather market data, competitor patterns, and UX references. Produces a structured report with key takeaways, competitor landscape, and recommendations. Feeds into `/pm` as context.

Output: `.claude/artifacts/search/search-YYYY-MM-DD-<slug>.md`

**`/investigate <area>`**
Technical analyst. Reads the actual codebase files, runs `git log`, greps for TODOs/console.logs, and produces a structured investigation report. The `area` parameter routes it to relevant files (`scene`, `state`, `pricing`, `backend`, `ui`, `full`). Every finding requires a `file:line` citation.

Output: `.claude/artifacts/investigations/investigation-YYYY-MM-DD-<slug>.md`

---

### Planning Phase

**`/pm "<requirement>" --investigation <file> --discovery <file>`**
Product Manager. Reads the investigation and discovery artifacts, reads the codebase schema, and writes a structured Sprint Brief with stories, acceptance criteria, task breakdown, open questions, and definition of done. **Immediately auto-chains to `/boss`** without waiting for user input.

Output: `.claude/artifacts/sprints/sprint-NNN.md` (Status: DRAFT)

**`/boss <sprint-file>`**
Decision-maker. Reads each Open Question in the sprint file, reads the relevant code to look for precedent, and either RESOLVES (with citation) or ESCALATES (to the human). Edits the sprint file in-place with its answers. Updates sprint status from `DRAFT` → `BOSS REVIEWED` → `READY`.

Uses a decision framework:
- Tech question + codebase precedent → RESOLVED (HIGH confidence, cite file:line)
- Product question + obvious UX answer → RESOLVED (MEDIUM confidence, state assumption)
- Revenue / legal / brand / novel architecture → ESCALATE to human

---

### Decomposition Phase

**`/estimate <task>`**
Complexity estimator. Scores a task on four dimensions: lines of code (1–3), cross-cutting concerns (1–3), risk (1–3), tests needed (1–3). Produces S/M/L with a breakdown. If L, recommends splitting before sprinting.

**`/orchestrate "<story>"`**
Decomposes a story into ordered sub-tasks with specialist assignments. Enforces two hard rules: Schema task is always first (types must be stable before anything else builds on them), QA task is always last. Each task lists the exact files it touches and its dependencies.

Specialists: `Schema | State | 3D | UI | Backend | QA`

**`/refine-prompt "<rough idea>"`**
Takes a vague task description and rewrites it into a precise, file-referenced implementation prompt. Forces specificity before implementation starts. Should be run before every `/implement` call.

---

### Implementation Phase

**`/implement "<refined task>"`**
Builder. Follows a strict read-before-write discipline: reads every file it will modify before touching a single line. Classifies the task domain (3D / UI / State / Schema / Backend) and applies the corresponding conventions. After writing, runs `tsc --noEmit` and `npm run build`. Self-reviews against acceptance criteria before declaring done.

---

### Quality Phase

**`/review`**
Code reviewer. Reads `git diff HEAD` and reviews across 6 fixed categories: Runtime Crashes, 3D Geometry, TypeScript, React, Business Logic, Security. Every finding requires a `file:line` reference from the actual diff. Produces 🔴 Critical / 🟡 Warning / 🟢 Suggestion per finding. Gate: 0 Critical required before committing.

**`/test`**
Test writer. Reads `git diff HEAD`, finds changed pure logic in `shared/`, writes Vitest tests, and runs them. Gate: 0 test failures before committing.

**`/scene-audit`** (domain-specific)
Three.js memory auditor. Reads `Scene3D.tsx` and checks: animation loop cancellation, geometry/material dispose coverage, ghost mesh cleanup, `dragStateRef` convention, geometry units (cm not px). Triggered after any Scene3D.tsx change.

**`/pricing-sync`** (domain-specific)
Data integrity checker. Verifies every product variant in the schema has a corresponding price entry. Triggered after any change to `pricing.ts` or `schema.ts`.

---

### Delivery Phase

**`/sprint-update`**
Cross-references the latest git commit against the active sprint file. Matches commit message + changed files to sprint tasks. Marks tasks done with confidence scores (HIGH/MEDIUM). If all tasks complete, prompts `/retrospective`.

**`/standup`**
Daily briefing. Reads `git log` since yesterday and the active sprint file. Produces 5 sections: Done, In Progress, Active Sprint Status, Blockers, Suggested Next Action.

**`/retrospective`**
Sprint analysis. Appended to the sprint file when it reaches COMPLETE. Reviews quality (review findings, test failures, hook blocks), accuracy (estimate vs. actual), and patterns (recurring debt, convention violations). Proposes additions to `CLAUDE.md` if patterns warrant permanent rules.

---

### Utility

**`/pipeline <feature>`**
Full chain runner. Executes Discover → Investigate → Plan → Boss in sequence. Stops only when Boss has ESCALATE questions requiring human input. A single command from idea to `READY` sprint. Announces each phase as it starts, fails loudly if any phase errors.

---

## Auto-Chaining: How Agents Call Each Other

Agents chain by reading each other's `.md` files and executing them. There is no event bus or message queue — the chain is described explicitly in the calling agent's steps.

Example from `pm.md` Step 6:
```
## Step 6 — Auto-run Boss

Immediately after saving — do not wait for user input.
Read `.claude/commands/boss.md` in full and execute all of its instructions,
using the sprint file just saved as input.
```

Example from `pipeline.md`:
```
## Phase 0 — Discover
read `.claude/commands/discover.md` and execute it in full with $ARGUMENTS.
Record the exact filename saved. Use it in Phase 1.

## Phase 1 — Investigate
Read `.claude/commands/investigate.md` and execute it with:
- Area mapped from $ARGUMENTS
- Flag: --discovery <filename from Phase 0>
```

Key principle: **filename handoff is explicit**. Each phase records the exact artifact filename and passes it as a named flag to the next phase. There is no magic — if a file doesn't exist, the chain stops with a clear error.

---

## Artifact System: Structured Markdown Files

Artifacts are plain markdown files. Their power comes from having a **fixed, documented schema** that every agent that reads them can rely on.

### Discovery artifact
```markdown
# Discovery: <feature description>
Date: YYYY-MM-DD
Status: COMPLETE

## Feature Description
## Target User
## Core Problem
## Success Signal
## Priority
## Hard Constraints
## Out of Scope
## Requirements Summary
```

### Investigation artifact
```markdown
# Investigation Report: <area>
Date: YYYY-MM-DD
Files Examined: <list>

## Summary
## Current State
## Issues Found        ← every entry: file:line — description
## Tech Debt           ← every entry: file:line — description
## Gaps
## Risk Areas
## Recommendations     ← priority table: | Priority | Item | Why | Complexity |
## Hand-off            ← exact next command to run
```

### Sprint artifact
```markdown
# Sprint Brief NNN: <name>
Date: YYYY-MM-DD
Status: DRAFT | BOSS REVIEWED | READY | IN PROGRESS | COMPLETE
Source Investigation: <filename>
Source Discovery: <filename>

## Epic            ← exactly one sentence
## Context         ← 2–4 sentences
## Stories         ← each story: user story + acceptance criteria + out of scope + complexity + specialist
## Task Breakdown
## Open Questions  ← table: # | Question | Blocks | Category | Boss Answer | Confidence | Status
## Dependencies
## Definition of Done
```

The sprint status lifecycle is linear:
```
DRAFT ──► BOSS REVIEWED ──► READY ──► IN PROGRESS ──► COMPLETE
  /pm          /boss        human clears    manual        /sprint-update
  saves       runs auto      ESCALATE      update         marks all tasks done
```

---

## Hook System: Always-On Quality Gates

Hooks are shell scripts that Claude Code fires automatically on tool events. They are bound in `.claude/settings.json`.

### settings.json format

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "bash /absolute/path/to/.claude/hooks/post-edit.sh"
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "bash /absolute/path/to/.claude/hooks/pre-bash.sh"
          }
        ]
      }
    ]
  }
}
```

**Important:** Use absolute paths. Relative paths are unreliable. The `matcher` field is a pipe-separated list of tool names.

**Important:** `PreToolUse` hooks with exit code `2` block the tool and show their output to Claude. Exit code `0` allows the tool to proceed. This is the mechanism used to block `git commit`.

### post-edit.sh — What it does

Fires after every `Edit` or `Write` tool call. Receives the tool call JSON on stdin (extract `tool_input.file_path` from it).

Checks performed:
1. `tsc --noEmit` — always, on every edit to any file
2. If the edited file is `Scene3D.tsx` — count geometry constructors vs `.dispose()` calls, warn if constructors > disposes (GPU memory leak risk)
3. If the edited file is `pricing.ts` or `schema.ts` — count product type keys in each file, warn if they differ (pricing sync check)
4. If any `.ts` or `.tsx` file — grep for `console.log`, `@ts-ignore`, `TODO/FIXME`, report line numbers

This hook is **non-blocking** (always exits 0). It reports problems but doesn't prevent the edit.

### pre-bash.sh — What it does

Fires before every `Bash` tool call. Extracts the command from stdin JSON. Only acts on `git commit` commands (all others get `exit 0` immediately).

For `git commit`:
1. Run `tsc --noEmit` — if errors, `exit 2` (blocks commit)
2. `git diff --cached --name-only` → grep staged `.ts/.tsx` files for `console.log` → if found, `exit 2`
3. Same staged files → grep for `@ts-ignore` → warn only (non-blocking)
4. Same staged files → grep for `TODO|FIXME|HACK|XXX` → if found, `exit 2`

If all pass: `exit 0` and print "✅ All pre-commit checks passed".

### stdin JSON structure

Both hooks receive this shape:
```json
{
  "tool_name": "Edit",
  "tool_input": {
    "file_path": "/absolute/path/to/file.tsx",
    "old_string": "...",
    "new_string": "..."
  }
}
```

For Bash:
```json
{
  "tool_name": "Bash",
  "tool_input": {
    "command": "git commit -m \"fix: corner frame X recalculation\""
  }
}
```

Parse with Python (`json.load(sys.stdin)`) or `jq`. Avoid shell interpolation of the JSON — it breaks on single quotes in file content.

---

## CLAUDE.md: Project-Wide Convention File

Claude Code automatically reads `CLAUDE.md` at the start of every session. Use it for:
- Non-negotiable conventions (things that must NEVER happen)
- Key file quick reference (so Claude doesn't have to discover the codebase every time)
- Dev server commands
- Agent command reference table

```markdown
# YourProject — Claude Code Instructions

## Dev Server
PORT=5001 npm run dev

## Non-Negotiable Conventions
- All dimensions in centimetres — never pixels
- Removing a frame MUST cascade: delete all child entities with that frameId
- No inline styles — Tailwind only
- No hard deletes — use deletedAt timestamp

## Key Files Quick Reference
- Types → shared/schema.ts
- Business logic → shared/buildState.ts
- Backend routes → server/routes.ts
```

The more specific and actionable the conventions, the more useful they are. Vague rules like "write clean code" don't help. Specific rules like "use `dragStateRef.current.isDragging` — never bare `isDragging`" can be enforced by a grep in CI.

---

## CI: GitHub Actions as the Final Gate

Three workflows complement the local hooks:

### typecheck.yml — every push
```yaml
- run: npx tsc --noEmit
```

### test.yml — every push
```yaml
- run: npx vitest run
```

### pr-check.yml — PRs to main
Runs the above, plus project-specific grep checks:
```bash
# No console.log in changed files
git diff origin/main...HEAD --name-only | xargs grep -l "console\.log" && exit 1

# No @ts-ignore in changed files
git diff origin/main...HEAD --name-only | xargs grep -l "@ts-ignore" && exit 1

# Project-specific convention: dragStateRef must be used via .current
git diff origin/main...HEAD -U0 | grep "^+" | grep -v "@ts-ignore" \
  | grep "isDragging" | grep -v "\.current\.isDragging" \
  | grep -v "isDragging:" | grep -v "isDragging," && exit 1
```

The CI catches anything that slipped through local hooks (e.g., force-push, direct edits outside Claude).

---

## Quality Gate Summary

| Layer | When | Blocks? | What it checks |
|-------|------|---------|---------------|
| `post-edit.sh` | After every Edit/Write | No (reports only) | tsc, domain-specific checks, console.log/TODO scan |
| `pre-bash.sh` | Before `git commit` | Yes (exit 2) | tsc, console.log, TODO/FIXME in staged files |
| `/review` agent | After coding, before commit | Human gate | Runtime crashes, 3D geometry, TS, React, business logic, security |
| `/test` agent | After changing shared logic | Human gate | Vitest unit tests on pure functions |
| `typecheck.yml` | Every push | Fails build | tsc --noEmit |
| `test.yml` | Every push | Fails build | npx vitest run |
| `pr-check.yml` | PR to main | Blocks merge | tsc + vitest + console.log + @ts-ignore + project conventions |

---

## How to Adapt This to Your Project

### Step 1 — Create the directory structure
```bash
mkdir -p .claude/{commands,hooks,artifacts/{discoveries,investigations,sprints,search}}
touch .claude/artifacts/{discoveries,investigations,sprints,search}/.gitkeep
```

### Step 2 — Write settings.json
Bind the two hooks. Use absolute paths.

### Step 3 — Write post-edit.sh
At minimum: run `tsc --noEmit` on every edit. Add domain-specific checks for your codebase's risk areas (wherever a bug is most expensive, automate a cheap check).

### Step 4 — Write pre-bash.sh
Block `git commit` on TypeScript errors and `console.log` in staged files. These two catches prevent 80% of avoidable CI failures.

### Step 5 — Write CLAUDE.md
List your project's non-negotiable conventions. Add a "Key Files Quick Reference" section so Claude doesn't have to discover the project structure every session.

### Step 6 — Write agent files

Start with these four — they cover the full loop:
1. `/investigate` — reads your codebase, produces structured findings
2. `/pm` — turns findings into a sprint brief
3. `/implement` — reads code before writing, applies conventions, verifies build
4. `/review` — checks the diff across fixed categories

Add the rest as your workflow matures.

### Step 7 — Adapt the agent structure to your domains

Replace AmzelHome-specific checks with your project's equivalents:
- Scene3D dispose coverage → your equivalent resource lifecycle check
- Pricing sync → your data consistency check
- `dragStateRef` convention → your critical state pattern
- Frame cascade deletion → your referential integrity rule

The pattern is always the same:
> "What is the most expensive mistake a developer can make in this codebase? Write an automatic check for it."

### Step 8 — Write AGENTS.md and PLAYBOOK.md

`AGENTS.md` is a topology diagram + one agent card per agent. It is the source of truth for the system.

`PLAYBOOK.md` is the human-readable guide: lifecycle phases, decision gates, artifact catalog, quick reference.

Keep both in sync as you add agents. The documentation gap is where architecture rot begins.

---

## What Makes This Work (Design Principles)

**1. Agents read before they write.**
Every agent that produces output first reads the relevant codebase files. This grounds its output in reality rather than in training-data pattern matching.

**2. Contracts are explicit and simple.**
Input Contract + Output Contract + Anti-Hallucination Rules on every agent. Any agent that reads another's output knows exactly what to expect. Any human reading the file knows exactly what the agent will do.

**3. Artifacts are plain text.**
No database, no special format. Structured markdown files can be read by Claude, by humans, by grep, and by CI scripts equally well.

**4. Quality is enforced at multiple independent layers.**
A single layer (just CI, just hooks, just review agents) fails when someone bypasses it. Three independent layers (hooks → agent gates → CI) that each catch the same class of problem are resilient to any single bypass.

**5. Conventions are codified in CLAUDE.md and enforced automatically.**
A convention that lives only in documentation will eventually be violated. A convention that is checked by a hook and by CI on every PR will not.

**6. The human stays in the loop at the right moments.**
Agents resolve what they can from codebase evidence. They escalate only what genuinely requires a human decision (revenue, legal, brand, novel architecture). Everything else is noise that wastes human attention.

---

## Gaps and Known Weaknesses in This Implementation

- `post-edit.sh` JSON parsing uses string interpolation that breaks if the file path contains single quotes. Use `json.load(sys.stdin)` exclusively instead.
- `pre-bash.sh` only gates `git commit` — a `git push --force` bypasses all local hooks entirely. CI is the final backstop.
- Boss's auto-chain (pm.md Step 6) runs immediately after saving the sprint. If interrupted mid-session, the sprint stays in DRAFT with no documented recovery path.
- `/discover` is optional in theory but the rest of the chain is most accurate when it has a discovery artifact. Skipping it means `/pm` will have fewer constraints to derive acceptance criteria from.

---

## Hand-off

```
Report saved: .claude/artifacts/investigations/investigation-2026-02-28-asdlc-agent-architecture.md

This document is self-contained. Share it directly.

To replicate the architecture:
  1. Create the directory structure (Step 1 above)
  2. Write settings.json with hook bindings (Step 2)
  3. Write post-edit.sh and pre-bash.sh (Steps 3–4)
  4. Write CLAUDE.md with your project conventions (Step 5)
  5. Copy and adapt the four core agent files: investigate, pm, implement, review (Steps 6–7)
  6. Extend with remaining agents as your workflow matures
```
