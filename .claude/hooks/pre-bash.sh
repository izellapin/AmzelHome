#!/usr/bin/env bash
# PreToolUse hook — runs before every Bash tool call
# Intercepts git commit and enforces quality gates
# Exit code 2 = block the tool and show output to Claude

INPUT=$(cat)

# Extract the bash command
CMD=$(echo "$INPUT" | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    print(d.get('tool_input', {}).get('command', ''))
except:
    print('')
" 2>/dev/null) || CMD=""

# Only gate git commit commands
if [[ "$CMD" != *"git commit"* ]]; then
    exit 0
fi

cd /Users/amaromerovic/Desktop/Github/AmzelHome

echo "=== Pre-commit quality gate ==="
FAILED=0

# ── 1. TypeScript ─────────────────────────────────────────────────────────────
TSC=$(./node_modules/.bin/tsc --noEmit 2>&1 || true)
if [ -n "$TSC" ]; then
    echo ""
    echo "❌ TypeScript errors — fix before committing:"
    echo "$TSC" | head -20
    FAILED=1
else
    echo "✅ TypeScript clean"
fi

# ── 2. console.log in staged files ───────────────────────────────────────────
STAGED=$(git diff --cached --name-only --diff-filter=ACM 2>/dev/null | grep -E "\.(ts|tsx)$" || true)
if [ -n "$STAGED" ]; then
    LOGS=$(echo "$STAGED" | xargs grep -n "console\.log" 2>/dev/null || true)
    if [ -n "$LOGS" ]; then
        echo ""
        echo "❌ console.log found in staged files — remove before committing:"
        echo "$LOGS" | head -10
        FAILED=1
    else
        echo "✅ No console.log in staged files"
    fi
fi

# ── 3. @ts-ignore in staged files ────────────────────────────────────────────
if [ -n "$STAGED" ]; then
    IGNORES=$(echo "$STAGED" | xargs grep -n "@ts-ignore" 2>/dev/null || true)
    if [ -n "$IGNORES" ]; then
        echo ""
        echo "⚠️  @ts-ignore found in staged files (review before committing):"
        echo "$IGNORES" | head -5
        # Warning only — don't block
    else
        echo "✅ No @ts-ignore suppressions"
    fi
fi

# ── 4. TODO/FIXME in staged files ────────────────────────────────────────────
if [ -n "$STAGED" ]; then
    TODOS=$(echo "$STAGED" | xargs grep -nE "TODO|FIXME|HACK|XXX" 2>/dev/null || true)
    if [ -n "$TODOS" ]; then
        echo ""
        echo "❌ TODO/FIXME found in staged files — complete the work before committing:"
        echo "$TODOS" | head -10
        FAILED=1
    else
        echo "✅ No TODOs in staged files"
    fi
fi

# ── 5. Block if failures ──────────────────────────────────────────────────────
if [ "$FAILED" -eq 1 ]; then
    echo ""
    echo "🚫 Commit blocked. Fix the issues above, then retry."
    exit 2
fi

echo ""
echo "✅ All pre-commit checks passed — proceeding with commit"
exit 0
