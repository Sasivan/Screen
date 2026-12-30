// 09. Dry Grass Tufts (Tall) - Concentrated along Hilltop Ridge & Rocks
import * as THREE from 'three';
import { PALETTE } from './14_paletteAndConfig.js';
import { getTerrainHeight } from './12_hillTerrain.js';
import { createGrassBladeGeometry, createGrassMaterial } from './08_dryGrassShort.js';

export function createDryGrassTall({ count = 420 } = {}) {
  const geo = createGrassBladeGeometry(0.58, 0.055);
  const mat = createGrassMaterial(PALETTE.grassTip, 0.82);

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = '09_DryGrassTuftsTall';
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const c1 = new THREE.Color(PALETTE.grassAmber);
  const c2 = new THREE.Color(PALETTE.grassTip);
  const tmp = new THREE.Color();

  let seed = 9090;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const tuftCenters = Array.from({ length: Math.ceil(count / 7) }, () => [
    (rand() - 0.5) * 14,
    (rand() - 0.5) * 5.8,
  ]);

  for (let i = 0; i < count; i++) {
    // Seven curved blades share each center to form the distinct tufts in the breakdown.
    const [cx, cz] = tuftCenters[Math.floor(i / 7)];
    const a = rand() * Math.PI * 2;
    const radius = rand() * 0.2;
    const x = cx + Math.cos(a) * radius;
    const z = cz + Math.sin(a) * radius;
    const y = getTerrainHeight(x, z);

    dummy.position.set(x, y - 0.03, z);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
    dummy.scale.set(1, 0.75 + rand() * 0.65, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    tmp.copy(c1).lerp(c2, 0.3 + rand() * 0.7);
    mesh.setColorAt(i, tmp);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}
