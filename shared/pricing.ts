import type { Width, Depth, Height, Frame, Door, Handle, InteriorItem, InteriorItemType, HandleDefinition } from './schema';
import type { CatalogColor, CatalogHandle, AppliesToCategory } from './catalog';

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
  'plain-25': 35,
  'plain-50': 55,
  'plain-75': 75,
  'plain-100': 110,
  'mirror-25': 55,
  'mirror-50': 85,
  'mirror-75': 115,
  'mirror-100': 150,
  'glass-25': 60,
  'glass-50': 95,
  'glass-75': 125,
  'glass-100': 165,
  'frosted-glass-25': 65,
  'frosted-glass-50': 105,
  'frosted-glass-75': 140,
  'frosted-glass-100': 175,
  'wood-effect-25': 50,
  'wood-effect-50': 90,
  'wood-effect-75': 120,
  'wood-effect-100': 155,
};

/** Base prices for sliding door pairs keyed by total span width in cm. Style multipliers are applied on top. */
export const SLIDING_DOOR_BASE_PRICES: Record<number, number> = {
  100: 120,
  150: 150,
  200: 190,
  250: 230,
  300: 270,
};

/** Style price multipliers relative to 'plain' base price (plain = 1.0). */
const SLIDING_STYLE_MULTIPLIERS: Record<string, number> = {
  'plain': 1.0,
  'mirror': 1.45,
  'glass': 1.55,
  'frosted-glass': 1.65,
  'wood-effect': 1.35,
};

export function getSlidingDoorPrice(spanWidthCm: number, style: string): number {
  const base = SLIDING_DOOR_BASE_PRICES[spanWidthCm] ?? 190;
  const mult = SLIDING_STYLE_MULTIPLIERS[style] ?? 1.0;
  return Math.round(base * mult);
}

export const HANDLE_CATALOG: Record<string, HandleDefinition> = {
  'bar-small': {
    id: 'bar-small',
    name: 'Bar Handle Small',
    description: '96mm slim bar',
    lengthMm: 96,
    availableColors: ['silver', 'black', 'brass'],
    price: 8,
  },
  'bar-large': {
    id: 'bar-large',
    name: 'Bar Handle Large',
    description: '256mm wide bar',
    lengthMm: 256,
    availableColors: ['silver', 'black', 'brass'],
    price: 14,
  },
  'knob-round': {
    id: 'knob-round',
    name: 'Round Knob',
    description: 'Classic round',
    availableColors: ['silver', 'black', 'brass', 'white'],
    price: 6,
  },
  'knob-square': {
    id: 'knob-square',
    name: 'Square Knob',
    description: 'Modern square',
    availableColors: ['silver', 'black'],
    price: 7,
  },
  'none': {
    id: 'none',
    name: 'No Handle',
    description: 'Push-to-open',
    availableColors: [],
    price: 0,
  },
};

export const INTERIOR_PRICES: Record<InteriorItemType, number> = {
  shelf: 10,
  drawer: 30,
  rail: 20,
  basket: 25,
  'shoe-shelf': 18,
  'pull-out-tray': 22,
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
  return HANDLE_CATALOG[handle.type]?.price ?? 0;
}

export function getInteriorPrice(interior: InteriorItem): number {
  return INTERIOR_PRICES[interior.kind];
}

/** Returns the price modifier for a given color id in a category. Returns 0 if not found. */
export function getColorModifier(
  colorId: string,
  colors: CatalogColor[],
  category: AppliesToCategory
): number {
  return colors.find(c => c.id === colorId && c.appliesTo.includes(category))?.priceModifier ?? 0;
}

export interface PricingCatalog {
  colors?: CatalogColor[];
  handles?: CatalogHandle[];
}

export function getDoorPriceWithSpan(door: Door, frames: Frame[]): number {
  if (door.type === 'sliding') {
    const spanIds = door.spanFrameIds ?? [door.frameId];
    const spanWidth = spanIds
      .map(id => frames.find(f => f.id === id))
      .filter((f): f is Frame => f != null)
      .reduce((s, f) => {
        if (f.type === 'regular') return s + f.width;
        return s + (f.depth + 53); // corner frame footprint
      }, 0);
    return getSlidingDoorPrice(spanWidth, door.style);
  }
  return getDoorPrice(door);
}

export function calculateTotalPrice(
  frames: Frame[],
  doors: Door[],
  handles: Handle[],
  interiors: InteriorItem[],
  catalog: PricingCatalog = {}
): number {
  const colors = catalog.colors ?? [];
  const handleCatalog = catalog.handles;

  const frameTotal = frames.reduce(
    (sum, f) => sum + getFramePrice(f) + getColorModifier(f.color, colors, 'frames'),
    0
  );
  const doorTotal = doors.reduce(
    (sum, d) => sum + getDoorPriceWithSpan(d, frames) + getColorModifier(d.color, colors, 'doors'),
    0
  );
  const handleTotal = handles.reduce((sum, h) => {
    if (handleCatalog) {
      return sum + (handleCatalog.find(e => e.id === h.type)?.price ?? 0);
    }
    return sum + (HANDLE_CATALOG[h.type]?.price ?? 0);
  }, 0);
  const interiorTotal = interiors.reduce((sum, i) => sum + getInteriorPrice(i), 0);

  return frameTotal + doorTotal + handleTotal + interiorTotal;
}
