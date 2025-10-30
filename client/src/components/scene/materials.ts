import type { Frame, Door } from "@shared/schema";

export function getFrameMaterial(color: Frame['color']) {
  const colorMap = {
    white: '#f4f4f4',
    beige: '#e0d4b8',
    gray: '#a6a6a6',
  };

  return {
    color: colorMap[color],
    roughness: color === 'white' ? 0.4 : 0.5,
    metalness: color === 'white' ? 0.05 : 0.0,
  };
}

export function getDoorMaterial(style: Door['style'], color: Door['color']) {
  const colorMap = {
    white: '#f8f8f8',
    beige: '#f0e5d8',
    gray: '#b0b0b0',
    black: '#2a2a2a',
  };

  if (style === 'mirror') {
    return {
      color: '#e8e8e8',
      roughness: 0.05,
      metalness: 1.0,
      envMapIntensity: 1.5,
    };
  } else if (style === 'glass') {
    return {
      color: colorMap[color],
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.4,
      transmission: 0.8,
    };
  } else {
    return {
      color: colorMap[color],
      roughness: 0.5,
      metalness: 0.0,
    };
  }
}
