import type { BuildState, BuildStep, Frame, Door, CornerFrame, InteriorItem, InteriorItemType } from './schema';
import { getCornerFrameWidth } from './schema';

export function canAccessStep(state: BuildState, step: BuildStep): boolean {
  switch (step) {
    case 'frames':
      return true;
    case 'doors':
      return state.frames.length > 0;
    case 'handles':
      return state.doors.length > 0;
    case 'interiors':
      return state.frames.length > 0;
    default:
      return false;
  }
}

export function getStepDisabledReason(state: BuildState, step: BuildStep): string | null {
  if (canAccessStep(state, step)) return null;
  
  switch (step) {
    case 'doors':
      return 'Add at least one frame first';
    case 'handles':
      return 'Add at least one door first';
    case 'interiors':
      return 'Add at least one frame first';
    default:
      return null;
  }
}

export function getFrameWidth(frame: Frame): number {
  return frame.type === 'regular' ? frame.width : getCornerFrameWidth(frame.depth);
}

export function calculateTotalWidth(frames: Frame[]): number {
  let total = 0;
  for (const frame of frames) {
    if (frame.wall === 'left-side' || frame.wall === 'right-side') continue; // Side-wall frames extend in Z, not X
    if (frame.type === 'regular') {
      total += frame.width;
    } else {
      // Corner frames: depth cm (arm against side wall) + 53 cm (front face) = total room footprint
      total += getCornerFrameWidth(frame.depth);
    }
  }
  return total;
}

export function canPlaceCornerFrame(
  frames: Frame[],
  orientation: 'left' | 'right'
): boolean {
  // Check for existing corners by their orientation property
  const hasLeftCorner = frames.some(f =>
    f.type === 'corner' && (f as CornerFrame).orientation === 'left'
  );
  const hasRightCorner = frames.some(f =>
    f.type === 'corner' && (f as CornerFrame).orientation === 'right'
  );
  
  if (orientation === 'left' && hasLeftCorner) return false;
  if (orientation === 'right' && hasRightCorner) return false;
  
  return true;
}

export function validateFrameContinuity(frames: Frame[]): boolean {
  if (frames.length === 0) return true;
  
  const firstFrame = frames[0];
  const targetHeight = firstFrame.height;
  const targetDepth = firstFrame.depth;
  
  return frames.every(f => f.height === targetHeight && f.depth === targetDepth);
}

/** Vertical span (cm) of each interior item type. 0 = no span (rails). */
export const INTERIOR_ITEM_HEIGHTS: Record<InteriorItemType, number> = {
  shelf: 1.8,
  drawer: 30,
  rail: 0,
  basket: 20,
  'shoe-shelf': 1.8,
  'pull-out-tray': 4,
};

/**
 * Returns true if placing a new interior item at `newY` in `frameId` would
 * overlap with an existing item in that frame.
 * Rails (height = 0) never collide.
 */
export function hasInteriorCollision(
  interiors: InteriorItem[],
  frameId: string,
  newY: number,
  newKind: InteriorItemType
): boolean {
  const newHeight = INTERIOR_ITEM_HEIGHTS[newKind];
  if (newHeight === 0) return false;
  return interiors
    .filter(i => i.frameId === frameId)
    .some(existing => {
      const existingHeight = INTERIOR_ITEM_HEIGHTS[existing.kind];
      if (existingHeight === 0) return false;
      return newY < existing.y + existingHeight && newY + newHeight > existing.y;
    });
}

export function removeFrameCascade(
  state: BuildState,
  frameId: string
): BuildState {
  // A door belongs to this frame if frameId matches directly OR if it's a sliding door spanning this frame
  const doorsToRemove = new Set(
    state.doors
      .filter(d => d.frameId === frameId || d.spanFrameIds?.includes(frameId))
      .map(d => d.id)
  );
  return {
    ...state,
    frames: state.frames.filter(f => f.id !== frameId),
    doors: state.doors.filter(d => !doorsToRemove.has(d.id)),
    handles: state.handles.filter(h => !doorsToRemove.has(h.doorId)),
    interiors: state.interiors.filter(i => i.frameId !== frameId),
  };
}

/** Supported sliding door span widths in cm */
export const SLIDING_DOOR_SPAN_WIDTHS = [100, 150, 200, 250, 300] as const;

/**
 * Validates whether a sliding door pair can be added spanning the given frames.
 * Returns `{ ok: true }` or `{ ok: false, reason: string }`.
 */
export function canAddSlidingDoor(
  state: BuildState,
  spanFrameIds: string[]
): { ok: boolean; reason?: string } {
  if (spanFrameIds.length === 0) {
    return { ok: false, reason: 'Select at least one frame for the sliding door span.' };
  }

  const framesById = new Map(state.frames.map(f => [f.id, f]));
  const spanFrames = spanFrameIds.map(id => framesById.get(id)).filter((f): f is Frame => f != null);

  if (spanFrames.length !== spanFrameIds.length) {
    return { ok: false, reason: 'One or more selected frames do not exist.' };
  }

  // Only regular frames on the front wall are allowed
  for (const f of spanFrames) {
    if (f.type === 'corner') {
      return { ok: false, reason: 'Sliding doors cannot span corner frames.' };
    }
    if (f.wall === 'left-side' || f.wall === 'right-side') {
      return { ok: false, reason: 'Sliding doors can only be placed on front-wall frames.' };
    }
  }

  // Frames must be contiguous (sorted by x, no gaps)
  const sorted = [...spanFrames].sort((a, b) => a.x - b.x);
  let expectedX = sorted[0].x;
  for (const f of sorted) {
    if (Math.abs(f.x - expectedX) > 0.5) {
      return { ok: false, reason: 'Selected frames must be consecutive with no gaps between them.' };
    }
    expectedX += getFrameWidth(f);
  }

  // Total span width must be a supported size
  const totalWidth = sorted.reduce((sum, f) => sum + getFrameWidth(f), 0);
  if (!(SLIDING_DOOR_SPAN_WIDTHS as readonly number[]).includes(totalWidth)) {
    return {
      ok: false,
      reason: `Span width ${totalWidth} cm is not supported. Supported widths: ${SLIDING_DOOR_SPAN_WIDTHS.join(', ')} cm.`,
    };
  }

  // No frame in the span may already have a door
  const framesWithDoors = new Set(
    state.doors.flatMap(d => d.spanFrameIds ?? [d.frameId])
  );
  for (const f of spanFrames) {
    if (framesWithDoors.has(f.id)) {
      return { ok: false, reason: `Frame ${f.id} already has a door. Remove it first.` };
    }
  }

  return { ok: true };
}
