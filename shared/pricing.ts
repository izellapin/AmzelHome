import type { Width, Depth, Height, Frame, Door, Handle, InteriorItem, InteriorItemType, HandleType } from './schema';

export const FRAME_PRICES: Record<Width, Record<Height, Record<Depth, number>>> = {
  50: {
    201: { 35: 199, 58: 229 },
    236: { 35: 229, 58: 259 },
  },
  75: {
    201: { 35: 249, 58: 279 },
    236: { 35: 279, 58: 309 },
  },
  100: {
    201: { 35: 299, 58: 329 },
    236: { 35: 329, 58: 359 },
  },
};

export const CORNER_FRAME_PRICES: Record<Height, Record<Depth, number>> = {
  201: { 35: 349, 58: 379 },
  236: { 35: 379, 58: 409 },
};

export const DOOR_PRICES: Record<string, number> = {
  'plain-50': 55,
  'plain-75': 75,
  'plain-100': 110,
  'mirror-50': 85,
  'mirror-75': 115,
  'mirror-100': 150,
  'glass-50': 95,
  'glass-75': 125,
  'glass-100': 165,
};

export const HANDLE_PRICES: Record<HandleType, number> = {
  metal: 8,
  leather: 15,
  integrated: 0,
};

export const INTERIOR_PRICES: Record<InteriorItemType, number> = {
  shelf: 10,
  drawer: 30,
  rail: 20,
  basket: 25,
};

export function getFramePrice(frame: Frame): number {
  if (frame.type === 'corner') {
    return CORNER_FRAME_PRICES[frame.height][frame.depth];
  }
  return FRAME_PRICES[frame.width][frame.height][frame.depth];
}

export function getDoorPrice(door: Door): number {
  const width = door.panelWidth || 50;
  const key = `${door.style}-${width}`;
  return DOOR_PRICES[key] || 110;
}

export function getHandlePrice(handle: Handle): number {
  return HANDLE_PRICES[handle.type];
}

export function getInteriorPrice(interior: InteriorItem): number {
  return INTERIOR_PRICES[interior.kind];
}

export function calculateTotalPrice(
  frames: Frame[],
  doors: Door[],
  handles: Handle[],
  interiors: InteriorItem[]
): number {
  const frameTotal = frames.reduce((sum, f) => sum + getFramePrice(f), 0);
  const doorTotal = doors.reduce((sum, d) => sum + getDoorPrice(d), 0);
  const handleTotal = handles.reduce((sum, h) => sum + getHandlePrice(h), 0);
  const interiorTotal = interiors.reduce((sum, i) => sum + getInteriorPrice(i), 0);
  
  return frameTotal + doorTotal + handleTotal + interiorTotal;
}
