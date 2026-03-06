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
      // Corner frames: total footprint = 53cm front face + frame depth (arm)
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
  return {
    ...state,
    frames: state.frames.filter(f => f.id !== frameId),
    doors: state.doors.filter(d => d.frameId !== frameId),
    handles: state.handles.filter(h => {
      const door = state.doors.find(d => d.id === h.doorId);
      return door?.frameId !== frameId;
    }),
    interiors: state.interiors.filter(i => i.frameId !== frameId),
  };
}
