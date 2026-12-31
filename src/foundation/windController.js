// src/foundation/windController.js
// Reusable organic wind simulation controller (GPU shader-first, zero per-frame leaf matrix loops).
// Drives both Classic procedural shaders and loaded GLB MeshStandardMaterials while preserving
// embedded textures, lighting, shadows, and EXT_mesh_gpu_instancing.
import * as THREE from 'three';

export const WIND_PRESETS = Object.freeze({
  calm: Object.freeze({
    id: 'calm',
    label: 'Calm',
    intensity: 0.22,
    speed: 0.65,
    turbulence: 0.18,
  }),
  breeze: Object.freeze({
    id: 'breeze',
    label: 'Breeze',
    intensity: 0.58,
    speed: 1.0,
    turbulence: 0.38,
  }),
  moderate: Object.freeze({
    id: 'moderate',
    label: 'Moderate',
    intensity: 1.05,
    speed: 1.48,
    turbulence: 0.66,
  }),
  strong: Object.freeze({
    id: 'strong',
    label: 'Strong',
    intensity: 1.65,
    speed: 2.1,
    turbulence: 0.96,
  }),
});

// Shared GLSL snippet: smooth sinusoidal + multi-frequency noise-like displacement
// Trunk & roots (y <= 0.72, low radial offset) stay rock-solid stable; outer limbs sway progressively.
export const GLSL_BRANCH_WIND_FN = /* glsl */ `
uniform float uWindTime;
uniform vec2 uWindDir;
uniform float uWindStrength;
uniform float uWindTurbulence;
uniform float uWindLowQuality;

float _windNoise(vec2 p) {
  return sin(p.x * 1.13 + sin(p.y * 0.79)) * 0.5
       + cos(p.y * 1.41 - sin(p.x * 0.87)) * 0.5;
}

vec3 computeBranchWindOffset(vec3 localPos) {
  if (uWindStrength <= 0.0005) return vec3(0.0);
  // Stable roots & lower trunk: zero bend below y=0.75 near centerline
  float hMask = smoothstep(0.75, 2.95, localPos.y);
  float rDist = length(localPos.xz);
  float rMask = smoothstep(0.32, 2.55, rDist);
  float weight = clamp(hMask * 0.62 + rMask * 0.78 * smoothstep(0.45, 1.35, localPos.y), 0.0, 1.0);
  weight *= weight * (1.25 - 0.25 * weight); // soft exponential flex toward tips

  float phase = dot(localPos.xz, uWindDir) * 0.42 + localPos.y * 0.35;
  float gust = sin(uWindTime * 0.85 - phase) * 0.62 + 0.38;
  float sway = sin(uWindTime * 1.38 + localPos.x * 0.55 - localPos.z * 0.35);
  float turb = (uWindLowQuality > 0.5)
    ? 0.0
    : _windNoise(vec2(uWindTime * 1.9 + localPos.x * 0.8, localPos.y * 0.9 - uWindTime * 1.1)) * uWindTurbulence * 0.42;

  float amp = (gust * 0.065 + sway * 0.045 + turb * 0.055) * uWindStrength * weight;
  vec2 perp = vec2(-uWindDir.y, uWindDir.x);
  float crossAmp = cos(uWindTime * 1.12 + localPos.z * 0.65 + localPos.y * 0.45) * 0.022 * uWindStrength * weight * (0.4 + 0.6 * uWindTurbulence);
  float lift = sin(uWindTime * 1.65 + phase * 1.3) * 0.015 * uWindStrength * weight * rMask;
  return vec3(uWindDir.x * amp + perp.x * crossAmp, lift, uWindDir.y * amp + perp.y * crossAmp);
}
`;

export function createWindController(initial = {}) {
  let enabled = initial.enabled !== undefined ? Boolean(initial.enabled) : true;
  let activePreset = initial.preset || 'breeze';
  const presetDef = WIND_PRESETS[activePreset] || WIND_PRESETS.breeze;

  const target = {
    intensity: initial.intensity ?? presetDef.intensity,
    speed: initial.speed ?? presetDef.speed,
    turbulence: initial.turbulence ?? presetDef.turbulence,
    direction: initial.direction ?? 18, // gentle left -> right autumn breeze
    enabledValue: enabled ? 1.0 : 0.0,
  };
  const current = { ...target };

  let autoRotate = Boolean(initial.autoRotate);
  let lowQuality = Boolean(initial.lowQuality);
  let simTime = 0;

  const dirVec = new THREE.Vector2(
    Math.cos(THREE.MathUtils.degToRad(current.direction)),
    Math.sin(THREE.MathUtils.degToRad(current.direction)),
  );

  // Shared uniform objects updated in-place once per frame (zero GC!)
  const sharedUniforms = {
    uWindTime: { value: 0 },
    uWindDir: { value: dirVec },
    uWindStrength: { value: current.intensity * current.enabledValue },
    uWindTurbulence: { value: current.turbulence },
    uWindLowQuality: { value: lowQuality ? 1.0 : 0.0 },
  };

  const listeners = new Set();

  function syncDir() {
    const rad = THREE.MathUtils.degToRad(current.direction);
    dirVec.set(Math.cos(rad), Math.sin(rad));
    sharedUniforms.uWindDir.value.copy(dirVec);
  }

  let weatherBoost = 0; // non-destructive WeatherController wind boost (Windstorm/Fog)
  let currentThermal = 1.0;

  // Per-element wind weights & toggles (Tree, Grass, Leaves, Clouds, Water)
  const elements = {
    tree:   { enabled: true, weight: 1.0 },
    grass:  { enabled: true, weight: 1.0 },
    leaves: { enabled: true, weight: 1.0 },
    clouds: { enabled: true, weight: 1.0 },
    water:  { enabled: true, weight: 1.0 },
  };
  const elFactor = (k) => (elements[k]?.enabled ? elements[k].weight : 0.0);

  function syncUniformValues() {
    sharedUniforms.uWindTime.value = simTime;
    sharedUniforms.uWindStrength.value = Math.max(0, (current.intensity + weatherBoost) * currentThermal) * current.enabledValue * elFactor('tree');
    sharedUniforms.uWindTurbulence.value = Math.min(1.5, current.turbulence + Math.max(0, weatherBoost) * 0.42);
    sharedUniforms.uWindLowQuality.value = lowQuality ? 1.0 : 0.0;
    syncDir();
  }

  function emit() {
    const st = getState();
    listeners.forEach((fn) => fn(st));
  }

  function applyPreset(id, { instant = false } = {}) {
    const p = WIND_PRESETS[id];
    if (!p) return getState();
    activePreset = p.id;
    target.intensity = p.intensity;
    target.speed = p.speed;
    target.turbulence = p.turbulence;
    if (!enabled) {
      enabled = true;
      target.enabledValue = 1.0;
    }
    if (instant) {
      current.intensity = target.intensity;
      current.speed = target.speed;
      current.turbulence = target.turbulence;
      current.enabledValue = target.enabledValue;
      syncUniformValues();
    }
    emit();
    return getState();
  }

  function setParams(partial = {}, { instant = false } = {}) {
    if (Object.prototype.hasOwnProperty.call(partial, 'enabled')) {
      enabled = Boolean(partial.enabled);
      target.enabledValue = enabled ? 1.0 : 0.0;
      if (instant) current.enabledValue = target.enabledValue;
    }
    if (partial.intensity !== undefined) {
      target.intensity = THREE.MathUtils.clamp(Number(partial.intensity), 0, 2.0);
      if (instant) current.intensity = target.intensity;
      activePreset = 'custom';
    }
    if (partial.speed !== undefined) {
      target.speed = THREE.MathUtils.clamp(Number(partial.speed), 0.2, 3.0);
      if (instant) current.speed = target.speed;
      activePreset = 'custom';
    }
    if (partial.turbulence !== undefined) {
      target.turbulence = THREE.MathUtils.clamp(Number(partial.turbulence), 0, 1.5);
      if (instant) current.turbulence = target.turbulence;
      activePreset = 'custom';
    }
    if (partial.direction !== undefined) {
      const wrapped = ((Number(partial.direction) + 540) % 360) - 180;
      target.direction = wrapped;
      if (instant) current.direction = wrapped;
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'autoRotate')) {
      autoRotate = Boolean(partial.autoRotate);
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'lowQuality')) {
      lowQuality = Boolean(partial.lowQuality);
    }
    syncUniformValues();
    emit();
    return getState();
  }

  function update(dt = 0.016) {
    const safeDt = Math.min(Math.max(dt, 0), 0.06);
    const blend = 1.0 - Math.exp(-safeDt * 4.2); // smooth organic preset & enable transitions

    current.intensity += (target.intensity - current.intensity) * blend;
    current.speed += (target.speed - current.speed) * blend;
    current.turbulence += (target.turbulence - current.turbulence) * blend;
    current.enabledValue += (target.enabledValue - current.enabledValue) * Math.min(1, blend * 1.5);

    if (autoRotate && enabled) {
      target.direction = ((target.direction + safeDt * 24 + 540) % 360) - 180;
    }
    // Shortest-angle direction interpolation
    let diff = ((target.direction - current.direction + 540) % 360) - 180;
    current.direction = ((current.direction + diff * blend + 540) % 360) - 180;

    if (enabled || current.enabledValue > 0.002) {
      simTime += safeDt * current.speed;
    }
    syncUniformValues();
    return getState();
  }

  function setTimeImmediate(tSec) {
    simTime = tSec;
    current.intensity = target.intensity;
    current.speed = target.speed;
    current.turbulence = target.turbulence;
    current.direction = target.direction;
    current.enabledValue = target.enabledValue;
    syncUniformValues();
  }

  /**
   * Non-destructively injects GPU wind sway into GLB Trunk & Twig MeshStandardMaterials.
   * Exact same spatial weight function keeps twigs anchored tightly to swaying parent limbs!
   */
  function patchGLBBranchMaterial(material) {
    if (!material || material.userData._windPatchedBranch) return;
    material.userData._windPatchedBranch = true;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, sharedUniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${GLSL_BRANCH_WIND_FN}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed += computeBranchWindOffset(transformed);`,
        );
    };
    material.customProgramCacheKey = () => 'autumn-glb-branch-wind-v1';
    material.needsUpdate = true;
  }

  /**
   * Non-destructively injects GPU per-group + per-leaf wind sway & flutter into GLB
   * EXT_mesh_gpu_instancing foliage MeshStandardMaterials (preserves PNG maps & instanceColor!).
   */
  function patchGLBFoliageMaterial(material, groupIndex = 0) {
    if (!material || material.userData._windPatchedFoliage) return;
    material.userData._windPatchedFoliage = true;
    const groupPhase = groupIndex * 1.37;
    const groupAmp = 0.86 + (groupIndex % 3) * 0.14;

    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, sharedUniforms);
      shader.uniforms.uWindGroupPhase = { value: groupPhase };
      shader.uniforms.uWindGroupAmp = { value: groupAmp };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           ${GLSL_BRANCH_WIND_FN}
           uniform float uWindGroupPhase;
           uniform float uWindGroupAmp;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vec3 _instPos = instanceMatrix[3].xyz;
             // Follow parent branch sway underneath so leaves stay locked to limbs!
             vec3 _bOff = computeBranchWindOffset(_instPos);
             // Per-group + per-instance phase breaks up synchronized oscillation
             float _p = _instPos.x * 1.21 + _instPos.z * 0.93 + _instPos.y * 0.67 + uWindGroupPhase;
             float _gust = sin(uWindTime * 1.18 - dot(_instPos.xz, uWindDir) * 0.52 + uWindGroupPhase * 0.35) * 0.5 + 0.5;
             float _turb = (uWindLowQuality > 0.5)
               ? 0.0
               : _windNoise(vec2(uWindTime * 2.4 + _p, _instPos.y * 1.3)) * uWindTurbulence;
             float _tip = smoothstep(0.0, 1.0, uv.y);
             float _flutter = sin(uWindTime * 4.3 + _p * 2.9) * (0.045 + 0.065 * _gust + 0.035 * abs(_turb)) * uWindStrength * uWindGroupAmp;
             transformed.x += _flutter * _tip * uWindDir.x + _turb * 0.022 * uWindStrength * _tip;
             transformed.z += _flutter * _tip * uWindDir.y + cos(uWindTime * 3.7 + _p * 2.3) * 0.04 * uWindStrength * _tip;
             transformed.y += sin(uWindTime * 3.0 + _p * 2.0) * 0.02 * uWindStrength * _tip;
             // Apply branch sway in instance local frame? Wait: add in project_vertex via world/object delta!
           #endif`,
        )
        .replace(
          '#include <project_vertex>',
          `vec4 mvPosition = vec4(transformed, 1.0);
           #ifdef USE_INSTANCING
             vec4 _wpWind = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
             _wpWind.xyz += _bOff;
             float _clumpDrift = (_gust * 0.055 + sin(uWindTime * 1.45 + _p * 0.38) * 0.038 + _turb * 0.025) * uWindStrength * uWindGroupAmp;
             _wpWind.x += uWindDir.x * _clumpDrift;
             _wpWind.z += uWindDir.y * _clumpDrift;
             _wpWind.y += sin(uWindTime * 1.2 + _p * 0.5) * 0.018 * uWindStrength;
             mvPosition = viewMatrix * _wpWind;
           #else
             mvPosition = modelViewMatrix * mvPosition;
           #endif
           gl_Position = projectionMatrix * mvPosition;`,
        );
    };
    material.customProgramCacheKey = () => `autumn-glb-foliage-wind-v1-g${groupIndex}`;
    material.needsUpdate = true;
  }

  function getState() {
    return {
      enabled,
      preset: activePreset,
      label: !enabled ? 'Off' : (WIND_PRESETS[activePreset]?.label || 'Custom'),
      intensity: Number(target.intensity.toFixed(2)),
      speed: Number(target.speed.toFixed(2)),
      turbulence: Number(target.turbulence.toFixed(2)),
      direction: Math.round(target.direction),
      rawStrength: Number((Math.max(0, (current.intensity + weatherBoost) * currentThermal) * current.enabledValue).toFixed(3)),
      effectiveStrength: Number(sharedUniforms.uWindStrength.value.toFixed(3)),
      elements: {
        tree: { ...elements.tree },
        grass: { ...elements.grass },
        leaves: { ...elements.leaves },
        clouds: { ...elements.clouds },
        water: { ...elements.water },
      },
      autoRotate,
      lowQuality,
      simTime: Number(simTime.toFixed(3)),
    };
  }

  function setWeatherBoost(boost = 0, thermal = 1.0) {
    weatherBoost = THREE.MathUtils.clamp(Number(boost) || 0, -0.5, 1.35);
    currentThermal = THREE.MathUtils.clamp(Number(thermal) || 1.0, 0.5, 1.5);
    syncUniformValues();
  }

  function setElement(key, partial = {}) {
    if (!elements[key]) return getState();
    if (Object.prototype.hasOwnProperty.call(partial, 'enabled')) {
      elements[key].enabled = Boolean(partial.enabled);
    }
    if (partial.weight !== undefined) {
      elements[key].weight = THREE.MathUtils.clamp(Number(partial.weight), 0, 2.0);
    }
    syncUniformValues();
    emit();
    return getState();
  }

  return {
    sharedUniforms,
    applyPreset,
    setParams,
    setElement,
    setWeatherBoost,
    update,
    setTimeImmediate,
    patchGLBBranchMaterial,
    patchGLBFoliageMaterial,
    getState,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      listeners.clear();
    },
  };
}
