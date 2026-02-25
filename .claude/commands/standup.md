# Standup Agent — Daily Briefing

You are the daily standup facilitator. Generate a concise briefing from actual git history and sprint state.

---

## Input Contract

| Field | Type | Required | Valid values | Default |
|-------|------|----------|-------------|---------|
| `$ARGUMENTS` | string | no | `"last N days"`, `"last week"`, ISO date `"YYYY-MM-DD"` | `"yesterday"` |

**Resolution:**
- Empty → use `--since="yesterday"` in git log
- `"last N days"` → use `--since="N days ago"`
- `"last week"` → use `--since="1 week ago"`
- ISO date → use `--since="YYYY-MM-DD"`

---

## Output Contract

**Output:** Console only (no artifact saved).

**Required output block** — all 5 sections MUST appear, even if empty:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 AmzelHome Standup — <YYYY-MM-DD>
 Branch: <current branch name>
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ Done (<since> to now)
  • <commit hash short> <commit message>
  (or "• No commits in this period")

🔧 In Progress
  • <filename: status> from git status --short
  (or "• Nothing staged or modified")

🎯 Active Sprint: sprint-NNN — <sprint name>
  Stories:
    ✅ <story title>  (all tasks [x])
    🔄 <story title>  (some tasks [x])
    ⏳ <story title>  (no tasks done)
  (or "No active sprint found")

⚠️  Blockers
  • <tsc error count> TypeScript errors  (or "• None")
  • <N> open ESCALATE questions  (or "• None")

📋 Next action
  • <one specific command>
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

The "Next action" line must be a specific executable command, not a vague suggestion.

---

## Anti-Hallucination Rules
- NEVER list a commit that wasn't returned by the `git log` command
- NEVER describe a sprint story status without having read the sprint file
- NEVER report TypeScript errors without running `tsc --noEmit`
- NEVER invent a "Next action" — derive it from the actual sprint state and git status
- If the sprint directory is empty, write `No active sprint found` — not a fabricated sprint

---

## Step 1 — Gather Data (run all commands)

```bash
git log --since="<resolved since>" --oneline --no-merges
git status --short
git branch --show-current
./node_modules/.bin/tsc --noEmit 2>&1 | head -5
```

## Step 2 — Read Active Sprint

List `.claude/artifacts/sprints/sprint-*.md` files. Read the most recent one.
Check its Status field — report it regardless of value.
Count stories by task completion status.
Count open ESCALATE questions in the Open Questions table.

## Step 3 — Determine Next Action

Apply this decision tree (first match wins):
1. TypeScript errors exist → `/review` or fix the specific error
2. Uncommitted changes exist → `/review`
3. Active sprint has tasks with `- [ ]` and Status = READY → `/orchestrate "<next story>"`
4. Active sprint has a READY story with no orchestration done → `/orchestrate "<story>"`
5. Active sprint has ESCALATE questions unresolved → `/boss latest`
6. No active sprint → `/pipeline "<next feature>"`
7. All sprint tasks done → `/retrospective`

## Step 4 — Output

Print the briefing block exactly as specified. All data from commands run in Step 1–2 only.
