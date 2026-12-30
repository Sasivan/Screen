// 10. Fallen Leaf Ground Patches — Harmonious copper/crimson/amber leaves blending naturally into dappled soil
import * as THREE from 'three';
import { getTerrainHeight } from './12_hillTerrain.js';
import { getMapleLeafTexture, createMapleLeafGeometry } from './05_mapleLeafCards.js';

export function createFallenLeafPatches({ count = 11000 } = {}) {
  const geo = createMapleLeafGeometry(0.28);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshStandardMaterial({
    map: getMapleLeafTexture(),
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = '10_FallenLeafGroundPatches';
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  // Measured from lettra.dev hillside: warm copper-amber sunlit leaves -> deep rust shadow leaves!
  const palette = [
    0x781e0c, 0x9b2d12, 0xc7521e, 0xd86224,
    0xe67a2e, 0xcf4a16, 0xb83812, 0xf29944,
  ];
  const color = new THREE.Color();

  let seed = 10101;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    const patch = rand();
    let x;
    let z;
    if (patch < 0.56) {
      const theta = rand() * Math.PI * 2;
      const g = (rand() + rand() + rand()) / 3;
      const radius = Math.pow(g, 0.72) * 14.0 * (0.85 + 0.3 * Math.sin(theta * 3 + 0.6));
      x = Math.cos(theta) * radius;
      z = -0.5 + Math.sin(theta) * radius;
    } else if (patch < 0.88) {
      x = (rand() + rand() - 1) * 15.0;
      z = -7.0 + rand() * 22.0;
    } else {
      x = (rand() - 0.5) * 11.0;
      z = 1.8 + rand() * 8.5;
    }
    const y = getTerrainHeight(x, z);

    const eps = 0.1;
    const hx = getTerrainHeight(x + eps, z) - y;
    const hz = getTerrainHeight(x, z + eps) - y;
    const normal = new THREE.Vector3(-hx, eps, -hz).normalize();

    dummy.position.set(x, y + 0.02 + rand() * 0.02, z);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    dummy.rotateY(rand() * Math.PI * 2);
    dummy.scale.setScalar(0.62 + rand() * 0.75);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    color.setHex(palette[Math.floor(rand() * palette.length)]);
    // Respect dappled canopy shadow tone so ground leaves blend seamlessly into shadows
    const dx = x - 0.1;
    const dz = z - 1.4;
    const underCanopy = Math.exp(-(dx * dx * 0.055 + dz * dz * 0.095));
    const dapple = 0.5 + 0.5 * Math.sin(x * 1.45 + z * 1.1) * Math.cos(x * 0.95 - z * 1.65);
    const shade = 1.0 - underCanopy * (0.28 + 0.30 * dapple);
    color.multiplyScalar(shade);
    mesh.setColorAt(i, color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}
