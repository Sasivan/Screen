// 06. Stylized Hillside Boulders — Exact 4 cream-topped faceted sandstone slabs matching lettra.dev!
import * as THREE from 'three';
import { getTerrainHeight } from './12_hillTerrain.js';

function createBoulderGeometry(radius, seed) {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const topCol = new THREE.Color('#D9B48B'); // warm golden-tan sandstone flat top (matches lettra.dev!)
  const sideCol = new THREE.Color('#A8754D'); // rich warm ochre sandstone face
  const botCol = new THREE.Color('#643B24'); // deep warm shadow side
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.88 + 0.18 * Math.sin(x * 2.2 + seed) * Math.cos(z * 1.9 - seed);
    const flattenedY = y > 0.28 ? 0.28 + (y - 0.28) * 0.30 : y;
    pos.setXYZ(i, x * n * 1.38, flattenedY * n * 0.68, z * n * 1.04);

    const h = THREE.MathUtils.clamp((flattenedY + 0.60) / 0.96, 0, 1);
    tmp.copy(botCol).lerp(sideCol, Math.min(1, h * 1.25)).lerp(topCol, Math.pow(h, 2.0));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createHillsideBoulders() {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.0,
    flatShading: true,
  });
  // Reversible seasonal moss, rain wetness & snow caps on upward faces!
  mat.userData.uSnowCover = { value: 0.0 };
  mat.userData.uMossMix = { value: 0.0 };
  mat.userData.uRainWetness = { value: 0.0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnowCover = mat.userData.uSnowCover;
    shader.uniforms.uMossMix = mat.userData.uMossMix;
    shader.uniforms.uRainWetness = mat.userData.uRainWetness;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockWorldN;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvRockWorldN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnowCover;\nuniform float uMossMix;\nuniform float uRainWetness;\nvarying vec3 vRockWorldN;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float topUp = smoothstep(0.30, 0.72, vRockWorldN.y);
        if (uMossMix > 0.005) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.48, 0.18), topUp * uMossMix * 0.45);
        if (uRainWetness > 0.005) diffuseColor.rgb *= (1.0 - uRainWetness * 0.34);
        if (uSnowCover > 0.005) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), topUp * uSnowCover * 0.94);`,
      );
  };
  mat.customProgramCacheKey = () => 'hillside-boulders-env-v1';

  const mesh = new THREE.InstancedMesh(
    createBoulderGeometry(1, 1.3),
    mat,
    4,
  );
  mesh.name = '06_StylizedHillsideBoulders';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Exact 4 sandstone slab positions from uploaded_media_0_1798624953872.jpg
  const placements = [
    { x: -2.65, z: 2.35, sx: 1.08, sy: 0.64, sz: 0.72, ry: 0.18, rz: 0.05 }, // left mound slab
    { x: 1.05, z: 3.15, sx: 0.66, sy: 0.56, sz: 0.54, ry: -0.42, rz: -0.14 }, // center-right angular rock
    { x: 3.95, z: 3.65, sx: 0.82, sy: 0.52, sz: 0.62, ry: 0.28, rz: -0.16 }, // far-right flat slab
    { x: 1.02, z: 5.20, sx: 0.72, sy: 0.44, sz: 0.56, ry: 0.10, rz: -0.05 }, // bottom foreground edge stone
  ];

  const dummy = new THREE.Object3D();
  placements.forEach((p, idx) => {
    const ground = getTerrainHeight(p.x, p.z);
    dummy.position.set(p.x, ground + p.sy * 0.10, p.z);
    dummy.rotation.set(0.05, p.ry, p.rz);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    mesh.setColorAt(idx, new THREE.Color('#F4DEC2'));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}
