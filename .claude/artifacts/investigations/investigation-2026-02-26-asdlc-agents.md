# Investigation Report: ASDLC Agents Structure
Date: 2026-02-26
Files Examined:
- `.claude/AGENTS.md`
- `.claude/commands/` (all 16 command files)
- `.claude/hooks/post-edit.sh`
- `.claude/hooks/pre-bash.sh`
- `.claude/settings.json`
- `.claude/settings.local.json`
- `PLAYBOOK.md`
- `CLAUDE.md`
- `.github/workflows/pr-check.yml`
- `.claude/artifacts/` (directory listing)

---

## Summary

The ASDLC system is a 16-agent pipeline implemented as markdown prompt files in `.claude/commands/`, covering 5 phases: Discovery → Planning → Decomposition → Implementation → Quality/Delivery. Quality is enforced at 3 layers: local hooks (`post-edit.sh`, `pre-bash.sh`), always-on agent gates (`/review`, `/test`), and GitHub Actions CI (`typecheck.yml`, `test.yml`, `pr-check.yml`). The `/discover` agent was added in commit `72a437e` but is not reflected in `AGENTS.md` or the `PLAYBOOK.md` Agent Directory, creating documentation drift from the first day of its existence.

---

## Current State

### Agent Inventory (16 agents, 16 command files)

| Agent | File | Saves Artifact? | Auto-chains to |
|-------|------|----------------|----------------|
| `/discover` | `discover.md` | `.claude/artifacts/discoveries/` | — (or feeds `--discovery` flag) |
| `/pipeline` | `pipeline.md` | Delegates to chained agents | discover → investigate → pm → boss |
| `/search` | `search.md` | `.claude/artifacts/search/` | — |
| `/investigate` | `investigate.md` | `.claude/artifacts/investigations/` | — |
| `/scene-audit` | `scene-audit.md` | Console only | — |
| `/pricing-sync` | `pricing-sync.md` | Console only | — |
| `/pm` | `pm.md` | `.claude/artifacts/sprints/` | `/boss` (automatic, Step 6) |
| `/boss` | `boss.md` | Edits sprint in-place | — (prints `/orchestrate` command) |
| `/estimate` | `estimate.md` | Console only | — |
| `/orchestrate` | `orchestrate.md` | Console only | — |
| `/refine-prompt` | `refine-prompt.md` | Console only | — |
| `/implement` | `implement.md` | Code files | — |
| `/review` | `review.md` | Console only | — |
| `/test` | `test.md` | `shared/*.test.ts` | — |
| `/sprint-update` | `sprint-update.md` | Edits sprint in-place | `/retrospective` (if COMPLETE) |
| `/standup` | `standup.md` | Console only | — |
| `/retrospective` | `retrospective.md` | Appends to sprint file | — |

### Topology (from `AGENTS.md`)

```
Human
  │
  ├── /pipeline ──► /investigate ──► /pm ──► /boss
  │                                            │
  │                              ESCALATE ◄────┤ READY
  │                                            ▼
  │              /estimate ──► /orchestrate ──► /refine-prompt ──► /implement
  │                                                                    │
  │                                               /review ◄────────────┤
  │                                               /test ◄──────────────┤
  │                                                    │
  │                                            /sprint-update
  │                                                    │ COMPLETE
  │                                            /retrospective
  │
  └── /standup, /scene-audit, /pricing-sync (always-on / triggered)
```

Note: `/discover` does NOT appear in this topology despite existing as a command.

### Hook Architecture

- **`post-edit.sh`** (PostToolUse, triggers on Edit|Write): runs `tsc --noEmit`, Scene3D dispose count check, pricing/schema key count check, console.log/TODO/`@ts-ignore` scan — all file-specific
- **`pre-bash.sh`** (PreToolUse, triggers on Bash): intercepts `git commit` only; blocks on TS errors or `console.log` in staged files; warns on `@ts-ignore`
- **GitHub Actions**: 3 workflows — `typecheck.yml` (every push), `test.yml` (every push), `pr-check.yml` (PRs to main, also checks `reusePort` and `dragStateRef` convention)

### Sprint Status Lifecycle

```
DRAFT → BOSS REVIEWED → READY → IN PROGRESS → COMPLETE
```
Managed by `/pm` (DRAFT), `/boss` (BOSS REVIEWED → READY), `/sprint-update` (IN PROGRESS → COMPLETE).

### Artifact Directories

```
.claude/artifacts/
├── discoveries/    ← exists on disk, no .gitkeep, empty
├── investigations/ ← .gitkeep tracked ✅
├── search/         ← .gitkeep tracked ✅
└── sprints/        ← .gitkeep tracked ✅
```

---

## Issues Found

- `.claude/AGENTS.md:1-266` — `/discover` command is entirely absent. No entry in topology diagram, no Agent Card, no mention of "discover" or "discoveries" anywhere. This agent was added in commit `72a437e` alongside `discover.md` and the `discoveries/` directory.

- `.claude/AGENTS.md:10-48` (topology) — The `/discover` node is missing from the flow. `/pipeline` Phase 0 chains to `/discover` but this is invisible in the topology diagram.

- `PLAYBOOK.md:9-27` (Agent Directory table) — `/discover` is absent from the table (15 rows instead of 16). It is the only agent with a `.md` command file that has no entry here.

- `PLAYBOOK.md:32-44` (Phase 1 — Discovery) — The section is named "Discovery" but only lists `/search` and `/investigate` as Phase 1 agents. `/discover` is the dedicated pre-investigation requirements elicitation agent and belongs here.

- `.claude/artifacts/discoveries/` — directory exists on disk but has no `.gitkeep`. The sibling directories (`investigations/`, `search/`, `sprints/`) all have `.gitkeep` files committed. A fresh clone will not have the `discoveries/` directory, causing `/discover`'s Step 6 save to fail silently or error.

- `.claude/hooks/post-edit.sh:10-13` — JSON parsing uses triple-quote Python heredoc interpolation: `json.loads('''$INPUT'''.replace("'''", ''))`. If `$INPUT` contains any single-quote character (e.g. a TypeScript string literal in the file path), the Python parse will raise a `SyntaxError` caught by the bare `except`, silently setting `FILE=""` and skipping all file-specific checks.

---

## Tech Debt

- `.claude/hooks/post-edit.sh:10-24` — Two-pass JSON extraction with fragile inline Python string interpolation. The stdin fallback (`echo "$INPUT" | python3 -c ...`) is the correct approach but is only tried after the first attempt fails. Should be stdin-only from the start.

- `.claude/hooks/post-edit.sh:60` — Dispose coverage regex: `new THREE\.(Mesh|Line|Points)(Standard|Basic|Physical|Normal|Phong|Lambert)?Material` misses `MeshDepthMaterial`, `MeshMatcapMaterial`, `SpriteMaterial`, and `LineBasicMaterial` (which is used in `addEdges()`). A count mismatch may go undetected.

- `.claude/settings.local.json:4-22` — `git` commands are not in the `permissions.allow` list. Agents that rely heavily on git (`/standup`, `/sprint-update`, `/retrospective`, `/review`) will prompt for user approval on every `git log`, `git diff`, `git status` call, adding friction to the most-used quality agents.

- `PLAYBOOK.md:155-160` (Decision Gates table) — The "Discovery → Planning" gate says "Investigation report covers the area" but doesn't mention the discovery artifact. Since `/discover` output is now a first-class input to `/pm`, the gate condition is incomplete.

---

## Gaps

- **`/discover` undocumented in `AGENTS.md`** — No topology node, no Agent Card. Any engineer reading `AGENTS.md` as the source of truth would not know this agent exists.

- **`/discover` undocumented in `PLAYBOOK.md`** — Missing from the Agent Directory table and Phase 1 agent list.

- **No `.gitkeep` in `discoveries/`** — Makes the `discoveries/` directory non-reproducible from a clean clone, blocking `/discover` artifact saves.

- **No `--discovery` flag documented in `AGENTS.md` agent cards** — `/pm`, `/boss`, and `/pipeline` accept `--discovery <filename>` but this is not mentioned in any of their AGENTS.md cards (though it is documented in the individual `.md` command files).

---

## Risk Areas

- **`post-edit.sh` silent failure** — If `$INPUT` has single quotes, `FILE=""` is set and the hook falls back to just running `tsc --noEmit`. All Scene3D and pricing-specific checks are silently skipped. Claude sees only a `✅ TypeScript clean` message and no warning that the targeted checks didn't run.

- **`discoveries/` directory missing on fresh clone** — `/pipeline` Phase 0 attempts to save a discovery artifact. If the directory doesn't exist, the write fails. `/pipeline` would halt mid-chain with no recovery path documented.

- **`/discover` → `/pipeline` handoff depends on exact filename** — `/pipeline` records the filename from `/discover`'s output and passes it as `--discovery <filename>` to `/pm`. If filename format drifts (e.g. slug truncation inconsistency), the file-not-found error will block the chain.

- **Boss auto-chain in `/pm` Step 6** — `/pm` instructs Claude to "read `.claude/commands/boss.md` in full and execute all of its instructions" immediately after save, without user confirmation. If `/boss` raises an ESCALATE question, the conversation is mid-phase; if the user interrupts, the sprint remains in `DRAFT` status with no explicit recovery instruction.

- **GitHub Actions `pr-check.yml:82-88` dragStateRef check** — The grep excludes `isDragging:` and `isDragging,` (object property assignments) but a bare `const isDragging = dragStateRef.current.isDragging` alias (perfectly valid usage) would be flagged as a violation because it matches `isDragging` without the `.current.` prefix in the same line. This could cause false CI failures.

---

## Recommendations

| Priority | Item | Why | Complexity |
|----------|------|-----|------------|
| 1 | Add `/discover` topology node + Agent Card to `AGENTS.md` | Only agent with a command file and no AGENTS.md presence; misleads engineers reading the docs | S |
| 2 | Add `/discover` to `PLAYBOOK.md` Agent Directory table + Phase 1 section | PLAYBOOK is the primary onboarding reference; gap has existed since commit 72a437e | S |
| 3 | Add `.gitkeep` to `.claude/artifacts/discoveries/` | Fresh clone breaks `/discover` → pipeline chain; 3 of 4 sibling dirs already have gitkeep | S |
| 4 | Rewrite `post-edit.sh` JSON parsing to use stdin exclusively | Eliminates the silent failure mode where file-specific checks (Scene3D dispose, pricing sync) are silently skipped | M |
| 5 | Add `git` to `settings.local.json` permissions.allow | Removes approval friction from `/standup`, `/sprint-update`, `/review`, `/retrospective` which all call git | S |
| 6 | Update PLAYBOOK.md Decision Gates — "Discovery → Planning" gate | Gate condition doesn't mention the discovery artifact, which is now a first-class PM input | S |
| 7 | Fix `pr-check.yml` dragStateRef regex to avoid false positives on alias pattern | Current regex would fail a valid pattern like `const isDragging = dragStateRef.current.isDragging` | S |

---

## Hand-off

```
Report saved: .claude/artifacts/investigations/investigation-2026-02-26-asdlc-agents.md
Next: /pm "sync AGENTS.md and PLAYBOOK.md to document /discover agent, add discoveries gitkeep, and harden post-edit.sh JSON parsing" --investigation investigation-2026-02-26-asdlc-agents.md
```
