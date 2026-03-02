import type { BuildState, BuildStep, Frame, Door, CornerFrame } from './schema';
import { CORNER_FRAME_WIDTH } from './schema';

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
  return frame.type === 'regular' ? frame.width : CORNER_FRAME_WIDTH;
}

export function calculateTotalWidth(frames: Frame[]): number {
  let total = 0;
  for (const frame of frames) {
    if (frame.wall === 'left-side' || frame.wall === 'right-side') continue; // Side-wall frames extend in Z, not X
    if (frame.type === 'regular') {
      total += frame.width;
    } else {
      // Corner frames: only the front-facing piece counts for horizontal width
      // The 100cm arm extends perpendicular (left or right)
      total += CORNER_FRAME_WIDTH;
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
