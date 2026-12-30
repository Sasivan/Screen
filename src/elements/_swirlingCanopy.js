// _swirlingCanopy.js — Reworked Proportions, Crisp Japanese Maple Sprigs & GPU Traveling Wind Waves!
// Features:
//  - Lower, fuller, rounder 3-tier billowing crown cradling the compact bonsai trunk (matches lettra.dev!)
//  - GPU vertex-shader traveling breeze wave sweeping left -> right with per-instance unique flutter phase
//  - Shimmering sunlit normal shift as individual leaves twist in the autumn wind
//  - Rich honey-gold, fiery vermilion-orange, coral-rose backlit right lobe & deep ruby collar shadows
import * as THREE from 'three';
import {
  getMapleLeafTexture,
  getMapleSprigTextures,
  createMapleLeafGeometry,
  createCrossedSprigGeometry,
} from './05_mapleLeafCards.js';
import { GLSL_BRANCH_WIND_FN } from '../foundation/windController.js';

function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = c000 + (c100 - c000) * fx;
  const x10 = c010 + (c110 - c010) * fx;
  const x01 = c001 + (c101 - c001) * fx;
  const x11 = c011 + (c111 - c011) * fx;

  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;
  return y0 + (y1 - y0) * fz;
}

function fbm3(x, y, z) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < 3; i++) {
    sum += noise3(x * freq, y * freq, z * freq) * amp;
    freq *= 2.08;
    amp *= 0.5;
  }
  return sum;
}

// Measured directly from uploaded_media_1798630842712.jpg (exact sRGB hex -> linear calibration!)
const COLOR_STOPS = [
  { t: 0.00, color: new THREE.Color('#F6BE4A') }, // sunlit upper-left warm gold (#EDC37B-#F6BE4A)
  { t: 0.14, color: new THREE.Color('#F28B2A') }, // bright tangerine-gold (#F18D3E)
  { t: 0.28, color: new THREE.Color('#F85E1E') }, // blazing fiery orange (#F86A29)
  { t: 0.48, color: new THREE.Color('#D12412') }, // intense pure scarlet (#C12715-#D12412)
  { t: 0.68, color: new THREE.Color('#A61614') }, // rich crimson (#AC2918-#870E0D)
  { t: 0.85, color: new THREE.Color('#680E12') }, // deep cherry-wine (#761315)
  { t: 1.00, color: new THREE.Color('#28090B') }, // ultra-deep shadow crevice (#250C0E!)
];

function sampleAutumnRamp(t, outColor) {
  const clamped = Math.max(0, Math.min(1, t));
  for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
    const a = COLOR_STOPS[i];
    const b = COLOR_STOPS[i + 1];
    if (clamped >= a.t && clamped <= b.t) {
      const f = (clamped - a.t) / (b.t - a.t);
      return outColor.copy(a.color).lerp(b.color, f);
    }
  }
  return outColor.copy(COLOR_STOPS[COLOR_STOPS.length - 1].color);
}

/**
 * Custom painterly GPU-animated foliage shader:
 * - Traveling wind gust wave rolls across the canopy from left (-X) to right (+X)
 * - Per-instance unique phase & flutter intensity driven by distance from trunk center
 * - Delicate tip ripple & subtle normal tilt shimmer as individual leaves rustle!
 */
function createWindyPainterlyMaterial(map, alphaTest = 0.40, flutterAmp = 0.095, groupPhase = 0.0, groupAmp = 1.0) {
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
      uWindStrength: { value: 0.58 },
      uWindTurbulence: { value: 0.38 },
      uWindLowQuality: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(-0.69, 0.56, 0.46).normalize() },
      uRimDir: { value: new THREE.Vector3(0.55, 0.32, -0.76).normalize() },
      uSunColor: { value: new THREE.Color('#FFECBC') },
      uSunElev: { value: 0.35 },
      uNightFactor: { value: 0.0 },
      uMoonLux: { value: 0.85 },
      uSeasonSpring: { value: 0.0 },
      uSeasonSummer: { value: 0.0 },
      uSeasonWinter: { value: 0.0 },
      uSnowCover: { value: 0.0 },
      uRainWetness: { value: 0.0 },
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
      varying float vShimmer;
      varying vec3 vLocalCrownPos;
      varying vec3 vLobeNormal;
      varying float vLobeRadial;
      varying vec3 vWorldPos;
      varying float vInstSeed;
      void main() {
        vUv = uv;
        vInstSeed = aInstSeed;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif

        vec3 instPos = instanceMatrix[3].xyz;
        vLocalCrownPos = instPos - vec3(0.0, 3.45, 0.0);
        vLobeNormal = normalize(instPos - aLobeCenter + vec3(0.0, 0.001, 0.0));
        vLobeRadial = aLobeRadial;
        float distFromCore = clamp((length(instPos - vec3(0.0, 3.2, 0.0)) - 1.2) / 3.4, 0.15, 1.0);
        float phase = instPos.x * 1.15 + instPos.z * 0.88 + instPos.y * 0.72 + uGroupPhase;

        // Organic branch-coupled sway + directional gusts + per-group turbulence
        vec3 branchOff = computeBranchWindOffset(instPos);
        float gustWave = sin(uWindTime * 1.22 - dot(instPos.xz, uWindDir) * 0.48 + uGroupPhase * 0.4) * 0.5 + 0.5;
        float turb = (uWindLowQuality > 0.5)
          ? 0.0
          : _windNoise(vec2(uWindTime * 2.25 + phase * 0.65, instPos.y * 1.15 - uWindTime * 0.8)) * uWindTurbulence;
        float wScale = uWindStrength * uGroupAmp * distFromCore;

        float clumpPush = (gustWave * 0.08 + sin(uWindTime * 1.55 + phase * 0.34) * 0.06 + turb * 0.04) * wScale;
        float swayX = uWindDir.x * clumpPush;
        float swayZ = uWindDir.y * clumpPush + cos(uWindTime * 1.12 + phase * 0.28) * 0.03 * wScale;
        float swayY = cos(uWindTime * 1.22 + phase * 0.45) * 0.03 * wScale;

        float tipMask = smoothstep(0.0, 1.0, uv.y);
        float flutter = sin(uWindTime * 4.4 + phase * 3.1) * uFlutterAmp * (0.45 + 0.55 * gustWave + 0.35 * abs(turb)) * wScale;
        vec3 localPos = position;
        localPos.x += flutter * tipMask * 0.72;
        localPos.z += cos(uWindTime * 3.9 + phase * 2.7) * uFlutterAmp * (0.45 + 0.55 * tipMask) * wScale;
        localPos.y += sin(uWindTime * 3.1 + phase * 2.2) * uFlutterAmp * 0.32 * wScale;

        mat4 modelInst = modelMatrix * instanceMatrix;
        vec4 worldPos = modelInst * vec4(localPos, 1.0);
        worldPos.xyz += branchOff + vec3(swayX, swayY, swayZ);
        vWorldPos = worldPos.xyz;

        vec3 baseN = normalize(mat3(modelInst) * normal);
        vWorldNormal = normalize(baseN + vec3(flutter * 1.8, sin(uWindTime * 2.8 + phase) * 0.10 * uWindStrength, swayZ * 1.4));
        vShimmer = clamp(gustWave * tipMask * wScale, 0.0, 1.0);

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uAlphaTest;
      uniform vec3 uSunDir;
      uniform vec3 uRimDir;
      uniform vec3 uSunColor;
      uniform float uSunElev;
      uniform float uNightFactor;
      uniform float uMoonLux;
      uniform float uSeasonSpring;
      uniform float uSeasonSummer;
      uniform float uSeasonWinter;
      uniform float uSnowCover;
      uniform float uRainWetness;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying float vShimmer;
      varying vec3 vLocalCrownPos;
      varying vec3 vLobeNormal;
      varying float vLobeRadial;
      varying vec3 vWorldPos;
      varying float vInstSeed;
      void main() {
        // Authentic deciduous Japanese maple winter shedding:
        // Progressively sheds to 100% clean bare branches in full Winter (ZERO ghost leaf confetti!)
        if (uSeasonWinter > 0.03 && vInstSeed < clamp(uSeasonWinter * 1.18, 0.0, 1.0)) discard;
        vec4 tex = texture2D(uMap, vUv);
        float effAlphaTest = uAlphaTest + uSeasonWinter * 0.14;
        if (tex.a < effAlphaTest) discard;
        vec3 n = normalize(vWorldNormal);
        vec3 ln = normalize(vLobeNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 sunDir = normalize(uSunDir);

        // PRECISION-CALIBRATED SHADE INTENSITY (matches lettra.dev measured lo15=#250C0E, p50=#C12715, hi15=#F86A29, sat=0.90!)
        vec3 crownDir = normalize(vLocalCrownPos + vec3(0.0, 0.30, 0.0));
        float crownRadius = clamp(length(vLocalCrownPos / vec3(4.1, 2.1, 3.1)), 0.0, 1.0);

        float crownSun = clamp(dot(crownDir, sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float lobeSun = clamp(dot(ln, sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float localSun = clamp(dot(n, sunDir) * 0.5 + 0.5, 0.0, 1.0);

        float combinedSun = clamp(crownSun * 0.36 + lobeSun * 0.44 + localSun * 0.20, 0.0, 1.0);
        // High-contrast anime sunlight separation: deep shadow pockets right behind bright fiery orange tips!
        float midBright = smoothstep(0.18, 0.78, combinedSun);
        float sunMask = smoothstep(0.46, 0.90, combinedSun);
        float shadowMask = 1.0 - smoothstep(0.06, 0.54, combinedSun);

        // Self-shadow cast from main sunlit crown across the lower far side (kept gentle so right lobe stays rich crimson!)
        float awayFromSun = clamp(-dot(vLocalCrownPos, normalize(vec3(sunDir.x, 0.0, sunDir.z))) / 4.0, 0.0, 1.0);
        float lowerOcc = clamp(1.0 - smoothstep(-1.1, 0.85, vLocalCrownPos.y), 0.0, 1.0);
        float selfShadow = awayFromSun * lowerOcc * 0.36;

        // Exact linear stops calibrated to hit measured lettra.dev averages:
        // upper_left=#E47432(l=142), center=#C12816(l=76), right_top=#AC2918(l=70), crevice=#28090B
        vec3 creviceWine = vec3(0.055, 0.008, 0.010); // rich dark cherry-wine (never dead black!)
        vec3 scarletCore = vec3(0.78, 0.024, 0.010);  // intense pure scarlet red (#C82816!)
        vec3 fieryOrange = vec3(1.00, 0.140, 0.018);  // blazing fiery orange (#F86A29!)
        vec3 sunlitGold  = mix(vec3(1.00, 0.62, 0.12), uSunColor, 0.14); // warm golden-peach

        // Crisp inter-leaf micro-occlusion (3D thickness WITHOUT crushing right lobe!)
        float deepAO = 0.46 + 0.54 * pow(clamp(vLobeRadial, 0.0, 1.0), 1.25);

        vec3 base = mix(vColor, scarletCore, 0.56);
        vec3 col = mix(creviceWine, base, clamp(midBright * 1.24 - selfShadow * 0.48, 0.0, 1.0));

        // Fiery orange-red tips on sun-facing lobes (including upper rim of right shoulder!)
        float orangeKiss = smoothstep(0.42, 0.86, lobeSun) * smoothstep(0.46, 1.0, vLobeRadial) * (0.42 + 0.58 * crownSun);
        col = mix(col, fieryOrange, clamp(orangeKiss * 0.62, 0.0, 0.62));

        // Golden-amber highlights strictly on upper-left direct-sun outer leaf tips!
        float goldKiss = sunMask * smoothstep(0.64, 1.0, vLobeRadial) * smoothstep(0.56, 0.96, crownSun);
        col = mix(col, sunlitGold, clamp(goldKiss * 0.64, 0.0, 0.60));

        // Backlit subsurface translucency through thin outer maple leaves
        float backScatter = pow(max(0.0, dot(viewDir, -sunDir)), 2.5) * smoothstep(0.46, 1.0, vLobeRadial);
        col += mix(vec3(0.98, 0.28, 0.04), uSunColor, 0.28) * backScatter * 0.46;

        // Subtle cool-rose backlit highlight tucked inside right crimson shadows
        float rim = pow(clamp(dot(n, uRimDir) * 0.5 + 0.5, 0.0, 1.0), 2.8);
        col += vec3(0.085, 0.015, 0.028) * shadowMask * rim * vLobeRadial;

        float elevGain = 1.26 + 0.16 * uSunElev;
        col = tex.rgb * col * deepAO * elevGain * (0.97 + 0.06 * vShimmer);

        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(luma), col, 1.04);

        // Reversible Four-Season Palette Shift (Autumn is 0,0,0 -> 100% original!)
        if (uSeasonSpring > 0.005) {
          // Vibrant young spring lime-emerald leaves with sunlit chartreuse tips & crisp cherry-pink buds
          vec3 spDeep = vec3(0.08, 0.30, 0.05);
          vec3 spMid = vec3(0.24, 0.66, 0.10);
          vec3 spBright = vec3(0.56, 0.92, 0.18);
          float spLit = clamp(combinedSun * 0.90 + 0.10, 0.0, 1.0);
          vec3 spCol = mix(spDeep, spMid, smoothstep(0.08, 0.58, spLit));
          spCol = mix(spCol, spBright, smoothstep(0.50, 0.95, spLit) * smoothstep(0.45, 0.98, vLobeRadial));
          float blossomTip = smoothstep(0.76, 0.98, vLobeRadial) * smoothstep(0.42, 0.90, crownSun) * smoothstep(0.55, 0.90, fract(vInstSeed * 7.3));
          spCol = mix(spCol, vec3(1.0, 0.62, 0.78), blossomTip * 0.72);
          col = mix(col, tex.rgb * spCol * (0.62 + 0.52 * deepAO) * (1.14 + 0.18 * uSunElev), uSeasonSpring);
        }
        if (uSeasonSummer > 0.005) {
          vec3 suDeep = vec3(0.04, 0.18, 0.04);
          vec3 suBright = vec3(0.24, 0.62, 0.12);
          vec3 suCol = mix(suDeep, suBright, clamp(combinedSun * 0.86 + 0.14, 0.0, 1.0));
          col = mix(col, tex.rgb * suCol * deepAO * (1.08 + 0.2 * uSunElev), uSeasonSummer);
        }
        if (uSeasonWinter > 0.005) {
          // Sparse delicate frosted crystal tufts clinging to outer twigs
          vec3 wiCol = mix(vec3(0.72, 0.82, 0.94), vec3(0.96, 0.98, 1.0), clamp(localSun * 0.6 + 0.4, 0.0, 1.0));
          col = mix(col, tex.rgb * wiCol, uSeasonWinter * 0.96);
        }
        if (uSnowCover > 0.005) {
          float topCap = smoothstep(0.18, 0.78, dot(n, vec3(0.0, 1.0, 0.0))) * smoothstep(0.38, 0.92, vLobeRadial);
          col = mix(col, vec3(0.92, 0.96, 1.0), topCap * uSnowCover * 0.88);
        }
        if (uRainWetness > 0.005) {
          float wetSpec = pow(max(0.0, dot(reflect(-sunDir, n), viewDir)), 18.0) * 0.28;
          col = col * (1.0 - uRainWetness * 0.20) + vec3(0.75, 0.86, 1.0) * wetSpec * uRainWetness;
        }

        // Cohesive Night Moonlight grading (deep midnight crimson + subtle crisp silver outer rim!)
        if (uNightFactor > 0.005) {
          vec3 moonBase = mix(vec3(0.010, 0.006, 0.018), col * vec3(0.24, 0.10, 0.18), 0.78);
          float moonEdge = pow(smoothstep(0.45, 1.0, combinedSun), 2.2) * pow(smoothstep(0.55, 1.0, vLobeRadial), 2.6);
          vec3 silverRim = vec3(0.055, 0.095, 0.19) * moonEdge * (0.12 + 0.95 * uMoonLux);
          vec3 nightCol = moonBase * (0.26 + 0.78 * uMoonLux) + silverRim;
          col = mix(col, nightCol, uNightFactor);
        }

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

// Balanced, harmonious 3-tier billowing maple proportions (works from Front, Back, Left, Right, 3/4, Top-Down!):
// - Slightly fuller & smoother upper-left crest, gently lowered center peak (y ≈ 4.92)
// - Tucked-in, rounder lower-right shoulder lobe (no flat stretched shelf!)
const CANOPY_LOBES = [
  // Tier 1: Left golden-amber & red sunlit wing (draped lower around left elbow!)
  { c: [-3.48, 3.24, 0.22], r: [1.32, 1.08, 1.24], w: 1.24, bias: -0.22 },
  { c: [-2.96, 4.10, 0.42], r: [1.30, 1.08, 1.18], w: 1.32, bias: -0.25 },
  { c: [-3.32, 3.26, -0.88], r: [1.22, 1.00, 1.12], w: 0.98, bias: -0.16 },
  { c: [-2.56, 2.64, 1.36], r: [1.20, 0.98, 1.12], w: 1.08, bias: -0.02 },
  { c: [-2.46, 3.24, -1.62], r: [1.20, 0.98, 1.12], w: 0.96, bias: -0.10 },
  { c: [-2.78, 2.22, 0.36], r: [1.22, 0.90, 1.10], w: 1.08, bias: 0.14 },

  // Tier 2: Fuller lowered central vermilion dome (cradling upper branches snugly!)
  { c: [-1.78, 4.46, -0.08], r: [1.48, 1.14, 1.34], w: 1.44, bias: -0.12 },
  { c: [-1.92, 4.24, -1.20], r: [1.24, 1.00, 1.14], w: 0.98, bias: -0.08 },
  { c: [-1.26, 4.62, 0.78], r: [1.30, 1.02, 1.18], w: 1.18, bias: -0.10 },
  { c: [-1.46, 2.62, 0.34], r: [1.34, 1.00, 1.20], w: 1.22, bias: 0.16 },
  { c: [-0.14, 4.66, -0.04], r: [1.64, 1.12, 1.46], w: 1.56, bias: 0.02 },
  { c: [0.96, 4.32, 0.46], r: [1.38, 1.02, 1.24], w: 1.26, bias: 0.10 },
  { c: [-0.64, 4.30, -0.80], r: [1.38, 1.02, 1.22], w: 1.18, bias: 0.04 },
  { c: [0.16, 3.30, 0.24], r: [1.56, 1.10, 1.38], w: 1.42, bias: 0.16 },
  { c: [0.24, 3.18, -1.00], r: [1.38, 1.02, 1.22], w: 1.12, bias: 0.18 },
  { c: [1.46, 3.88, -0.04], r: [1.26, 1.00, 1.18], w: 1.16, bias: 0.16 },

  // Deep cohesive collar hugging upper trunk fork & mid-branches
  { c: [0.54, 3.14, 2.10], r: [1.36, 1.04, 1.20], w: 1.28, bias: 0.12 },
  { c: [1.56, 2.86, 1.88], r: [1.26, 1.00, 1.14], w: 1.08, bias: 0.22 },
  { c: [-1.08, 3.00, 2.04], r: [1.28, 1.02, 1.16], w: 1.16, bias: 0.02 },
  { c: [-0.12, 3.96, 1.56], r: [1.36, 1.02, 1.20], w: 1.16, bias: 0.04 },
  { c: [-0.32, 3.22, -2.20], r: [1.36, 1.04, 1.20], w: 1.22, bias: 0.08 },
  { c: [1.42, 2.90, -2.02], r: [1.26, 1.00, 1.14], w: 1.08, bias: 0.22 },
  { c: [-1.46, 3.08, -2.08], r: [1.24, 1.00, 1.16], w: 1.10, bias: -0.02 },
  { c: [0.28, 4.00, -1.56], r: [1.36, 1.02, 1.20], w: 1.12, bias: 0.12 },

  // Tier 3: Lush lower-draping right shoulder lobe wrapping down around right elbow & J-hook!
  { c: [2.36, 2.96, 0.12], r: [1.36, 1.08, 1.24], w: 1.34, bias: 0.24 },
  { c: [3.26, 2.74, 0.14], r: [1.42, 1.12, 1.28], w: 1.48, bias: 0.28 },
  { c: [3.60, 2.54, 0.10], r: [1.22, 1.02, 1.14], w: 1.14, bias: 0.34 },
  { c: [2.88, 2.70, 1.16], r: [1.20, 0.98, 1.10], w: 1.06, bias: 0.26 },
  { c: [3.02, 2.64, -0.98], r: [1.20, 0.98, 1.10], w: 1.06, bias: 0.28 },
  { c: [2.22, 2.30, 0.26], r: [1.20, 0.94, 1.08], w: 1.10, bias: 0.26 },
  { c: [2.14, 2.38, -0.52], r: [1.14, 0.92, 1.06], w: 0.96, bias: 0.28 },
];

export function createSwirlingMapleCanopy({
  sprigCount = 3400,
  edgeLeafCount = 3200,
} = {}) {
  const group = new THREE.Group();
  group.name = '02_03_04_SwirlingMapleCanopy';

  let seed = 77319;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const totalWeight = CANOPY_LOBES.reduce((s, l) => s + l.w, 0);
  function pickLobe() {
    let pick = rand() * totalWeight;
    for (let i = 0; i < CANOPY_LOBES.length; i++) {
      pick -= CANOPY_LOBES[i].w;
      if (pick <= 0) return { lobe: CANOPY_LOBES[i], index: i };
    }
    return { lobe: CANOPY_LOBES[CANOPY_LOBES.length - 1], index: CANOPY_LOBES.length - 1 };
  }

  const lobeSwirlOffsets = CANOPY_LOBES.map((l) =>
    (fbm3(l.c[0] * 0.56 + 11.3, l.c[1] * 0.56 + 4.7, l.c[2] * 0.56 + 8.1) - 0.5) * 0.32 + l.bias,
  );

  const sunDir = new THREE.Vector3(-0.70, 0.62, 0.35).normalize();
  const tmpColor = new THREE.Color();
  const tmpVec = new THREE.Vector3();
  const roseTint = new THREE.Color('#E85850');
  const peachTint = new THREE.Color('#FFC088');
  const crownCenter = new THREE.Vector3(-0.1, 3.85, 0.0);

  function evaluateSwirlColor(px, py, pz, lobeIdx, radialNorm, outwardNormal, isOuterLeaf) {
    const qx = fbm3(px * 0.54 + 1.7, py * 0.54 + 9.2, pz * 0.54 + 3.1) - 0.5;
    const qy = fbm3(px * 0.54 + 8.3, py * 0.54 + 2.8, pz * 0.54 + 6.5) - 0.5;
    const qz = fbm3(px * 0.54 + 4.9, py * 0.54 + 5.4, pz * 0.54 + 12.1) - 0.5;

    const swirlField = fbm3(
      px * 0.74 + qx * 2.1 + pz * 0.24,
      py * 0.76 + qy * 1.9,
      pz * 0.74 + qz * 2.1 - px * 0.24,
    );

    // Natural organic autumn base pigment (centered around rich vermilion-red & fiery orange)
    // so the LIVE sun direction realistically drives sunlit gold vs deep ruby shadow from ANY angle!
    let t = 0.48 + (swirlField - 0.5) * 0.96;
    t += lobeSwirlOffsets[lobeIdx] * 0.22;
    t += (rand() - 0.5) * (isOuterLeaf ? 0.26 : 0.22);
    // Subtle natural outer-crown warmth & inner-pocket depth
    const innerPocket = Math.max(0, 1.0 - radialNorm);
    t += innerPocket * 0.24;
    if (py < 2.85 && radialNorm < 0.88) t += (2.85 - py) * 0.12;

    sampleAutumnRamp(t, tmpColor);

    const brightness = (0.94 + 0.08 * radialNorm) * (0.95 + rand() * 0.10);
    tmpColor.multiplyScalar(brightness);
    return tmpColor;
  }

  const sprigTextures = getMapleSprigTextures();
  const sprigGeo = createCrossedSprigGeometry(0.94);
  const perVariant = Math.floor(sprigCount / sprigTextures.length);
  const dummy = new THREE.Object3D();
  const front = new THREE.Vector3(0, 0, 1);
  const outward = new THREE.Vector3();
  const windMaterials = [];

  sprigTextures.forEach((tex, vIdx) => {
    const count = vIdx === sprigTextures.length - 1 ? sprigCount - perVariant * (sprigTextures.length - 1) : perVariant;
    const mat = createWindyPainterlyMaterial(tex, 0.38, 0.082, vIdx * 1.42, 0.88 + vIdx * 0.12);
    windMaterials.push(mat);
    const geo = sprigGeo.clone();
    const lobeCenters = new Float32Array(count * 3);
    const lobeRadials = new Float32Array(count);
    const instSeeds = new Float32Array(count);
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = `SwirlingMapleSprigs_v${vIdx + 1}`;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    for (let i = 0; i < count; i++) {
      const { lobe, index } = pickLobe();
      const [cx, cy, cz] = lobe.c;
      const [rx, ry, rz] = lobe.r;

      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const isCore = rand() < 0.24;
      const rr = isCore ? 0.28 + 0.38 * rand() : 0.62 + 0.42 * Math.pow(rand(), 0.78);

      const dx = Math.sin(phi) * Math.cos(theta);
      const dy = Math.cos(phi);
      const dz = Math.sin(phi) * Math.sin(theta);

      const px = cx + dx * rx * rr;
      const py = cy + dy * ry * rr;
      const pz = cz + dz * rz * rr;

      lobeCenters[i * 3] = cx;
      lobeCenters[i * 3 + 1] = cy;
      lobeCenters[i * 3 + 2] = cz;
      lobeRadials[i] = Math.min(1, rr);
      instSeeds[i] = rand();

      outward.set(dx / rx, dy / ry, dz / rz).normalize();
      tmpVec.set(px - crownCenter.x, (py - crownCenter.y) * 0.9, pz - crownCenter.z).normalize();
      outward.lerp(tmpVec, 0.35).normalize();

      dummy.position.set(px, py, pz);
      dummy.quaternion.setFromUnitVectors(front, outward);
      dummy.rotateZ(rand() * Math.PI * 2);
      dummy.rotateX((rand() - 0.5) * 0.62);
      dummy.rotateY((rand() - 0.5) * 0.62);
      dummy.scale.setScalar(isCore ? (0.88 + rand() * 0.36) : (0.64 + rand() * 0.44));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      mesh.setColorAt(i, evaluateSwirlColor(px, py, pz, index, Math.min(1, rr), outward, false));
    }

    geo.setAttribute('aLobeCenter', new THREE.InstancedBufferAttribute(lobeCenters, 3));
    geo.setAttribute('aLobeRadial', new THREE.InstancedBufferAttribute(lobeRadials, 1));
    geo.setAttribute('aInstSeed', new THREE.InstancedBufferAttribute(instSeeds, 1));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  });

  const leafGeo = createMapleLeafGeometry(0.30);
  const edgeCenters = new Float32Array(edgeLeafCount * 3);
  const edgeRadials = new Float32Array(edgeLeafCount);
  const edgeSeeds = new Float32Array(edgeLeafCount);
  const leafMat = createWindyPainterlyMaterial(getMapleLeafTexture(), 0.38, 0.13, 4.25, 1.18);
  windMaterials.push(leafMat);
  const edgeLeaves = new THREE.InstancedMesh(leafGeo, leafMat, edgeLeafCount);
  edgeLeaves.name = 'SwirlingMapleEdgeLeaves';
  edgeLeaves.castShadow = false;
  edgeLeaves.receiveShadow = false;

  for (let i = 0; i < edgeLeafCount; i++) {
    const { lobe, index } = pickLobe();
    const [cx, cy, cz] = lobe.c;
    const [rx, ry, rz] = lobe.r;

    const u = rand();
    const v = rand();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const rr = 0.88 + rand() * 0.28;

    const dx = Math.sin(phi) * Math.cos(theta);
    const dy = Math.cos(phi);
    const dz = Math.sin(phi) * Math.sin(theta);

    const px = cx + dx * rx * rr;
    const py = cy + dy * ry * rr;
    const pz = cz + dz * rz * rr;

    edgeCenters[i * 3] = cx;
    edgeCenters[i * 3 + 1] = cy;
    edgeCenters[i * 3 + 2] = cz;
    edgeRadials[i] = Math.min(1, rr);
    edgeSeeds[i] = rand();

    outward.set(dx / rx, dy / ry, dz / rz).normalize();
    dummy.position.set(px, py, pz);
    dummy.quaternion.setFromUnitVectors(front, outward);
    dummy.rotateZ(rand() * Math.PI * 2);
    dummy.rotateX((rand() - 0.5) * 0.9);
    dummy.rotateY((rand() - 0.5) * 0.9);
    dummy.scale.setScalar(0.68 + rand() * 0.56);
    dummy.updateMatrix();
    edgeLeaves.setMatrixAt(i, dummy.matrix);

    edgeLeaves.setColorAt(i, evaluateSwirlColor(px, py, pz, index, 0.98, outward, true));
  }

  leafGeo.setAttribute('aLobeCenter', new THREE.InstancedBufferAttribute(edgeCenters, 3));
  leafGeo.setAttribute('aLobeRadial', new THREE.InstancedBufferAttribute(edgeRadials, 1));
  leafGeo.setAttribute('aInstSeed', new THREE.InstancedBufferAttribute(edgeSeeds, 1));
  edgeLeaves.instanceMatrix.needsUpdate = true;
  if (edgeLeaves.instanceColor) edgeLeaves.instanceColor.needsUpdate = true;
  group.add(edgeLeaves);

  group.userData.update = (elapsed) => {
    for (const mat of windMaterials) {
      mat.uniforms.uTime.value = elapsed;
    }
  };

  group.userData.setWind = (shared) => {
    for (const mat of windMaterials) {
      mat.uniforms.uWindTime.value = shared.uWindTime.value;
      mat.uniforms.uWindDir.value.copy(shared.uWindDir.value);
      mat.uniforms.uWindStrength.value = shared.uWindStrength.value;
      mat.uniforms.uWindTurbulence.value = shared.uWindTurbulence.value;
      mat.uniforms.uWindLowQuality.value = shared.uWindLowQuality.value;
    }
  };

  group.userData.setSeason = (seasonState, snowAmount = 0, rainWetness = 0) => {
    for (const mat of windMaterials) {
      mat.uniforms.uSeasonSpring.value = seasonState.spring;
      mat.uniforms.uSeasonSummer.value = seasonState.summer;
      mat.uniforms.uSeasonWinter.value = seasonState.winter;
      mat.uniforms.uSnowCover.value = snowAmount;
      mat.uniforms.uRainWetness.value = rainWetness;
    }
  };

  group.userData.setSun = (sunDir, sunColor, elevNorm = 0.5, nightFactor = 0, moonLux = 0.85) => {
    const rimDir = new THREE.Vector3(-sunDir.x, Math.max(0.2, sunDir.y * 0.55), -sunDir.z).normalize();
    for (const mat of windMaterials) {
      mat.uniforms.uSunDir.value.copy(sunDir).normalize();
      mat.uniforms.uRimDir.value.copy(rimDir);
      if (sunColor) mat.uniforms.uSunColor.value.copy(sunColor);
      mat.uniforms.uSunElev.value = elevNorm;
      mat.uniforms.uNightFactor.value = nightFactor;
      mat.uniforms.uMoonLux.value = moonLux;
    }
  };

  return group;
}
