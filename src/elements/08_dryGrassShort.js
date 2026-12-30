// 08. Dry Grass Tufts (Short) - Instanced Curved Blades
import * as THREE from 'three';
import { PALETTE } from './14_paletteAndConfig.js';
import { getTerrainHeight } from './12_hillTerrain.js';

export function createGrassBladeGeometry(height = 0.45, width = 0.06) {
  const geo = new THREE.PlaneGeometry(width, height, 1, 3);
  geo.translate(0, height / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / height;
    // Taper to a point at the tip + gentle natural curve
    pos.setX(i, pos.getX(i) * (1 - t * 0.92));
    pos.setZ(i, t * t * height * 0.28);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createGrassMaterial(color, roughness = 0.85) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassTime = { value: 0 };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nuniform float uGrassTime;',
    ).replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float bladeBend = position.y * position.y;
       transformed.x += sin(uGrassTime * 1.35 + instanceMatrix[3].x * 0.72 + position.y * 2.1) * 0.11 * bladeBend;
       transformed.z += cos(uGrassTime * 1.08 + instanceMatrix[3].z * 0.64 + position.y * 1.8) * 0.045 * bladeBend;`,
    );
    material.userData.grassUniform = shader.uniforms.uGrassTime;
  };
  material.customProgramCacheKey = () => 'autumn-instanced-grass-wind-v1';
  return material;
}

export function updateGrassWind(material, time) {
  if (material.userData.grassUniform) material.userData.grassUniform.value = time;
}

export function createDryGrassShort({ count = 1400 } = {}) {
  const geo = createGrassBladeGeometry(0.28, 0.05);
  const mat = createGrassMaterial(PALETTE.grassAmber);

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = '08_DryGrassTuftsShort';
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const c1 = new THREE.Color(PALETTE.grassAmber);
  const c2 = new THREE.Color(PALETTE.grassTip);
  const tmp = new THREE.Color();

  let seed = 8080;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const tuftCenters = Array.from({ length: Math.ceil(count / 7) }, () => [
    (rand() - 0.5) * 15,
    (rand() - 0.5) * 12,
  ]);

  for (let i = 0; i < count; i++) {
    const [cx, cz] = tuftCenters[Math.floor(i / 7)];
    const a = rand() * Math.PI * 2;
    const radius = rand() * 0.17;
    const x = cx + Math.cos(a) * radius;
    const z = cz + Math.sin(a) * radius;
    const y = getTerrainHeight(x, z);

    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.set(1, 0.72 + rand() * 0.52, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    tmp.copy(c1).lerp(c2, rand());
    mesh.setColorAt(i, tmp);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}
