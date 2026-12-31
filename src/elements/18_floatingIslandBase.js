// src/elements/18_floatingIslandBase.js
// AutumnMaple_Section01_Island — Bare Geological Floating Island
// Strictly matched to the attached 2x3 turnaround image (uploaded_media_1798671640863.jpg):
//   - Rotated diamond silhouette with 4 notched corners at Top/Bottom/Left/Right (N/S/E/W)
//   - Top-Down 3-zone allocation: rough brown gravelly central mound -> bright pale dusty
//     circular ring -> flat cracked grey-tan stone slabs fanning wide into all 4 diamond corners
//   - Restored asymmetric blocky stacked sedimentary cliff tiers & tapered underside
//     (NO repeating cylinder/cone spikes, NO painted Voronoi spiderwebs!)
//
// Strict Exclusions: NO tree, NO roots, NO grass, NO leaves, NO moss, NO tombstones,
// NO pavers, NO boulders, NO water, and NO clouds inside this module.
// Pivot / Origin: (0, 0, 0) directly beneath the central soil mound at terrace ground level.
import * as THREE from 'three';

function hash2(ix, iy, seed = 0) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function noise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
}

function fbm2(x, y, seed = 0, octaves = 5) {
  let sum = 0, amp = 0.5, freq = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, y * freq, seed + i * 31);
    norm += amp;
    freq *= 2.05;
    amp *= 0.49;
  }
  return sum / norm;
}

function buildNormalFromHeight(height, size, strength = 3.0) {
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(dx, dy, nz);
      const i = (y * size + x) * 4;
      data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function smoothHeightField(height, size) {
  const out = new Float32Array(size * size);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      out[y * size + x] = (
        at(x, y) * 4 +
        at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1) +
        (at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)) * 0.5
      ) / 10.0;
    }
  }
  return out;
}

/**
 * 1024x1024 Darker Cool Grey-Brown Fractured Sedimentary Rock PBR:
 *   - Irregular organic bedding bands (NO uniform repeating horizontal stripes!)
 *   - Deep vertical fractures with rust/ochre iron staining
 *   - Smoothed normal heightfield (zero speckled stipple) & matte roughness 0.85..0.92
 */
function createStratifiedRockPBR(size = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const roughData = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Subtle natural horizontal bedding warp (NOT wavy wormy veins!)
      const warpY = (fbm2(u * 2.6, v * 2.2, 17, 3) - 0.5) * 0.042;
      const vw = v + warpY;

      // Multi-scale irregular horizontal sedimentary bedding shelves
      const strataMacro = fbm2(u * 2.0, vw * 8.5, 53, 4);
      const strataThin = fbm2(u * 4.6, vw * 24.0, 79, 4);
      const lateralMask = THREE.MathUtils.smoothstep(fbm2(u * 3.8, vw * 4.2, 101, 3), 0.28, 0.72);
      const ledge1 = Math.pow(Math.max(0, 1.0 - Math.abs(Math.sin(vw * Math.PI * 5.0 + strataMacro * 0.85)) * 7.5), 2.1) * (0.45 + 0.55 * lateralMask);
      const ledge2 = Math.pow(Math.max(0, 1.0 - Math.abs(Math.sin(vw * Math.PI * 13.0 + strataThin * 1.1)) * 9.0), 2.2) * lateralMask * 0.58;

      // Sharp crisp vertical fracture cracks (fine fissures, zero blurry grey loops!)
      const crackWarp = (fbm2(u * 7.0, v * 5.0, 131, 3) - 0.5) * 0.045;
      const vCrackA = fbm2((u + crackWarp) * 8.5, v * 3.8, 149, 4);
      const vCrackB = fbm2((u - crackWarp * 0.6) * 18.0, v * 8.0, 173, 3);
      const crackMaskA = Math.pow(Math.max(0, 1.0 - Math.abs(vCrackA - 0.5) * 28.0), 2.4) * 0.72;
      const crackMaskB = Math.pow(Math.max(0, 1.0 - Math.abs(vCrackB - 0.5) * 34.0), 2.5) * 0.36;
      const fissure = Math.max(crackMaskA, crackMaskB, ledge1 * 0.82, ledge2 * 0.58);

      // Rich gritty minute sandstone/limestone grain & small mineral pits!
      const grain = fbm2(u * 26.0, v * 26.0, 137, 4);
      const fineGrit = fbm2(u * 68.0, v * 68.0, 193, 3);
      const speck = hash2(x, y, 211);
      const pit = speck < 0.065 ? -0.20 : (speck > 0.945 ? 0.14 : 0.0);

      height[y * size + x] = THREE.MathUtils.clamp(
        0.54 + (strataMacro - 0.5) * 0.32 + (strataThin - 0.5) * 0.22 +
        (grain - 0.5) * 0.22 + (fineGrit - 0.5) * 0.16 + pit * 0.38 - fissure * 0.56,
        0,
        1,
      );

      // Bright warm grey-brown sedimentary rock palette matching the Reference Board!
      let r = 148 + (strataMacro - 0.5) * 52 + (strataThin - 0.5) * 24 + (grain - 0.5) * 32 + (fineGrit - 0.5) * 24 + pit * 46;
      let g = 138 + (strataMacro - 0.5) * 48 + (strataThin - 0.5) * 22 + (grain - 0.5) * 30 + (fineGrit - 0.5) * 22 + pit * 42;
      let b = 127 + (strataMacro - 0.5) * 44 + (strataThin - 0.5) * 20 + (grain - 0.5) * 27 + (fineGrit - 0.5) * 20 + pit * 38;

      const slateVar = THREE.MathUtils.smoothstep(fbm2(u * 3.8, v * 3.8, 277, 3), 0.36, 0.74);
      r = THREE.MathUtils.lerp(r, r * 0.95 + 4, slateVar * 0.42);
      g = THREE.MathUtils.lerp(g, g * 0.97 + 6, slateVar * 0.42);
      b = THREE.MathUtils.lerp(b, b * 1.03 + 12, slateVar * 0.42);

      // Rust-tinted ochre iron staining specifically tucked inside deep horizontal crevices & vertical cracks!
      const rustVar = THREE.MathUtils.smoothstep(fbm2(u * 9.5, v * 5.2, 313, 3), 0.38, 0.78);
      const rustMask = Math.max(crackMaskA * 0.95, ledge1 * 0.78, ledge2 * 0.52) * rustVar;
      r = THREE.MathUtils.lerp(r, 152, rustMask * 0.60);
      g = THREE.MathUtils.lerp(g, 102, rustMask * 0.60);
      b = THREE.MathUtils.lerp(b, 66, rustMask * 0.60);

      // Natural recessed crevice darkening (never crushed to ink black!)
      const occ = 1.0 - fissure * 0.44;
      const idx = (y * size + x) * 4;
      img.data[idx] = THREE.MathUtils.clamp(Math.round(r * occ), 58, 238);
      img.data[idx + 1] = THREE.MathUtils.clamp(Math.round(g * occ), 52, 230);
      img.data[idx + 2] = THREE.MathUtils.clamp(Math.round(b * occ), 48, 222);
      img.data[idx + 3] = 255;

      // Firmly matte gritty stone roughness: 0.85 .. 0.92 (217 .. 235)
      const rv = THREE.MathUtils.clamp(Math.round((0.85 + (1.0 - strataMacro) * 0.05 + fissure * 0.03) * 255), 217, 235);
      roughData[idx] = roughData[idx + 1] = roughData[idx + 2] = rv;
      roughData[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const smoothH = smoothHeightField(height, size);
  const normalMap = buildNormalFromHeight(smoothH, size, 3.2);
  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;
  return { map, normalMap, roughnessMap };
}

/**
 * 1024x1024 Top Soil PBR (dry gravelly brown earth + pale dusty sand + pebbles).
 */
function createGravelSoilPBR(size = 1024, repeatFactor = 4.0) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const roughData = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const broad = fbm2(u * 5.0, v * 5.0, 401, 4);
      const mid = fbm2(u * 20.0, v * 20.0, 439, 4);
      const fine = fbm2(u * 72.0, v * 72.0, 479, 3);
      const grit = hash2(x, y, 509);
      const pebble = grit > 0.948 ? (grit - 0.948) * 14.0 : 0.0;

      height[y * size + x] = THREE.MathUtils.clamp(
        broad * 0.34 + mid * 0.25 + fine * 0.28 + pebble * 0.45 + grit * 0.11,
        0,
        1,
      );

      const r = 154 + broad * 44 + mid * 22 + (fine - 0.5) * 28 + pebble * 36;
      const g = 140 + broad * 40 + mid * 19 + (fine - 0.5) * 24 + pebble * 32;
      const b = 120 + broad * 33 + mid * 16 + (fine - 0.5) * 21 + pebble * 28;

      const idx = (y * size + x) * 4;
      img.data[idx] = THREE.MathUtils.clamp(Math.round(r), 52, 248);
      img.data[idx + 1] = THREE.MathUtils.clamp(Math.round(g), 46, 242);
      img.data[idx + 2] = THREE.MathUtils.clamp(Math.round(b), 40, 234);
      img.data[idx + 3] = 255;

      const rv = THREE.MathUtils.clamp(Math.round((0.92 + (1.0 - mid) * 0.05 - pebble * 0.15) * 255), 180, 252);
      roughData[idx] = roughData[idx + 1] = roughData[idx + 2] = rv;
      roughData[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  let ps = 8821;
  const prand = () => {
    ps = (ps * 16807) % 2147483647;
    return (ps - 1) / 2147483646;
  };
  for (let i = 0; i < 2000; i++) {
    const px = prand() * size;
    const py = prand() * size;
    const rad = 0.7 + Math.pow(prand(), 2.5) * 4.2;
    const isDark = prand() < 0.34;
    const base = isDark ? Math.round(76 + prand() * 34) : Math.round(142 + prand() * 68);
    ctx.fillStyle = `rgba(${base + 5}, ${base}, ${base - 6}, ${isDark ? 0.52 : 0.66})`;
    ctx.beginPath();
    ctx.ellipse(px, py, rad, rad * (0.60 + prand() * 0.50), prand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatFactor, repeatFactor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = buildNormalFromHeight(height, size, 3.0);
  normalMap.repeat.set(repeatFactor, repeatFactor);
  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatFactor, repeatFactor);
  roughnessMap.needsUpdate = true;
  return { map, normalMap, roughnessMap };
}

const STREAM_ANGLES_2 = [2.28, 0.86]; // Only 2 hero streams (front-left & front-right!)

// Fast unrolled inline GLSL helper for wet darkened stream bed & bank roughness (0.22..0.30)
const GLSL_STREAM_WET = `
float islandWetOne(vec2 wxz, float sAng, float phase, float edgeLocal, float scale) {
  vec2 dir = vec2(cos(sAng), sin(sAng));
  float along = dot(wxz, dir);
  if (along < 17.5) return 0.0;
  vec2 side = vec2(-dir.y, dir.x);
  float edgeR = edgeLocal * scale * 1.06;
  float t = clamp((along - 19.2) / max(4.0, edgeR - 19.2), 0.0, 1.0);
  float wiggle = sin(t * 5.654867 + phase) * 1.05 * (1.0 - t * 0.78);
  float lat = abs(dot(wxz, side) - wiggle);
  float halfW = mix(1.6, 2.8, t);
  float w = 1.0 - smoothstep(halfW * 0.75, halfW + 2.6, lat);
  return w * smoothstep(17.5, 20.5, along);
}
float islandStreamWetness(vec2 wxz, float scale) {
  if (dot(wxz, wxz) < 306.25) return 0.0;
  return max(
    islandWetOne(wxz, 2.28, 0.0, ${getIslandRadiusAtAngle(2.28).toFixed(4)}, scale),
    islandWetOne(wxz, 0.86, 1.4, ${getIslandRadiusAtAngle(0.86).toFixed(4)}, scale)
  );
}
`;

/**
 * Clean non-destructive world-space silt, wet stream banks & seasonal/weather shader patch for rock.
 * (No painted Voronoi spiderwebs!)
 */
function patchRockSiltAndEnv(mat, rockTex, key, islandScale = 4.33) {
  mat.userData.uSnowCover = { value: 0.0 };
  mat.userData.uRainWetness = { value: 0.0 };
  mat.userData.uIslandScale = { value: islandScale };
  mat.userData.uRockTriTex = { value: rockTex };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnowCover = mat.userData.uSnowCover;
    shader.uniforms.uRainWetness = mat.userData.uRainWetness;
    shader.uniforms.uIslandScale = mat.userData.uIslandScale;
    shader.uniforms.uRockTriTex = mat.userData.uRockTriTex;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIslWorldN;\nvarying vec3 vIslWorldPos;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 islWp = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          islWp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        vIslWorldPos = islWp.xyz;
        vec3 islN = objectNormal;
        #ifdef USE_INSTANCING
          islN = mat3(instanceMatrix) * islN;
        #endif
        vIslWorldN = normalize(mat3(modelMatrix) * islN);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uSnowCover;
uniform float uRainWetness;
uniform float uIslandScale;
uniform sampler2D uRockTriTex;
varying vec3 vIslWorldN;
varying vec3 vIslWorldPos;
float rsH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rsN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rsH(i),rsH(i+vec2(1,0)),f.x),mix(rsH(i+vec2(0,1)),rsH(i+vec2(1,1)),f.x),f.y);}
vec3 triRockSample(vec3 wp, vec3 wn) {
  vec3 w = pow(abs(wn), vec3(4.0));
  w /= max(w.x + w.y + w.z, 0.0001);
  vec2 uvX = wp.zy * vec2(0.052, 0.068);
  vec2 uvY = wp.xz * 0.058;
  vec2 uvZ = wp.xy * vec2(0.052, 0.068);
  return texture2D(uRockTriTex, uvX).rgb * w.x
       + texture2D(uRockTriTex, uvY).rgb * w.y
       + texture2D(uRockTriTex, uvZ).rgb * w.z;
}
${GLSL_STREAM_WET}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Replace stretched box UVs with crisp world-space triplanar sedimentary rock!
        vec3 triCol = triRockSample(vIslWorldPos, vIslWorldN);
        diffuseColor.rgb = mix(diffuseColor.rgb, triCol, 0.96);
        // Subtle fine world-space mineral grit modulation
        float gritHi = rsN(vIslWorldPos.xz * 1.85 + vIslWorldPos.y * 1.45);
        diffuseColor.rgb *= (0.91 + gritHi * 0.18);
        // Bright sunlit warm dust settled onto flat upward rock ledges
        float siltN = rsN(vIslWorldPos.xz * 0.35) * 0.65 + rsN(vIslWorldPos.xz * 1.15) * 0.35;
        float topSilt = smoothstep(0.45, 0.86, vIslWorldN.y) * smoothstep(0.24, 0.78, siltN);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.65, 0.56), topSilt * 0.42);
        // Lift sunlit upper rocks & keep underside gently lit (never crushed muddy black!)
        float underAO = smoothstep(-0.98, 0.30, vIslWorldN.y);
        diffuseColor.rgb *= (0.78 + 0.32 * underAO);
        // Darken rock wetted by the 2 carved stream banks & waterfall spill zones!
        float bankWet = islandStreamWetness(vIslWorldPos.xz, uIslandScale) * smoothstep(-8.0, -0.5, vIslWorldPos.y);
        diffuseColor.rgb *= mix(1.0, 0.56, bankWet);
        if (uRainWetness > 0.005) diffuseColor.rgb *= (1.0 - uRainWetness * 0.34);
        if (uSnowCover > 0.005) {
          float topMask = smoothstep(0.26, 0.72, vIslWorldN.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), topMask * uSnowCover * 0.94);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Crisp seam-free world-space micro-bump from triplanar rock luminance so strata catch Noon light!
        float hTri = dot(triRockSample(vIslWorldPos, vIslWorldN), vec3(0.30, 0.59, 0.11));
        vec3 dpx = dFdx(vViewPosition);
        vec3 dpy = dFdy(vViewPosition);
        float dHx = dFdx(hTri);
        float dHy = dFdy(hTri);
        vec3 r1 = cross(dpy, normal);
        vec3 r2 = cross(normal, dpx);
        float det = dot(dpx, r1);
        if (abs(det) > 0.00001) {
          vec3 bumpGrad = sign(det) * (dHx * r1 + dHy * r2) / abs(det);
          normal = normalize(normal - bumpGrad * 0.55);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float bankWetR = islandStreamWetness(vIslWorldPos.xz, uIslandScale) * smoothstep(-8.0, -0.5, vIslWorldPos.y);
        roughnessFactor = mix(roughnessFactor, 0.24, bankWetR);`,
      );
  };
  mat.customProgramCacheKey = () => key;
}

/**
 * Exact Top-Down 3-Zone Soil & Outer Stone Allocation Shader (attached TOP-DOWN VIEW):
 *   Zone 1 (center circle): rough brown gravelly mound
 *   Zone 2 (circular halo ring): bright pale dusty sandy-beige ring kissing the diamond flanks!
 *   Zone 3 (outer diamond corners & rim): flat fractured grey-tan stone dusted lightly with soil
 *   + Wet darkened stream banks (roughness: 0.22..0.30) along both carved channels!
 */
function patchTopSoilAllocation(mat, rockTex, key, moundR = 6.4, islandScale = 4.33) {
  mat.userData.uSnowCover = { value: 0.0 };
  mat.userData.uRainWetness = { value: 0.0 };
  mat.userData.uSeasonSpring = { value: 0.0 };
  mat.userData.uSeasonSummer = { value: 0.0 };
  mat.userData.uSeasonAutumn = { value: 1.0 };
  mat.userData.uSeasonWinter = { value: 0.0 };
  mat.userData.uRockTex = { value: rockTex };
  mat.userData.uMoundR = { value: moundR };
  mat.userData.uIslandScale = { value: islandScale };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mat.userData);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIslWorldN;\nvarying vec3 vIslWorldPos;\nvarying vec3 vIslLocalPos;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vIslLocalPos = transformed;
        vIslWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vIslWorldN = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uSnowCover;
uniform float uRainWetness;
uniform float uSeasonSpring;
uniform float uSeasonSummer;
uniform float uSeasonAutumn;
uniform float uSeasonWinter;
uniform float uMoundR;
uniform float uIslandScale;
uniform sampler2D uRockTex;
varying vec3 vIslWorldN;
varying vec3 vIslWorldPos;
varying vec3 vIslLocalPos;
float tsH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float tsN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(tsH(i),tsH(i+vec2(1,0)),f.x),mix(tsH(i+vec2(0,1)),tsH(i+vec2(1,1)),f.x),f.y);}
float tsFbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*tsN(p);p=p*2.07+vec2(2.3,1.7);a*=0.49;}return v;}
${GLSL_STREAM_WET}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float rLocal = length(vIslLocalPos.xz);
        float nWarp = (tsFbm(vIslLocalPos.xz * 0.28) - 0.5) * 1.35;
        float nFine = tsFbm(vIslLocalPos.xz * 1.35);
        float rW = rLocal + nWarp * 0.58;

        float moundMask = 1.0 - smoothstep(uMoundR - 0.85, uMoundR + 0.55, rW);
        float ringOuter = uMoundR + 2.05;
        float ringMask = smoothstep(uMoundR - 0.95, uMoundR + 0.25, rW) * (1.0 - smoothstep(ringOuter - 0.65, ringOuter + 0.65, rW));
        float stoneMask = smoothstep(ringOuter - 0.50, ringOuter + 1.45, rW + (nFine - 0.5) * 1.45);

        vec3 moundCol = diffuseColor.rgb * vec3(0.86, 0.78, 0.68) * (0.86 + nFine * 0.26);
        vec3 ringCol  = mix(diffuseColor.rgb, vec3(0.85, 0.79, 0.68), 0.74) * (0.94 + nFine * 0.14);
        vec3 stoneTex = texture2D(uRockTex, vIslLocalPos.xz * 0.14).rgb;
        vec3 stoneCol = stoneTex * vec3(1.06, 1.03, 0.99);

        // Coherent seasonal soil shift matching the grass blades & maple canopy above!
        float sPatch = tsFbm(vIslWorldPos.xz * 0.11);
        vec3 spLoam = moundCol * vec3(0.86, 0.98, 0.72);
        vec3 suLoam = moundCol * vec3(0.76, 0.90, 0.62);
        vec3 wiSoil = mix(moundCol * vec3(0.68, 0.68, 0.72), vec3(0.46, 0.48, 0.52), 0.35);
        float soilWave = clamp((rLocal / 10.0) * 0.35 + sPatch * 0.65, 0.0, 1.0);
        if (uSeasonSpring > 0.005 && uSeasonSummer > 0.005) {
          moundCol = mix(spLoam, suLoam, smoothstep(soilWave - 0.22, soilWave + 0.22, uSeasonSummer * 1.15));
        } else if (uSeasonSummer > 0.005 && uSeasonAutumn > 0.005) {
          moundCol = mix(suLoam, moundCol, smoothstep((1.0 - soilWave) - 0.22, (1.0 - soilWave) + 0.22, uSeasonAutumn * 1.18));
        } else if (uSeasonAutumn > 0.005 && uSeasonWinter > 0.005) {
          moundCol = mix(moundCol, wiSoil, smoothstep((1.0 - soilWave) - 0.22, (1.0 - soilWave) + 0.22, uSeasonWinter * 1.15));
        } else if (uSeasonWinter > 0.005 && uSeasonSpring > 0.005) {
          moundCol = mix(wiSoil, spLoam, smoothstep(soilWave - 0.22, soilWave + 0.22, uSeasonSpring * 1.15));
        } else if (uSeasonSpring > 0.005) {
          moundCol = mix(moundCol, spLoam, uSeasonSpring);
        } else if (uSeasonSummer > 0.005) {
          moundCol = mix(moundCol, suLoam, uSeasonSummer);
        } else if (uSeasonWinter > 0.005) {
          moundCol = mix(moundCol, wiSoil, uSeasonWinter);
        }

        vec3 outCol = mix(ringCol, moundCol, moundMask);
        outCol = mix(outCol, stoneCol, stoneMask * 0.84);
        outCol = mix(outCol, vec3(0.76, 0.70, 0.60), ringMask * 0.28);
        float soilWetBank = islandStreamWetness(vIslWorldPos.xz, uIslandScale);
        outCol *= mix(1.0, 0.52, soilWetBank);
        diffuseColor.rgb = outCol;

        if (uRainWetness > 0.005) diffuseColor.rgb *= (1.0 - uRainWetness * 0.34);
        if (uSnowCover > 0.005) {
          float topMask = smoothstep(0.26, 0.72, vIslWorldN.y);
          float driftPatch = smoothstep(0.16, 0.82, uSnowCover * 1.15 - (1.0 - sPatch) * 0.26);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), topMask * driftPatch * 0.94);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float soilWetR = islandStreamWetness(vIslWorldPos.xz, uIslandScale);
        roughnessFactor = mix(roughnessFactor, 0.22, soilWetR);`,
      );
  };
  mat.customProgramCacheKey = () => key;
}

/**
 * TRUE 45°-ROTATED DIAMOND SILHOUETTE matching the attached TOP-DOWN VIEW!
 * Corners point directly to Top (-Z), Bottom (+Z), Left (-X), Right (+X)!
 */
function getIslandRadiusAtAngle(angle) {
  const c0 = Math.cos(angle);
  const s0 = Math.sin(angle);
  // Smooth rounded corners at 0°, 90°, 180°, 270° (N/S/E/W diamond points!)
  const c = Math.sqrt(c0 * c0 + 0.022);
  const s = Math.sqrt(s0 * s0 + 0.022);
  const diamond = 1.0 / Math.pow(Math.pow(c, 1.18) + Math.pow(s, 1.18), 1.0 / 1.18);
  const notches =
    1.0 +
    0.055 * Math.sin(angle * 4.0 + 0.5) +
    0.042 * Math.cos(angle * 7.0 - 1.1) +
    0.032 * Math.sin(angle * 11.0 + 0.35);
  return 9.85 * diamond * notches;
}

/**
 * Multi-octave 3D-displaced & beveled cliff rock block (breaks up 90° flat slabs!).
 * Smooth organic edge bevels + irregular vertical/horizontal FBM displacement + baked vertex AO.
 */
function createFracturedBlockGeometry(width, height, depth, seed = 1) {
  const geo = new THREE.BoxGeometry(width, height, depth, 7, 6, 6);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color('#FAF7F2');
  const cSide = new THREE.Color('#E2DBD1');
  const cRust = new THREE.Color('#C59C7E');
  const cDark = new THREE.Color('#ACA49B');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const nz = z / (depth * 0.5);

    // Stronger chamfered bevel on ALL outer corners & top rim edge (zero sharp 90° boxy corners!)
    const cornerDist = Math.max(Math.abs(nx), Math.abs(nz));
    if (ny > 0.45) {
      const topSlope = Math.pow((ny - 0.45) / 0.55, 1.45);
      const bev = 1.0 - topSlope * (0.18 + 0.14 * cornerDist);
      x *= bev;
      z *= bev;
      // Drop outer top rim lip organically so slabs slope softly into crevices
      y -= Math.pow(cornerDist, 2.2) * topSlope * height * 0.14;
    }
    // Chamfer vertical side corners slightly so blocks read as cleaved rock, not crisp cubes
    const edgeRound = Math.pow(Math.min(Math.abs(nx), Math.abs(nz)), 2.2);
    x *= 1.0 - edgeRound * 0.12;
    z *= 1.0 - edgeRound * 0.12;

    // Multi-octave 3D-like noise displacement across all axes
    const nLarge = fbm2(nx * 1.4 + nz * 0.9 + seed * 1.7, ny * 1.5 + nz * 1.1, seed * 17, 4) - 0.5;
    const nMed = fbm2(nx * 2.9 - ny * 1.2 + seed, nz * 2.7 + ny * 1.6, seed * 31, 3) - 0.5;
    const nTop = fbm2(nx * 2.1 + seed * 0.7, nz * 2.1 - seed * 0.5, seed * 47, 3) - 0.5;
    const faceDisp = nLarge * 0.30 + nMed * 0.13;
    const botTaper = ny < 0 ? 1.0 + ny * 0.19 : 1.0;

    x = x * botTaper + Math.sign(x || 1) * faceDisp * width * 0.42;
    z = z * botTaper + Math.sign(z || 1) * faceDisp * depth * 0.42;
    y += (nTop * 0.14 + nLarge * 0.08) * height;
    pos.setXYZ(i, x, y, z);

    // Baked vertex-color crevice ambient occlusion & rust staining (replaces noisy SSAO stipple!)
    const h01 = THREE.MathUtils.clamp((ny + 1) * 0.5, 0, 1);
    const rustN = fbm2(nx * 1.8 + seed * 3.1, ny * 2.4 + nz * 1.4, seed * 41, 3);
    const creviceAO = THREE.MathUtils.clamp(edgeRound * 0.24 + (1.0 - h01) * 0.16 + Math.max(0, -nLarge) * 0.22, 0, 0.36);
    tmp.copy(cDark).lerp(cSide, THREE.MathUtils.smoothstep(h01, 0.06, 0.60));
    tmp.lerp(cRust, THREE.MathUtils.clamp((rustN - 0.50) * 1.6, 0, 0.24) * (1.0 - h01 * 0.45));
    tmp.lerp(cTop, THREE.MathUtils.smoothstep(h01, 0.72, 0.96) * 0.90);
    tmp.multiplyScalar(1.0 - creviceAO * 0.32);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

function createGravelShardGeometry(seed = 19) {
  const geo = new THREE.DodecahedronGeometry(1.0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const w = 0.72 + fbm2(x * 1.8 + seed, z * 1.8 - y, seed * 13, 2) * 0.54;
    pos.setXYZ(i, x * w * 1.22, y * w * 0.42, z * w * 1.12);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createFloatingIslandBase({
  scale = 1.0,
  moundRadiusLocal = 6.4,
  moundHeightLocal = 1.34,
} = {}) {
  const group = new THREE.Group();
  group.name = 'AutumnMaple_Section01_Island';

  const rockPBR = createStratifiedRockPBR(1024);
  const soilRepeat = Math.max(4.0, 4.0 * Math.sqrt(scale / 1.25));
  const soilPBR = createGravelSoilPBR(1024, soilRepeat);

  const rockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFFFFF'),
    roughnessMap: rockPBR.roughnessMap,
    roughness: 0.89,
    metalness: 0.01,
    vertexColors: true,
  });
  patchRockSiltAndEnv(rockMat, rockPBR.map, 'island-rock-triplanar-v10', scale);

  const plateMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F5F2EC'),
    roughnessMap: rockPBR.roughnessMap,
    roughness: 0.90,
    metalness: 0.01,
  });
  patchRockSiltAndEnv(plateMat, rockPBR.map, 'island-plate-triplanar-v10', scale);

  const soilMat = new THREE.MeshStandardMaterial({
    map: soilPBR.map,
    normalMap: soilPBR.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: soilPBR.roughnessMap,
    roughness: 0.93,
    metalness: 0.0,
  });
  patchTopSoilAllocation(soilMat, rockPBR.map, 'island-soil-alloc-v9', moundRadiusLocal, scale);

  const clodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#B5A897'),
    map: soilPBR.map,
    normalMap: soilPBR.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.94,
    metalness: 0.0,
  });
  clodMat.userData.uSnowCover = { value: 0.0 };
  clodMat.userData.uRainWetness = { value: 0.0 };

  // -------------------------------------------------------------------------
  // 1. TOP SURFACE (64x128): Exact 45° Diamond Top with 3-Zone Soil Allocation
  //    Central gravelly mound (r<6.2) -> Bright circular ring (6.3..8.3) -> Outer stone!
  // -------------------------------------------------------------------------
  const radialSegs = 64;
  const angSegs = 128;
  const topPos = [];
  const topUvs = [];
  const topIdx = [];

  // Analytic stream-bed carve factor for the 2 hero streams (0 = dry land, 1 = deep center bed)
  const hScale = scale * 1.06;
  function getStreamCarveFactor(lx, lz) {
    const wx = lx * hScale;
    const wz = lz * hScale;
    const r = Math.hypot(wx, wz);
    if (r < 18.0) return 0;
    let best = 0;
    for (let k = 0; k < STREAM_ANGLES_2.length; k++) {
      const sAng = STREAM_ANGLES_2[k];
      const dx = Math.cos(sAng), dz = Math.sin(sAng);
      const along = wx * dx + wz * dz;
      if (along < 18.0) continue;
      const edgeR = getIslandRadiusAtAngle(sAng) * hScale;
      const t = THREE.MathUtils.clamp((along - 19.2) / Math.max(4.0, edgeR - 19.2), 0, 1);
      const wiggle = Math.sin(t * Math.PI * 1.8 + k * 1.4) * 1.05 * (1 - t * 0.78);
      const lat = Math.abs(wx * (-dz) + wz * dx - wiggle);
      const halfW = THREE.MathUtils.lerp(1.6, 2.8, t);
      const f = 1.0 - THREE.MathUtils.smoothstep(lat, halfW * 0.35, halfW * 1.45);
      const startFade = THREE.MathUtils.smoothstep(along, 18.0, 20.6);
      if (f * startFade > best) best = f * startFade;
    }
    return best;
  }

  function sampleTopY(x, z, rEdge) {
    const r = Math.hypot(x, z);
    const wx = x + (fbm2(x * 0.25, z * 0.25, 31, 3) - 0.5) * 1.45;
    const wz = z + (fbm2(x * 0.25 + 8.7, z * 0.25 - 3.9, 47, 3) - 0.5) * 1.45;
    const ringOuter = moundRadiusLocal + 2.0;
    if (r < moundRadiusLocal) {
      // Gentle spoke-free bumpy central brown soil mound scaled independently!
      const mt = 1.0 - r / moundRadiusLocal;
      const dome = 0.5 - 0.5 * Math.cos(mt * Math.PI);
      const lump1 = (fbm2(wx * 0.45, wz * 0.45, 71, 4) - 0.5) * 0.36;
      const lump2 = (fbm2(wx * 1.3, wz * 1.3, 97, 3) - 0.5) * 0.14;
      return dome * moundHeightLocal + (lump1 + lump2) * dome;
    }
    if (r < ringOuter) {
      // Flat bright dusty circular middle terrace ring at y = 0.00m
      return (fbm2(wx * 0.35, wz * 0.35, 89, 3) - 0.5) * 0.06;
    }
    // Outer stone corner ledges stepping subtly down to -0.14m cliff lip + carved shallow stream beds!
    const lt = THREE.MathUtils.clamp((r - ringOuter) / Math.max(1.0, rEdge - ringOuter), 0, 1);
    const carve = getStreamCarveFactor(x, z) * 0.165;
    return -lt * 0.14 + (fbm2(wx * 0.6, wz * 0.6, 113, 3) - 0.5) * 0.09 - carve;
  }

  for (let ri = 0; ri <= radialSegs; ri++) {
    const t = ri / radialSegs;
    const isSkirt = ri === radialSegs;
    for (let ai = 0; ai <= angSegs; ai++) {
      const a = (ai / angSegs) * Math.PI * 2;
      const rEdge = getIslandRadiusAtAngle(a);
      const r = Math.min(1, t / 0.97) * rEdge * 0.96;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = isSkirt ? -1.25 : sampleTopY(x, z, rEdge);
      topPos.push(x, y, z);
      topUvs.push(x * 0.085 + 0.5, z * 0.085 + 0.5);
    }
  }
  for (let ri = 0; ri < radialSegs; ri++) {
    for (let ai = 0; ai < angSegs; ai++) {
      const a0 = ri * (angSegs + 1) + ai;
      topIdx.push(a0, a0 + 1, a0 + angSegs + 1, a0 + 1, a0 + angSegs + 2, a0 + angSegs + 1);
    }
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUvs, 2));
  topGeo.setIndex(topIdx);
  topGeo.computeVertexNormals();
  const topMesh = new THREE.Mesh(topGeo, soilMat);
  topMesh.name = 'Island_TopSoilTerrace';
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  // -------------------------------------------------------------------------
  // 2. WATERTIGHT ERODED UNDERSIDE CORE
  // -------------------------------------------------------------------------
  const coreRings = 24;
  const coreAng = 72;
  const corePos = [];
  const coreUvs = [];
  const coreIdx = [];
  for (let ri = 0; ri <= coreRings; ri++) {
    const t = ri / coreRings;
    const isApex = ri === coreRings;
    const rScale = isApex ? 0.0 : Math.pow(1.0 - t, 0.78);
    const yBase = -0.14 - Math.pow(t, 1.15) * 9.55;
    for (let ai = 0; ai <= coreAng; ai++) {
      const a = (ai / coreAng) * Math.PI * 2;
      const rEdge = getIslandRadiusAtAngle(a);
      const ledgeStep = Math.sin(t * Math.PI * 7.0) * 0.28 * (1.0 - t);
      const jag = (fbm2(Math.cos(a) * 2.4 + t * 2.1, Math.sin(a) * 2.4 - t * 1.8, 223, 4) - 0.5) * 1.25 * (1.0 - t * 0.5);
      const r = isApex ? 0.0 : Math.max(0.08, rEdge * 0.95 * rScale + ledgeStep + jag);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      corePos.push(x, yBase + (isApex ? 0 : (fbm2(x * 0.25, z * 0.25, 251, 3) - 0.5) * 0.55 * (1.0 - t * 0.3)), z);
      coreUvs.push((ai / coreAng) * 6.0, t * 3.0);
    }
  }
  for (let ri = 0; ri < coreRings; ri++) {
    for (let ai = 0; ai < coreAng; ai++) {
      const a0 = ri * (coreAng + 1) + ai;
      coreIdx.push(a0, a0 + 1, a0 + coreAng + 1, a0 + 1, a0 + coreAng + 2, a0 + coreAng + 1);
    }
  }
  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.Float32BufferAttribute(corePos, 3));
  coreGeo.setAttribute('uv', new THREE.Float32BufferAttribute(coreUvs, 2));
  const coreCols = new Float32Array(corePos.length);
  for (let i = 0; i < corePos.length; i += 3) {
    const py = corePos[i + 1];
    const hT = THREE.MathUtils.clamp((py + 9.7) / 9.7, 0, 1);
    const shade = 0.64 + hT * 0.26;
    coreCols[i] = shade * 1.00;
    coreCols[i + 1] = shade * 0.97;
    coreCols[i + 2] = shade * 0.94;
  }
  coreGeo.setAttribute('color', new THREE.BufferAttribute(coreCols, 3));
  coreGeo.setIndex(coreIdx);
  coreGeo.computeVertexNormals();
  const coreMesh = new THREE.Mesh(coreGeo, rockMat);
  coreMesh.name = 'Island_ErodedRockCore';
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  group.add(coreMesh);

  // -------------------------------------------------------------------------
  // 3. RESTORED ASYMMETRIC BLOCKY STACKED CLIFF TIERS & UNDERSIDE
  //    (Exact original blocky rock massing from the attached 2x3 turnaround!)
  // -------------------------------------------------------------------------
  const blockGroup = new THREE.Group();
  blockGroup.name = 'Island_StratifiedCliffBlocks';
  const blockVariants = [
    createFracturedBlockGeometry(2.7, 2.20, 2.5, 1),
    createFracturedBlockGeometry(2.0, 2.65, 2.2, 2),
    createFracturedBlockGeometry(3.3, 1.90, 2.7, 3),
    createFracturedBlockGeometry(1.7, 2.30, 2.1, 4),
  ];

  let s = 31337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const tiers = [
    // Vary Tier 0 rim block heights by 15–30% (sy: 0.78..1.28) so rim steps organically!
    { count: 40, rMul: 0.955, yOff: -1.32, sMin: [0.72, 0.78, 0.86], sMax: [1.34, 1.28, 1.32], outTilt: 0.09 },
    { count: 32, rMul: 0.825, yOff: -3.26, sMin: [0.80, 0.84, 0.86], sMax: [1.42, 1.30, 1.38], outTilt: 0.16 },
    { count: 26, rMul: 0.610, yOff: -5.45, sMin: [0.82, 0.90, 0.88], sMax: [1.38, 1.34, 1.34], outTilt: 0.22 },
    { count: 18, rMul: 0.375, yOff: -7.58, sMin: [0.80, 0.98, 0.84], sMax: [1.28, 1.38, 1.25], outTilt: 0.28 },
    { count: 12, rMul: 0.200, yOff: -8.68, sMin: [0.72, 0.95, 0.72], sMax: [1.05, 1.25, 1.05], outTilt: 0.32 },
  ];

  tiers.forEach((tier, ti) => {
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + (rand() - 0.5) * 0.14 + ti * 0.23;
      const rEdge = getIslandRadiusAtAngle(a);
      const r = rEdge * tier.rMul * (0.89 + rand() * 0.16);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      const geo = blockVariants[(i * 3 + ti) % blockVariants.length];
      const sx = tier.sMin[0] + rand() * (tier.sMax[0] - tier.sMin[0]);
      const sy = tier.sMin[1] + rand() * (tier.sMax[1] - tier.sMin[1]);
      const sz = tier.sMin[2] + rand() * (tier.sMax[2] - tier.sMin[2]);

      let y = tier.yOff + (rand() - 0.5) * (ti === 0 ? 0.52 : 0.84);
      if (ti === 0) {
        const halfH = (geo.parameters?.height || 2.20) * 0.5 * sy;
        y = Math.min(y, -0.06 - halfH + (rand() - 0.5) * 0.26);
      }

      const mesh = new THREE.Mesh(geo, rockMat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(
        (rand() - 0.5) * 0.09,
        -a + Math.PI * 0.5 + (rand() - 0.5) * 0.20,
        (rand() - 0.5) * 0.08,
      );
      mesh.rotateX(tier.outTilt * (0.65 + rand() * 0.75));
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      blockGroup.add(mesh);
    }
  });

  const keelMesh = new THREE.Mesh(blockVariants[1], rockMat);
  keelMesh.position.set(0.15, -9.15, -0.08);
  keelMesh.rotation.set(Math.PI * 0.08, 0.72, Math.PI * 0.10);
  keelMesh.scale.set(1.52, 1.46, 1.42);
  keelMesh.castShadow = true;
  keelMesh.receiveShadow = true;
  blockGroup.add(keelMesh);
  group.add(blockGroup);

  // -------------------------------------------------------------------------
  // 4. OUTER DIAMOND CORNER & RIM STONE SLABS (1 draw call, flush with top!)
  //    Fills all 4 diamond points (N/S/E/W) & outer flanks cleanly like TOP-DOWN VIEW!
  // -------------------------------------------------------------------------
  const dummy = new THREE.Object3D();
  const cInst = new THREE.Color();
  const plateGeo = createFracturedBlockGeometry(1.85, 0.34, 1.65, 13);
  const plateCount = 128;
  const cornerPlates = new THREE.InstancedMesh(plateGeo, plateMat, plateCount);
  cornerPlates.name = 'Island_OuterCornerStoneSlabs';
  cornerPlates.castShadow = true;
  cornerPlates.receiveShadow = true;
  let plateIdx = 0;
  for (let i = 0; i < plateCount; i++) {
    const a = (i / plateCount) * Math.PI * 2 + (rand() - 0.5) * 0.10;
    const rEdge = getIslandRadiusAtAngle(a);
    // Keep plates strictly outside the bright dusty circular ring AND safely inside cliff rim!
    const rMin = Math.min(rEdge * 0.88, moundRadiusLocal + 2.45);
    const rMax = Math.max(rMin + 0.15, rEdge * 0.91);
    const r = rMin + Math.pow(rand(), 0.72) * (rMax - rMin);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.hypot(x, z) > rEdge * 0.925) continue;
    // Leave carved stream channels clear so slabs don't bridge over the water bed!
    if (getStreamCarveFactor(x, z) > 0.35) continue;
    const baseY = sampleTopY(x, z, rEdge);
    dummy.position.set(x, baseY - 0.08 + rand() * 0.04, z);
    dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
    dummy.scale.set(0.62 + rand() * 0.85, 0.65 + rand() * 0.55, 0.62 + rand() * 0.80);
    dummy.updateMatrix();
    cornerPlates.setMatrixAt(plateIdx, dummy.matrix);
    const sh = 0.86 + rand() * 0.18;
    cInst.setRGB(sh, sh * 0.97, sh * 0.94);
    cornerPlates.setColorAt(plateIdx, cInst);
    plateIdx++;
  }
  cornerPlates.count = plateIdx;
  cornerPlates.instanceMatrix.needsUpdate = true;
  if (cornerPlates.instanceColor) cornerPlates.instanceColor.needsUpdate = true;
  group.add(cornerPlates);

  // -------------------------------------------------------------------------
  // 5. SUBTLE EMBEDDED GRAVEL & EARTH CLODS ON CENTRAL MOUND (zero spiky rubble!)
  // -------------------------------------------------------------------------
  const shardGeo = createGravelShardGeometry(19);
  const shardCount = 280;
  const gravelShards = new THREE.InstancedMesh(shardGeo, clodMat, shardCount);
  gravelShards.name = 'Island_MoundGravelAndClods';
  gravelShards.castShadow = true;
  gravelShards.receiveShadow = true;
  for (let i = 0; i < shardCount; i++) {
    const a = rand() * Math.PI * 2;
    const onMound = i < 220;
    const r = onMound
      ? Math.pow(rand(), 0.72) * (moundRadiusLocal * 0.92)
      : (moundRadiusLocal * 0.95 + rand() * 2.0);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = sampleTopY(x, z, getIslandRadiusAtAngle(a));
    const sc = 0.036 + Math.pow(rand(), 2.2) * 0.095;
    dummy.position.set(x, y - sc * 0.06, z);
    dummy.rotation.set(rand() * 0.35, rand() * Math.PI * 2, rand() * 0.35);
    dummy.scale.set(sc * (0.9 + rand() * 0.8), sc * (0.30 + rand() * 0.25), sc * (0.9 + rand() * 0.8));
    dummy.updateMatrix();
    gravelShards.setMatrixAt(i, dummy.matrix);
    const sh = 0.78 + rand() * 0.20;
    cInst.setRGB(sh * 0.94, sh * 0.89, sh * 0.81);
    gravelShards.setColorAt(i, cInst);
  }
  gravelShards.instanceMatrix.needsUpdate = true;
  if (gravelShards.instanceColor) gravelShards.instanceColor.needsUpdate = true;
  group.add(gravelShards);

  // Subtle horizontal stretch preserving crisp diamond corners from every view
  group.scale.set(scale * 1.06, scale, scale * 1.06);

  function getSurfaceHeight(x, z) {
    const lx = x / (scale * 1.06);
    const lz = z / (scale * 1.06);
    return sampleTopY(lx, lz, getIslandRadiusAtAngle(Math.atan2(lz, lx))) * scale;
  }

  return {
    mesh: group,
    getSurfaceHeight,
    setEnvironment(seasonOrMatrix, snowAmount = 0, rainWetness = 0, seasonStateOpt = null) {
      const isMatrix = Boolean(seasonOrMatrix && seasonOrMatrix.soil && seasonOrMatrix.rock);
      const rSnow = isMatrix ? seasonOrMatrix.rock.snowCover : snowAmount;
      const rWet = isMatrix ? seasonOrMatrix.rock.wetness : rainWetness;
      const rRough = isMatrix ? seasonOrMatrix.rock.roughness : (0.89 - rainWetness * 0.42);
      const sSnow = isMatrix ? seasonOrMatrix.soil.snowCover : snowAmount;
      const sWet = isMatrix ? seasonOrMatrix.soil.wetness : rainWetness;
      const sRough = isMatrix ? seasonOrMatrix.soil.roughness : (0.93 - rainWetness * 0.36);

      for (const m of [rockMat, plateMat]) {
        if (m.userData.uSnowCover) m.userData.uSnowCover.value = rSnow;
        if (m.userData.uRainWetness) m.userData.uRainWetness.value = rWet;
        m.roughness = rRough;
      }
      for (const m of [soilMat, clodMat]) {
        if (m.userData.uSnowCover) m.userData.uSnowCover.value = sSnow;
        if (m.userData.uRainWetness) m.userData.uRainWetness.value = sWet;
        if (seasonStateOpt && m.userData.uSeasonSpring) {
          m.userData.uSeasonSpring.value = seasonStateOpt.spring;
          m.userData.uSeasonSummer.value = seasonStateOpt.summer;
          m.userData.uSeasonAutumn.value = seasonStateOpt.autumn;
          m.userData.uSeasonWinter.value = seasonStateOpt.winter;
        }
        m.roughness = sRough;
      }
    },
    dispose() {
      topGeo.dispose();
      coreGeo.dispose();
      plateGeo.dispose();
      shardGeo.dispose();
      blockVariants.forEach((g) => g.dispose());
      rockMat.dispose();
      plateMat.dispose();
      soilMat.dispose();
      clodMat.dispose();
      rockPBR.map.dispose();
      rockPBR.normalMap.dispose();
      rockPBR.roughnessMap.dispose();
      soilPBR.map.dispose();
      soilPBR.normalMap.dispose();
      soilPBR.roughnessMap.dispose();
    },
  };
}
