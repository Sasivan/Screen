// 07. Small Ground Pebbles — Subtle accents near the boulders & root edge
import * as THREE from 'three';
import { PALETTE } from './14_paletteAndConfig.js';
import { getTerrainHeight } from './12_hillTerrain.js';

export function createGroundPebbles({ count = 48 } = {}) {
  const geo = new THREE.DodecahedronGeometry(0.10, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: PALETTE.rockBase,
    roughness: 0.9,
    flatShading: true,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = '07_SmallGroundPebbles';
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const pebbleSites = [
    [-2.95, 3.35], [1.05, 4.55], [4.1, 4.95], [0.2, 1.3],
  ];

  for (let i = 0; i < count; i++) {
    const [cx, cz] = pebbleSites[Math.floor(rand() * pebbleSites.length)];
    const angle = rand() * Math.PI * 2;
    const dist = 0.5 + Math.sqrt(rand()) * 0.9;
    const x = cx + Math.cos(angle) * dist;
    const z = cz + Math.sin(angle) * dist;
    const y = getTerrainHeight(x, z);

    dummy.position.set(x, y + 0.025, z);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.set(0.55 + rand() * 0.85, 0.3 + rand() * 0.35, 0.55 + rand() * 0.8);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    color.setHex(PALETTE.rockBase).lerp(new THREE.Color(PALETTE.rockShadow), 0.18 + rand() * 0.42);
    mesh.setColorAt(i, color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}
