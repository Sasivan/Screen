// Shared Stylized Foliage Clump Builder (Prevents sharply dark undersides via upward-biased normals)
import * as THREE from 'three';
import { getMapleLeafTexture, createMapleLeafGeometry } from './05_mapleLeafCards.js';

export function createFoliageClumpLayer({
  name,
  clusters, // Array of { center: [x,y,z], radius: number, count: number }
  colors,   // Array of hex colors for subtle per-leaf variation
  leafScale = 0.22,
  emissiveHex = 0x2a0800,
  emissiveIntensity = 0.22,
}) {
  const totalCount = clusters.reduce((sum, c) => sum + c.count, 0);
  const geo = createMapleLeafGeometry(leafScale);

  // Bias vertex normals gently upward to give painterly anime/stylized illumination from all 360° angles
  const norm = geo.attributes.normal;
  for (let i = 0; i < norm.count; i++) {
    const v = new THREE.Vector3(norm.getX(i), norm.getY(i), norm.getZ(i));
    v.lerp(new THREE.Vector3(0, 1, 0), 0.55).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }

  const mat = new THREE.MeshStandardMaterial({
    map: getMapleLeafTexture(),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.0,
    emissive: new THREE.Color(emissiveHex),
    emissiveIntensity: emissiveIntensity * 1.55,
  });

  const group = new THREE.Group();
  group.name = name;

  const instanced = new THREE.InstancedMesh(geo, mat, totalCount);
  instanced.name = `${name}_mapleCards`;
  // Dense leaf cards should stay bright; one card must not black out the cards behind it.
  instanced.castShadow = false;
  instanced.receiveShadow = false;
  group.add(instanced);

  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  const outward = new THREE.Vector3();
  const front = new THREE.Vector3(0, 0, 1);
  let idx = 0;

  // Deterministic pseudo-random for reproducible geometry
  let seed = name.length * 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (const cluster of clusters) {
    const [cx, cy, cz] = cluster.center;
    for (let i = 0; i < cluster.count; i++) {
      // Distribute on/near outer shell of an ellipsoid for fluffy stylized volume
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = cluster.radius * (0.45 + 0.55 * Math.cbrt(rand()));

      const px = cx + r * Math.sin(phi) * Math.cos(theta) * 1.15;
      const py = cy + r * Math.cos(phi) * 0.82;
      const pz = cz + r * Math.sin(phi) * Math.sin(theta) * 1.05;

      dummy.position.set(px, py, pz);
      // Turn each card out toward the canopy surface so leaves present their face
      // from every orbit direction instead of disappearing edge-on.
      outward.set(
        Math.sin(phi) * Math.cos(theta) / 1.15,
        Math.cos(phi) / 0.82,
        Math.sin(phi) * Math.sin(theta) / 1.05,
      ).normalize();
      dummy.quaternion.setFromUnitVectors(front, outward);
      dummy.rotateZ(rand() * Math.PI * 2);
      dummy.rotateX((rand() - 0.5) * 0.34);
      dummy.rotateY((rand() - 0.5) * 0.34);
      const s = 0.72 + rand() * 0.65;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      instanced.setMatrixAt(idx, dummy.matrix);

      const hex = colors[Math.floor(rand() * colors.length)];
      colorObj.setHex(hex);
      // Slight brightness jitter
      colorObj.offsetHSL(0, 0, (rand() - 0.5) * 0.06);
      instanced.setColorAt(idx, colorObj);
      idx++;
    }
  }

  instanced.instanceMatrix.needsUpdate = true;
  if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  return group;
}
