import { describe, it, expect } from 'vitest';
import {
  canAccessStep,
  calculateTotalWidth,
  hasInteriorCollision,
  removeFrameCascade,
  canPlaceCornerFrame,
  validateFrameContinuity,
  canAddSlidingDoor,
} from './buildState';
import type { BuildState, Frame, RegularFrame, CornerFrame, Door, Handle, InteriorItem } from './schema';

// ─── Test helpers ─────────────────────────────────────────────────────────────

function makeRegular(id: string, width: 50 | 75 | 100, x = 0, wall?: 'front' | 'left-side' | 'right-side'): RegularFrame {
  return { id, type: 'regular', width, height: 201, depth: 35, color: 'white', x, wall };
}

function makeCorner(id: string, orientation: 'left' | 'right', x = 0): CornerFrame {
  return { id, type: 'corner', orientation, height: 201, depth: 35, color: 'white', x };
}

function makeState(overrides: Partial<BuildState> = {}): BuildState {
  return {
    step: 'frames',
    frames: [],
    doors: [],
    handles: [],
    interiors: [],
    totalWidthCm: 0,
    globalHeight: 201,
    globalDepth: 35,
    ...overrides,
  };
}

function makeDoor(id: string, frameId: string): Door {
  return { id, frameId, type: 'hinged', style: 'plain', color: 'white' };
}

function makeHandle(id: string, doorId: string): Handle {
  return { id, doorId, type: 'bar-small', color: 'silver' };
}

function makeInterior(id: string, frameId: string, kind: InteriorItem['kind'], y: number): InteriorItem {
  return { id, frameId, kind, y, width: 50, depth: 35 };
}

// ─── canAccessStep ─────────────────────────────────────────────────────────────

describe('canAccessStep', () => {
  it('frames step is always accessible', () => {
    expect(canAccessStep(makeState(), 'frames')).toBe(true);
  });

  it('doors step blocked when no frames', () => {
    expect(canAccessStep(makeState({ frames: [] }), 'doors')).toBe(false);
  });

  it('doors step accessible when frames exist', () => {
    const state = makeState({ frames: [makeRegular('f1', 100)] });
    expect(canAccessStep(state, 'doors')).toBe(true);
  });

  it('handles step blocked when no doors', () => {
    const state = makeState({ frames: [makeRegular('f1', 100)], doors: [] });
    expect(canAccessStep(state, 'handles')).toBe(false);
  });

  it('handles step accessible when doors exist', () => {
    const state = makeState({
      frames: [makeRegular('f1', 100)],
      doors: [makeDoor('d1', 'f1')],
    });
    expect(canAccessStep(state, 'handles')).toBe(true);
  });

  it('interiors step blocked when no frames', () => {
    expect(canAccessStep(makeState(), 'interiors')).toBe(false);
  });

  it('interiors step accessible when frames exist', () => {
    const state = makeState({ frames: [makeRegular('f1', 100)] });
    expect(canAccessStep(state, 'interiors')).toBe(true);
  });
});

// ─── calculateTotalWidth ───────────────────────────────────────────────────────

describe('calculateTotalWidth', () => {
  it('sums widths of regular frames only', () => {
    const frames: Frame[] = [makeRegular('f1', 100), makeRegular('f2', 75), makeRegular('f3', 50)];
    expect(calculateTotalWidth(frames)).toBe(225);
  });

  it('counts corner frame as 53 + depth', () => {
    // depth=35 → 53+35=88; depth=58 → 53+58=111
    const frames: Frame[] = [makeCorner('c1', 'left')]; // depth=35
    expect(calculateTotalWidth(frames)).toBe(88);
  });

  it('sums mixed regular and corner frames', () => {
    const frames: Frame[] = [
      makeCorner('c1', 'left'),    // 88 (53+35)
      makeRegular('f1', 100, 88), // 100
      makeRegular('f2', 75, 188), // 75
    ];
    expect(calculateTotalWidth(frames)).toBe(263);
  });

  it('excludes side-wall frames from total', () => {
    const frames: Frame[] = [
      makeRegular('f1', 100, 0),
      makeRegular('f2', 75, 0, 'left-side'),
      makeRegular('f3', 50, 0, 'right-side'),
    ];
    expect(calculateTotalWidth(frames)).toBe(100);
  });

  it('returns 0 for empty array', () => {
    expect(calculateTotalWidth([])).toBe(0);
  });
});

// ─── hasInteriorCollision ─────────────────────────────────────────────────────

describe('hasInteriorCollision', () => {
  it('returns false when no existing items in frame', () => {
    expect(hasInteriorCollision([], 'f1', 100, 'shelf')).toBe(false);
  });

  it('detects exact overlap (same Y position)', () => {
    const interiors = [makeInterior('i1', 'f1', 'shelf', 100)];
    expect(hasInteriorCollision(interiors, 'f1', 100, 'shelf')).toBe(true);
  });

  it('detects partial overlap — new item starts inside existing item span', () => {
    // drawer at y=80, height=30 → occupies 80–110; shelf at y=100 (height=1.8) overlaps
    const interiors = [makeInterior('i1', 'f1', 'drawer', 80)];
    expect(hasInteriorCollision(interiors, 'f1', 100, 'shelf')).toBe(true);
  });

  it('no collision when items are clearly separated', () => {
    // shelf at y=100 (height=1.8) → occupies 100–101.8; new shelf at y=110 is clear
    const interiors = [makeInterior('i1', 'f1', 'shelf', 100)];
    expect(hasInteriorCollision(interiors, 'f1', 110, 'shelf')).toBe(false);
  });

  it('rail items (height=0) never cause collision', () => {
    // existing rail at y=100; new item at same y — rails are 1D, no span
    const interiors = [makeInterior('i1', 'f1', 'rail', 100)];
    expect(hasInteriorCollision(interiors, 'f1', 100, 'shelf')).toBe(false);
  });

  it('placing a rail never collides even with existing items', () => {
    const interiors = [makeInterior('i1', 'f1', 'shelf', 100)];
    expect(hasInteriorCollision(interiors, 'f1', 100, 'rail')).toBe(false);
  });

  it('does not flag collision across different frames', () => {
    // item in f1 should not block placement in f2
    const interiors = [makeInterior('i1', 'f1', 'shelf', 100)];
    expect(hasInteriorCollision(interiors, 'f2', 100, 'shelf')).toBe(false);
  });
});

// ─── removeFrameCascade ───────────────────────────────────────────────────────

describe('removeFrameCascade', () => {
  it('removes frame and cascades to doors, handles, interiors', () => {
    const door = makeDoor('d1', 'f1');
    const handle = makeHandle('h1', 'd1');
    const interior = makeInterior('i1', 'f1', 'shelf', 100);
    const unrelated = makeRegular('f2', 75);
    const unrelatedDoor = makeDoor('d2', 'f2');

    const state = makeState({
      frames: [makeRegular('f1', 100), unrelated],
      doors: [door, unrelatedDoor],
      handles: [handle],
      interiors: [interior],
    });

    const result = removeFrameCascade(state, 'f1');

    expect(result.frames.map(f => f.id)).toEqual(['f2']);
    expect(result.doors.map(d => d.id)).toEqual(['d2']);
    expect(result.handles).toHaveLength(0);
    expect(result.interiors).toHaveLength(0);
  });

  it('does not modify state when frameId does not exist', () => {
    const state = makeState({ frames: [makeRegular('f1', 100)] });
    const result = removeFrameCascade(state, 'nonexistent');
    expect(result.frames).toHaveLength(1);
  });
});

// ─── canPlaceCornerFrame ──────────────────────────────────────────────────────

describe('canPlaceCornerFrame', () => {
  it('allows left corner when none exists', () => {
    expect(canPlaceCornerFrame([], 'left')).toBe(true);
  });

  it('allows right corner when none exists', () => {
    expect(canPlaceCornerFrame([], 'right')).toBe(true);
  });

  it('rejects second left corner', () => {
    const frames: Frame[] = [makeCorner('c1', 'left')];
    expect(canPlaceCornerFrame(frames, 'left')).toBe(false);
  });

  it('rejects second right corner', () => {
    const frames: Frame[] = [makeCorner('c1', 'right')];
    expect(canPlaceCornerFrame(frames, 'right')).toBe(false);
  });

  it('allows right corner when only left exists', () => {
    const frames: Frame[] = [makeCorner('c1', 'left')];
    expect(canPlaceCornerFrame(frames, 'right')).toBe(true);
  });

  it('allows left corner when only right exists', () => {
    const frames: Frame[] = [makeCorner('c1', 'right')];
    expect(canPlaceCornerFrame(frames, 'left')).toBe(true);
  });
});

// ─── validateFrameContinuity ──────────────────────────────────────────────────

describe('validateFrameContinuity', () => {
  it('returns true for empty array', () => {
    expect(validateFrameContinuity([])).toBe(true);
  });

  it('returns true when all frames share height and depth', () => {
    const frames: Frame[] = [
      makeRegular('f1', 100),
      makeRegular('f2', 75),
      makeCorner('c1', 'left'),
    ];
    expect(validateFrameContinuity(frames)).toBe(true);
  });

  it('returns false when heights differ', () => {
    const f1 = makeRegular('f1', 100);
    const f2: RegularFrame = { ...makeRegular('f2', 75), height: 236 };
    expect(validateFrameContinuity([f1, f2])).toBe(false);
  });

  it('returns false when depths differ', () => {
    const f1 = makeRegular('f1', 100);
    const f2: RegularFrame = { ...makeRegular('f2', 75), depth: 58 };
    expect(validateFrameContinuity([f1, f2])).toBe(false);
  });
});

// ─── canAddSlidingDoor ────────────────────────────────────────────────────────

describe('canAddSlidingDoor', () => {
  it('allows a valid 200 cm span (2 × 100 cm frames)', () => {
    const f1 = makeRegular('f1', 100, 0);
    const f2 = makeRegular('f2', 100, 100);
    const state = makeState({ frames: [f1, f2] });
    const result = canAddSlidingDoor(state, ['f1', 'f2']);
    expect(result.ok).toBe(true);
  });

  it('allows a valid 100 cm span (1 × 100 cm frame)', () => {
    const f1 = makeRegular('f1', 100, 0);
    const state = makeState({ frames: [f1] });
    const result = canAddSlidingDoor(state, ['f1']);
    expect(result.ok).toBe(true);
  });

  it('rejects empty span', () => {
    const state = makeState({ frames: [makeRegular('f1', 100, 0)] });
    const result = canAddSlidingDoor(state, []);
    expect(result.ok).toBe(false);
  });

  it('rejects when a corner frame is in the span', () => {
    const f1 = makeCorner('c1', 'left', 0);
    const state = makeState({ frames: [f1] });
    const result = canAddSlidingDoor(state, ['c1']);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/corner/i);
  });

  it('rejects unsupported span width (e.g. 125 cm = 50+75)', () => {
    const f1 = makeRegular('f1', 50, 0);
    const f2 = makeRegular('f2', 75, 50);
    const state = makeState({ frames: [f1, f2] });
    const result = canAddSlidingDoor(state, ['f1', 'f2']);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/not supported/i);
  });

  it('rejects when a frame in the span already has a door', () => {
    const f1 = makeRegular('f1', 100, 0);
    const f2 = makeRegular('f2', 100, 100);
    const existingDoor: Door = { id: 'd1', frameId: 'f1', type: 'hinged', style: 'plain', color: 'white' };
    const state = makeState({ frames: [f1, f2], doors: [existingDoor] });
    const result = canAddSlidingDoor(state, ['f1', 'f2']);
    expect(result.ok).toBe(false);
  });

  it('rejects non-contiguous frame selection', () => {
    const f1 = makeRegular('f1', 100, 0);
    const f2 = makeRegular('f2', 100, 100);
    const f3 = makeRegular('f3', 100, 200);
    const state = makeState({ frames: [f1, f2, f3] });
    // Skip f2 — gap between f1 and f3
    const result = canAddSlidingDoor(state, ['f1', 'f3']);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/consecutive/i);
  });

  it('rejects side-wall frames', () => {
    const f1 = makeRegular('f1', 100, 0, 'right-side');
    const state = makeState({ frames: [f1] });
    const result = canAddSlidingDoor(state, ['f1']);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/front-wall/i);
  });
});
