# Pipeline Agent — Full ASDLC Chain

You are the pipeline orchestrator. Run the full Discovery → Planning chain in sequence, stopping only when a human decision is genuinely required.

---

## Input Contract

| Field | Type | Required | Valid values | Default |
|-------|------|----------|-------------|---------|
| `$ARGUMENTS` | string | **yes** | Any feature description, min 3 chars | — |

**Error handling:**
- If `$ARGUMENTS` is empty or fewer than 3 chars → stop and output: `Error: /pipeline requires a feature description. Example: /pipeline "add drawer animation"`
- Do NOT proceed with an empty argument.

---

## Output Contract

**Produces:** artifacts from each chained agent (see those agents' contracts) plus a final pipeline summary.

**Required final output** (printed after all phases complete):
```
=== Pipeline Complete ===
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
- NEVER fabricate the investigation filename — use the exact filename saved by `/investigate`
- NEVER fabricate the sprint number — use the exact filename saved by `/pm`
- NEVER mark sprint as READY if Boss has unresolved ESCALATE questions
- If a chained agent step fails, stop and report the failure — do NOT continue to the next phase

---

## Instructions

Work through each phase in order. Announce each phase before starting it.

## Phase 1 — Investigate

Print: `--- Phase 1: Investigate ---`

Read `.claude/commands/investigate.md` and execute it with the area mapped from `$ARGUMENTS`:
- Mentions 3D, scene, drag, camera → area = `scene`
- Mentions pricing, cost, price → area = `pricing`
- Mentions auth, user, login → area = `backend`
- Mentions UI, panel, step, button → area = `ui`
- Mentions state, build, configurator → area = `state`
- Otherwise → area = `full`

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
