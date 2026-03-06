export type AppliesToCategory = 'frames' | 'doors' | 'interiors';

export interface CatalogColor {
  id: string;
  name: string;
  hex: string;
  /** Added to the base price of any item in the selected categories. Can be negative. */
  priceModifier: number;
  appliesTo: AppliesToCategory[];
}

export interface CatalogHandle {
  id: string;
  name: string;
  description: string;
  lengthMm?: number;
  availableColors: string[];
  price: number;
  imageUrl?: string;
}

export const DEFAULT_COLORS: CatalogColor[] = [
  {
    id: 'white',
    name: 'White',
    hex: '#F8F8F5',
    priceModifier: 0,
    appliesTo: ['frames', 'doors', 'interiors'],
  },
  {
    id: 'beige',
    name: 'Beige',
    hex: '#F5ECD7',
    priceModifier: 0,
    appliesTo: ['frames', 'doors', 'interiors'],
  },
  {
    id: 'gray',
    name: 'Gray',
    hex: '#8E9196',
    priceModifier: 15,
    appliesTo: ['frames', 'doors', 'interiors'],
  },
  {
    id: 'dark-gray',
    name: 'Dark Gray',
    hex: '#403E43',
    priceModifier: 20,
    appliesTo: ['frames', 'doors', 'interiors'],
  },
  {
    id: 'black',
    name: 'Black',
    hex: '#1A1A1A',
    priceModifier: 25,
    appliesTo: ['doors', 'interiors'],
  },
];

export const DEFAULT_HANDLES: CatalogHandle[] = [
  {
    id: 'none',
    name: 'No Handle',
    description: 'Push-to-open',
    availableColors: [],
    price: 0,
  },
  {
    id: 'bar-small',
    name: 'Bar Handle Small',
    description: '96mm slim bar',
    lengthMm: 96,
    availableColors: ['silver', 'black', 'brass'],
    price: 8,
  },
  {
    id: 'bar-large',
    name: 'Bar Handle Large',
    description: '256mm wide bar',
    lengthMm: 256,
    availableColors: ['silver', 'black', 'brass'],
    price: 14,
  },
  {
    id: 'knob-round',
    name: 'Round Knob',
    description: 'Classic round',
    availableColors: ['silver', 'black', 'brass', 'white'],
    price: 6,
  },
  {
    id: 'knob-square',
    name: 'Square Knob',
    description: 'Modern square',
    availableColors: ['silver', 'black'],
    price: 7,
  },
];
