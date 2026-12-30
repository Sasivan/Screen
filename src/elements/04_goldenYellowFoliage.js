// 04. Golden-Yellow Foliage Clumps (Sunlit Upper-Left Crown)
import { createFoliageClumpLayer } from './_foliageBuilder.js';
import { PALETTE } from './14_paletteAndConfig.js';

export function createGoldenYellowFoliage() {
  return createFoliageClumpLayer({
    name: '04_GoldenYellowFoliageClumps',
    colors: [PALETTE.foliageOrange, PALETTE.foliageGold, PALETTE.foliageHighlight],
    leafScale: 0.16,
    emissiveHex: 0x522a00,
    emissiveIntensity: 0.28,
    clusters: [
      { center: [-2.1, 3.4, 0.35], radius: 1.15, count: 1560 },
      { center: [-1.4, 4.1, 0.1], radius: 1.15, count: 1560 },
      { center: [-0.2, 4.35, -0.1], radius: 1.1, count: 1337 },
      { center: [-1.8, 3.5, -0.8], radius: 1.0, count: 1114 },
      { center: [-1.35, 3.75, -1.9], radius: 1.05, count: 700 },
      { center: [-1.5, 3.8, 1.85], radius: 1.05, count: 700 },
    ],
  });
}
