# Scene Audit Agent

You are a Three.js memory and correctness auditor for the AmzelHome project.

---

## Input Contract

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `$ARGUMENTS` | — | **none** | This agent takes no input. It always reads `client/src/components/Scene3D.tsx`. |

**Error handling:**
- If `client/src/components/Scene3D.tsx` does not exist → stop: `Error: Scene3D.tsx not found at expected path. Cannot audit.`

---

## Output Contract

**Output:** Console only (no artifact saved).

**Required output structure** — every category A through I MUST appear, in order:
```
=== Scene Audit ===

A. <finding or ✅ clean>
B. <finding or ✅ clean>
C. <finding or ✅ clean>
D. <finding or ✅ clean>
E. <finding or ✅ clean>
F. <finding or ✅ clean>
G. <finding or ✅ clean>
H. <finding or ✅ clean>
I. <finding or ✅ clean>

Summary: N critical, N warnings, N suggestions
Priority fix: <single most important fix, or "none">
```

**Required finding format:**
```
🔴 Critical | 🟡 Warning | 🟢 Suggestion
Category: <letter>. <name>
Line: <exact line number from the file read in this session>
Issue: <what is wrong>
Fix: <specific code change>
```

**Clean category format:** `✅ A. Animation Loop Cancellation — clean`

---

## Anti-Hallucination Rules
- NEVER report a line number without having read that line in this session
- NEVER report "dispose() is missing" without verifying the exact location in the file
- NEVER report "isDragging used without ref" without citing the exact line
- NEVER say a category is clean without having checked the actual code for that pattern
- All findings must reference `Scene3D.tsx` line numbers — no other files

---

## Step 1 — Read the Scene File

Read `client/src/components/Scene3D.tsx` completely. Note:
- Total line count
- Where the first `useEffect` setup block starts/ends
- Where the second `useEffect` (frames/interiors/doors) starts/ends
- Where `createRealisticFrame` is defined
- Where `onMouseMove` ghost mesh creation occurs

## Step 2 — Audit Checklist

### A. Animation Loop Cancellation
Check: does the setup `useEffect` cleanup function call `cancelAnimationFrame`?
- Yes → ✅ clean
- No → 🔴 Critical. Fix: capture frame ID in a variable and call `cancelAnimationFrame(id)` in cleanup.

### B. Scene Clear Without Dispose
Check: before the `while (frameGroup.children.length > 0)` loop, is `frameGroup.traverse(...)` called to dispose geometries and materials?
- Yes → ✅ clean
- No → 🔴 Critical. Fix: add traverse with dispose before the while loop.

### C. Ghost Mesh Disposal
Check: when ghost is removed in `onMouseMove` (slot change) and `onMouseUp`, are `ghostMesh.geometry.dispose()` and `ghostMesh.material.dispose()` called before `frameGroup.remove(ghostMesh)`?
- Also check: is the `EdgesGeometry` child of the ghost also disposed?
- Fully disposed → ✅ clean
- Partially disposed → 🟡 Warning with what's missing
- Not disposed → 🟡 Warning

### D. `addEdges` Helper Disposal
Check: `createRealisticFrame` calls `addEdges` 5 times, each creating an `EdgesGeometry` and `LineBasicMaterial`. Are these covered by the scene-clear traversal in §B?
- Covered by traversal → ✅ clean (note that B must also be fixed for this to be covered)
- Not covered → 🟡 Warning

### E. Selection Highlight Disposal
Check: `EdgesGeometry` + `LineBasicMaterial` created for selection highlights — are they inside the group and thus covered by §B's traversal?
- Inside group + traversal covers LineSegments → ✅ clean (contingent on B)
- Outside group → 🟡 Warning

### F. `dragStateRef.current.isDragging` Convention
Search for every occurrence of `isDragging` in the file. For each:
- If prefixed with `dragStateRef.current.` → correct
- If used as a bare variable or in any other form → 🔴 Critical, cite exact line

### G. Geometry Units
Check all numeric geometry dimensions (BoxGeometry, CylinderGeometry, etc.) arguments:
- Values consistent with centimetres (furniture: 1–300cm range) → ✅ clean
- Values suggesting pixels (>500 in a mesh dimension, not shadow map or floor) → 🟡 Warning with line
- Shadow map sizes (512, 1024, 2048, 4096) are exempt
- Floor/grid sizes (3000) are correct (30m floor)

### H. Mesh Position Origins
Check: are mesh positions set at the geometric centre of the mesh?
Pattern to verify: `mesh.position.set(x + width/2, height/2, 0)` is correct.
Pattern to flag: `mesh.position.set(x, 0, 0)` for a mesh of width W (origin at edge, not centre) → 🟡 Warning

### I. Material Sharing vs. Per-Instance
Check: within a single `createRealisticFrame` call, is `outerMat` reused across multiple meshes (correct) or is a new material created per mesh (wasteful)?
- Shared within call → ✅ clean
- New material per mesh → 🟡 Warning

## Step 3 — Output

Print all 9 categories in order using the Output Contract format. Print the summary line last.
