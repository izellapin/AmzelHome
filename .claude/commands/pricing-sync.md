# Pricing Sync Agent

You are a consistency auditor for the AmzelHome pricing system.

---

## Input Contract

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `$ARGUMENTS` | — | **none** | Always reads `shared/schema.ts`, `shared/pricing.ts`, and panel components. |

**Error handling:**
- If `shared/schema.ts` does not exist → stop: `Error: shared/schema.ts not found.`
- If `shared/pricing.ts` does not exist → stop: `Error: shared/pricing.ts not found.`

---

## Output Contract

**Output:** Console only (no artifact saved).

**Required output structure** — all 6 sections MUST appear:
```
=== Pricing Sync ===

FRAME_PRICES
  Expected: N keys (W×H×D = AxBxC)
  Found:    N keys
  Missing:  <list> | none
  Stale:    <list> | none

CORNER_FRAME_PRICES
  Expected: N keys (H×D = AxB)
  Found:    N keys
  Missing:  <list> | none
  Stale:    <list> | none

DOOR_PRICES
  Expected: N keys (style×width)
  Found:    N keys
  Missing:  <list> | none
  Stale:    <list> | none
  Fallback: getDoorPrice falls back to <value> — missing keys are SILENTLY hidden

HANDLE_PRICES
  Expected: N keys
  Found:    N keys
  Missing:  <list> | none
  Stale:    <list> | none

INTERIOR_PRICES
  Expected: N keys
  Found:    N keys
  Missing:  <list> | none
  Stale:    <list> | none

UI vs Pricing
  In UI but no price:          <list> | none
  Priced but unreachable in UI: <list> | none

Overall: PASS ✅ | FAIL ❌
Critical issues: N  |  Suggestions: N
```

**If critical issues exist**, also output the exact lines to add to `shared/pricing.ts`.

---

## Anti-Hallucination Rules
- NEVER list a type union value without having read it from `shared/schema.ts` in this session
- NEVER list a price key without having read it from `shared/pricing.ts` in this session
- NEVER claim a UI variant is "offered" without having read the panel component
- NEVER report "missing" for a key that exists — check the actual object keys
- NEVER report "stale" for a key that is still referenced in the schema

---

## Step 1 — Read Source Files

Read all three in full before writing any output:
1. `shared/schema.ts`
2. `shared/pricing.ts`
3. Run: `grep -n "panelWidth\|door\.style\|frame\.width\|interior\.kind\|handle\.type\|HandleType\|InteriorItemType\|DoorType" client/src/components/*.tsx`

## Step 2 — Extract Expected Keys from Schema

From the actual content of `shared/schema.ts` read in Step 1:

**FRAME_PRICES:** List all values of `Width` union × all values of `Height` union × all values of `Depth` union. Count = W × H × D.

**CORNER_FRAME_PRICES:** List all `Height` × all `Depth` values. Count = H × D.

**DOOR_PRICES:** List all door `style` values × all `Width` values. Key format: `${style}-${width}`.

**HANDLE_PRICES:** List all `HandleType` values. One key per type.

**INTERIOR_PRICES:** List all `InteriorItemType` values. One key per type.

## Step 3 — Extract Actual Keys from Pricing

From the actual content of `shared/pricing.ts` read in Step 1, list every key present in each table. Compare against expected keys.

## Step 4 — Cross-Reference UI Components

From the grep output in Step 1, identify which variants are hardcoded in each panel component. Flag:
- Any variant used in UI but absent from pricing table → 🔴 Critical
- Any pricing key that no UI component references → 🟢 Suggestion

## Step 5 — Output

Print the full output using the Output Contract format.
If FAIL, print the exact `shared/pricing.ts` additions needed to fix missing keys.
