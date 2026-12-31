// src/elements/19_autumnMapleSec02.js
// AutumnMaple_Section02_Tree — Standalone Central Autumn Maple Asset
// Strict Exclusions inside this module: NO island, NO soil, NO grass, NO rocks,
// NO pathway, NO water, and NO clouds.
//
// Reference Lock (uploaded_media_0/1/2_1798672262377.jpg):
//   - Slightly leaning gnarled deeply-furrowed grey-brown maple trunk (#5C5248-#8A7E70)
//   - 9 sweeping sinuous surface roots splitting into secondary/tertiary tendrils gripping
//     down smoothly over the Central Soil Mound slope via optional getSurfaceHeight(x, z)
//   - Staggered hierarchical primary/secondary branches + underside twig network
//   - Broad asymmetrical billowing canopy: fuller higher golden-orange dome (left, -X)
//     flowing seamlessly into wider lower crimson/burgundy-wine shoulder (right, +X)
//   - Layered 5-lobed Japanese maple sprays + crisp outer leaves w/ golden backlighting
//   - Bounded 64-leaf WindController-coupled drifting autumn leaf pool (hidden when Leaves Off)
//   - Full RULES.md coupling: WindController, DayNight/Moon, Seasons (Spring/Summer/Autumn/Winter
//     deciduous shedding), Weather (uSnowCover, uRainWetness) & Quality Low fallback.
//
// Pivot / Origin: (0, 0, 0) at the base of the trunk flare.
import * as THREE from 'three';
import { GLSL_BRANCH_WIND_FN } from '../foundation/windController.js';
import {
  getMapleLeafTexture,
  getMapleSprigTextures,
  createMapleLeafGeometry,
  createCrossedSprigGeometry,
} from './05_mapleLeafCards.js';

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x, y, oct = 4) {
  let v = 0, a = 0.5;
  for (let i = 0; i < oct; i++) {
    v += a * vnoise2(x, y);
    x *= 2.05;
    y *= 2.05;
    a *= 0.49;
  }
  return v;
}

/**
 * 512x512 Deeply Furrowed Grey-Brown Weathered Maple Bark PBR (Image 2 #01):
 * Vertical interlocking bark plates, dark deep crevices, cool grey-tan sunlit ridges.
 */
function createGreyBrownBarkPBR(size = 512) {
  const cCol = document.createElement('canvas');
  cCol.width = cCol.height = size;
  const ctx = cCol.getContext('2d');
  const cImg = ctx.createImageData(size, size);
  const rData = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const ang = u * Math.PI * 2;
      const sx = Math.cos(ang) * 2.5 + 3.7;
      const sz = Math.sin(ang) * 2.5 + 6.9;
      const sy = v * 12.0;

      const wx = (fbm2(sx * 1.4 + sy * 0.22, sz * 1.4 - sy * 0.16) - 0.5) * 1.9;
      const wy = (fbm2(sx * 1.2 - sy * 0.18 + 4.3, sz * 1.2 + 2.9) - 0.5) * 1.6;

      const ridges = Math.abs(fbm2(sx * 3.4 + wx, sy * 0.65 + wy, 4) * 2.0 - 1.0);
      const deepFurrow = Math.pow(Math.min(1, ridges * 1.68), 0.78);
      const plateSplit = Math.abs(fbm2(sx * 1.9 + 7.2, sy * 2.8 + wx * 0.7, 3) * 2.0 - 1.0);
      const plate = 0.68 + 0.32 * Math.min(1, plateSplit * 2.4);
      const micro = fbm2(sx * 9.0 + 1.8, sy * 6.5 + sz * 3.2, 3);

      const h = THREE.MathUtils.clamp(deepFurrow * plate * 0.86 + micro * 0.14, 0, 1);
      height[py * size + px] = h;

      // Cool weathered grey-brown maple bark (Image 2 #01)
      let r, g, b;
      if (h < 0.26) {
        const t = h / 0.26;
        r = 28 + (66 - 28) * t;
        g = 23 + (58 - 23) * t;
        b = 19 + (50 - 19) * t;
      } else if (h < 0.70) {
        const t = (h - 0.26) / 0.44;
        r = 66 + (116 - 66) * t;
        g = 58 + (104 - 58) * t;
        b = 50 + (92 - 50) * t;
      } else {
        const t = (h - 0.70) / 0.30;
        r = 116 + (152 - 116) * t;
        g = 104 + (140 - 104) * t;
        b = 92 + (126 - 92) * t;
      }

      const idx = (py * size + px) * 4;
      cImg.data[idx] = Math.round(r);
      cImg.data[idx + 1] = Math.round(g);
      cImg.data[idx + 2] = Math.round(b);
      cImg.data[idx + 3] = 255;

      const rv = Math.round((0.88 + (1.0 - h) * 0.10) * 255);
      rData[idx] = rData[idx + 1] = rData[idx + 2] = Math.min(252, rv);
      rData[idx + 3] = 255;
    }
  }
  ctx.putImageData(cImg, 0, 0);

  // Build crisp normal map directly from height field
  const nData = new Uint8Array(size * size * 4);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 4.4;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 4.4;
      const inv = 1.0 / Math.hypot(dx, dy, 1.0);
      const i = (y * size + x) * 4;
      nData[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nData[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nData[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nData[i + 3] = 255;
    }
  }

  const map = new THREE.CanvasTexture(cCol);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = new THREE.DataTexture(nData, size, size, THREE.RGBAFormat);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(rData, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, normalMap, roughnessMap };
}

/**
 * Creates a smooth tapered TubeGeometry along a CatmullRomCurve3 with bark flare,
 * gnarl wobble & clean arc-length UVs (seamless across roots, limbs & twigs!).
 */
function buildTaperedTubeGeometry(curve, {
  tubularSegments = 22,
  radialSegments = 10,
  rStart = 0.25,
  rEnd = 0.04,
  radiusFn = null,
  gnarl = 0.04,
  seed = 1.0,
  uvVScale = 1.0,
  uvUScale = 1.0,
} = {}) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  const arcLengths = curve.getLengths(tubularSegments);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const baseR = radiusFn ? radiusFn(t) : THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const vCoord = arcLengths[i] * uvVScale;

    for (let j = 0; j <= radialSegments; j++) {
      const ang = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(ang);
      const cos = -Math.cos(ang);

      // Organic fluted bark/buttress ripples tapering toward fine tips
      const flute = Math.sin(ang * 5.0 + seed * 1.9 + t * 2.2) * (1.0 - t * 0.65) * 0.085;
      const wob = (fbm2(Math.cos(ang) * 1.5 + seed, t * 4.5 + Math.sin(ang), 2) - 0.5) * gnarl * (1.0 - t * 0.4);
      const r = Math.max(0.004, baseR * (1.0 + flute) + wob);

      n.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z,
      ).normalize();
      v.copy(p).addScaledVector(n, r);

      positions.push(v.x, v.y, v.z);
      uvs.push((j / radialSegments) * uvUScale, vCoord);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Merges an array of indexed BufferGeometries (matching position/uv/normal) into 1 draw call!
 */
function mergeGeometriesSimple(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const pos = g.attributes.position.array;
    const norm = g.attributes.normal.array;
    const uv = g.attributes.uv.array;
    positions.set(pos, vOff * 3);
    normals.set(norm, vOff * 3);
    uvs.set(uv, vOff * 2);
    if (g.index) {
      const idx = g.index.array;
      for (let k = 0; k < idx.length; k++) indices[iOff + k] = idx[k] + vOff;
      iOff += idx.length;
    } else {
      for (let k = 0; k < g.attributes.position.count; k++) indices[iOff + k] = vOff + k;
      iOff += g.attributes.position.count;
    }
    vOff += g.attributes.position.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * Custom PBR-lit grey-brown bark shader with wind sway, snow caps, wet sheen & moon glow.
 */
function patchBarkMaterial(mat, key) {
  mat.userData.uWindTime = { value: 0 };
  mat.userData.uWindDir = { value: new THREE.Vector2(0.95, 0.31) };
  mat.userData.uWindStrength = { value: 0 };
  mat.userData.uWindTurbulence = { value: 0.38 };
  mat.userData.uWindLowQuality = { value: 0 };
  mat.userData.uSnowCover = { value: 0 };
  mat.userData.uRainWetness = { value: 0 };
  mat.userData.uSeasonSpring = { value: 0 };
  mat.userData.uSeasonSummer = { value: 0 };
  mat.userData.uSeasonAutumn = { value: 1 };
  mat.userData.uSeasonWinter = { value: 0 };
  mat.userData.uFrostRim = { value: 0 };
  mat.userData.uFreeze = { value: 0 };
  mat.userData.uMossOverride = { value: -1.0 };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mat.userData);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL_BRANCH_WIND_FN}\nvarying vec3 vBarkWorldN;\nvarying vec3 vBarkLocalP;\nvarying vec3 vBarkWorldP;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBarkLocalP = position;
        vec3 windOff = computeBranchWindOffset(transformed);
        transformed += windOff;
        vec4 bWp = modelMatrix * vec4(transformed, 1.0);
        vBarkWorldP = bWp.xyz;
        vBarkWorldN = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uSnowCover;
uniform float uRainWetness;
uniform float uSeasonSpring;
uniform float uSeasonSummer;
uniform float uSeasonAutumn;
uniform float uSeasonWinter;
uniform float uFrostRim;
uniform float uFreeze;
uniform float uMossOverride;
varying vec3 vBarkWorldN;
varying vec3 vBarkLocalP;
varying vec3 vBarkWorldP;
float bkH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bkN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(bkH(i),bkH(i+vec2(1,0)),f.x),mix(bkH(i+vec2(0,1)),bkH(i+vec2(1,1)),f.x),f.y);}
float bkFbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<3;i++){v+=a*bkN(p);p=p*2.13+vec2(2.7,1.9);a*=0.48;}return v;}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Default Autumn stays 100% unchanged when weather is clear!
        float bkMacro = bkFbm(vBarkWorldP.xz * 0.85 + vBarkWorldP.y * 0.65);
        float bkFurrow = bkN(vec2(atan(vBarkLocalP.z, vBarkLocalP.x) * 8.0, vBarkLocalP.y * 4.5));
        float upB = smoothstep(0.22, 0.78, vBarkWorldN.y);
        float rootZone = 1.0 - smoothstep(0.5, 2.35, vBarkLocalP.y);
        float limbFork = smoothstep(0.32, 0.82, vBarkWorldN.y) * smoothstep(1.1, 2.8, vBarkLocalP.y);

        // Spring & Summer: damp olive-emerald moss on lower roots & shaded upper limb forks + pale lichen!
        float mossSeason = (uMossOverride >= 0.0) ? uMossOverride : clamp(uSeasonSpring * 0.85 + uSeasonSummer * 0.62, 0.0, 1.0);
        if (mossSeason > 0.005) {
          float mossNoise = smoothstep(0.40, 0.76, bkMacro + bkFurrow * 0.20);
          float mossMask = clamp((rootZone * 0.90 + limbFork * 0.58) * mossNoise * (0.72 + uRainWetness * 0.45), 0.0, 0.88);
          vec3 spMoss = vec3(0.22, 0.40, 0.14);
          vec3 suMoss = vec3(0.18, 0.30, 0.13);
          vec3 lichen = vec3(0.52, 0.58, 0.48);
          vec3 mossCol = mix(suMoss, spMoss, clamp(uSeasonSpring / max(0.01, uSeasonSpring + uSeasonSummer), 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, mossMask * mossSeason * 0.72);
          float lichenMask = smoothstep(0.70, 0.88, bkMacro) * upB * (1.0 - rootZone * 0.4);
          diffuseColor.rgb = mix(diffuseColor.rgb, lichen, lichenMask * mossSeason * 0.32);
        }

        // Rain: darkens deep bark furrows faster than ridges (authentic wet wood contrast!)
        if (uRainWetness > 0.005) {
          float wetDepth = mix(0.44, 0.24, bkFurrow);
          diffuseColor.rgb *= (1.0 - uRainWetness * wetDepth);
        }

        // Winter: subtle cool-slate dry bark tone (zero chalky white without snow/frost!)
        if (uSeasonWinter > 0.005) {
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 0.92, 1.00) + vec3(0.02, 0.03, 0.045), uSeasonWinter * 0.45);
        }

        // Clear Winter rime frost & frozen rain/snow ice glaze on exposed upper branch ridges
        float barkIce = clamp(max(uFrostRim * 0.55, uFreeze * uSnowCover * 0.85), 0.0, 0.92);
        if (barkIce > 0.005) {
          float rimMask = smoothstep(0.30, 0.85, vBarkWorldN.y) * (0.45 + bkMacro * 0.55);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.86, 0.96), rimMask * barkIce * 0.44);
        }

        // Sculpted clumped snow pillows resting naturally on upward boughs, forks & root shoulders!
        if (uSnowCover > 0.005) {
          float clumpN = smoothstep(0.24, 0.78, bkMacro + bkFurrow * 0.18);
          float topMask = smoothstep(0.22, 0.70, vBarkWorldN.y + (bkMacro - 0.5) * 0.24);
          float pillow = clamp(topMask * (0.58 + clumpN * 0.52) * uSnowCover, 0.0, 0.94);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), pillow);
        }`,
      );
  };
  mat.customProgramCacheKey = () => key;
}

/**
 * Custom painterly Japanese Maple Foliage Shader matched to Images 1, 2 & 3:
 *  - Golden-amber-orange (LEFT, -X) -> fiery scarlet-orange (center) -> deep crimson-wine (RIGHT, +X)
 *  - Subtle backlit golden subsurface translucency (Image 2 #09)
 *  - GPU wind waves + per-instance phase flutter + 4-season deciduous Winter shedding
 */
function createMapleFoliageMaterial(map, alphaTest, flutterAmp, groupPhase, groupAmp) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    toneMapped: false,
    uniforms: {
      uMap: { value: map },
      uAlphaTest: { value: alphaTest },
      uTime: { value: 0 },
      uFlutterAmp: { value: flutterAmp },
      uGroupPhase: { value: groupPhase },
      uGroupAmp: { value: groupAmp },
      uWindTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(0.95, 0.31) },
      uWindStrength: { value: 0 },
      uWindTurbulence: { value: 0.38 },
      uWindLowQuality: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.72, 0.45, 0.52).normalize() },
      uSunColor: { value: new THREE.Color('#FFE8B0') },
      uNightFactor: { value: 0 },
      uMoonLux: { value: 0.85 },
      uSeasonSpring: { value: 0 },
      uSeasonSummer: { value: 0 },
      uSeasonAutumn: { value: 1 },
      uSeasonWinter: { value: 0 },
      uWinterShed: { value: 0 },
      uSnowCover: { value: 0 },
      uRainWetness: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aLobeCenter;
      attribute float aLobeRadial;
      attribute float aInstSeed;
      uniform float uTime;
      uniform float uFlutterAmp;
      uniform float uGroupPhase;
      uniform float uGroupAmp;
      ${GLSL_BRANCH_WIND_FN}
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying vec3 vLobeNormal;
      varying vec3 vLobeCenter;
      varying float vLobeRadial;
      varying vec3 vWorldPos;
      varying float vInstSeed;
      varying float vLocalX;
      varying float vLocalY;
      varying vec3 vCrownRel;
      void main() {
        vUv = uv;
        vInstSeed = aInstSeed;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        vec3 instPos = instanceMatrix[3].xyz;
        vLocalX = instPos.x;
        vLocalY = instPos.y;
        vCrownRel = normalize(instPos - vec3(0.0, 3.35, 0.0) + vec3(0.0, 0.001, 0.0));
        vLobeCenter = aLobeCenter;
        vLobeNormal = normalize(instPos - aLobeCenter + vec3(0.0, 0.001, 0.0));
        vLobeRadial = aLobeRadial;

        float distCore = clamp((length(instPos - vec3(0.0, 3.3, 0.0)) - 1.1) / 3.6, 0.14, 1.0);
        float phase = instPos.x * 1.15 + instPos.z * 0.90 + instPos.y * 0.72 + uGroupPhase;
        vec3 bOff = computeBranchWindOffset(instPos);
        float gust = sin(uWindTime * 1.24 - dot(instPos.xz, uWindDir) * 0.45 + uGroupPhase * 0.35) * 0.5 + 0.5;
        float turb = (uWindLowQuality > 0.5) ? 0.0 : _windNoise(vec2(uWindTime * 2.1 + phase * 0.6, instPos.y * 1.1 - uWindTime * 0.7)) * uWindTurbulence;
        float wS = uWindStrength * uGroupAmp * distCore;
        float push = (gust * 0.075 + sin(uWindTime * 1.5 + phase * 0.32) * 0.055 + turb * 0.038) * wS;

        float tipMask = smoothstep(0.0, 1.0, uv.y);
        float flutter = sin(uWindTime * 4.2 + phase * 3.1) * uFlutterAmp * (0.45 + 0.55 * gust) * wS;
        vec3 lp = position;
        lp.x += flutter * tipMask * 0.68;
        lp.z += cos(uWindTime * 3.7 + phase * 2.6) * uFlutterAmp * (0.45 + 0.55 * tipMask) * wS;
        lp.y += sin(uWindTime * 3.0 + phase * 2.1) * uFlutterAmp * 0.28 * wS;

        mat4 modelInst = modelMatrix * instanceMatrix;
        vec4 wp = modelInst * vec4(lp, 1.0);
        wp.xyz += bOff + vec3(uWindDir.x * push, cos(uWindTime * 1.2 + phase * 0.4) * 0.025 * wS, uWindDir.y * push);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelInst) * normal + vec3(flutter * 1.5, 0.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uAlphaTest;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uNightFactor;
      uniform float uMoonLux;
      uniform float uSeasonSpring;
      uniform float uSeasonSummer;
      uniform float uSeasonAutumn;
      uniform float uSeasonWinter;
      uniform float uWinterShed;
      uniform float uSnowCover;
      uniform float uRainWetness;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying vec3 vLobeNormal;
      varying float vLobeRadial;
      varying vec3 vLobeCenter;
      varying vec3 vWorldPos;
      varying float vInstSeed;
      varying float vLocalX;
      varying float vLocalY;
      varying vec3 vCrownRel;

      // 3-stop sun-direction chromatic ramp (cool shadow -> rich mid -> warm sunlit crest)
      vec3 crownRamp(vec3 cShadow, vec3 cMid, vec3 cLit, float t) {
        vec3 m = mix(cShadow, cMid, smoothstep(0.06, 0.54, t));
        return mix(m, cLit, smoothstep(0.46, 0.94, t));
      }

      void main() {
        // Coherent botanical lobe-and-exposure wave (NO random salt-and-pepper confetti!)
        float crownH = clamp((vLocalY - 1.9) / 3.1, 0.0, 1.0);
        float leftSun = clamp((-vLocalX + 2.8) / 7.2, 0.0, 1.0);
        float lobeId = fract(sin(dot(vLobeCenter.xz, vec2(12.9898, 78.233)) + vLobeCenter.y * 4.7) * 43758.5453);
        float turnWave = clamp(
          0.34 * vLobeRadial +
          0.26 * crownH +
          0.22 * lobeId +
          0.18 * leftSun +
          (vInstSeed - 0.5) * 0.14,
          0.0,
          1.0
        );
        // Gradual whole-winter shedding driven by exact calendar winterShed (0..1):
        //   Nov sheds slowly -> Dec/Jan dwindles gradually -> ~6-day full bare peak around Jan 22 -> Feb buds back!
        float keepMask = clamp(0.28 * (1.0 - vLobeRadial) + 0.22 * (1.0 - crownH) + 0.50 * vInstSeed, 0.0, 1.0);
        if (uWinterShed > 0.01 && keepMask < clamp(uWinterShed * 1.04, 0.0, 1.02)) discard;
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < uAlphaTest + uWinterShed * 0.05) discard;

        vec3 n = normalize(vWorldNormal);
        vec3 ln = normalize(vLobeNormal);
        vec3 sunDir = normalize(uSunDir);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);

        float lobeSun = clamp(dot(ln, sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float localSun = clamp(dot(n, sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float topLift = clamp((vLocalY - 1.8) / 3.4, 0.0, 1.0);

        // Inter-leaf ambient occlusion for crisp billowing 3D depth
        float deepAO = 0.42 + 0.58 * pow(clamp(vLobeRadial, 0.0, 1.0), 1.25);

        // Whole-crown sun-direction gradient (mirrors Autumn's bold sculptural contrast across ALL seasons!)
        float sunMix = clamp(lobeSun * 0.55 + localSun * 0.25 + topLift * 0.20, 0.0, 1.0);
        float crownSunDot = clamp(dot(normalize(vCrownRel), sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float seasonSunT = clamp(crownSunDot * 0.52 + lobeSun * 0.26 + localSun * 0.12 + topLift * 0.10, 0.0, 1.0);
        // Subtle warm/cool sunlight color shift (golden sunset vs crisp noon!)
        vec3 sunWarm = mix(vec3(1.0), clamp(uSunColor * 1.08, vec3(0.75), vec3(1.24)), 0.34 * (1.0 - uNightFactor));
        vec3 coolShadowMul = mix(vec3(0.74, 0.86, 1.04), vec3(1.0), smoothstep(0.10, 0.58, seasonSunT));

        // Exact approved Autumn blazing gold-to-crimson crown (100% preserved!)
        vec3 litTint = mix(vec3(0.70, 0.50, 0.52), vec3(1.16, 1.06, 0.94), smoothstep(0.14, 0.88, sunMix));
        vec3 autumnCol = tex.rgb * vColor * litTint * deepAO * 1.18;

        // Shared backlit subsurface translucency mask (thin sunlit outer leaf rims glow vividly!)
        float backTrans = pow(max(0.0, dot(viewDir, -sunDir)), 2.6) * smoothstep(0.50, 1.0, vLobeRadial);
        vec3 transTint = mix(vec3(0.95, 0.16, 0.04), vec3(1.0, 0.62, 0.18), clamp((-vLocalX + 1.5) / 4.5, 0.0, 1.0));
        autumnCol += transTint * backTrans * 0.26 * clamp(uSeasonAutumn, 0.0, 1.0);

        // Rich directional 3-stop shading palettes for ALL non-autumn seasons wrt sun direction:
        //   Shadow side shifts cool & deep (forest teal/pine/plum/umber)
        //   Sunlit side shifts warm & luminous (chartreuse/yellow-green/peach-blush/bronze-gold)
        float sDeepAO = 0.28 + 0.72 * pow(clamp(vLobeRadial, 0.0, 1.0), 1.38);

        vec3 spLimeBase = crownRamp(
          vec3(0.024, 0.125, 0.068),   // deep cool jade-teal shadow
          vec3(0.18, 0.54, 0.095),     // vivid fresh spring green mid
          vec3(0.72, 0.92, 0.18),      // bright sunlit yellow-chartreuse crest!
          seasonSunT
        );
        vec3 spLime = tex.rgb * spLimeBase * coolShadowMul * sunWarm * sDeepAO * 1.24
                    + vec3(0.74, 0.96, 0.20) * backTrans * 0.30;

        float tipBlosRaw = smoothstep(0.76, 0.96, vLobeRadial) * smoothstep(0.50, 0.88, crownH * 0.6 + lobeId * 0.4);
        // Crisp petal cluster transition avoids muddy green+pink olive-brown blending!
        float tipBlos = smoothstep(0.28, 0.72, tipBlosRaw);
        vec3 spBlosBase = crownRamp(
          vec3(0.38, 0.12, 0.24),      // cool plum-rose shadow
          vec3(0.72, 0.32, 0.46),      // crisp cherry-rose mid
          vec3(0.96, 0.62, 0.68),      // warm sunlit peach-blush crest (no white blowout)
          seasonSunT
        );
        vec3 spBlos = tex.rgb * spBlosBase * coolShadowMul * sunWarm * sDeepAO * 1.12
                    + vec3(0.98, 0.54, 0.62) * backTrans * 0.24;
        vec3 spCol = mix(spLime, spBlos, tipBlos * 0.78 * smoothstep(0.25, 0.85, uSeasonSpring));

        vec3 suBase = crownRamp(
          vec3(0.012, 0.088, 0.048),   // deep cool pine/blue-green shadow
          vec3(0.095, 0.36, 0.068),    // rich botanical emerald mid
          vec3(0.52, 0.82, 0.13),      // sunlit warm lime-gold crest!
          seasonSunT
        );
        vec3 suCol = tex.rgb * suBase * coolShadowMul * sunWarm * sDeepAO * 1.26
                   + vec3(0.58, 0.90, 0.16) * backTrans * 0.32;

        vec3 oliveMid = tex.rgb * crownRamp(
          vec3(0.10, 0.18, 0.045),
          vec3(0.42, 0.48, 0.09),
          vec3(0.84, 0.76, 0.18),
          seasonSunT
        ) * coolShadowMul * sunWarm * sDeepAO * 1.16 + vec3(0.82, 0.78, 0.18) * backTrans * 0.24;

        vec3 goldMid = tex.rgb * crownRamp(
          vec3(0.28, 0.14, 0.035),
          vec3(0.72, 0.46, 0.08),
          vec3(0.98, 0.80, 0.22),
          seasonSunT
        ) * coolShadowMul * sunWarm * sDeepAO * 1.16 + vec3(1.0, 0.74, 0.20) * backTrans * 0.26;

        vec3 russetLate = tex.rgb * crownRamp(
          vec3(0.13, 0.045, 0.035),
          vec3(0.40, 0.14, 0.06),
          vec3(0.78, 0.36, 0.12),
          seasonSunT
        ) * coolShadowMul * sunWarm * sDeepAO * 1.12 + vec3(0.86, 0.32, 0.08) * backTrans * 0.18;

        vec3 bronzeBud = tex.rgb * crownRamp(
          vec3(0.16, 0.12, 0.06),
          vec3(0.38, 0.30, 0.10),
          vec3(0.74, 0.66, 0.18),
          seasonSunT
        ) * coolShadowMul * sunWarm * sDeepAO * 1.12 + vec3(0.78, 0.72, 0.20) * backTrans * 0.20;

        vec3 col = autumnCol;
        if (uSeasonSpring > 0.005 && uSeasonSummer > 0.005) {
          // May: blossoms fade cleanly first, then lime matures smoothly to rich summer emerald!
          float mat = smoothstep(turnWave - 0.24, turnWave + 0.24, uSeasonSummer * 1.15);
          col = mix(spLime, suCol, mat);
          col = mix(col, spCol, (1.0 - smoothstep(0.0, 0.55, uSeasonSummer)) * tipBlos * 0.45);
        } else if (uSeasonSummer > 0.005 && uSeasonAutumn > 0.005) {
          // August: Emerald -> Olive -> Golden Yellow -> Autumn Orange/Crimson in coherent lobes!
          float p = smoothstep(1.0 - turnWave - 0.24, 1.0 - turnWave + 0.24, uSeasonAutumn * 1.18);
          vec3 stage1 = mix(suCol, oliveMid, smoothstep(0.0, 0.38, p));
          vec3 stage2 = mix(stage1, goldMid, smoothstep(0.26, 0.66, p));
          col = mix(stage2, autumnCol, smoothstep(0.56, 1.0, p));
        } else if (uSeasonAutumn > 0.005 && uSeasonWinter > 0.005) {
          // November: Autumn orange/crimson deepens smoothly into warm amber-copper-russet (ZERO white wash!)
          float p = smoothstep(turnWave - 0.22, turnWave + 0.22, uSeasonWinter * 1.15);
          col = mix(autumnCol, russetLate, p * 0.90);
        } else if (uSeasonWinter > 0.005 && uSeasonSpring > 0.005) {
          // February: Dry bronze remnants -> olive-bronze buds -> tender lime -> spring green (ZERO white wash!)
          float bud = smoothstep((1.0 - keepMask) - 0.24, (1.0 - keepMask) + 0.24, uSeasonSpring * 1.18);
          vec3 stage1 = mix(russetLate, bronzeBud, smoothstep(0.0, 0.42, bud));
          vec3 stage2 = mix(stage1, spLime, smoothstep(0.32, 0.78, bud));
          col = mix(stage2, spCol, smoothstep(0.68, 1.0, bud));
        } else if (uSeasonSpring > 0.005) {
          col = mix(col, spCol, uSeasonSpring);
        } else if (uSeasonSummer > 0.005) {
          col = mix(col, suCol, uSeasonSummer);
        } else if (uSeasonWinter > 0.005) {
          // Clear winter clings warm weathered bronze-russet leaves; snow white comes STRICTLY from uSnowCover!
          col = mix(autumnCol, russetLate, clamp(uSeasonWinter * 0.92, 0.0, 0.92));
        }
        // Save true pre-snow, pre-rain botanical color so moonlight preserves each season's EXACT hue!
        // (Spring green stays emerald-jade, pink blossoms stay soft rose-pink — NEVER white snow!)
        vec3 leafHue = col;
        float appliedSnow = 0.0;

        // Snowfall attaches organically to leaf tops & curled rims in ANY season!
        if (uSnowCover > 0.005) {
          float snowNoise = fract(sin(dot(vUv * 9.5 + vInstSeed * 17.3, vec2(12.9898, 78.233))) * 43758.5453);
          float topCap = smoothstep(0.18, 0.74, n.y * 0.68 + vUv.y * 0.42) * smoothstep(0.24, 0.88, vLobeRadial + snowNoise * 0.22);
          float flakeRim = smoothstep(0.56, 0.92, snowNoise * 0.55 + vUv.y * 0.45) * uSnowCover;
          appliedSnow = clamp(max(topCap * uSnowCover * 0.82, flakeRim * 0.38), 0.0, 0.84);
          col = mix(col, vec3(0.95, 0.98, 1.0), appliedSnow);
        }
        // Rainwater saturates foliage pigment & beads glossy specular raindrops in ANY season!
        float dropBead = 0.0;
        float wetSpec = 0.0;
        if (uRainWetness > 0.005) {
          vec2 dropCell = floor(vUv * 10.0 + vInstSeed * 23.0);
          vec2 dropF = fract(vUv * 10.0 + vInstSeed * 23.0) - 0.5;
          float dropRnd = fract(sin(dot(dropCell, vec2(41.7, 97.3))) * 43758.5453);
          dropBead = dropRnd > 0.68 ? smoothstep(0.24, 0.04, length(dropF)) : 0.0;
          wetSpec = pow(max(0.0, dot(reflect(-sunDir, n), viewDir)), 18.0) * 0.34;
          col = col * (1.0 - uRainWetness * 0.24) + vec3(0.80, 0.90, 1.0) * (wetSpec + dropBead * 0.42) * uRainWetness;
        }
        if (uNightFactor > 0.005) {
          // True hue-preserving Purkinje moonlight (NO red bias that turned green leaves into autumn!):
          //   - Autumn keeps rich crimson-amber warmth
          //   - Spring/Summer green stays unmistakably emerald-jade
          //   - Spring pink blossoms stay delicate moonlit rose-pink (clearly distinct from icy blue-white snow!)
          //   - Real snow caps reflect cool icy silver-blue; wet rain leaves catch sharp lunar specular glints!
          float moonScale = 0.34 + 0.68 * uMoonLux;
          float isAutumn = clamp(uSeasonAutumn * (1.0 - max(uSeasonSpring, uSeasonSummer)), 0.0, 1.0);
          float isPinkPetal = smoothstep(0.08, 0.28, (leafHue.r - leafHue.g)) * smoothstep(0.02, 0.16, leafHue.b - leafHue.g * 0.65) * uSeasonSpring;
          vec3 moonBalance = mix(vec3(0.30, 0.36, 0.38), vec3(0.38, 0.22, 0.22), isAutumn * 0.65);
          vec3 moonLeaf = leafHue * moonBalance * moonScale;
          // Deepen pink blossom saturation slightly under silver moonlight so petals NEVER wash out white like snow!
          vec3 roseMoon = vec3(leafHue.r * 0.44, leafHue.g * 0.20, leafHue.b * 0.32) * moonScale;
          moonLeaf = mix(moonLeaf, roseMoon, clamp(isPinkPetal, 0.0, 1.0));
          // Slightly lift pure green channels so green canopy reads clearly emerald/jade under Full Moon
          float greenDom = smoothstep(0.03, 0.18, leafHue.g - max(leafHue.r, leafHue.b) * 0.85);
          moonLeaf = mix(moonLeaf, leafHue * vec3(0.24, 0.44, 0.32) * moonScale, greenDom * 0.85);
          // Separate crisp icy blue-white strictly for ACTUAL snow caps (not blossoms!)
          vec3 moonSnow = vec3(0.50, 0.60, 0.78) * moonScale;
          vec3 moonCol = mix(moonLeaf, moonSnow, appliedSnow);
          // Gentle hue-matched lunar rim reflection (never washes pink into white!)
          float mEdge = pow(smoothstep(0.45, 1.0, sunMix), 2.2) * pow(smoothstep(0.52, 1.0, vLobeRadial), 2.2);
          vec3 rimTint = mix(leafHue * 1.15, vec3(0.52, 0.64, 0.86), 0.28 + appliedSnow * 0.55);
          moonCol += rimTint * mEdge * 0.12 * uMoonLux * (1.0 - uRainWetness * 0.25);
          // Cool silver lunar reflection on wet raindrops & soaked leaf surfaces
          if (uRainWetness > 0.005) {
            moonCol = moonCol * (1.0 - uRainWetness * 0.18)
                    + vec3(0.42, 0.56, 0.80) * (wetSpec * 1.35 + dropBead * 0.52) * uRainWetness * moonScale;
          }
          col = mix(col, moonCol, uNightFactor);
        }

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

// Color ramp matched precisely to Hero Image 1 & 2 #04/#05:
// Golden-yellow/amber (left, -X) -> fiery orange -> scarlet -> deep crimson/burgundy-wine (right, +X)!
const AUTUMN_STOPS = [
  { t: 0.00, col: new THREE.Color('#FAD062') }, // luminous golden-yellow (left sunlit crest!)
  { t: 0.18, col: new THREE.Color('#F69C30') }, // honey amber-orange
  { t: 0.36, col: new THREE.Color('#EE5A1B') }, // fiery tangerine-orange
  { t: 0.56, col: new THREE.Color('#CC2215') }, // rich scarlet red
  { t: 0.78, col: new THREE.Color('#961318') }, // deep crimson
  { t: 1.00, col: new THREE.Color('#6A0E16') }, // rich burgundy-crimson (never dead black!)
];

function sampleLeftToRightGradient(t, out) {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  for (let i = 0; i < AUTUMN_STOPS.length - 1; i++) {
    const a = AUTUMN_STOPS[i], b = AUTUMN_STOPS[i + 1];
    if (c >= a.t && c <= b.t) {
      return out.copy(a.col).lerp(b.col, (c - a.t) / (b.t - a.t));
    }
  }
  return out.copy(AUTUMN_STOPS[AUTUMN_STOPS.length - 1].col);
}

// Broad asymmetrical billowing canopy lobes matched to Hero Image 1 & 2x3 Turnaround!
// Left (-X): higher rounded golden-orange crown; Right (+X): wider sweeping lower crimson shoulder!
const SEC02_CANOPY_LOBES = [
  // Left Wing (golden-orange, elevated dome!)
  { c: [-3.55, 3.65, 0.25], r: [1.38, 1.15, 1.32], w: 1.32 },
  { c: [-2.85, 4.45, 0.35], r: [1.42, 1.18, 1.30], w: 1.44 },
  { c: [-3.20, 3.45, -1.05], r: [1.28, 1.06, 1.20], w: 1.08 },
  { c: [-2.50, 2.85, 1.45], r: [1.28, 1.02, 1.22], w: 1.16 },
  { c: [-2.40, 3.55, -1.85], r: [1.24, 1.02, 1.18], w: 1.02 },
  { c: [-2.70, 2.38, 0.20], r: [1.25, 0.92, 1.15], w: 1.10 },

  // Central High Dome (blending honey-orange into fiery scarlet!)
  { c: [-1.55, 4.88, -0.05], r: [1.56, 1.22, 1.42], w: 1.56 },
  { c: [-1.35, 4.65, -1.35], r: [1.32, 1.08, 1.24], w: 1.10 },
  { c: [-0.95, 4.82, 1.05], r: [1.36, 1.08, 1.24], w: 1.22 },
  { c: [-1.20, 2.92, 0.30], r: [1.42, 1.06, 1.28], w: 1.28 },
  { c: [0.05, 4.92, -0.05], r: [1.68, 1.18, 1.50], w: 1.62 },
  { c: [1.18, 4.52, 0.42], r: [1.42, 1.08, 1.30], w: 1.34 },
  { c: [-0.45, 4.42, -1.05], r: [1.42, 1.06, 1.28], w: 1.24 },
  { c: [0.22, 3.52, 0.22], r: [1.60, 1.12, 1.44], w: 1.48 },
  { c: [0.28, 3.38, -1.15], r: [1.40, 1.04, 1.26], w: 1.16 },
  { c: [1.62, 4.02, -0.05], r: [1.34, 1.04, 1.26], w: 1.24 },

  // Deep 360° Front & Back Fill Lobes (Turnaround Left/Right/Top-Down!)
  { c: [0.45, 3.38, 2.25], r: [1.40, 1.08, 1.28], w: 1.32 },
  { c: [1.75, 3.04, 1.98], r: [1.30, 1.04, 1.20], w: 1.14 },
  { c: [-1.05, 3.16, 2.15], r: [1.34, 1.06, 1.22], w: 1.20 },
  { c: [-0.15, 4.18, 1.65], r: [1.40, 1.04, 1.26], w: 1.20 },
  { c: [-0.30, 3.42, -2.35], r: [1.42, 1.08, 1.28], w: 1.28 },
  { c: [1.55, 3.02, -2.10], r: [1.30, 1.02, 1.18], w: 1.12 },
  { c: [-1.45, 3.24, -2.18], r: [1.28, 1.02, 1.18], w: 1.12 },
  { c: [0.22, 4.15, -1.68], r: [1.38, 1.04, 1.24], w: 1.16 },

  // Right Sweeping Low Crimson Shoulder (extends wider & lower on +X, open gap underneath!)
  { c: [2.52, 3.14, 0.12], r: [1.44, 1.10, 1.30], w: 1.40 },
  { c: [3.48, 2.94, 0.16], r: [1.48, 1.14, 1.34], w: 1.54 },
  { c: [4.18, 2.66, 0.08], r: [1.28, 1.02, 1.18], w: 1.24 },
  { c: [3.10, 2.86, 1.24], r: [1.24, 0.98, 1.14], w: 1.12 },
  { c: [3.18, 2.80, -1.08], r: [1.24, 0.98, 1.14], w: 1.12 },
  { c: [2.42, 2.48, 0.24], r: [1.22, 0.92, 1.10], w: 1.10 },
];

export function createAutumnMapleSec02({
  scale = 1.95,
  getSurfaceHeight = null,
  anchorY = 0,
  sprigCount = 3400,
  edgeLeafCount = 2600,
  driftingCount = 68,
} = {}) {
  const group = new THREE.Group();
  group.name = 'AutumnMaple_Section02_Tree';

  let s = 51973;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Convert world mound surface height into local unscaled tree Y so every root grips tightly!
  function localGroundY(lx, lz) {
    if (!getSurfaceHeight) {
      // Gentle default mound slope for standalone Tree Only isolation view (Image 1!)
      const r = Math.hypot(lx, lz);
      return -Math.min(0.65, r * 0.14);
    }
    const wy = getSurfaceHeight(lx * scale, lz * scale);
    return (wy - anchorY) / scale;
  }

  // -------------------------------------------------------------------------
  // 1. TRUNK, PRIMARY/SECONDARY BRANCHES & GRIPPING FLARING SURFACE ROOTS
  //    Merged into a single crisp PBR draw call (Image 2 #01, #02, #03, #06, #08!)
  // -------------------------------------------------------------------------
  const barkPBR = createGreyBrownBarkPBR(512);
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    normalMap: barkPBR.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: barkPBR.roughnessMap,
    roughness: 0.90,
    metalness: 0.0,
  });
  patchBarkMaterial(barkMat, 'sec02-grey-bark-v1');

  const woodGeos = [];

  // Slightly leaning gnarled trunk with tapered base cap & upper fork taper (zero blunt stumps!)
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.28, -0.18, -0.01),
    new THREE.Vector3(-0.24, 0.06, 0.01),
    new THREE.Vector3(-0.06, 0.70, 0.04),
    new THREE.Vector3(0.12, 1.38, 0.01),
    new THREE.Vector3(0.10, 2.02, -0.02),
    new THREE.Vector3(0.06, 2.48, -0.04),
  ]);
  woodGeos.push(buildTaperedTubeGeometry(trunkCurve, {
    tubularSegments: 28,
    radialSegments: 16,
    radiusFn: (t) => {
      if (t < 0.08) return THREE.MathUtils.lerp(0.06, 0.48, t / 0.08);
      if (t > 0.84) return THREE.MathUtils.lerp(0.18, 0.05, (t - 0.84) / 0.16);
      const nt = (t - 0.08) / 0.76;
      const flare = Math.pow(Math.max(0, 1.0 - nt * 2.8), 2.1) * 0.24;
      return THREE.MathUtils.lerp(0.40, 0.18, Math.pow(nt, 0.85)) + flare;
    },
    gnarl: 0.052,
    seed: 0.5,
    uvVScale: 0.65,
    uvUScale: 2.0,
  }));

  // 9 sweeping sinuous flaring surface roots + forked secondary & tertiary tendrils (Image 2 #02/#08!)
  const rootAngles = [0.05, 0.68, 1.35, 2.02, 2.68, 3.36, 4.02, 4.68, 5.38];
  rootAngles.forEach((baseA, ri) => {
    const reach = 1.95 + (ri % 3) * 0.42 + rand() * 0.28;
    const sway = (rand() - 0.5) * 0.55;
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const u = k / 5;
      const a = baseA + sway * Math.sin(u * Math.PI * 1.15);
      const r = THREE.MathUtils.lerp(0.16, reach, u);
      const lx = Math.cos(a) * r - 0.20 * (1 - u);
      const lz = Math.sin(a) * r;
      // Start smoothly inside trunk buttress, arch slightly proud over dirt, dive cleanly at tip!
      const gy = localGroundY(lx, lz);
      const arch = k === 0 ? 0.36 : (k === 1 ? 0.16 : (k === 2 ? 0.09 : (k === 3 ? 0.04 : (k === 4 ? -0.02 : -0.10))));
      pts.push(new THREE.Vector3(lx, gy + arch, lz));
    }
    const rCurve = new THREE.CatmullRomCurve3(pts);
    woodGeos.push(buildTaperedTubeGeometry(rCurve, {
      tubularSegments: 16,
      radialSegments: 8,
      rStart: 0.18 + (ri % 2) * 0.03,
      rEnd: 0.026,
      gnarl: 0.028,
      seed: 10 + ri * 2.3,
      uvVScale: 0.85,
      uvUScale: 1.0,
    }));

    // Secondary forked surface tendrils gripping off each main root!
    for (let fi = 0; fi < 2; fi++) {
      const splitU = 0.42 + fi * 0.24 + (rand() - 0.5) * 0.08;
      const sp = rCurve.getPointAt(splitU);
      const forkAng = baseA + (fi === 0 ? 1 : -1) * (0.42 + rand() * 0.28);
      const fLen = 0.65 + rand() * 0.55;
      const fPts = [sp.clone()];
      for (let m = 1; m <= 3; m++) {
        const fu = m / 3;
        const fx = sp.x + Math.cos(forkAng + (rand() - 0.5) * 0.3) * fLen * fu;
        const fz = sp.z + Math.sin(forkAng + (rand() - 0.5) * 0.3) * fLen * fu;
        const fy = localGroundY(fx, fz) + (m === 1 ? 0.04 : (m === 2 ? 0.0 : -0.08));
        fPts.push(new THREE.Vector3(fx, fy, fz));
      }
      woodGeos.push(buildTaperedTubeGeometry(new THREE.CatmullRomCurve3(fPts), {
        tubularSegments: 9,
        radialSegments: 6,
        rStart: 0.068 - fi * 0.015,
        rEnd: 0.012,
        gnarl: 0.012,
        seed: 40 + ri * 4 + fi,
        uvVScale: 1.1,
      }));
    }
  });

  // Staggered primary, secondary & underside spreading branches (Image 1 & Image 2 #03/#06!)
  const branchDefs = [
    // Sweeping Left Elbow Arm (starts deep inside trunk centerline for seamless junction!)
    { pts: [[0.04, 1.34, 0.01], [-0.52, 1.82, 0.14], [-1.22, 2.24, 0.24], [-2.02, 2.86, 0.16], [-2.78, 3.55, 0.08]], r0: 0.22, r1: 0.045 },
    { pts: [[-1.08, 2.16, 0.20], [-1.62, 2.74, 0.72], [-2.18, 3.35, 1.05]], r0: 0.105, r1: 0.032 },
    { pts: [[-1.18, 2.22, 0.18], [-1.85, 2.72, -0.68], [-2.42, 3.30, -1.12]], r0: 0.10, r1: 0.030 },
    { pts: [[-1.85, 2.75, 0.18], [-2.68, 2.95, 0.85], [-3.25, 3.12, 1.18]], r0: 0.072, r1: 0.022 },

    // Two clean central rising limbs (forking inside upper dome!)
    { pts: [[0.10, 1.88, -0.02], [-0.22, 2.48, -0.10], [-0.58, 3.22, -0.22], [-0.95, 4.08, -0.16]], r0: 0.17, r1: 0.042 },
    { pts: [[0.14, 1.92, 0.01], [0.42, 2.54, 0.14], [0.72, 3.28, 0.28], [1.02, 4.05, 0.18]], r0: 0.17, r1: 0.042 },
    { pts: [[-0.42, 2.92, -0.18], [-0.46, 3.42, -1.25], [-0.48, 3.92, -2.08]], r0: 0.095, r1: 0.028 },
    { pts: [[0.58, 2.98, 0.22], [0.56, 3.46, 1.32], [0.48, 3.95, 2.08]], r0: 0.095, r1: 0.028 },

    // Right-Center Sweeping J-Hook Bough (starts deep inside trunk fork!)
    { pts: [[0.14, 1.36, 0.03], [1.04, 1.94, 0.18], [1.32, 2.48, 0.22], [1.46, 3.12, 0.12], [1.38, 3.68, -0.04]], r0: 0.16, r1: 0.036 },

    // Iconic Long Horizontal Right Arm (frames open sunlit air space beneath crimson shoulder!)
    { pts: [[0.12, 1.36, 0.02], [0.78, 1.54, 0.10], [1.62, 1.50, 0.12], [2.46, 1.72, 0.08], [3.26, 2.02, 0.06], [3.95, 2.38, 0.04]], r0: 0.195, r1: 0.038 },
    { pts: [[1.96, 1.60, 0.10], [2.58, 2.18, 0.88], [3.12, 2.68, 1.24]], r0: 0.10, r1: 0.028 },
    { pts: [[2.06, 1.62, 0.08], [2.66, 2.16, -0.82], [3.22, 2.66, -1.16]], r0: 0.10, r1: 0.028 },
    // Fine dark underside crooked twigs visible cleanly under the right arm (Image 1!)
    { pts: [[1.38, 1.51, 0.11], [1.44, 1.22, 0.15], [1.30, 1.00, 0.18]], r0: 0.028, r1: 0.008 },
    { pts: [[1.44, 1.22, 0.15], [1.66, 1.12, 0.14]], r0: 0.017, r1: 0.006 },
    { pts: [[1.74, 1.53, 0.12], [1.66, 1.28, 0.14]], r0: 0.020, r1: 0.007 },
  ];

  branchDefs.forEach((bd, bi) => {
    woodGeos.push(buildTaperedTubeGeometry(
      new THREE.CatmullRomCurve3(bd.pts.map((p) => new THREE.Vector3(...p))),
      {
        tubularSegments: 16,
        radialSegments: 9,
        rStart: bd.r0,
        rEnd: bd.r1,
        gnarl: 0.032,
        seed: 80 + bi * 3.1,
        uvVScale: 0.72,
      },
    ));
  });

  const mergedWoodGeo = mergeGeometriesSimple(woodGeos);
  const woodMesh = new THREE.Mesh(mergedWoodGeo, barkMat);
  woodMesh.name = 'Sec02_GnarledTrunkRootsBranches';
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  group.add(woodMesh);

  // -------------------------------------------------------------------------
  // 2. ASYMMETRICAL GOLDEN-TO-CRIMSON MAPLE CANOPY (Images 1, 2 & 3!)
  // -------------------------------------------------------------------------
  const totalW = SEC02_CANOPY_LOBES.reduce((acc, l) => acc + l.w, 0);
  const pickLobe = () => {
    let pick = rand() * totalW;
    for (let i = 0; i < SEC02_CANOPY_LOBES.length; i++) {
      pick -= SEC02_CANOPY_LOBES[i].w;
      if (pick <= 0) return { lobe: SEC02_CANOPY_LOBES[i], idx: i };
    }
    return { lobe: SEC02_CANOPY_LOBES[SEC02_CANOPY_LOBES.length - 1], idx: SEC02_CANOPY_LOBES.length - 1 };
  };

  const cTmp = new THREE.Color();
  function evalGradientColor(px, py, pz, radialNorm) {
    // Organic 3D left (-X gold) -> right (+X deep crimson) ramp (mirrors accurately on BACK view!)
    const horiz = THREE.MathUtils.clamp((px + 3.8) / 8.2, 0, 1);
    const heightShift = (4.9 - py) * 0.075; // sunlit gold high, wine-crimson lower undersides!
    const swirl = (fbm2(px * 0.65 + pz * 0.42, py * 0.72 - pz * 0.35, 3) - 0.5) * 0.38;
    const innerDeep = (1.0 - radialNorm) * 0.16;
    const t = THREE.MathUtils.clamp(horiz * 0.86 + heightShift + swirl + innerDeep + (rand() - 0.5) * 0.12, 0, 1);
    sampleLeftToRightGradient(t, cTmp);
    return cTmp.multiplyScalar(0.95 + rand() * 0.10);
  }

  const sprigTextures = getMapleSprigTextures();
  const sprigGeo = createCrossedSprigGeometry(0.98);
  const perVar = Math.floor(sprigCount / sprigTextures.length);
  const dummy = new THREE.Object3D();
  const front = new THREE.Vector3(0, 0, 1);
  const outward = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const crownCenter = new THREE.Vector3(0.0, 3.85, 0.0);
  const foliageMats = [];
  const foliageMeshes = [];

  const depthMats = [];

  /**
   * Matching cutout customDepthMaterial for maple sprigs & edge leaves so EVERY visible leaf
   * casts accurate dappled shadows reflecting live wind sway AND the exact winterShed curve!
   */
  const createMapleDepthMaterial = (tex, alphaTest, foliageMat, key) => {
    const dm = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: tex,
      alphaTest,
      side: THREE.DoubleSide,
    });
    dm.onBeforeCompile = (shader) => {
      // Share live uniform objects directly with the foliage ShaderMaterial (zero per-frame JS copy!)
      shader.uniforms.uWinterShed = foliageMat.uniforms.uWinterShed;
      shader.uniforms.uWindTime = foliageMat.uniforms.uWindTime;
      shader.uniforms.uWindDir = foliageMat.uniforms.uWindDir;
      shader.uniforms.uWindStrength = foliageMat.uniforms.uWindStrength;
      shader.uniforms.uWindTurbulence = foliageMat.uniforms.uWindTurbulence;
      shader.uniforms.uWindLowQuality = foliageMat.uniforms.uWindLowQuality;
      shader.uniforms.uGroupPhase = foliageMat.uniforms.uGroupPhase;
      shader.uniforms.uGroupAmp = foliageMat.uniforms.uGroupAmp;
      shader.uniforms.uFlutterAmp = foliageMat.uniforms.uFlutterAmp;
      shader.uniforms.uAlphaTest = foliageMat.uniforms.uAlphaTest;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute vec3 aLobeCenter;
           attribute float aLobeRadial;
           attribute float aInstSeed;
           uniform float uFlutterAmp;
           uniform float uGroupPhase;
           uniform float uGroupAmp;
           ${GLSL_BRANCH_WIND_FN}
           varying float vShadKeep;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec3 _ipS = vec3(0.0);
           #ifdef USE_INSTANCING
             _ipS = instanceMatrix[3].xyz;
           #endif
           float _crownH = clamp((_ipS.y - 2.0) / 3.8, 0.0, 1.0);
           vShadKeep = clamp(0.28 * (1.0 - aLobeRadial) + 0.22 * (1.0 - _crownH) + 0.50 * aInstSeed, 0.0, 1.0);

           float _distCore = clamp((length(_ipS - vec3(0.0, 3.3, 0.0)) - 1.1) / 3.6, 0.14, 1.0);
           float _ph = _ipS.x * 1.15 + _ipS.z * 0.90 + _ipS.y * 0.72 + uGroupPhase;
           vec3 _bOffS = computeBranchWindOffset(_ipS);
           float _gustS = sin(uWindTime * 1.24 - dot(_ipS.xz, uWindDir) * 0.45 + uGroupPhase * 0.35) * 0.5 + 0.5;
           float _turbS = (uWindLowQuality > 0.5) ? 0.0 : _windNoise(vec2(uWindTime * 2.1 + _ph * 0.6, _ipS.y * 1.1 - uWindTime * 0.7)) * uWindTurbulence;
           float _wS = uWindStrength * uGroupAmp * _distCore;
           float _pushS = (_gustS * 0.075 + sin(uWindTime * 1.5 + _ph * 0.32) * 0.055 + _turbS * 0.038) * _wS;
           float _tipS = smoothstep(0.0, 1.0, uv.y);
           float _flS = sin(uWindTime * 4.2 + _ph * 3.1) * uFlutterAmp * (0.45 + 0.55 * _gustS) * _wS;
           transformed.x += _flS * _tipS * 0.68;
           transformed.z += cos(uWindTime * 3.7 + _ph * 2.6) * uFlutterAmp * (0.45 + 0.55 * _tipS) * _wS;
           transformed.y += sin(uWindTime * 3.0 + _ph * 2.1) * uFlutterAmp * 0.28 * _wS;`,
        )
        .replace(
          '#include <project_vertex>',
          `vec4 mvPosition = vec4(transformed, 1.0);
           #ifdef USE_INSTANCING
             vec4 _wpSh = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
           #else
             vec4 _wpSh = modelMatrix * vec4(transformed, 1.0);
           #endif
           _wpSh.xyz += _bOffS + vec3(uWindDir.x * _pushS, cos(uWindTime * 1.2 + _ph * 0.4) * 0.025 * _wS, uWindDir.y * _pushS);
           mvPosition = viewMatrix * _wpSh;
           gl_Position = projectionMatrix * mvPosition;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWinterShed;
           uniform float uAlphaTest;
           varying float vShadKeep;`,
        )
        .replace(
          '#include <alphatest_fragment>',
          `if (uWinterShed > 0.01 && vShadKeep < clamp(uWinterShed * 1.04, 0.0, 1.02)) discard;
           if (diffuseColor.a < uAlphaTest + uWinterShed * 0.05) discard;`,
        );
    };
    dm.customProgramCacheKey = () => key;
    depthMats.push(dm);
    return dm;
  };

  sprigTextures.forEach((tex, vIdx) => {
    const count = vIdx === sprigTextures.length - 1 ? sprigCount - perVar * (sprigTextures.length - 1) : perVar;
    const mat = createMapleFoliageMaterial(tex, 0.38, 0.08, vIdx * 1.4, 0.90 + vIdx * 0.1);
    foliageMats.push(mat);
    const geo = sprigGeo.clone();
    const lc = new Float32Array(count * 3);
    const lr = new Float32Array(count);
    const seeds = new Float32Array(count);
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = `Sec02_MapleSprigs_v${vIdx + 1}`;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.customDepthMaterial = createMapleDepthMaterial(tex, 0.38, mat, `sec02-maple-depth-v${vIdx}`);

    for (let i = 0; i < count; i++) {
      const { lobe } = pickLobe();
      const [cx, cy, cz] = lobe.c;
      const [rx, ry, rz] = lobe.r;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const isCore = rand() < 0.25;
      const rr = isCore ? 0.28 + 0.36 * rand() : 0.62 + 0.42 * Math.pow(rand(), 0.78);
      const dx = Math.sin(phi) * Math.cos(theta);
      const dy = Math.cos(phi);
      const dz = Math.sin(phi) * Math.sin(theta);
      const px = cx + dx * rx * rr;
      const py = cy + dy * ry * rr;
      const pz = cz + dz * rz * rr;

      lc[i * 3] = cx;
      lc[i * 3 + 1] = cy;
      lc[i * 3 + 2] = cz;
      lr[i] = Math.min(1, rr);
      seeds[i] = rand();

      outward.set(dx / rx, dy / ry, dz / rz).normalize();
      tmpV.set(px - crownCenter.x, (py - crownCenter.y) * 0.9, pz - crownCenter.z).normalize();
      outward.lerp(tmpV, 0.35).normalize();

      dummy.position.set(px, py, pz);
      dummy.quaternion.setFromUnitVectors(front, outward);
      dummy.rotateZ(rand() * Math.PI * 2);
      dummy.rotateX((rand() - 0.5) * 0.65);
      dummy.rotateY((rand() - 0.5) * 0.65);
      dummy.scale.setScalar(isCore ? (0.90 + rand() * 0.38) : (0.66 + rand() * 0.46));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, evalGradientColor(px, py, pz, Math.min(1, rr)));
    }
    geo.setAttribute('aLobeCenter', new THREE.InstancedBufferAttribute(lc, 3));
    geo.setAttribute('aLobeRadial', new THREE.InstancedBufferAttribute(lr, 1));
    geo.setAttribute('aInstSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    foliageMeshes.push(mesh);
  });

  // Outer lacy individual 5-lobed maple leaf silhouette cards
  const leafGeo = createMapleLeafGeometry(0.32);
  const edgeMat = createMapleFoliageMaterial(getMapleLeafTexture(), 0.38, 0.125, 4.2, 1.15);
  foliageMats.push(edgeMat);
  const eLc = new Float32Array(edgeLeafCount * 3);
  const eLr = new Float32Array(edgeLeafCount);
  const eSeeds = new Float32Array(edgeLeafCount);
  const edgeLeaves = new THREE.InstancedMesh(leafGeo, edgeMat, edgeLeafCount);
  edgeLeaves.name = 'Sec02_MapleEdgeLeaves';
  edgeLeaves.frustumCulled = false;
  edgeLeaves.castShadow = true;
  edgeLeaves.receiveShadow = false;
  edgeLeaves.customDepthMaterial = createMapleDepthMaterial(edgeMat.uniforms.uMap.value, 0.38, edgeMat, 'sec02-edge-depth-v1');

  for (let i = 0; i < edgeLeafCount; i++) {
    const { lobe } = pickLobe();
    const [cx, cy, cz] = lobe.c;
    const [rx, ry, rz] = lobe.r;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const rr = 0.88 + rand() * 0.28;
    const dx = Math.sin(phi) * Math.cos(theta);
    const dy = Math.cos(phi);
    const dz = Math.sin(phi) * Math.sin(theta);
    const px = cx + dx * rx * rr;
    const py = cy + dy * ry * rr;
    const pz = cz + dz * rz * rr;

    eLc[i * 3] = cx;
    eLc[i * 3 + 1] = cy;
    eLc[i * 3 + 2] = cz;
    eLr[i] = Math.min(1, rr);
    eSeeds[i] = rand();

    outward.set(dx / rx, dy / ry, dz / rz).normalize();
    dummy.position.set(px, py, pz);
    dummy.quaternion.setFromUnitVectors(front, outward);
    dummy.rotateZ(rand() * Math.PI * 2);
    dummy.rotateX((rand() - 0.5) * 0.9);
    dummy.rotateY((rand() - 0.5) * 0.9);
    dummy.scale.setScalar(0.70 + rand() * 0.55);
    dummy.updateMatrix();
    edgeLeaves.setMatrixAt(i, dummy.matrix);
    edgeLeaves.setColorAt(i, evalGradientColor(px, py, pz, 0.98));
  }
  leafGeo.setAttribute('aLobeCenter', new THREE.InstancedBufferAttribute(eLc, 3));
  leafGeo.setAttribute('aLobeRadial', new THREE.InstancedBufferAttribute(eLr, 1));
  leafGeo.setAttribute('aInstSeed', new THREE.InstancedBufferAttribute(eSeeds, 1));
  edgeLeaves.instanceMatrix.needsUpdate = true;
  if (edgeLeaves.instanceColor) edgeLeaves.instanceColor.needsUpdate = true;
  group.add(edgeLeaves);
  foliageMeshes.push(edgeLeaves);

  // -------------------------------------------------------------------------
  // 3. OPTIONAL BOUNDED DRIFTING MAPLE LEAF PARTICLES (Image 1 & Image 2 #07!)
  //    Toggled cleanly via Leaves On/Off; drifts along shared WindController!
  // -------------------------------------------------------------------------
  const driftGeo = createMapleLeafGeometry(0.24);
  const driftMat = new THREE.MeshBasicMaterial({
    map: getMapleLeafTexture(),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    transparent: false,
  });
  const driftMesh = new THREE.InstancedMesh(driftGeo, driftMat, driftingCount);
  driftMesh.name = 'Sec02_DriftingMapleLeaves';
  driftMesh.visible = false; // default OFF per RULES.md §5!
  driftMesh.frustumCulled = false;
  driftMesh.castShadow = true;
  driftMesh.receiveShadow = false;
  const driftDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: driftMat.map,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  driftMesh.customDepthMaterial = driftDepthMat;
  depthMats.push(driftDepthMat);

  const driftData = [];
  const cLeafA = new THREE.Color();
  const cLeafB = new THREE.Color();
  const cLeafC = new THREE.Color();
  const cLeafD = new THREE.Color();
  const cSpLime = new THREE.Color('#6BB832');
  const cSpPink = new THREE.Color('#DE86A2');
  const cSuGreen = new THREE.Color('#2E8A22');
  const cOliveMid = new THREE.Color('#969222');
  const cGoldMid = new THREE.Color('#E8A622');
  const cRusset = new THREE.Color('#8E3618');
  const cBronzeBud = new THREE.Color('#7C6B28');
  let matchTreeColors = true;
  let lastLeafSeason = { spring: 0, summer: 0, autumn: 1, winter: 0 };
  let lastLeafMixStats = { mode: 'autumn', greenPct: 0, pinkPct: 0, autumnPct: 100, russetPct: 0 };

  const updateDriftingLeafColors = () => {
    const s = lastLeafSeason;
    const sp = s.spring || 0;
    const su = s.summer || 0;
    const au = s.autumn ?? 1;
    const wi = s.winter || 0;

    // Strict pink-blossom regulation: pink petals drop ONLY when blossoms actually exist on the tree!
    //   - Peak Spring (sp > 0.25, no winter): up to ~20% crisp blush-pink, ~80% fresh green
    //   - Spring -> Summer (May): fades cleanly to 0% pink as blossoms drop before green summer
    //   - Winter / Feb buds / Summer / Autumn / Nov: strictly 0% pink!
    let pinkThreshold = 2.0; // > 1.0 means zero leaves become pink
    if (matchTreeColors && sp > 0.25 && wi < 0.005) {
      const springPresence = THREE.MathUtils.smoothstep(sp, 0.25, 0.85);
      const summerFade = su > 0.005 ? (1.0 - THREE.MathUtils.smoothstep(su, 0.0, 0.50)) : 1.0;
      const blossomShare = 0.20 * springPresence * summerFade;
      if (blossomShare > 0.01) pinkThreshold = 1.0 - blossomShare;
    }

    let pinkCount = 0;
    let greenCount = 0;
    let autumnCount = 0;
    let russetCount = 0;

    for (let i = 0; i < driftingCount; i++) {
      const p = driftData[i];
      if (!matchTreeColors) {
        sampleLeftToRightGradient(p.gradT, cTmp);
        driftMesh.setColorAt(i, cTmp);
        autumnCount++;
        continue;
      }
      sampleLeftToRightGradient(p.gradT, cLeafA);
      const isBlossomPetal = p.blossomBias >= pinkThreshold;

      if (sp > 0.005 && su > 0.005) {
        // May: Spring -> Summer (blossoms fade out completely before mid-May)
        if (isBlossomPetal) {
          cTmp.copy(cSpPink);
          pinkCount++;
        } else {
          const mat = THREE.MathUtils.smoothstep(su * 1.15, p.turnWave - 0.22, p.turnWave + 0.22);
          cTmp.copy(cSpLime).lerp(cSuGreen, mat);
          greenCount++;
        }
      } else if (su > 0.005 && au > 0.005) {
        // August: Emerald -> Olive -> Gold -> Autumn (ZERO pink!)
        const prog = THREE.MathUtils.smoothstep(au * 1.18, (1.0 - p.turnWave) - 0.22, (1.0 - p.turnWave) + 0.22);
        cLeafC.copy(cSuGreen).lerp(cOliveMid, THREE.MathUtils.smoothstep(prog, 0.0, 0.38));
        cLeafD.copy(cLeafC).lerp(cGoldMid, THREE.MathUtils.smoothstep(prog, 0.26, 0.66));
        cTmp.copy(cLeafD).lerp(cLeafA, THREE.MathUtils.smoothstep(prog, 0.56, 1.0));
        if (prog < 0.45) greenCount++;
        else autumnCount++;
      } else if (au > 0.005 && wi > 0.005) {
        // November: Autumn -> Russet (ZERO pink!)
        const prog = THREE.MathUtils.smoothstep(wi * 1.15, p.turnWave - 0.22, p.turnWave + 0.22);
        cTmp.copy(cLeafA).lerp(cRusset, prog * 0.90);
        if (prog > 0.5) russetCount++;
        else autumnCount++;
      } else if (wi > 0.005 && sp > 0.005) {
        // February: Russet remnants -> Bronze buds -> Fresh lime (NO pink blossoms on winter buds!)
        const bud = THREE.MathUtils.smoothstep(sp * 1.18, p.turnWave - 0.24, p.turnWave + 0.24);
        cLeafC.copy(cRusset).lerp(cBronzeBud, THREE.MathUtils.smoothstep(bud, 0.0, 0.42));
        cTmp.copy(cLeafC).lerp(cSpLime, THREE.MathUtils.smoothstep(bud, 0.32, 1.0));
        if (bud > 0.55) greenCount++;
        else russetCount++;
      } else if (sp > 0.005) {
        if (isBlossomPetal) {
          cTmp.copy(cSpPink);
          pinkCount++;
        } else {
          cLeafB.copy(cSpLime);
          cTmp.copy(cLeafA).lerp(cLeafB, sp);
          greenCount++;
        }
      } else if (su > 0.005) {
        cTmp.copy(cLeafA).lerp(cSuGreen, su);
        greenCount++;
      } else if (wi > 0.005) {
        cTmp.copy(cLeafA).lerp(cRusset, wi * 0.92);
        russetCount++;
      } else {
        cTmp.copy(cLeafA);
        autumnCount++;
      }
      driftMesh.setColorAt(i, cTmp);
    }
    const tot = Math.max(1, driftingCount);
    lastLeafMixStats = {
      mode: !matchTreeColors ? 'manual' : (pinkCount > 0 ? 'spring_blossom' : (greenCount > Math.max(autumnCount, russetCount) ? 'green' : (russetCount > autumnCount ? 'russet' : 'autumn'))),
      count: driftingCount,
      greenPct: Math.round((greenCount / tot) * 100),
      pinkPct: Math.round((pinkCount / tot) * 100),
      autumnPct: Math.round((autumnCount / tot) * 100),
      russetPct: Math.round((russetCount / tot) * 100),
    };
    if (driftMesh.instanceColor) driftMesh.instanceColor.needsUpdate = true;
  };

  for (let i = 0; i < driftingCount; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 1.4 + rand() * 3.8;
    const gradT = rand() * 0.92;
    const p = {
      x: Math.cos(a) * rad,
      y: 0.6 + rand() * 3.2,
      z: Math.sin(a) * rad,
      vy: 0.28 + rand() * 0.34,
      rx: rand() * Math.PI * 2,
      ry: rand() * Math.PI * 2,
      rz: rand() * Math.PI * 2,
      vr: (rand() - 0.5) * 1.6,
      phase: rand() * Math.PI * 2,
      scale: 0.72 + rand() * 0.62,
      gradT,
      turnWave: rand(),
      blossomBias: (i * 0.6180339887) % 1,
    };
    driftData.push(p);
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.rx, p.ry, p.rz);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    driftMesh.setMatrixAt(i, dummy.matrix);
    sampleLeftToRightGradient(gradT, cTmp);
    driftMesh.setColorAt(i, cTmp);
  }
  driftMesh.instanceMatrix.needsUpdate = true;
  if (driftMesh.instanceColor) driftMesh.instanceColor.needsUpdate = true;
  group.add(driftMesh);

  group.scale.setScalar(scale);

  let canopyCastShadows = true;
  let driftCastShadows = true;

  return {
    mesh: group,
    setDriftingVisible(on) {
      driftMesh.visible = Boolean(on);
    },
    setWoodVisible(on) {
      woodMesh.visible = Boolean(on);
    },
    setCanopyVisible(on) {
      for (const m of foliageMeshes) m.visible = Boolean(on);
    },
    setCanopyShadows(on) {
      canopyCastShadows = Boolean(on);
      for (const m of foliageMeshes) m.castShadow = canopyCastShadows;
    },
    setDriftingShadows(on) {
      driftCastShadows = Boolean(on);
      driftMesh.castShadow = driftCastShadows;
    },
    setWinterShedOverride(val) {
      if (val === null || val === undefined) return;
      for (const m of foliageMats) m.uniforms.uWinterShed.value = THREE.MathUtils.clamp(Number(val), 0, 1);
    },
    setAdminTreeOverrides({ winterShed = null, canopySnow = null, barkSnow = null, barkMoss = null, barkWet = null } = {}) {
      if (winterShed !== null && Number.isFinite(winterShed)) {
        const ws = THREE.MathUtils.clamp(Number(winterShed), 0, 1);
        for (const m of foliageMats) m.uniforms.uWinterShed.value = ws;
      }
      if (canopySnow !== null && Number.isFinite(canopySnow)) {
        const cs = THREE.MathUtils.clamp(Number(canopySnow), 0, 1);
        for (const m of foliageMats) m.uniforms.uSnowCover.value = cs;
      }
      if (barkSnow !== null && Number.isFinite(barkSnow) && barkMat.userData.uSnowCover) {
        barkMat.userData.uSnowCover.value = THREE.MathUtils.clamp(Number(barkSnow), 0, 1);
      }
      if (barkMat.userData.uMossOverride) {
        barkMat.userData.uMossOverride.value = (barkMoss !== null && Number.isFinite(barkMoss))
          ? THREE.MathUtils.clamp(Number(barkMoss), 0, 1)
          : -1.0;
      }
      if (barkWet !== null && Number.isFinite(barkWet) && barkMat.userData.uRainWetness) {
        const bw = THREE.MathUtils.clamp(Number(barkWet), 0, 1);
        barkMat.userData.uRainWetness.value = bw;
        barkMat.roughness = Math.max(0.36, 0.90 - bw * 0.48);
      }
    },
    update(elapsed, dt = 0.016, windState = null) {
      for (const m of foliageMats) m.uniforms.uTime.value = elapsed;
      if (!driftMesh.visible) return;
      const leafWeight = windState?.elements?.leaves ? (windState.elements.leaves.enabled ? windState.elements.leaves.weight : 0) : 1;
      const rawStr = windState?.rawStrength ?? windState?.effectiveStrength ?? 0;
      const wStr = rawStr * leafWeight;
      const wRad = THREE.MathUtils.degToRad(windState?.direction ?? 18);
      const wx = Math.cos(wRad) * wStr * 1.15;
      const wz = Math.sin(wRad) * wStr * 1.15;
      const gust = 0.75 + 0.35 * Math.sin(elapsed * 1.45);
      for (let i = 0; i < driftingCount; i++) {
        const p = driftData[i];
        p.x += (wx * gust + Math.sin(elapsed * 1.35 + p.phase) * 0.28 * (0.5 + wStr * 0.6)) * dt;
        p.z += (wz * gust + Math.cos(elapsed * 1.1 + p.phase) * 0.24 * (0.5 + wStr * 0.6)) * dt;
        p.y -= p.vy * (0.85 + Math.min(0.8, wStr * 0.22)) * dt;
        p.rx += p.vr * (0.8 + wStr * 0.6) * dt;
        p.ry += p.vr * 0.7 * (0.8 + wStr * 0.6) * dt;
        if (p.y < -0.25) {
          // Respawn upwind across the active canopy volume
          const a = (i * 2.399 + elapsed) % (Math.PI * 2);
          const rad = 1.6 + ((i * 37) % 100) * 0.036;
          p.x = Math.cos(a) * rad - Math.cos(wRad) * Math.min(2.2, wStr * 0.9);
          p.y = 3.2 + (i % 5) * 0.35;
          p.z = Math.sin(a) * rad - Math.sin(wRad) * Math.min(2.2, wStr * 0.9);
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        driftMesh.setMatrixAt(i, dummy.matrix);
      }
      driftMesh.instanceMatrix.needsUpdate = true;
    },
    setWind(shared) {
      if (!shared) return;
      const b = barkMat.userData;
      if (b.uWindTime) b.uWindTime.value = shared.uWindTime.value;
      if (b.uWindDir) b.uWindDir.value.copy(shared.uWindDir.value);
      if (b.uWindStrength) b.uWindStrength.value = shared.uWindStrength.value;
      if (b.uWindTurbulence) b.uWindTurbulence.value = shared.uWindTurbulence.value;
      if (b.uWindLowQuality) b.uWindLowQuality.value = shared.uWindLowQuality.value;
      for (const m of foliageMats) {
        m.uniforms.uWindTime.value = shared.uWindTime.value;
        m.uniforms.uWindDir.value.copy(shared.uWindDir.value);
        m.uniforms.uWindStrength.value = shared.uWindStrength.value;
        m.uniforms.uWindTurbulence.value = shared.uWindTurbulence.value;
        m.uniforms.uWindLowQuality.value = shared.uWindLowQuality.value;
      }
    },
    setSun(sunDir, sunColor, nightFactor = 0, moonLux = 0.85) {
      for (const m of foliageMats) {
        m.uniforms.uSunDir.value.copy(sunDir).normalize();
        if (sunColor) m.uniforms.uSunColor.value.copy(sunColor);
        m.uniforms.uNightFactor.value = nightFactor;
        m.uniforms.uMoonLux.value = moonLux;
      }
      // Keep drifting leaves naturally dimmed under moonlight while preserving their exact seasonal hue!
      const dLum = THREE.MathUtils.lerp(1.0, 0.30 + 0.36 * moonLux, nightFactor);
      driftMat.color.setRGB(dLum * THREE.MathUtils.lerp(1.0, 0.90, nightFactor), dLum, dLum * THREE.MathUtils.lerp(1.0, 1.08, nightFactor));
    },
    setEnvironment(seasonState, barkSnow = 0, barkWet = 0, canopySnow = barkSnow, canopyWet = barkWet, barkFrost = 0, iceFreeze = 0) {
      if (barkMat.userData.uSnowCover) barkMat.userData.uSnowCover.value = barkSnow;
      if (barkMat.userData.uRainWetness) barkMat.userData.uRainWetness.value = barkWet;
      if (barkMat.userData.uSeasonSpring) barkMat.userData.uSeasonSpring.value = seasonState.spring || 0;
      if (barkMat.userData.uSeasonSummer) barkMat.userData.uSeasonSummer.value = seasonState.summer || 0;
      if (barkMat.userData.uSeasonAutumn) barkMat.userData.uSeasonAutumn.value = seasonState.autumn ?? 1;
      if (barkMat.userData.uSeasonWinter) barkMat.userData.uSeasonWinter.value = seasonState.winter || 0;
      if (barkMat.userData.uFrostRim) barkMat.userData.uFrostRim.value = barkFrost;
      if (barkMat.userData.uFreeze) barkMat.userData.uFreeze.value = iceFreeze;
      const shineDrop = Math.max(barkWet * 0.44, iceFreeze * barkSnow * 0.28);
      barkMat.roughness = Math.max(0.38, 0.90 - shineDrop);
      for (const m of foliageMats) {
        m.uniforms.uSeasonSpring.value = seasonState.spring;
        m.uniforms.uSeasonSummer.value = seasonState.summer;
        m.uniforms.uSeasonAutumn.value = seasonState.autumn ?? 1;
        m.uniforms.uSeasonWinter.value = seasonState.winter;
        m.uniforms.uWinterShed.value = seasonState.winterShed ?? (seasonState.winter * 0.72);
        m.uniforms.uSnowCover.value = canopySnow;
        m.uniforms.uRainWetness.value = canopyWet;
      }
      lastLeafSeason = {
        spring: seasonState.spring || 0,
        summer: seasonState.summer || 0,
        autumn: seasonState.autumn ?? 1,
        winter: seasonState.winter || 0,
      };
      updateDriftingLeafColors();
    },
    setMatchTreeLeaves(on) {
      matchTreeColors = Boolean(on);
      updateDriftingLeafColors();
    },
    getDriftingLeafMix() {
      return { ...lastLeafMixStats, visible: driftMesh.visible };
    },
    dispose() {
      mergedWoodGeo.dispose();
      sprigGeo.dispose();
      leafGeo.dispose();
      driftGeo.dispose();
      barkMat.dispose();
      driftMat.dispose();
      barkPBR.map.dispose();
      barkPBR.normalMap.dispose();
      barkPBR.roughnessMap.dispose();
      foliageMats.forEach((m) => m.dispose());
      depthMats.forEach((dm) => dm.dispose());
      foliageMeshes.forEach((mesh) => mesh.geometry.dispose());
    },
  };
}
