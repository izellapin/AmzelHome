#!/usr/bin/env bash
# PostToolUse hook — runs after every Edit or Write
# Receives tool info as JSON on stdin

set -euo pipefail

INPUT=$(cat)

# Extract file path from tool input
FILE=$(python3 -c "
import sys, json
try:
    d = json.loads('''$INPUT'''.replace(\"'''\", ''))
except:
    import sys
    raw = sys.stdin.read() if not '''$INPUT''' else '''$INPUT'''
    try:
        d = json.loads(raw)
    except:
        print('')
        sys.exit(0)
path = d.get('tool_input', {}).get('file_path', '')
print(path)
" 2>/dev/null) || FILE=""

# Fallback: try passing INPUT via stdin to python
if [ -z "$FILE" ]; then
    FILE=$(echo "$INPUT" | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    print(d.get('tool_input', {}).get('file_path', ''))
except:
    print('')
" 2>/dev/null) || FILE=""
fi

if [ -z "$FILE" ]; then
    # Can't determine file — just run tsc
    cd /Users/amaromerovic/Desktop/Github/AmzelHome
    ./node_modules/.bin/tsc --noEmit 2>&1 | head -30 || true
    exit 0
fi

cd /Users/amaromerovic/Desktop/Github/AmzelHome

# ── 1. TypeScript (always) ────────────────────────────────────────────────────
TSC=$(./node_modules/.bin/tsc --noEmit 2>&1 | head -30 || true)
if [ -n "$TSC" ]; then
    echo "❌ TypeScript errors:"
    echo "$TSC"
else
    echo "✅ TypeScript clean"
fi

# ── 2. Scene3D — dispose coverage ────────────────────────────────────────────
if [[ "$FILE" == *"Scene3D.tsx" ]]; then
    echo ""
    echo "🎮 Scene3D edited — checking dispose coverage"
    CONSTRUCTORS=$(grep -cE "new THREE\.(Box|Sphere|Cylinder|Plane|Edges|Buffer|Capsule|Cone|Torus|Ring|Lathe)Geometry|new THREE\.(Mesh|Line|Points)(Standard|Basic|Physical|Normal|Phong|Lambert)?Material" "$FILE" 2>/dev/null || echo 0)
    DISPOSES=$(grep -c "\.dispose()" "$FILE" 2>/dev/null || echo 0)
    echo "  Constructors: $CONSTRUCTORS  |  dispose() calls: $DISPOSES"
    if [ "$DISPOSES" -lt "$CONSTRUCTORS" ]; then
        echo "  ⚠️  More constructors than dispose() calls — possible GPU memory leak"
        echo "  Run /scene-audit for full analysis"
    else
        echo "  ✅ dispose() coverage balanced"
    fi
fi

# ── 3. Pricing/Schema — quick sync ───────────────────────────────────────────
if [[ "$FILE" == *"pricing.ts" ]] || [[ "$FILE" == *"schema.ts" ]]; then
    echo ""
    echo "💰 Pricing/Schema edited — quick sync check"

    # HandleType
    HANDLE_SCHEMA=$(grep -oE "'metal'|'leather'|'integrated'" shared/schema.ts 2>/dev/null | sort -u | wc -l | tr -d ' ')
    HANDLE_PRICE=$(grep -oE "'metal'|'leather'|'integrated'" shared/pricing.ts 2>/dev/null | sort -u | wc -l | tr -d ' ')
    [ "$HANDLE_SCHEMA" = "$HANDLE_PRICE" ] && echo "  ✅ Handle prices in sync ($HANDLE_SCHEMA types)" || echo "  ⚠️  Handle mismatch: $HANDLE_SCHEMA in schema, $HANDLE_PRICE in pricing"

    # InteriorItemType
    INTERIOR_SCHEMA=$(grep -oE "'shelf'|'drawer'|'rail'|'basket'" shared/schema.ts 2>/dev/null | sort -u | wc -l | tr -d ' ')
    INTERIOR_PRICE=$(grep -oE "'shelf'|'drawer'|'rail'|'basket'" shared/pricing.ts 2>/dev/null | sort -u | wc -l | tr -d ' ')
    [ "$INTERIOR_SCHEMA" = "$INTERIOR_PRICE" ] && echo "  ✅ Interior prices in sync ($INTERIOR_SCHEMA types)" || echo "  ⚠️  Interior mismatch: $INTERIOR_SCHEMA in schema, $INTERIOR_PRICE in pricing"

    echo "  Run /pricing-sync for full analysis"
fi

# ── 4. Debug hygiene (all files) ─────────────────────────────────────────────
if [ -f "$FILE" ] && [[ "$FILE" == *.ts || "$FILE" == *.tsx ]]; then
    LOGS=$(grep -nE "console\.(log|warn|error|debug|info)" "$FILE" 2>/dev/null | head -5 || true)
    IGNORES=$(grep -nE "@ts-ignore|@ts-expect-error" "$FILE" 2>/dev/null | head -5 || true)
    TODOS=$(grep -nE "TODO|FIXME|HACK|XXX" "$FILE" 2>/dev/null | head -5 || true)

    if [ -n "$LOGS" ]; then
        echo ""
        echo "⚠️  console.* in $(basename "$FILE"):"
        echo "$LOGS"
    fi
    if [ -n "$IGNORES" ]; then
        echo ""
        echo "⚠️  TypeScript suppression in $(basename "$FILE"):"
        echo "$IGNORES"
    fi
    if [ -n "$TODOS" ]; then
        echo ""
        echo "📝 TODOs in $(basename "$FILE"):"
        echo "$TODOS"
    fi
fi

exit 0
