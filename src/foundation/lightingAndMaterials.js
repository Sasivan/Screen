// src/foundation/lightingAndMaterials.js
// Configures warm autumn environmental lighting (directional sun, hemisphere bounce,
// rim/fill lights, subtle PMREM RoomEnvironment IBL) and non-destructively refines
// loaded GLB materials WITHOUT stripping embedded textures or EXT_mesh_gpu_instancing.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function boostInstanceColors(instancedMesh, satBoost = 1.18, lumLift = 1.10) {
  if (!instancedMesh?.instanceColor) return;
  const arr = instancedMesh.instanceColor.array;
  const stride = instancedMesh.instanceColor.itemSize || 3;
  for (let i = 0; i < arr.length; i += stride) {
    const r = arr[i];
    const g = arr[i + 1];
    const b = arr[i + 2];
    const luma = r * 0.2126 + g * 0.7152 + b * 0.0722;
    arr[i] = THREE.MathUtils.clamp((luma + (r - luma) * satBoost) * lumLift, 0, 1.35);
    arr[i + 1] = THREE.MathUtils.clamp((luma + (g - luma) * satBoost) * lumLift, 0, 1.35);
    arr[i + 2] = THREE.MathUtils.clamp((luma + (b - luma) * satBoost) * lumLift, 0, 1.35);
  }
  instancedMesh.instanceColor.needsUpdate = true;
}

export function createLightingRig({ scene, renderer }) {
  // Subtle RoomEnvironment IBL created lazily only for High quality (keeps Low/Medium fast on integrated GPUs)
  let pmrem = null;
  let envTex = null;

  function setEnvironmentEnabled(enabled) {
    if (enabled) {
      if (!envTex) {
        pmrem = new THREE.PMREMGenerator(renderer);
        envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      }
      scene.environment = envTex;
      scene.environmentIntensity = 0.28;
    } else {
      scene.environment = null;
      scene.environmentIntensity = 0;
    }
  }

  const hemiLight = new THREE.HemisphereLight(0xaad9ff, 0xa84319, 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d0, 2.5);
  sunLight.position.set(-12, 16, 10);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 48;
  sunLight.shadow.camera.left = -14;
  sunLight.shadow.camera.right = 14;
  sunLight.shadow.camera.top = 15;
  sunLight.shadow.camera.bottom = -12;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.05;
  sunLight.shadow.radius = 1.8;
  sunLight.shadow.intensity = 0.92;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xffcf88, 0.92);
  rimLight.position.set(10, 9, -11);
  scene.add(rimLight);

  const frontFill = new THREE.DirectionalLight(0xffe0b2, 0.62);
  frontFill.position.set(4, 5, 12);
  scene.add(frontFill);

  // Reusable exponential atmospheric fog synchronized with time of day (zero per-frame allocations)
  const fog = new THREE.FogExp2(0xbce6ff, 0.0024);
  scene.fog = fog;

  const sunHighCol = new THREE.Color('#FFF6DF');
  const sunMidCol = new THREE.Color('#FFD288');
  const sunLowCol = new THREE.Color('#FF9242');
  const coolTintCol = new THREE.Color('#D6ECFF');
  const warmTintCol = new THREE.Color('#FF9A3C');
  const sunDirVec = new THREE.Vector3();
  const sunColorObj = new THREE.Color();

  const moonCol = new THREE.Color('#A9C6F5');
  const nightSkyHemi = new THREE.Color('#274372');
  const daySkyHemi = new THREE.Color(0xaad9ff);
  const nightGroundHemi = new THREE.Color('#190d0b');
  const dayGroundHemi = new THREE.Color(0xa84319);
  const activeDirVec = new THREE.Vector3();
  const activeColorObj = new THREE.Color();

  let shadowDist = 22;
  let baseShadowBounds = { left: -14, right: 14, top: 15, bottom: -12, near: 1, far: 48, dist: 22 };
  const shadowOverrides = {
    intensity: null,
    radius: null,
    bias: null,
    normalBias: null,
    frustumSize: null,
  };
  let lastShadowPhysics = {
    source: 'sun',
    intensity: 0.92,
    radius: 1.8,
    overcastDiffusion: 0,
    moonLux: 0,
    sunElevNorm: 0.65,
    mapSize: 1024,
    frustumWidth: 28,
    texelSizeCm: 2.7,
  };

  function setShadowBounds({ left = -14, right = 14, top = 15, bottom = -12, near = 1, far = 48, dist = 22 } = {}) {
    baseShadowBounds = { left, right, top, bottom, near, far, dist };
    const half = shadowOverrides.frustumSize !== null ? shadowOverrides.frustumSize * 0.5 : null;
    const l = half !== null ? -half : left;
    const r = half !== null ? half : right;
    const t = half !== null ? half : top;
    const b = half !== null ? -half : bottom;
    sunLight.shadow.camera.left = l;
    sunLight.shadow.camera.right = r;
    sunLight.shadow.camera.top = t;
    sunLight.shadow.camera.bottom = b;
    sunLight.shadow.camera.near = near;
    sunLight.shadow.camera.far = far;
    sunLight.shadow.camera.updateProjectionMatrix();
    // Scale shadow normalBias to shadow-map texel size so huge island cliffs & boulders have zero acne stippling!
    const frustumW = Math.max(Math.abs(r - l), Math.abs(t - b));
    const mapW = sunLight.shadow.mapSize.x || 1024;
    const texelSize = frustumW / mapW;
    sunLight.shadow.bias = shadowOverrides.bias !== null
      ? shadowOverrides.bias
      : (frustumW > 60 ? -0.00055 : -0.00038);
    sunLight.shadow.normalBias = shadowOverrides.normalBias !== null
      ? shadowOverrides.normalBias
      : THREE.MathUtils.clamp(texelSize * 0.95, 0.035, 0.14);
    shadowDist = dist;
  }

  function setShadowOverrides(partial = {}) {
    if ('intensity' in partial) shadowOverrides.intensity = partial.intensity;
    if ('radius' in partial) shadowOverrides.radius = partial.radius;
    if ('bias' in partial) shadowOverrides.bias = partial.bias;
    if ('normalBias' in partial) shadowOverrides.normalBias = partial.normalBias;
    if ('frustumSize' in partial) shadowOverrides.frustumSize = partial.frustumSize;
    setShadowBounds(baseShadowBounds);
  }

  function applySun({ azimuth, elevation, intensity, warmth, exposure, physics, fogColor, fogDensity, overcast = 0 }) {
    const azRad = THREE.MathUtils.degToRad(azimuth);
    const elRad = THREE.MathUtils.degToRad(elevation);
    const cosEl = Math.cos(elRad);
    sunDirVec.set(
      Math.sin(azRad) * cosEl,
      Math.sin(elRad),
      Math.cos(azRad) * cosEl,
    ).normalize();

    const elevNorm = THREE.MathUtils.clamp((elevation - 8) / 80, 0, 1);
    if (elevNorm < 0.45) {
      sunColorObj.copy(sunLowCol).lerp(sunMidCol, elevNorm / 0.45);
    } else {
      sunColorObj.copy(sunMidCol).lerp(sunHighCol, (elevNorm - 0.45) / 0.55);
    }
    const wNorm = warmth / 100;
    if (wNorm > 0) sunColorObj.lerp(warmTintCol, wNorm * 0.6);
    else if (wNorm < 0) sunColorObj.lerp(coolTintCol, -wNorm * 0.6);

    const nightFactor = physics ? physics.nightFactor : 0;
    const moonLux = physics ? physics.moonLuxFactor : 0;
    const moonDir = physics ? physics.moonDir : sunDirVec;
    const moonUp = physics ? THREE.MathUtils.smoothstep(physics.lunarElevation, -2, 8) : 0;

    // Smooth dual-source lighting: Sun by day -> Phase-scaled Moonlight at night!
    activeDirVec.copy(sunDirVec).lerp(moonDir, nightFactor).normalize();
    activeColorObj.copy(sunColorObj).lerp(moonCol, nightFactor);

    const dayInt = (1.95 + elevNorm * 0.85) * intensity;
    const nightInt = (0.18 + moonLux * 1.15 * moonUp) * intensity;

    sunLight.position.copy(activeDirVec).multiplyScalar(shadowDist);
    sunLight.color.copy(activeColorObj);
    sunLight.intensity = THREE.MathUtils.lerp(dayInt, nightInt, nightFactor);

    // Real dual-source shadow physics:
    //   - Clear Sun (0.53° angular disc): crisp warm-contrast shadows (radius ~1.65..2.35, density ~0.88..0.94)
    //   - Overcast / Rain / Snow / Fog: atmospheric scatter widens penumbra & drops direct shadow density
    //   - Moon at night: softer cool silver shadows scaled strictly by phase (moonLuxFactor) & horizon altitude!
    const atmDiff = THREE.MathUtils.clamp(overcast * 0.92 + (fogDensity > 0.001 ? fogDensity * 18 : 0), 0, 1);
    const dayRadius = THREE.MathUtils.lerp(1.65 + (1 - elevNorm) * 0.72, 4.4, atmDiff);
    const dayShadowInt = THREE.MathUtils.lerp(0.84 + elevNorm * 0.10, 0.28, atmDiff);
    const moonActive = moonUp * moonLux;
    const nightRadius = THREE.MathUtils.lerp(4.2, 2.55, moonActive);
    const nightShadowInt = THREE.MathUtils.clamp(moonActive * 0.74 * (1 - atmDiff * 0.72), 0, 0.74);

    const targetRadius = shadowOverrides.radius !== null
      ? shadowOverrides.radius
      : THREE.MathUtils.lerp(dayRadius, nightRadius, nightFactor);
    const targetShadowInt = shadowOverrides.intensity !== null
      ? shadowOverrides.intensity
      : THREE.MathUtils.lerp(dayShadowInt, nightShadowInt, nightFactor);
    sunLight.shadow.radius = targetRadius;
    sunLight.shadow.intensity = targetShadowInt;

    const frustumW = Math.max(
      Math.abs(sunLight.shadow.camera.right - sunLight.shadow.camera.left),
      Math.abs(sunLight.shadow.camera.top - sunLight.shadow.camera.bottom),
    );
    const mapW = sunLight.shadow.mapSize.x || 1024;
    lastShadowPhysics = {
      source: nightFactor > 0.5 ? (moonActive > 0.05 ? 'moon' : 'none') : 'sun',
      intensity: Number(targetShadowInt.toFixed(3)),
      radius: Number(targetRadius.toFixed(2)),
      overcastDiffusion: Number(atmDiff.toFixed(3)),
      moonLux: Number(moonLux.toFixed(3)),
      moonUp: Number(moonUp.toFixed(3)),
      sunElevNorm: Number(elevNorm.toFixed(3)),
      mapSize: mapW,
      frustumWidth: Math.round(frustumW),
      texelSizeCm: Number(((frustumW / mapW) * 100).toFixed(1)),
    };

    rimLight.position.set(-activeDirVec.x * 16, Math.max(4, activeDirVec.y * 10), -activeDirVec.z * 16);
    rimLight.intensity = THREE.MathUtils.lerp(0.72 + intensity * 0.28, 0.22 + moonLux * 0.25, nightFactor);
    rimLight.color.setHex(0xffcf88).lerp(moonCol, nightFactor * 0.85);

    frontFill.intensity = THREE.MathUtils.lerp(0.46 + intensity * 0.20, 0.14 + moonLux * 0.16, nightFactor);
    hemiLight.color.copy(daySkyHemi).lerp(nightSkyHemi, nightFactor);
    hemiLight.groundColor.copy(dayGroundHemi).lerp(nightGroundHemi, nightFactor);
    hemiLight.intensity = THREE.MathUtils.lerp(
      (0.85 + elevNorm * 0.40) * THREE.MathUtils.lerp(0.85, 1.15, (intensity - 0.4) / 1.8),
      0.28 + moonLux * 0.28,
      nightFactor,
    );
    scene.environmentIntensity = scene.environment
      ? THREE.MathUtils.clamp((0.22 + elevNorm * 0.14) * (1 - nightFactor * 0.65), 0.08, 0.42)
      : 0;
    renderer.toneMappingExposure = exposure;

    if (fogColor && Number.isFinite(fogDensity)) {
      if (fogDensity <= 0.00001) {
        fog.density = 0;
        scene.fog = null;
      } else {
        fog.color.copy(fogColor);
        fog.density = fogDensity;
        scene.fog = fog;
      }
    }

    return { sunDirVec, sunColorObj, activeDirVec, activeColorObj, elevNorm, nightFactor };
  }

  return {
    sunLight,
    hemiLight,
    rimLight,
    frontFill,
    fog,
    applySun,
    setShadowBounds,
    setShadowOverrides,
    setEnvironmentEnabled,
    getShadowPhysics: () => ({ ...lastShadowPhysics }),
    dispose() {
      scene.environment = null;
      scene.fog = null;
      envTex?.dispose();
      pmrem?.dispose();
      scene.remove(hemiLight, sunLight, rimLight, frontFill);
    },
  };
}

/**
 * Non-destructively enhances embedded GLB materials (foliage, bark, terrain)
 * while preserving every embedded texture, alphaMask, and EXT_mesh_gpu_instancing buffer.
 */
export function enhanceGLBMaterials(info) {
  const touchedMaterials = [];
  const foliageMaterials = [];
  const seen = new Set();

  // Foliage instanced meshes: preserve PNG textures + instanceColor, enrich vibrancy & warmth
  for (const mesh of info.groups.foliageMeshes) {
    mesh.castShadow = false; // huge win for integrated GPUs; crown casts subtle shadow via trunk/core
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;

    // Subtle lift on linear instance colors without washing out ruby shadow pockets
    boostInstanceColors(mesh, 1.16, 1.14);

    const mat = mesh.material;
    if (mat && !seen.has(mat)) {
      seen.add(mat);
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.side = THREE.DoubleSide;
      mat.alphaTest = mat.alphaTest || 0.4;
      mat.transparent = false;
      mat.roughness = 0.68;
      mat.metalness = 0.0;
      // Gentle warm subsurface bounce keeps shadowed sides lively under any orbit angle
      mat.emissive = new THREE.Color('#2a0b03');
      mat.emissiveIntensity = 0.24;
      mat.envMapIntensity = 0.55;
      mat.needsUpdate = true;
      touchedMaterials.push(mat);
      foliageMaterials.push(mat);
    }
  }

  // Trunk & branches: preserve embedded bark texture & bump map, refine warm sunlit depth
  for (const mesh of info.groups.trunkMeshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mat = mesh.material;
    if (mat && !seen.has(mat)) {
      seen.add(mat);
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.color = new THREE.Color('#e2c09e');
      mat.roughness = 0.86;
      mat.metalness = 0.0;
      mat.emissive = new THREE.Color('#1c1009');
      mat.emissiveIntensity = 0.24;
      if (mat.bumpMap) mat.bumpScale = 0.06;
      mat.envMapIntensity = 0.48;
      mat.needsUpdate = true;
      touchedMaterials.push(mat);
    }
  }

  // Hillside terrain: preserve embedded ground texture, enable shadow reception
  for (const mesh of info.groups.terrainMeshes) {
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    const mat = mesh.material;
    if (mat && !seen.has(mat)) {
      seen.add(mat);
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.roughness = 0.92;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.32;
      mat.needsUpdate = true;
      touchedMaterials.push(mat);
    }
  }

  return {
    materials: touchedMaterials,
    foliageMaterials,
    updateFoliageWarmth(elevNorm) {
      const emInt = 0.24 + (1 - elevNorm) * 0.20;
      for (const m of foliageMaterials) {
        m.emissiveIntensity = emInt;
      }
    },
  };
}
