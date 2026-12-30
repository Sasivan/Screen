// 16. GPU-Friendly Instanced Weather & Blossom Particle System (Phase 2D)
// Single pooled InstancedMesh per effect (Rain streaks, Snowflakes, Spring Blossoms):
//  - Zero per-frame CPU loops across hundreds of particles (all wrapped on GPU!)
//  - Coupled to single WindController vector (uWindDir, uWindStrength) & 9.80665 m/s² gravity
//  - Illuminated by active Day/Night lighting (uSunDir, uNightFactor, uMoonLux)
//  - Bounded pools auto-scaled by graphics quality (40% on Low!)
import * as THREE from 'three';

function createSeededRand(seedInit) {
  let s = seedInit >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSnowflakeTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(240,248,255,0.88)');
  g.addColorStop(1, 'rgba(220,238,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlossomPetalTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.translate(32, 34);
  ctx.fillStyle = '#FFE4EC';
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.bezierCurveTo(-18, 12, -20, -14, -6, -24);
  ctx.lineTo(0, -16);
  ctx.lineTo(6, -24);
  ctx.bezierCurveTo(20, -14, 18, 12, 0, 20);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWeatherParticles({ maxRain = 900, maxSnow = 620, maxBlossoms = 140 } = {}) {
  const group = new THREE.Group();
  group.name = '16_WeatherParticles';
  const rand = createSeededRand(202602);

  // --- 1) RAIN STREAKS (GPU wrapped streaks tilted strictly along WindController vector) ---
  const rainGeo = new THREE.PlaneGeometry(0.022, 0.72);
  const rainSeeds = new Float32Array(maxRain * 4);
  for (let i = 0; i < maxRain; i++) {
    rainSeeds[i * 4] = (rand() - 0.5) * 28.0;
    rainSeeds[i * 4 + 1] = rand() * 16.0;
    rainSeeds[i * 4 + 2] = (rand() - 0.5) * 22.0;
    rainSeeds[i * 4 + 3] = 0.72 + rand() * 0.65; // speed multiplier
  }
  rainGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(rainSeeds, 4));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWindDir: { value: new THREE.Vector2(0.95, 0.31) },
      uWindStrength: { value: 0.58 },
      uNightFactor: { value: 0 },
      uMoonLux: { value: 0.85 },
    },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uWindStrength;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float speed = 15.5 * aSeed.w;
        float y = mod(aSeed.y - uTime * speed, 16.0) - 2.0;
        float drift = uTime * (1.8 + uWindStrength * 5.2) * aSeed.w;
        float x = mod(aSeed.x + uWindDir.x * drift + 14.0, 28.0) - 14.0;
        float z = mod(aSeed.z + uWindDir.y * drift + 11.0, 22.0) - 11.0;

        vec3 p = position;
        // Tilt streak naturally with wind velocity
        float slant = uWindStrength * 0.34;
        p.x += p.y * uWindDir.x * slant;
        p.z += p.y * uWindDir.y * slant;

        vec3 worldCenter = vec3(x, y, z);
        vec3 toCam = normalize(vec3(cameraPosition.x - x, 0.0, cameraPosition.z - z));
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        vec3 wp = worldCenter + right * p.x + vec3(uWindDir.x * slant, 1.0, uWindDir.y * slant) * p.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform float uNightFactor;
      uniform float uMoonLux;
      varying vec2 vUv;
      void main() {
        float edge = sin(vUv.x * 3.14159);
        float tip = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float alpha = edge * tip * uOpacity * 0.58;
        if (alpha < 0.01) discard;
        vec3 dayCol = vec3(0.84, 0.93, 1.0);
        vec3 nightCol = vec3(0.32, 0.45, 0.72) * (0.35 + 0.65 * uMoonLux);
        gl_FragColor = vec4(mix(dayCol, nightCol, uNightFactor), alpha);
      }
    `,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, maxRain);
  rainMesh.name = 'WeatherRainStreaks';
  rainMesh.frustumCulled = false;
  rainMesh.count = 0;
  group.add(rainMesh);

  // --- 2) SNOWFLAKES (Soft drifting flakes swaying with WindController!) ---
  const snowTex = createSnowflakeTexture();
  const snowGeo = new THREE.PlaneGeometry(0.11, 0.11);
  const snowSeeds = new Float32Array(maxSnow * 4);
  for (let i = 0; i < maxSnow; i++) {
    snowSeeds[i * 4] = (rand() - 0.5) * 26.0;
    snowSeeds[i * 4 + 1] = rand() * 14.0;
    snowSeeds[i * 4 + 2] = (rand() - 0.5) * 20.0;
    snowSeeds[i * 4 + 3] = 0.55 + rand() * 1.15; // size & fall speed variation
  }
  snowGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(snowSeeds, 4));
  const snowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: snowTex },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWindDir: { value: new THREE.Vector2(0.95, 0.31) },
      uWindStrength: { value: 0.58 },
      uNightFactor: { value: 0 },
      uMoonLux: { value: 0.85 },
    },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uWindStrength;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float speed = 1.45 * (0.65 + aSeed.w * 0.45);
        float phase = aSeed.x * 1.7 + aSeed.z * 1.3;
        float sway = sin(uTime * 1.35 + phase) * 0.55;
        float drift = uTime * (0.55 + uWindStrength * 2.4) * (0.8 + aSeed.w * 0.25);

        float x = mod(aSeed.x + uWindDir.x * drift + sway + 13.0, 26.0) - 13.0;
        float y = mod(aSeed.y - uTime * speed, 14.0) - 1.5;
        float z = mod(aSeed.z + uWindDir.y * drift + cos(uTime * 1.1 + phase) * 0.42 + 10.0, 20.0) - 10.0;

        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float s = aSeed.w;
        vec3 wp = vec3(x, y, z) + right * position.x * s + up * position.y * s;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uNightFactor;
      uniform float uMoonLux;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        float a = t.a * uOpacity;
        if (a < 0.02) discard;
        vec3 col = mix(vec3(1.0, 1.0, 1.0), vec3(0.55, 0.70, 0.94) * (0.38 + 0.62 * uMoonLux), uNightFactor);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, maxSnow);
  snowMesh.name = 'WeatherSnowflakes';
  snowMesh.frustumCulled = false;
  snowMesh.count = 0;
  group.add(snowMesh);

  // --- 3) SPRING BLOSSOM PETALS (Light pink/cream petals swirling gently around crown) ---
  const blossomTex = createBlossomPetalTexture();
  const blossomGeo = new THREE.PlaneGeometry(0.14, 0.14);
  const blossomSeeds = new Float32Array(maxBlossoms * 4);
  for (let i = 0; i < maxBlossoms; i++) {
    blossomSeeds[i * 4] = (rand() - 0.5) * 14.0;
    blossomSeeds[i * 4 + 1] = 1.0 + rand() * 7.2;
    blossomSeeds[i * 4 + 2] = (rand() - 0.5) * 11.0;
    blossomSeeds[i * 4 + 3] = 0.65 + rand() * 0.95;
  }
  blossomGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(blossomSeeds, 4));
  const blossomMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: blossomTex },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWindDir: { value: new THREE.Vector2(0.95, 0.31) },
      uWindStrength: { value: 0.58 },
      uNightFactor: { value: 0 },
      uMoonLux: { value: 0.85 },
    },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uWindStrength;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float speed = 0.72 * aSeed.w;
        float ph = aSeed.x * 2.1 + aSeed.z * 1.6;
        float drift = uTime * (0.45 + uWindStrength * 1.8) * aSeed.w;
        float x = mod(aSeed.x + uWindDir.x * drift + sin(uTime * 1.7 + ph) * 0.85 + 7.0, 14.0) - 7.0;
        float y = mod(aSeed.y - uTime * speed, 7.6) + 0.4;
        float z = mod(aSeed.z + uWindDir.y * drift + cos(uTime * 1.3 + ph) * 0.65 + 5.5, 11.0) - 5.5;

        float spin = uTime * 2.1 + ph;
        vec3 p = position * aSeed.w;
        float cs = cos(spin), sn = sin(spin);
        p.xy = mat2(cs, -sn, sn, cs) * p.xy;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = vec3(x, y, z) + right * p.x + up * p.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uNightFactor;
      uniform float uMoonLux;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        float a = t.a * uOpacity;
        if (a < 0.08) discard;
        vec3 dayCol = vec3(1.0, 0.84, 0.90);
        vec3 nightCol = vec3(0.45, 0.40, 0.62) * (0.4 + 0.6 * uMoonLux);
        gl_FragColor = vec4(mix(dayCol, nightCol, uNightFactor), a);
      }
    `,
  });
  const blossomMesh = new THREE.InstancedMesh(blossomGeo, blossomMat, maxBlossoms);
  blossomMesh.name = 'SeasonSpringBlossoms';
  blossomMesh.frustumCulled = false;
  blossomMesh.count = 0;
  group.add(blossomMesh);

  let simTime = 0;
  let qualityScale = 1.0;

  function update(dtSec, { weatherState, seasonState, windState, nightFactor = 0, moonLux = 0.85 }) {
    simTime += Math.min(Math.max(dtSec, 0), 0.05);
    const wDirX = windState?.enabled ? Math.cos(THREE.MathUtils.degToRad(windState.direction ?? 18)) : 0.95;
    const wDirY = windState?.enabled ? Math.sin(THREE.MathUtils.degToRad(windState.direction ?? 18)) : 0.31;
    const wStr = windState?.enabled ? (windState.effectiveStrength ?? 0.58) : 0.04;
    const densityMul = (weatherState?.particleDensity ?? 1.0) * qualityScale;

    const rainAmt = weatherState?.rain ?? 0;
    const snowAmt = weatherState?.snow ?? 0;
    const blossomAmt = seasonState?.blossomRate ?? 0;

    rainMesh.count = rainAmt > 0.02 ? Math.min(maxRain, Math.round(maxRain * Math.min(1, rainAmt) * densityMul)) : 0;
    rainMat.uniforms.uTime.value = simTime;
    rainMat.uniforms.uOpacity.value = Math.min(1, rainAmt);
    rainMat.uniforms.uWindDir.value.set(wDirX, wDirY);
    rainMat.uniforms.uWindStrength.value = wStr;
    rainMat.uniforms.uNightFactor.value = nightFactor;
    rainMat.uniforms.uMoonLux.value = moonLux;

    snowMesh.count = snowAmt > 0.02 ? Math.min(maxSnow, Math.round(maxSnow * Math.min(1, snowAmt) * densityMul)) : 0;
    snowMat.uniforms.uTime.value = simTime;
    snowMat.uniforms.uOpacity.value = Math.min(1, snowAmt);
    snowMat.uniforms.uWindDir.value.set(wDirX, wDirY);
    snowMat.uniforms.uWindStrength.value = wStr;
    snowMat.uniforms.uNightFactor.value = nightFactor;
    snowMat.uniforms.uMoonLux.value = moonLux;

    blossomMesh.count = blossomAmt > 0.02 ? Math.min(maxBlossoms, Math.round(maxBlossoms * Math.min(1, blossomAmt) * densityMul)) : 0;
    blossomMat.uniforms.uTime.value = simTime;
    blossomMat.uniforms.uOpacity.value = Math.min(1, blossomAmt) * 0.92;
    blossomMat.uniforms.uWindDir.value.set(wDirX, wDirY);
    blossomMat.uniforms.uWindStrength.value = wStr;
    blossomMat.uniforms.uNightFactor.value = nightFactor;
    blossomMat.uniforms.uMoonLux.value = moonLux;
  }

  return {
    mesh: group,
    update,
    setQualityScale(scale) {
      qualityScale = THREE.MathUtils.clamp(scale, 0.25, 1.25);
    },
    getCounts() {
      return {
        rain: rainMesh.count,
        snow: snowMesh.count,
        blossoms: blossomMesh.count,
        maxRain,
        maxSnow,
        maxBlossoms,
        qualityScale,
      };
    },
    dispose() {
      rainGeo.dispose();
      rainMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      snowTex.dispose();
      blossomGeo.dispose();
      blossomMat.dispose();
      blossomTex.dispose();
    },
  };
}
