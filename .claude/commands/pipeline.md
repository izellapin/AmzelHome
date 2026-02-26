# Pipeline Agent — Full ASDLC Chain

You are the pipeline orchestrator. Run the full Discovery → Planning chain in sequence, stopping only when a human decision is genuinely required.

---

## Input Contract

| Field | Type | Required | Valid values | Default |
|-------|------|----------|-------------|---------|
| `$ARGUMENTS` | string | **yes** | Any feature description, min 3 chars | — |
| `--discovery <filename>` | string flag | no | Exact filename in `.claude/artifacts/discoveries/` | none — Phase 0 will run |

**Error handling:**
- If `$ARGUMENTS` is empty or fewer than 3 chars → stop: `Error: /pipeline requires a feature description. Example: /pipeline "add drawer animation"`
- If `--discovery <filename>` is given but the file does not exist → stop: `Error: Discovery file not found: .claude/artifacts/discoveries/<filename>. Run /discover first.`
- Do NOT proceed with an empty argument.

---

## Output Contract

**Produces:** artifacts from each chained agent (see those agents' contracts) plus a final pipeline summary.

**Required final output** (printed after all phases complete):
```
=== Pipeline Complete ===
Discovery:     .claude/artifacts/discoveries/<filename>
Investigation: .claude/artifacts/investigations/<filename>
Sprint:        .claude/artifacts/sprints/<filename>
Status:        READY | BLOCKED (N ESCALATE questions)

Stories ready for implementation:
  1. <story title>
  2. <story title>

Next: /orchestrate "<story 1 title>"
```

**If ESCALATE questions remain**, output only the escalation block — do not print "Pipeline Complete" until human answers are received and recorded.

---

## Anti-Hallucination Rules
- NEVER announce a phase as complete without actually executing it
- NEVER fabricate any artifact filename — use the exact filenames saved by each agent
- NEVER fabricate the sprint number — use the exact filename saved by `/pm`
- NEVER mark sprint as READY if Boss has unresolved ESCALATE questions
- NEVER skip Phase 0 unless `--discovery <filename>` was explicitly provided and the file exists
- If a chained agent step fails, stop and report the failure — do NOT continue to the next phase

---

## Instructions

Work through each phase in order. Announce each phase before starting it.

---

## Phase 0 — Discover

Print: `--- Phase 0: Discover ---`

**Skip condition:** if `--discovery <filename>` was provided AND the file exists → print `Phase 0 skipped — discovery file provided: <filename>.` and record that filename. Proceed to Phase 1.

**Otherwise:** read `.claude/commands/discover.md` and execute it in full with `$ARGUMENTS`.

Record the exact filename saved by the discovery agent. Use it in Phase 1 and Phase 3.

---

## Phase 1 — Investigate

Print: `--- Phase 1: Investigate ---`

Read `.claude/commands/investigate.md` and execute it with:
- Area mapped from `$ARGUMENTS`:
  - Mentions 3D, scene, drag, camera → area = `scene`
  - Mentions pricing, cost, price → area = `pricing`
  - Mentions auth, user, login → area = `backend`
  - Mentions UI, panel, step, button → area = `ui`
  - Mentions state, build, configurator → area = `state`
  - Otherwise → area = `full`
- Flag: `--discovery <filename from Phase 0>`

Record the exact filename saved. Use it in Phase 3.

---

## Phase 2 — Search (conditional)

Print: `--- Phase 2: Search (conditional) ---`

Only execute if `$ARGUMENTS` contains: "competitor", "market", "how do other", "best practice", "similar", "industry".

If condition met: read `.claude/commands/search.md` and execute with the relevant query.
If condition not met: print `Phase 2 skipped — no market research keywords detected.`

---

## Phase 3 — Plan

Print: `--- Phase 3: Plan ---`

Read `.claude/commands/pm.md` and execute with:
- Feature request: `$ARGUMENTS`
- Flag: `--investigation <exact filename from Phase 1>`
- Flag: `--discovery <exact filename from Phase 0>`

The PM agent saves the sprint and auto-chains to Boss (Step 6 of pm.md).

---

## Phase 4 — Boss (auto-triggered by PM)

Print: `--- Phase 4: Boss ---`

The PM agent triggers Boss automatically. If it did not, read `.claude/commands/boss.md` and execute it on the sprint file just created.

---

## Phase 5 — Stop or Continue

After Boss completes, evaluate the sprint file's Status field:

**If Status = READY:** print the Pipeline Complete block (see Output Contract).

**If ESCALATE questions remain:** print only the ESCALATE items with options. Wait for human input. After receiving answers:
1. Update the sprint file with the human's decisions (mark Status = READY)
2. Print the Pipeline Complete block

---

## Principles
- Announce every phase before executing it
- Save all artifacts before moving to the next phase
- If any phase fails, stop immediately and report what failed
