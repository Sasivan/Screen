// 02. Deep Red Foliage Clumps (Lower & Right-Side Shaded Canopy)
import { createFoliageClumpLayer } from './_foliageBuilder.js';
import { PALETTE } from './14_paletteAndConfig.js';

export function createDeepRedFoliage() {
  return createFoliageClumpLayer({
    name: '02_DeepRedFoliageClumps',
    colors: [PALETTE.foliageDeepRed, PALETTE.foliageRed, 0xb82018],
    leafScale: 0.16,
    emissiveHex: 0x360704,
    emissiveIntensity: 0.25,
    clusters: [
      { center: [2.5, 2.2, 0.2], radius: 1.25, count: 1635 },
      { center: [1.5, 2.7, -0.3], radius: 1.35, count: 1782 },
      { center: [0.6, 2.9, 0.4], radius: 1.4, count: 1635 },
      { center: [-0.8, 2.4, 0.5], radius: 1.25, count: 1337 },
      { center: [0.5, 2.8, -1.3], radius: 1.35, count: 1485 },
      { center: [1.8, 2.5, 1.1], radius: 1.15, count: 1188 },
      { center: [1.15, 2.7, -2.25], radius: 1.28, count: 920 },
      { center: [0.85, 2.7, 2.25], radius: 1.28, count: 920 },
    ],
  });
}
