// src/foundation/leafParticleSystem.js
// Reusable pooled InstancedMesh falling autumn maple leaf particle system.
// - Strictly bounded pool (maxPool instances, zero per-leaf Three.js objects or GC churn)
// - Deterministic PRNG initial states, individual fall speeds, drag, tumble & size
// - Real physical gravity (9.80665 m/s²) + aerodynamic drag + WindController coupling
// - Efficient terrain collision (getTerrainHeight) with brief landing rest & recycling
// - Day/Night backlit shader visible against both bright skies and dark midnight scenes
import * as THREE from 'three';
import { getMapleLeafTexture, createCurledLeafGeometry } from '../elements/05_mapleLeafCards.js';
import { getTerrainHeight } from '../elements/12_hillTerrain.js';
import { ASTRONOMY } from './worldPhysics.js';

export const LEAF_PRESETS = Object.freeze({
  gentle: Object.freeze({
    id: 'gentle',
    label: 'Gentle Fall',
    shortLabel: 'Gentle',
    density: 70,
    fallSpeed: 0.72,
    spawnRate: 0.65,
    leafSize: 0.92,
    windInfluence: 0.55,
  }),
  breeze: Object.freeze({
    id: 'breeze',
    label: 'Autumn Breeze',
    shortLabel: 'Breeze',
    density: 150,
    fallSpeed: 1.0,
    spawnRate: 1.0,
    leafSize: 1.0,
    windInfluence: 1.0,
  }),
  heavy: Object.freeze({
    id: 'heavy',
    label: 'Heavy Fall',
    shortLabel: 'Heavy',
    density: 280,
    fallSpeed: 1.25,
    spawnRate: 1.65,
    leafSize: 1.08,
    windInfluence: 1.1,
  }),
  windstorm: Object.freeze({
    id: 'windstorm',
    label: 'Windstorm',
    shortLabel: 'Storm',
    density: 360,
    fallSpeed: 1.55,
    spawnRate: 2.35,
    leafSize: 1.02,
    windInfluence: 1.85,
  }),
});

const LEAF_PALETTE = [
  0xf23412, 0xff5a18, 0xd81f14, 0xff921c,
  0xe63c12, 0xf7b228, 0xb81a14, 0xff7020,
];

function createSeededRandom(seedInit = 20261231) {
  let s = seedInit >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createFallingLeafMaterial(map) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    toneMapped: false,
    uniforms: {
      uMap: { value: map },
      uSunDir: { value: new THREE.Vector3(-0.69, 0.56, 0.46).normalize() },
      uNightFactor: { value: 0.0 },
      uMoonLux: { value: 0.85 },
      uSeasonBlend: { value: 0.0 },
      uSeasonTint: { value: new THREE.Color('#6BB83C') },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        vNormal = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      uniform float uMoonLux;
      uniform float uSeasonBlend;
      uniform vec3 uSeasonTint;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.40) discard;
        vec3 n = normalize(vNormal);
        float ndl = 0.72 + 0.38 * abs(dot(n, normalize(uSunDir)));
        float glow = 1.0 - smoothstep(0.10, 0.65, length(vUv - vec2(0.5, 0.52)));
        vec3 dayCol = tex.rgb * mix(vColor * 0.85, mix(vColor, vec3(1.0, 0.82, 0.28), 0.32), glow) * ndl;
        if (uSeasonBlend > 0.005) {
          vec3 sLeaf = tex.rgb * uSeasonTint * (0.76 + 0.32 * glow) * ndl;
          dayCol = mix(dayCol, sLeaf, uSeasonBlend);
        }
        vec3 outCol = dayCol;
        if (uNightFactor > 0.005) {
          // Preserve exact seasonal leaf hue under moonlight (green stays emerald, pink stays rose, autumn stays crimson!)
          vec3 moonBase = dayCol * vec3(0.36, 0.42, 0.48) * (0.40 + 0.68 * uMoonLux);
          vec3 rimTint = mix(dayCol, vec3(0.55, 0.68, 0.88), 0.30);
          moonBase += rimTint * (glow * 0.14 + abs(dot(n, normalize(uSunDir))) * 0.10) * uMoonLux;
          outCol = mix(dayCol, moonBase, uNightFactor);
        }
        gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createLeafParticleSystem({
  maxPool = 400,
  canopyCenter = [0.2, 3.65, -0.5],
  canopyRadii = [3.4, 1.45, 2.35],
  initialPreset = 'breeze',
} = {}) {
  const geo = createCurledLeafGeometry(0.24);
  const mat = createFallingLeafMaterial(getMapleLeafTexture());
  const mesh = new THREE.InstancedMesh(geo, mat, maxPool);
  mesh.name = 'LeafParticleSystem';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: mat.uniforms?.uMap?.value || getMapleLeafTexture(),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });

  const presetDef = LEAF_PRESETS[initialPreset] || LEAF_PRESETS.breeze;
  const state = {
    enabled: true,
    preset: presetDef.id,
    density: presetDef.density,
    fallSpeed: presetDef.fallSpeed,
    spawnRate: presetDef.spawnRate,
    leafSize: presetDef.leafSize,
    windInfluence: presetDef.windInfluence,
    qualityScale: 1.0, // Low = 0.4, Default/Med = 1.0, High = 1.12
  };

  let rand = createSeededRandom(20261231);
  let simTime = 0;
  let spawnAccum = 0;
  let landedCount = 0;
  let totalRecycles = 0;

  const dummy = new THREE.Object3D();
  const colTmp = new THREE.Color();
  const normalTmp = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  // Pre-allocated flat particle pool (zero runtime allocations!)
  const pool = new Array(maxPool);

  function spawnParticle(p, scatterAirborne = false) {
    // Uniform-ish point inside upper canopy ellipsoid
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const rr = 0.42 + rand() * 0.62;
    p.x = canopyCenter[0] + Math.sin(phi) * Math.cos(theta) * canopyRadii[0] * rr;
    p.y = canopyCenter[1] + Math.cos(phi) * canopyRadii[1] * rr;
    p.z = canopyCenter[2] + Math.sin(phi) * Math.sin(theta) * canopyRadii[2] * rr;

    if (scatterAirborne) {
      const gY = getTerrainHeight(p.x, p.z);
      p.y = gY + 0.35 + rand() * Math.max(0.5, p.y - gY);
    }

    p.vx = (rand() - 0.5) * 0.28;
    p.vy = -(0.2 + rand() * 0.55);
    p.vz = (rand() - 0.5) * 0.28;
    p.drag = 1.15 + rand() * 0.85; // aerodynamic resistance
    p.terminalMul = 0.72 + rand() * 0.58;
    p.phase = rand() * Math.PI * 2;
    p.freq = 1.3 + rand() * 1.65;
    p.rx = rand() * Math.PI * 2;
    p.ry = rand() * Math.PI * 2;
    p.rz = rand() * Math.PI * 2;
    p.spinX = (rand() - 0.5) * 3.1;
    p.spinY = (rand() - 0.5) * 2.4;
    p.spinZ = (rand() - 0.5) * 2.2;
    p.scale = 0.62 + rand() * 0.68;
    p.landed = false;
    p.landTimer = 0;
    p.dwellTime = 0.9 + rand() * 1.6;
    p.active = true;
  }

  function initPool() {
    rand = createSeededRandom(20261231);
    landedCount = 0;
    totalRecycles = 0;
    spawnAccum = 0;
    simTime = 0;

    const targetActive = getEffectiveMaxCount();
    for (let i = 0; i < maxPool; i++) {
      const p = {
        active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0,
        drag: 1.4, terminalMul: 1.0, phase: 0, freq: 1.5,
        rx: 0, ry: 0, rz: 0, spinX: 0, spinY: 0, spinZ: 0,
        scale: 1, landed: false, landTimer: 0, dwellTime: 1.2,
      };
      if (i < targetActive) {
        spawnParticle(p, true);
      }
      pool[i] = p;
      colTmp.setHex(LEAF_PALETTE[i % LEAF_PALETTE.length]);
      mesh.setColorAt(i, colTmp);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    syncMatrices();
  }

  function getEffectiveMaxCount() {
    if (!state.enabled) return 0;
    return Math.min(maxPool, Math.max(0, Math.round(state.density * state.qualityScale)));
  }

  function syncMatrices() {
    let drawn = 0;
    const targetActive = getEffectiveMaxCount();
    for (let i = 0; i < maxPool; i++) {
      const p = pool[i];
      if (!p.active || drawn >= targetActive) {
        continue;
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, p.rz);
      let s = p.scale * state.leafSize;
      if (p.landed) {
        // Gentle shrink-out at end of ground dwell before recycling
        const fadeOut = 1.0 - THREE.MathUtils.smoothstep(p.landTimer, p.dwellTime * 0.55, p.dwellTime);
        s *= fadeOut;
      }
      dummy.scale.setScalar(Math.max(0.0001, s));
      dummy.updateMatrix();
      mesh.setMatrixAt(drawn, dummy.matrix);
      drawn++;
    }
    mesh.count = drawn;
    mesh.instanceMatrix.needsUpdate = true;
  }

  const listeners = new Set();
  function emit() {
    const st = getState();
    listeners.forEach((fn) => fn(st));
    return st;
  }

  function update(dt = 0.016, windState = null) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (!state.enabled) {
      if (mesh.count !== 0) {
        mesh.count = 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
      return;
    }

    simTime += safeDt;
    const targetActive = getEffectiveMaxCount();

    const windOn = windState ? windState.enabled : true;
    const windStr = windOn ? (windState?.effectiveStrength ?? windState?.intensity ?? 0.58) : 0;
    const windDirDeg = windState?.direction ?? 18;
    const windTurb = windOn ? (windState?.turbulence ?? 0.38) : 0;
    const rad = THREE.MathUtils.degToRad(windDirDeg);
    const wx = Math.cos(rad) * windStr * state.windInfluence;
    const wz = Math.sin(rad) * windStr * state.windInfluence;

    // Gradual spawn budget based on spawnRate
    let activeNow = 0;
    for (let i = 0; i < maxPool; i++) if (pool[i].active) activeNow++;
    if (activeNow > targetActive) {
      for (let i = maxPool - 1; i >= 0 && activeNow > targetActive; i--) {
        if (pool[i].active) {
          pool[i].active = false;
          activeNow--;
        }
      }
    } else if (activeNow < targetActive) {
      spawnAccum += safeDt * 18 * state.spawnRate;
      const toSpawn = Math.min(Math.floor(spawnAccum), targetActive - activeNow);
      if (toSpawn > 0) {
        spawnAccum -= toSpawn;
        let spawned = 0;
        for (let i = 0; i < maxPool && spawned < toSpawn; i++) {
          if (!pool[i].active) {
            spawnParticle(pool[i], false);
            spawned++;
          }
        }
      }
    }

    // Physical gravity scaled cleanly for light maple leaf buoyancy
    const gLeaf = ASTRONOMY.GRAVITY_MPS2 * 0.14 * state.fallSpeed;
    landedCount = 0;

    for (let i = 0; i < maxPool; i++) {
      const p = pool[i];
      if (!p.active) continue;

      if (p.landed) {
        landedCount++;
        p.landTimer += safeDt;
        // Strong wind gusts can kick resting leaves slightly forward before recycling
        if (windStr > 1.0 && state.windInfluence > 0.4) {
          p.x += wx * 0.18 * safeDt;
          p.z += wz * 0.18 * safeDt;
          p.y = getTerrainHeight(p.x, p.z) + 0.035;
        }
        if (p.landTimer >= p.dwellTime) {
          spawnParticle(p, false);
          totalRecycles++;
        }
        continue;
      }

      // Sinusoidal side-slip + turbulent swirl flutter
      const flutter = Math.sin(simTime * p.freq + p.phase);
      const swirl = Math.cos(simTime * p.freq * 0.78 + p.phase * 1.4);
      const turbX = swirl * (0.28 + windTurb * 0.68) * (0.35 + windStr * 0.65);
      const turbZ = flutter * (0.22 + windTurb * 0.56) * (0.35 + windStr * 0.65);
      const updraft = windStr > 0.6
        ? Math.sin(simTime * 1.8 + p.phase * 2.1) * 0.22 * windStr * state.windInfluence
        : 0;

      // Velocity integration with linear aerodynamic drag
      const targetVx = wx * 1.95 + turbX;
      const targetVz = wz * 1.95 + turbZ;
      const kDrag = Math.min(1, safeDt * p.drag * 1.65);
      p.vx += (targetVx - p.vx) * kDrag;
      p.vz += (targetVz - p.vz) * kDrag;
      p.vy += (-gLeaf * p.terminalMul + updraft - p.vy * p.drag * 0.72) * safeDt;

      // Clamp fall speed so leaves glide like paper, never lead weights
      const maxFall = 1.65 * state.fallSpeed * p.terminalMul;
      if (p.vy < -maxFall) p.vy = -maxFall;
      if (p.vy > 1.2) p.vy = 1.2;

      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.z += p.vz * safeDt;

      // Natural tumbling rotation responsive to airspeed
      const airMul = 0.6 + Math.min(2.2, Math.hypot(p.vx, p.vz) * 0.55);
      p.rx += (p.spinX * airMul + flutter * 1.4) * safeDt;
      p.ry += (p.spinY * airMul) * safeDt;
      p.rz += (p.spinZ * airMul + swirl * 1.2) * safeDt;

      // Efficient terrain collision check
      const groundY = getTerrainHeight(p.x, p.z) + 0.032;
      if (p.y <= groundY) {
        p.y = groundY;
        p.landed = true;
        p.landTimer = 0;
        p.vx = p.vy = p.vz = 0;
        // Align resting leaf gently with terrain slope normal
        const eps = 0.14;
        const hx = getTerrainHeight(p.x + eps, p.z) - groundY;
        const hz = getTerrainHeight(p.x, p.z + eps) - groundY;
        normalTmp.set(-hx, eps, -hz).normalize();
        dummy.quaternion.setFromUnitVectors(upVec, normalTmp);
        dummy.rotateY(p.ry);
        p.rx = dummy.rotation.x;
        p.rz = dummy.rotation.z;
        landedCount++;
        continue;
      }

      // Recycle leaves drifting far out of bounds
      if (Math.hypot(p.x, p.z) > 16.5 || p.y < -6) {
        spawnParticle(p, false);
        totalRecycles++;
      }
    }

    syncMatrices();
  }

  function applyPreset(id) {
    const p = LEAF_PRESETS[id];
    if (!p) return getState();
    state.preset = p.id;
    state.enabled = true;
    state.density = p.density;
    state.fallSpeed = p.fallSpeed;
    state.spawnRate = p.spawnRate;
    state.leafSize = p.leafSize;
    state.windInfluence = p.windInfluence;
    return emit();
  }

  function setParams(partial = {}) {
    if (Object.prototype.hasOwnProperty.call(partial, 'enabled')) state.enabled = Boolean(partial.enabled);
    if (partial.density !== undefined) {
      state.density = THREE.MathUtils.clamp(Math.round(Number(partial.density)), 10, maxPool);
      state.preset = 'custom';
    }
    if (partial.fallSpeed !== undefined) {
      state.fallSpeed = THREE.MathUtils.clamp(Number(partial.fallSpeed), 0.35, 2.5);
      state.preset = 'custom';
    }
    if (partial.spawnRate !== undefined) {
      state.spawnRate = THREE.MathUtils.clamp(Number(partial.spawnRate), 0.2, 2.8);
      state.preset = 'custom';
    }
    if (partial.leafSize !== undefined) {
      state.leafSize = THREE.MathUtils.clamp(Number(partial.leafSize), 0.5, 1.8);
      state.preset = 'custom';
    }
    if (partial.windInfluence !== undefined) {
      state.windInfluence = THREE.MathUtils.clamp(Number(partial.windInfluence), 0, 2.2);
      state.preset = 'custom';
    }
    if (partial.qualityScale !== undefined) {
      state.qualityScale = THREE.MathUtils.clamp(Number(partial.qualityScale), 0.25, 1.25);
    }
    return emit();
  }

  function setLighting(sunDir, nightFactor = 0, moonLux = 0.85) {
    mat.uniforms.uSunDir.value.copy(sunDir).normalize();
    mat.uniforms.uNightFactor.value = nightFactor;
    mat.uniforms.uMoonLux.value = moonLux;
  }

  function setSeasonTint(blend = 0, colorHex = '#6BB83C') {
    mat.uniforms.uSeasonBlend.value = blend;
    mat.uniforms.uSeasonTint.value.set(colorHex);
  }

  function getState() {
    let activeCount = 0;
    for (let i = 0; i < maxPool; i++) if (pool[i].active) activeCount++;
    return {
      ...state,
      label: !state.enabled ? 'Off' : (LEAF_PRESETS[state.preset]?.shortLabel || 'Custom'),
      maxPool,
      activeCount,
      drawnCount: mesh.count,
      effectiveMaxCount: getEffectiveMaxCount(),
      landedCount,
      totalRecycles,
    };
  }

  function getSamplePositions(count = 8) {
    const out = [];
    for (let i = 0; i < maxPool && out.length < count; i++) {
      const p = pool[i];
      if (p.active) out.push({ x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)), z: Number(p.z.toFixed(3)), landed: p.landed });
    }
    return out;
  }

  initPool();

  return {
    mesh,
    update,
    applyPreset,
    setParams,
    setLighting,
    setSeasonTint,
    reset: () => {
      initPool();
      return emit();
    },
    getState,
    getSamplePositions,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      listeners.clear();
    },
  };
}
