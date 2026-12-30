// 03. Fiery Orange Foliage Clumps (Mid-Canopy & Transition Zones)
import { createFoliageClumpLayer } from './_foliageBuilder.js';
import { PALETTE } from './14_paletteAndConfig.js';

export function createFieryOrangeFoliage() {
  return createFoliageClumpLayer({
    name: '03_FieryOrangeFoliageClumps',
    colors: [PALETTE.foliageRed, PALETTE.foliageOrange, 0xf24e18],
    leafScale: 0.16,
    emissiveHex: 0x451200,
    emissiveIntensity: 0.24,
    clusters: [
      { center: [-0.3, 3.6, 0.2], radius: 1.45, count: 1782 },
      { center: [-1.5, 3.1, 0.3], radius: 1.3, count: 1635 },
      { center: [1.0, 3.7, -0.1], radius: 1.35, count: 1635 },
      { center: [2.1, 2.9, 0.3], radius: 1.1, count: 1188 },
      { center: [-0.4, 3.3, -1.2], radius: 1.3, count: 1411 },
      { center: [0.2, 3.2, 1.3], radius: 1.25, count: 1337 },
      { center: [-0.45, 3.4, -2.35], radius: 1.24, count: 820 },
      { center: [0.35, 3.45, 2.25], radius: 1.28, count: 820 },
    ],
  });
}
