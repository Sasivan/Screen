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
  material.userData.uGrassSnow = { value: 0.0 };
  material.userData.uGrassWet = { value: 0.0 };
  material.userData.uGrassSpring = { value: 0.0 };
  material.userData.uGrassSummer = { value: 0.0 };
  material.userData.uGrassWinter = { value: 0.0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassTime = { value: 0 };
    shader.uniforms.uGrassStrength = { value: 0.6 };
    shader.uniforms.uGrassDir = { value: new THREE.Vector2(0.95, 0.31) };
    shader.uniforms.uGrassSnow = material.userData.uGrassSnow;
    shader.uniforms.uGrassWet = material.userData.uGrassWet;
    shader.uniforms.uGrassSpring = material.userData.uGrassSpring;
    shader.uniforms.uGrassSummer = material.userData.uGrassSummer;
    shader.uniforms.uGrassWinter = material.userData.uGrassWinter;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nuniform float uGrassTime;\nuniform float uGrassStrength;\nuniform vec2 uGrassDir;\nuniform float uGrassSnow;\nuniform float uGrassWet;\nuniform float uGrassSpring;\nuniform float uGrassSummer;\nuniform float uGrassWinter;\nvarying float vBladeH;',
    ).replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vBladeH = clamp(position.y / 0.32, 0.0, 1.0);
       float bladeBend = position.y * position.y;
       // Winter grass shrinks under snowpack; Summer stands tall & lush!
       float seasonH = 1.0 + uGrassSummer * 0.22 - max(uGrassSnow, uGrassWinter) * 0.48;
       float windAmp = uGrassStrength * (1.0 - max(uGrassSnow, uGrassWinter) * 0.55) * (1.0 + uGrassWet * 0.35);
       float gWave = sin(uGrassTime * (1.35 + uGrassWet * 0.8) + instanceMatrix[3].x * 0.72 + position.y * 2.1) * 0.14 * windAmp;
       float gCross = cos(uGrassTime * 1.08 + instanceMatrix[3].z * 0.64 + position.y * 1.8) * 0.055 * windAmp;
       // Heavy rain & snow flatten/droop blades realistically along wind direction!
       float droop = uGrassWet * 0.55 + max(uGrassSnow, uGrassWinter) * 0.72;
       transformed.x += (uGrassDir.x * (gWave + droop * 0.32) - uGrassDir.y * gCross) * bladeBend * 3.0;
       transformed.z += (uGrassDir.y * (gWave + droop * 0.32) + uGrassDir.x * gCross) * bladeBend * 3.0;
       transformed.y *= max(0.32, seasonH);`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGrassSnow;\nuniform float uGrassWet;\nuniform float uGrassSpring;\nuniform float uGrassSummer;\nuniform float uGrassWinter;\nvarying float vBladeH;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // True seasonal grass colors (replaces muddy brown multiply in Spring/Summer; exact gold-amber in Autumn!)
        if (uGrassSpring > 0.005) {
          vec3 spGrass = mix(vec3(0.18, 0.42, 0.08), vec3(0.46, 0.78, 0.16), vBladeH);
          diffuseColor.rgb = mix(diffuseColor.rgb, spGrass, uGrassSpring);
        }
        if (uGrassSummer > 0.005) {
          vec3 suGrass = mix(vec3(0.10, 0.30, 0.06), vec3(0.28, 0.62, 0.12), vBladeH);
          diffuseColor.rgb = mix(diffuseColor.rgb, suGrass, uGrassSummer);
        }
        if (uGrassWinter > 0.005) {
          vec3 wiGrass = mix(vec3(0.32, 0.30, 0.28), vec3(0.76, 0.80, 0.86), vBladeH);
          diffuseColor.rgb = mix(diffuseColor.rgb, wiGrass, uGrassWinter * 0.86);
        }
        if (uGrassWet > 0.005) {
          diffuseColor.rgb *= (1.0 - uGrassWet * 0.32);
        }
        if (uGrassSnow > 0.005) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.97, 1.0), smoothstep(0.16, 0.78, vBladeH) * uGrassSnow * 0.92);
        }`,
      );
    material.userData.grassUniform = shader.uniforms.uGrassTime;
    material.userData.grassStrength = shader.uniforms.uGrassStrength;
    material.userData.grassDir = shader.uniforms.uGrassDir;
  };
  material.customProgramCacheKey = () => 'autumn-instanced-grass-wind-env-v4';
  return material;
}

export function updateGrassWind(material, time, strength = 0.6, dirVec = null) {
  if (material.userData.grassUniform) material.userData.grassUniform.value = time;
  if (material.userData.grassStrength) material.userData.grassStrength.value = strength;
  if (dirVec && material.userData.grassDir) material.userData.grassDir.value.copy(dirVec);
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
