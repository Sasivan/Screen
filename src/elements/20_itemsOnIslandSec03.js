// src/elements/20_itemsOnIslandSec03.js
// AutumnMaple_Section03_ItemsOnIsland — Modular Surface, Water & Perimeter Dressing Kit
// Strict Exclusions inside this module: NO bare island rock foundation, NO central maple tree,
// NO sky, and NO clouds.
//
// Reference Mapping (uploaded_media_0/1/2_1798673473095.jpg):
//   01. Cobblestone Pavers     — 4-course circular pathway seated flat on Middle Ring Terrace
//   02. Weathered Boulders     — flat-topped grey sedimentary stepping boulders w/ cracks
//   03. Pebbles & Small Rocks  — scattered angular & rounded transition pebbles
//   04. Autumn Grass Tufts     — golden-ochre, amber & rust-brown curved instanced blades (wind-reactive)
//   05. Fallen Maple Leaves    — crisp 5-lobed orange, crimson & golden leaves carpeting soil & cracks
//   06. Forest Ferns           — detailed serrated green fern frond clusters near damp edges
//   07. Cliff Moss & Vines     — velvety green moss cushions & trailing ivy vines gripping rock lips
//   08. Hanging Cliff Roots    — gnarled dark-brown woody roots tapering beneath cliff cracks
//   09. Stream & Waterfall Foam — rippling surface streams, wet stone banks, white-water falls & mist
//
// Full RULES.md coupling: WindController, DayNight/Moon, SeasonController, WeatherController & dispose().
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { getMapleLeafTexture } from './05_mapleLeafCards.js';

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
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x, y, seed = 0, oct = 3) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    v += a * noise2(x * f, y * f, seed + i * 29);
    f *= 2.04;
    a *= 0.5;
  }
  return v;
}

// Match island diamond outer edge math cleanly so streams/vines/roots hug the exact cliff lip!
function getIslandWorldRadiusAtAngle(angle, islandScale = 4.33) {
  const c0 = Math.cos(angle);
  const s0 = Math.sin(angle);
  const c = Math.sqrt(c0 * c0 + 0.022);
  const s = Math.sqrt(s0 * s0 + 0.022);
  const diamond = 1.0 / Math.pow(Math.pow(c, 1.18) + Math.pow(s, 1.18), 1.0 / 1.18);
  const notches =
    1.0 +
    0.055 * Math.sin(angle * 4.0 + 0.5) +
    0.042 * Math.cos(angle * 7.0 - 1.1) +
    0.032 * Math.sin(angle * 11.0 + 0.35);
  return 9.85 * diamond * notches * islandScale * 1.06;
}

function angleDelta(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function buildNormalFromHeight(height, size, strength = 3.2) {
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

/**
 * Procedural 512x512 isotropic weathered granite/limestone PBR set (NO horizontal ring bands!).
 * Matches Image 06: fine salt-and-pepper mineral grit, subtle micro-pitting & crisp dark hairline cracks.
 */
function createStonePBRSet(size = 512) {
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
      const macro = fbm2(u * 5.0, v * 5.0, 11, 4);
      const med = fbm2(u * 13.0, v * 13.0, 29, 3);
      const grain = fbm2(u * 30.0, v * 30.0, 37, 3);
      const grit = fbm2(u * 72.0, v * 72.0, 91, 2);
      const speck = hash2(x, y, 163);
      // Crystalline dark biotite/quartz flecks (isotropic — zero concentric seams!)
      const darkFlecks = speck < 0.08 ? -24 : (speck > 0.94 ? 18 : 0);

      // Smooth 3x3 normal heightfield pass eliminates pixel-level sparkling/stipple on steep boulder sides!
      const h = THREE.MathUtils.clamp(
        0.50 + (macro - 0.5) * 0.28 + (med - 0.5) * 0.24 + (grain - 0.5) * 0.18 + (grit - 0.5) * 0.08,
        0,
        1,
      );
      height[y * size + x] = h;

      // Bright warm grey-brown weathered granite harmonizing cleanly with the sunlit sedimentary cliffs
      const base = 152 + (macro - 0.5) * 42 + (med - 0.5) * 28 + (grain - 0.5) * 24 + (grit - 0.5) * 16 + darkFlecks;
      const warmDust = THREE.MathUtils.smoothstep(macro, 0.50, 0.85) * 0.18;
      const idx = (y * size + x) * 4;
      img.data[idx] = THREE.MathUtils.clamp(Math.round(base * (1.00 + warmDust * 0.06)), 40, 224);
      img.data[idx + 1] = THREE.MathUtils.clamp(Math.round(base * (0.98 + warmDust * 0.02)), 38, 220);
      img.data[idx + 2] = THREE.MathUtils.clamp(Math.round(base * (0.96 - warmDust * 0.05)), 38, 216);
      img.data[idx + 3] = 255;

      // Matte stone roughness firmly in 0.85 .. 0.92 (217 .. 236)
      const rv = THREE.MathUtils.clamp(Math.round((0.85 + (1.0 - grit) * 0.07) * 255), 217, 238);
      roughData[idx] = roughData[idx + 1] = roughData[idx + 2] = rv;
      roughData[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  // Box-smooth heightfield before computing normals for silky stipple-free stone facets
  const smoothH = new Float32Array(size * size);
  const at = (ix, iy) => height[((iy + size) % size) * size + ((ix + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      smoothH[y * size + x] = (
        at(x, y) * 4 + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)
      ) / 8.0;
    }
  }
  const normalMap = buildNormalFromHeight(smoothH, size, 2.2);
  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;
  return { map, normalMap, roughnessMap };
}

/**
 * Procedural 512x512 lush autumn turf & dry thatch ground-cover texture (Image 05):
 *   Warm golden-ochre/amber thatch, subtle olive-moss soil hints & fallen leaf flecks.
 */
function createAutumnTurfTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const patch = fbm2(u * 4.0, v * 4.0, 211, 4);
      const dry = fbm2(u * 18.0, v * 18.0, 293, 3);
      // Pure warm sunlit golden-ochre/amber thatch & earthy brown soil (zero green moss!)
      const r = 136 + patch * 54 + (dry - 0.5) * 34;
      const g = 92 + patch * 44 + (dry - 0.5) * 26;
      const b = 38 + patch * 22 + (dry - 0.5) * 18;

      const idx = (y * size + x) * 4;
      img.data[idx] = THREE.MathUtils.clamp(Math.round(r), 28, 224);
      img.data[idx + 1] = THREE.MathUtils.clamp(Math.round(g), 24, 198);
      img.data[idx + 2] = THREE.MathUtils.clamp(Math.round(b), 16, 130);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Paint thousands of short crisp golden-ochre, amber & russet grass-blade strokes for rich macro density
  let ts = 4219;
  const tr = () => { ts = (ts * 16807) % 2147483647; return (ts - 1) / 2147483646; };
  const bladeCols = ['#B98026', '#CF9838', '#9A5120', '#DFB252', '#7E421B', '#A66A24'];
  ctx.lineCap = 'round';
  for (let i = 0; i < 4200; i++) {
    const px = tr() * size;
    const py = tr() * size;
    const len = 5 + tr() * 14;
    const ang = tr() * Math.PI * 2;
    ctx.strokeStyle = bladeCols[i % bladeCols.length];
    ctx.globalAlpha = 0.34 + tr() * 0.42;
    ctx.lineWidth = 0.9 + tr() * 1.4;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    ctx.stroke();
  }
  // Tiny scattered fallen crimson/orange leaf flecks baked into the deep thatch
  const fleckCols = ['#C43016', '#E4631A', '#F09B2A', '#B12512'];
  for (let i = 0; i < 650; i++) {
    const px = tr() * size;
    const py = tr() * size;
    const rx = 2.0 + tr() * 3.8;
    const ry = 1.3 + tr() * 2.4;
    ctx.fillStyle = fleckCols[i % fleckCols.length];
    ctx.globalAlpha = 0.50 + tr() * 0.40;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, tr() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Procedural serrated green forest fern frond texture (Image 3 #06) */
function createFernFrondTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = '#3B6620';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.lineTo(size * 0.5, size * 0.08);
  ctx.stroke();

  const pairs = 15;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = size * (0.90 - t * 0.78);
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.96);
    const len = size * (0.08 + env * 0.34);
    const w = size * (0.032 + env * 0.022);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(size * 0.5, y);
      ctx.rotate(side * (1.18 - t * 0.42));
      const g = ctx.createLinearGradient(0, 0, 0, -len);
      g.addColorStop(0, '#36601E');
      g.addColorStop(0.55, '#598D2B');
      g.addColorStop(1, '#84B042');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(-w, -len * 0.35, -w * 0.4, -len * 0.80);
      ctx.lineTo(0, -len);
      ctx.lineTo(w * 0.4, -len * 0.80);
      ctx.quadraticCurveTo(w, -len * 0.35, 0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural organic trailing ivy vine PBR set (`map`, `normalMap`, `roughnessMap`):
 *   - Sinuous dark curved stem + short branching shoots
 *   - Overlapping pointed heart-shaped English ivy leaves with midrib veins
 *   - Strong taper toward the bottom tip so vines never read as uniform oval chains!
 */
function createIvyVinePBR(w = 192, h = 384) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const nCanvas = document.createElement('canvas');
  nCanvas.width = w;
  nCanvas.height = h;
  const nCtx = nCanvas.getContext('2d');
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, w, h);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d');
  rCtx.fillStyle = 'rgb(198,198,198)'; // matte base
  rCtx.fillRect(0, 0, w, h);

  let vs = 7411;
  const vr = () => { vs = (vs * 16807) % 2147483647; return (vs - 1) / 2147483646; };

  // Main sinuous curved stem + secondary branching runner
  const stemX = (t) => w * 0.5 + Math.sin(t * Math.PI * 2.2) * (w * 0.11) + Math.cos(t * Math.PI * 4.1) * (w * 0.04);
  ctx.strokeStyle = '#33281C';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    if (i === 0) ctx.moveTo(stemX(t), t * h * 0.96);
    else ctx.lineTo(stemX(t), t * h * 0.96);
  }
  ctx.stroke();

  const greens = ['#234416', '#31581D', '#436E24', '#56832D', '#2A4E1A', '#4B7828'];
  const drawIvyLeaf = (cx, cy, sz, rot, col, bright) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    // Pointed lobed ivy silhouette (NOT an oval!)
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.25);
    ctx.quadraticCurveTo(-sz * 0.92, sz * 0.08, -sz * 0.58, -sz * 0.48);
    ctx.quadraticCurveTo(-sz * 0.25, -sz * 0.72, 0, -sz * 1.12);
    ctx.quadraticCurveTo(sz * 0.25, -sz * 0.72, sz * 0.58, -sz * 0.48);
    ctx.quadraticCurveTo(sz * 0.92, sz * 0.08, 0, sz * 0.25);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    // Subtle leaf midrib vein for organic directional shading
    ctx.strokeStyle = bright ? 'rgba(155,195,95,0.45)' : 'rgba(120,160,72,0.38)';
    ctx.lineWidth = Math.max(1, sz * 0.07);
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.15);
    ctx.lineTo(0, -sz * 0.90);
    ctx.stroke();
    ctx.restore();

    // Tilted leaf normal tilt so leaves catch directional Noon sunlight differently!
    nCtx.save();
    nCtx.translate(cx, cy);
    nCtx.rotate(rot);
    const nx = Math.round(128 + (vr() - 0.5) * 68);
    const ny = Math.round(128 + (vr() - 0.5) * 56);
    nCtx.fillStyle = `rgb(${nx},${ny},235)`;
    nCtx.beginPath();
    nCtx.ellipse(0, -sz * 0.4, sz * 0.62, sz * 0.66, 0, 0, Math.PI * 2);
    nCtx.fill();
    nCtx.restore();

    // Waxy leaf sheen vs rougher edges (roughness ~0.46..0.78!)
    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.rotate(rot);
    const rv = Math.round(115 + vr() * 82);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.beginPath();
    rCtx.ellipse(0, -sz * 0.4, sz * 0.60, sz * 0.64, 0, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  };

  // Dense lush cluster near top lip, tapering organically into tiny trailing tip leaves!
  const leafCount = 34;
  for (let i = 0; i < leafCount; i++) {
    const t = Math.pow(i / (leafCount - 1), 0.92);
    const y = t * h * 0.94 + 4;
    const side = (i % 2 === 0 ? -1 : 1) * (0.7 + vr() * 0.6);
    const spread = (1.0 - t * 0.62) * (10 + vr() * 22);
    const x = stemX(t) + side * spread;
    // Strong taper toward the bottom!
    const sz = Math.max(7, (1.0 - t * 0.64) * (24 + vr() * 14));
    const rot = side * (0.45 + vr() * 0.55) + (vr() - 0.5) * 0.35;
    drawIvyLeaf(x, y, sz, rot, greens[Math.floor(vr() * greens.length)], vr() > 0.55);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const normalMap = new THREE.CanvasTexture(nCanvas);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  return { map, normalMap, roughnessMap };
}

/** Curved draping vine geometry hugging outward over the lip and back against the cliff face */
function createCurvedVineGeo() {
  const geo = new THREE.PlaneGeometry(2.8, 9.2, 3, 9);
  geo.translate(0, -4.6, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = -y / 9.2; // 0 at top lip -> 1 at bottom tip
    // Subtle arch curving over rock rim & resting back slightly + gentle lateral sway + slight cup
    const zCurve = Math.sin(t * Math.PI * 0.85) * 0.58 - t * 0.42 - Math.abs(x) * 0.14;
    const xSway = Math.sin(t * Math.PI * 1.9) * 0.28;
    pos.setXYZ(i, x + xSway, y, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Procedural velvety moss cushion texture (Image 3 #07) */
function createMossTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const n1 = fbm2(u * 12, v * 12, 41, 4);
      const n2 = fbm2(u * 28, v * 28, 83, 2);
      const n3 = hash2(x, y, 73);
      const h = n1 * 0.50 + n2 * 0.30 + n3 * 0.20;
      const idx = (y * size + x) * 4;
      // Realistic earthy olive-forest moss matching Image 3 #07 (no neon lime!)
      img.data[idx] = Math.round(42 + h * 54);
      img.data[idx + 1] = Math.round(58 + h * 68);
      img.data[idx + 2] = Math.round(20 + h * 26);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMossCushionGeo() {
  const geo = new THREE.SphereGeometry(1.0, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const clump = 0.62 + fbm2(x * 3.1 + 4.1, z * 3.1 - 1.7, 99, 3) * 0.72;
    const lobe = 0.78 + Math.sin(Math.atan2(z, x) * 5.0 + 0.7) * 0.22;
    const tuft = (fbm2(x * 7.5, z * 7.5 + y * 3.0, 131, 2) - 0.5) * 0.26;
    pos.setXYZ(i, x * clump * lobe, Math.max(0, y * (0.58 + clump * 0.34) + tuft * 0.5), z * clump * lobe);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Soft radial mist puff texture for waterfall base spray (Image 3 #09) */
function createMistTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(245, 250, 255, 0.72)');
  g.addColorStop(0.45, 'rgba(225, 238, 248, 0.34)');
  g.addColorStop(1, 'rgba(210, 228, 242, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeveledPaverGeo(variant = 0) {
  // 4 distinct sculpted 3D stone variants so NO two adjacent circular stones look identical!
  const seedBase = 17 + variant * 29;
  const geo = new THREE.BoxGeometry(1.0, 0.44, 1.0, 6, 3, 6);
  const pos = geo.attributes.position;
  const edgeAO = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ax = Math.abs(x) * 2.0;
    const az = Math.abs(z) * 2.0;

    // Shape-specific silhouette profile:
    if (variant === 1) {
      // Trapezoidal radial wedge flagstone
      x *= 0.86 + (z + 0.5) * 0.28;
    } else if (variant === 2) {
      // Rounded river-worn stepping cobble
      const rad = Math.hypot(ax, az);
      const shrink = 1.0 - Math.max(0.0, rad - 0.72) * 0.34;
      x *= shrink;
      z *= shrink;
    } else if (variant === 3) {
      // Asymmetric fractured slab (chipped opposite corner!)
      if (x > 0.15 && z > 0.15) { x *= 0.84; z *= 0.84; }
      if (x < -0.20 && z < -0.15) { x *= 0.88; z *= 0.82; }
    }

    const corner = Math.max(0.0, Math.hypot(ax, az) - 0.90);
    const edgeProx = Math.max(ax, az);

    if (y > 0.0) {
      const shoulderPow = variant === 2 ? 1.8 : 2.3;
      const shoulder = Math.pow(edgeProx, shoulderPow) * (variant === 2 ? 0.18 : 0.13) + corner * 0.18;
      x *= 1.0 - shoulder * 0.66;
      z *= 1.0 - shoulder * 0.66;
      const domeAmt = variant === 2 ? 0.09 : (variant === 3 ? 0.032 : 0.055);
      const dome = (1.0 - Math.min(1.0, (ax * ax + az * az) * 0.42)) * domeAmt;
      const relief = (fbm2(x * 3.8 + seedBase, z * 3.8 + 5.7, seedBase + 11, 3) - 0.5) * 0.075;
      // Subtle angled cleavage tilt on variant 3
      const tilt = variant === 3 ? (x * 0.04 - z * 0.03) : 0.0;
      y += dome - shoulder * 0.26 + relief + tilt;
    } else {
      x *= 1.04;
      z *= 1.04;
    }
    const wobX = (fbm2(x * 2.7 + seedBase, z * 2.7 + 7.1, seedBase + 3, 2) - 0.5) * 0.12;
    const wobZ = (fbm2(x * 2.7 + 9.2, z * 2.7 + seedBase * 0.5, seedBase + 7, 2) - 0.5) * 0.12;
    pos.setXYZ(i, x + wobX, y, z + wobZ);

    const topAo = THREE.MathUtils.smoothstep(y, -0.22, 0.20);
    const rimAo = 1.0 - Math.pow(edgeProx, 2.4) * 0.32;
    edgeAO[i] = THREE.MathUtils.clamp((0.46 + 0.54 * topAo) * rimAo, 0.34, 1.0);
  }
  geo.setAttribute('aEdgeAO', new THREE.BufferAttribute(edgeAO, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted realistic weathered granite/limestone boulders (3 distinct variants matching Image 06!).
 * Uses multi-plane rock cleavage + sharp non-indexed facets + isotropic world-UV box projection
 * (zero spherical ring seams!) + natural crevice moss hints & buried base AO.
 */
function createFlatBoulderGeo(seed = 5, angular = true, variant = 0) {
  const geo = new THREE.IcosahedronGeometry(1.0, angular ? 2 : 0);
  const planes = variant === 0
    ? [
        // Variant A: Broad flat-topped stepped limestone slab (Hero left boulder in Image 06!)
        { nx: 0.07, ny: 0.99, nz: -0.05, d: 0.30 },
        { nx: 0.85, ny: 0.28, nz: 0.44, d: 0.92 },
        { nx: -0.86, ny: 0.22, nz: 0.46, d: 0.96 },
        { nx: 0.18, ny: 0.24, nz: -0.95, d: 0.88 },
        { nx: -0.14, ny: 0.20, nz: 0.97, d: 0.86 },
        { nx: 0.0, ny: -1.0, nz: 0.0, d: 0.38 },
      ]
    : variant === 1
      ? [
          // Variant B: Chunky angular fractured granite block (Hero right boulder in Image 06!)
          { nx: 0.16, ny: 0.97, nz: 0.18, d: 0.44 },
          { nx: 0.92, ny: 0.16, nz: 0.36, d: 0.78 },
          { nx: -0.78, ny: 0.34, nz: 0.52, d: 0.80 },
          { nx: 0.26, ny: 0.14, nz: -0.95, d: 0.76 },
          { nx: -0.34, ny: 0.18, nz: 0.92, d: 0.74 },
          { nx: 0.0, ny: -1.0, nz: 0.0, d: 0.42 },
        ]
      : [
          // Variant C: Low partially-buried stepping stone emerging from soil (Center stones in Image 06!)
          { nx: -0.09, ny: 0.99, nz: 0.08, d: 0.24 },
          { nx: 0.78, ny: 0.35, nz: 0.52, d: 0.94 },
          { nx: -0.82, ny: 0.32, nz: 0.47, d: 0.96 },
          { nx: 0.12, ny: 0.28, nz: -0.95, d: 0.92 },
          { nx: 0.0, ny: -1.0, nz: 0.0, d: 0.34 },
        ];

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const f1 = fbm2(x * 1.45 + seed * 1.7, z * 1.45 + y * 0.75, seed * 17, 3);
    const f2 = fbm2(x * 3.1 - z * 1.2, y * 2.4 + seed, seed * 29, 2);
    const n = 0.86 + f1 * 0.28 + (f2 - 0.5) * 0.11;
    const sx = variant === 0 ? 1.42 : (variant === 1 ? 1.18 : 1.28);
    const sz = variant === 0 ? 1.12 : (variant === 1 ? 1.06 : 1.04);
    const sy = variant === 0 ? 0.58 : (variant === 1 ? 0.78 : 0.48);
    x *= n * sx;
    z *= n * sz;
    y *= n * sy;
    // Slight diagonal stepped shelf on top of Variant A (classic Image 06 left slab!)
    if (variant === 0 && x + z * 0.35 > 0.28 && y > 0.10) y -= 0.11;
    for (const p of planes) {
      const dot = x * p.nx + y * p.ny + z * p.nz;
      if (dot > p.d) {
        const push = dot - p.d;
        x -= p.nx * push * 0.95;
        y -= p.ny * push * 0.95;
        z -= p.nz * push * 0.95;
      }
    }
    pos.setXYZ(i, x, y, z);
  }

  const flatGeo = (angular && geo.index) ? geo.toNonIndexed() : geo;
  if (angular && geo.index) geo.dispose();
  flatGeo.computeVertexNormals();

  // Assign box-projected UVs (zero spherical distortion or ring bands on top!)
  const fp = flatGeo.attributes.position;
  const fn = flatGeo.attributes.normal;
  const uvs = new Float32Array(fp.count * 2);
  const cols = new Float32Array(fp.count * 3);
  const cTmp = new THREE.Color();
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i);
    const nx = Math.abs(fn.getX(i)), ny = Math.abs(fn.getY(i)), nz = Math.abs(fn.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * 0.55 + seed * 0.17;
      uvs[i * 2 + 1] = z * 0.55 + seed * 0.13;
    } else if (nx >= nz) {
      uvs[i * 2] = z * 0.55 + seed * 0.19;
      uvs[i * 2 + 1] = y * 0.55 + seed * 0.11;
    } else {
      uvs[i * 2] = x * 0.55 + seed * 0.23;
      uvs[i * 2 + 1] = y * 0.55 + seed * 0.07;
    }
    // Crisp sunlit top vs cool slate-grey vertical walls + buried soil AO + crevice olive moss!
    const upFace = THREE.MathUtils.smoothstep(fn.getY(i), 0.20, 0.78);
    const baseAO = THREE.MathUtils.smoothstep(y, -0.34, 0.08);
    cTmp.setRGB(
      THREE.MathUtils.lerp(0.68, 1.07, upFace),
      THREE.MathUtils.lerp(0.68, 1.05, upFace),
      THREE.MathUtils.lerp(0.69, 1.01, upFace),
    );
    cTmp.multiplyScalar(0.80 + 0.20 * baseAO); // softer embedded base AO (no harsh dark rim outline!)
    cols[i * 3] = cTmp.r;
    cols[i * 3 + 1] = cTmp.g;
    cols[i * 3 + 2] = cTmp.b;
  }
  flatGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  flatGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return flatGeo;
}

/**
 * Reusable procedural grass tuft geometry builder (4 distinct silhouettes):
 *   - 'wild':  11 slender arching blades (default fine autumn grass!)
 *   - 'fine':  15 short delicate lawn/meadow blades
 *   - 'tall':   9 tall wispy reed/plume blades catching wind strongly
 *   - 'clump': 16 dense radiating meadow tussock blades
 */
function createGrassTuftGeo(style = 'wild') {
  const cfg = {
    wild:  { count: 11, segsY: 3, radMin: 0.05, radStep: 0.09, leanMin: 0.20, leanStep: 0.11, hMin: 0.34, hStep: 0.11, wBase: 0.036, wAlt: 0.010, droop: 0.15 },
    fine:  { count: 15, segsY: 2, radMin: 0.04, radStep: 0.08, leanMin: 0.14, leanStep: 0.07, hMin: 0.22, hStep: 0.07, wBase: 0.028, wAlt: 0.008, droop: 0.10 },
    tall:  { count: 9,  segsY: 4, radMin: 0.04, radStep: 0.06, leanMin: 0.28, leanStep: 0.16, hMin: 0.56, hStep: 0.16, wBase: 0.034, wAlt: 0.009, droop: 0.24 },
    clump: { count: 16, segsY: 3, radMin: 0.06, radStep: 0.13, leanMin: 0.24, leanStep: 0.13, hMin: 0.30, hStep: 0.12, wBase: 0.044, wAlt: 0.012, droop: 0.18 },
  }[style] || null;
  const c = cfg || { count: 11, segsY: 3, radMin: 0.05, radStep: 0.09, leanMin: 0.20, leanStep: 0.11, hMin: 0.34, hStep: 0.11, wBase: 0.036, wAlt: 0.010, droop: 0.15 };

  const pos = [];
  const uvs = [];
  const cols = [];
  const idx = [];
  let vBase = 0;
  for (let b = 0; b < c.count; b++) {
    const a = (b / c.count) * Math.PI * 2 + Math.sin(b * 3.7 + (style.charCodeAt(0) * 0.3)) * 0.30;
    const rad = c.radMin + (b % 3) * c.radStep;
    const ox = Math.cos(a) * rad;
    const oz = Math.sin(a) * rad;
    const lean = c.leanMin + (b % 4) * c.leanStep;
    const h = c.hMin + ((b * 7) % 5) * (c.hStep * 0.8);
    const w0 = c.wBase + (b % 2) * c.wAlt;
    const curl = Math.sin(b * 2.13) * 0.06;
    for (let j = 0; j <= c.segsY; j++) {
      const t = j / c.segsY;
      const w = w0 * Math.pow(1 - t, 0.92);
      const bx = ox + Math.cos(a) * lean * t * t + Math.sin(a) * curl * t;
      const bz = oz + Math.sin(a) * lean * t * t - Math.cos(a) * curl * t;
      const by = h * (t - c.droop * t * t * t);
      const px = -Math.sin(a) * w;
      const pz = Math.cos(a) * w;
      pos.push(bx - px, by, bz - pz, bx + px, by, bz + pz);
      uvs.push(0, t, 1, t);
      // Darker earthy root crown -> bright sunlit blade tips
      const shade = 0.44 + t * 0.66;
      const tipWarm = t * 0.14;
      cols.push(
        Math.min(1, shade + tipWarm),
        Math.min(1, shade * 0.93 + tipWarm * 0.4),
        Math.min(1, shade * 0.74),
        Math.min(1, shade + tipWarm),
        Math.min(1, shade * 0.93 + tipWarm * 0.4),
        Math.min(1, shade * 0.74),
      );
    }
    for (let j = 0; j < c.segsY; j++) {
      const r0 = vBase + j * 2;
      idx.push(r0, r0 + 1, r0 + 2, r0 + 1, r0 + 3, r0 + 2);
    }
    vBase += (c.segsY + 1) * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Procedural micro-veined blade surface texture for each grass palette variant */
function createGrassBladeTexture(variant = 'autumn') {
  const w = 64, h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const stops = {
    autumn: ['#8F673D', '#E8CF96', '#FFF3CE'],
    straw:  ['#A7926A', '#EFE0BA', '#FFF9E8'],
    russet: ['#6B3820', '#D98E5C', '#FFCF99'],
    meadow: ['#6E7A48', '#C6CFA0', '#ECF2D6'],
  }[variant] || ['#8F673D', '#E8CF96', '#FFF3CE'];
  const g = ctx.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0.0, stops[0]);
  g.addColorStop(0.45, stops[1]);
  g.addColorStop(1.0, stops[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Subtle vertical parallel grass leaf veins
  ctx.lineWidth = 2;
  for (let x = 4; x < w; x += 8) {
    ctx.strokeStyle = x % 16 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(60,40,20,0.16)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFernClusterGeo() {
  const fronds = 6;
  const pos = [];
  const uvs = [];
  const idx = [];
  let vBase = 0;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + (f % 2) * 0.25;
    const len = 1.45 + (f % 3) * 0.22;
    const w = 0.56;
    const arch = 0.45 + (f % 2) * 0.14;
    const dx = Math.cos(a), dz = Math.sin(a);
    const sx = -dz * w, sz = dx * w;
    const segs = 4;
    for (let j = 0; j <= segs; j++) {
      const t = j / segs;
      const cx = dx * len * t;
      const cz = dz * len * t;
      const cy = Math.sin(t * Math.PI * 0.85) * arch;
      pos.push(cx - sx * (0.4 + 0.6 * Math.sin(t * Math.PI)), cy, cz - sz * (0.4 + 0.6 * Math.sin(t * Math.PI)));
      pos.push(cx + sx * (0.4 + 0.6 * Math.sin(t * Math.PI)), cy, cz + sz * (0.4 + 0.6 * Math.sin(t * Math.PI)));
      uvs.push(0, 1 - t, 1, 1 - t);
    }
    for (let j = 0; j < segs; j++) {
      const r0 = vBase + j * 2;
      idx.push(r0, r0 + 1, r0 + 2, r0 + 1, r0 + 3, r0 + 2);
    }
    vBase += (segs + 1) * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildHangingRootGeo(curve, rStart = 0.34, rEnd = 0.03, segs = 16, radSegs = 7) {
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [];
  const idx = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, p);
    const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.72));
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      n.set(
        -Math.cos(a) * frames.normals[i].x + Math.sin(a) * frames.binormals[i].x,
        -Math.cos(a) * frames.normals[i].y + Math.sin(a) * frames.binormals[i].y,
        -Math.cos(a) * frames.normals[i].z + Math.sin(a) * frames.binormals[i].z,
      );
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = (i + 1) * (radSegs + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function mergePosNormIdx(geos) {
  let tv = 0, ti = 0;
  for (const g of geos) { tv += g.attributes.position.count; ti += g.index.count; }
  const pos = new Float32Array(tv * 3);
  const norm = new Float32Array(tv * 3);
  const idx = new Uint32Array(ti);
  let vo = 0, io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, vo * 3);
    norm.set(g.attributes.normal.array, vo * 3);
    const gi = g.index.array;
    for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
    vo += g.attributes.position.count;
    io += gi.length;
    g.dispose();
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  return m;
}

/** Shared lightweight GPU wind + seasonal growth/dormancy patch for grass, ferns & vines */
function patchFoliageWindMat(mat, key, amp = 0.25, hangDown = false, isGrass = false) {
  mat.userData.uWindTime = { value: 0 };
  mat.userData.uWindDir = { value: new THREE.Vector2(0.95, 0.31) };
  mat.userData.uWindStrength = { value: 0 };
  mat.userData.uSnowCover = { value: 0 };
  mat.userData.uRainWetness = { value: 0 };
  mat.userData.uSeasonSpring = { value: 0 };
  mat.userData.uSeasonSummer = { value: 0 };
  mat.userData.uSeasonAutumn = { value: 1 };
  mat.userData.uSeasonWinter = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mat.userData);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uWindTime;
uniform vec2 uWindDir;
uniform float uWindStrength;
uniform float uRainWetness;
uniform float uSnowCover;
uniform float uSeasonSpring;
uniform float uSeasonSummer;
uniform float uSeasonAutumn;
uniform float uSeasonWinter;
varying float vItemH;
varying float vPatchN;
varying float vRadN;
float gH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+vec2(1,1)),f.x),f.y);}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vItemH = ${hangDown ? '(1.0 - uv.y)' : 'uv.y'};
        vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz;
        #endif
        vPatchN = clamp(gN(ip.xz * 0.095) * 0.65 + gN(ip.xz * 0.24 + 4.1) * 0.35, 0.0, 1.0);
        vRadN = clamp(length(ip.xz) / 42.0, 0.0, 1.0);
        ${isGrass ? `
        // Seasonal growth & dormancy cycle (winter keeps frosted bronze tufts visibly peeking through snow!)
        float seasonH = uSeasonSpring * (0.90 + vPatchN * 0.14)
                      + uSeasonSummer * (1.10 + vPatchN * 0.16)
                      + uSeasonAutumn * 1.00
                      + uSeasonWinter * 0.82;
        seasonH *= (1.0 - uSnowCover * 0.14);
        transformed.y *= max(0.32, seasonH);
        // Subtle rain & snow flatten/droop
        float droop = uRainWetness * 0.14 + uSnowCover * 0.16;
        transformed.y *= (1.0 - droop * vItemH * 0.48);
        ` : ''}
        float wMask = pow(vItemH, 1.4) * uWindStrength;
        float wave = sin(uWindTime * 2.1 + dot(ip.xz, uWindDir) * 0.16) * 0.7 + sin(uWindTime * 3.8 + ip.x * 0.5) * 0.3;
        transformed.x += uWindDir.x * wave * ${amp.toFixed(2)} * wMask;
        transformed.z += uWindDir.y * wave * ${amp.toFixed(2)} * wMask;
        ${hangDown || isGrass ? '' : 'transformed.y -= uRainWetness * 0.10 * vItemH;'}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uSnowCover;
uniform float uRainWetness;
uniform float uSeasonSpring;
uniform float uSeasonSummer;
uniform float uSeasonAutumn;
uniform float uSeasonWinter;
varying float vItemH;
varying float vPatchN;
varying float vRadN;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${isGrass ? `
        // Coherent spatial patch wave: outer exposed rim leads turning & dormancy; sheltered mound lags!
        float gWave = clamp(vRadN * 0.42 + vPatchN * 0.58, 0.0, 1.0);
        // Sheltered winter dormancy: keep rich clusters of bronze-amber tufts peeking visibly through snow!
        if (uSeasonWinter > 0.18 && (vPatchN * 0.65 + (1.0 - vRadN) * 0.35) < clamp((uSeasonWinter - 0.18) * 0.32, 0.0, 0.28)) discard;

        vec3 baseAut = diffuseColor.rgb;
        vec3 spGreen = mix(vec3(0.28, 0.46, 0.14), vec3(0.58, 0.80, 0.24), vItemH);
        vec3 suGreen = mix(vec3(0.16, 0.34, 0.09), vec3(0.38, 0.62, 0.16), vItemH);
        vec3 dryGold = mix(vec3(0.46, 0.32, 0.14), vec3(0.84, 0.62, 0.22), vItemH);
        vec3 lateDry = mix(vec3(0.28, 0.19, 0.11), vec3(0.56, 0.42, 0.26), vItemH);
        vec3 winFrost = mix(vec3(0.38, 0.31, 0.22), vec3(0.76, 0.72, 0.66), vItemH);

        if (uSeasonSpring > 0.005 && uSeasonSummer > 0.005) {
          float p = smoothstep(gWave - 0.22, gWave + 0.22, uSeasonSummer * 1.15);
          diffuseColor.rgb = mix(spGreen, suGreen, p);
        } else if (uSeasonSummer > 0.005 && uSeasonAutumn > 0.005) {
          // August: sunlit outer grass patches dry golden-straw while sheltered pockets hold olive-green!
          float p = smoothstep((1.0 - gWave) - 0.22, (1.0 - gWave) + 0.22, uSeasonAutumn * 1.18);
          vec3 s1 = mix(suGreen, dryGold, smoothstep(0.0, 0.55, p));
          diffuseColor.rgb = mix(s1, baseAut, smoothstep(0.45, 1.0, p));
        } else if (uSeasonAutumn > 0.005 && uSeasonWinter > 0.005) {
          // November: weathered dry tawny-bronze settling cleanly (ZERO chalky white wash without snow!)
          float p = smoothstep((1.0 - gWave) - 0.22, (1.0 - gWave) + 0.22, uSeasonWinter * 1.15);
          diffuseColor.rgb = mix(baseAut, lateDry, p * 0.90);
        } else if (uSeasonWinter > 0.005 && uSeasonSpring > 0.005) {
          // February: dry bronze shoots wake smoothly into fresh green from sheltered mound outward!
          float p = smoothstep(gWave - 0.22, gWave + 0.22, uSeasonSpring * 1.15);
          diffuseColor.rgb = mix(lateDry, spGreen, p);
        } else if (uSeasonSpring > 0.005) {
          diffuseColor.rgb = mix(baseAut, spGreen, uSeasonSpring);
        } else if (uSeasonSummer > 0.005) {
          diffuseColor.rgb = mix(baseAut, suGreen, uSeasonSummer);
        } else if (uSeasonWinter > 0.005) {
          diffuseColor.rgb = mix(lateDry, winFrost, uSeasonWinter * 0.48);
        }
        ` : ''}
        // Rainwater droplets & glossy wet sheen on grass blades in ANY season!
        if (uRainWetness > 0.005) {
          float gDrop = fract(sin(dot(floor(vec2(vPatchN * 18.0, vItemH * 14.0)), vec2(12.9898, 78.233))) * 43758.5453);
          float gBead = gDrop > 0.72 ? smoothstep(0.35, 0.90, vItemH) * 0.34 : 0.0;
          float gSheen = pow(clamp(vItemH, 0.0, 1.0), 3.0) * 0.20;
          diffuseColor.rgb = diffuseColor.rgb * (1.0 - uRainWetness * 0.26) + vec3(0.76, 0.88, 1.0) * (gBead + gSheen) * uRainWetness;
        }
        // Snowfall clings as clumped frosty snow pearls on upper tips while dark bronze bases contrast clearly!
        if (uSnowCover > 0.005) {
          float snTip = smoothstep(0.46, 0.90, vItemH + (vPatchN - 0.5) * 0.20);
          float snClump = smoothstep(0.58, 0.90, fract(vPatchN * 7.3 + vItemH * 3.1)) * smoothstep(0.30, 0.65, vItemH);
          float sAmt = clamp(max(snTip * 0.72, snClump * 0.40) * uSnowCover, 0.0, 0.72);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), sAmt);
        }`,
      );
  };
  mat.customProgramCacheKey = () => key;
}

/** World-space realistic granite detail patch: sunlit tops, micro-cracks, soil dust & moss pockets (Image 06) */
function patchRealisticBoulderMat(mat, key) {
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
      .replace('#include <common>', '#include <common>\nvarying vec3 vRkWorldN;\nvarying vec3 vRkWorldPos;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 rkWp = modelMatrix * vec4(transformed, 1.0);
        vec3 rkN = objectNormal;
        #ifdef USE_INSTANCING
          rkWp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          rkN = mat3(instanceMatrix) * rkN;
        #endif
        vRkWorldPos = rkWp.xyz;
        vRkWorldN = normalize(mat3(modelMatrix) * rkN);`,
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
varying vec3 vRkWorldN;
varying vec3 vRkWorldPos;
float rkH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rkN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rkH(i),rkH(i+vec2(1,0)),f.x),mix(rkH(i+vec2(0,1)),rkH(i+vec2(1,1)),f.x),f.y);}
float rkFbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<3;i++){v+=a*rkN(p);p=p*2.13+vec2(1.7,2.9);a*=0.48;}return v;}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Harmonized with island sedimentary rock & soil: lifted darks, crisp sunlit highlights!
        float macroG = rkFbm(vRkWorldPos.xz * 0.65 + vRkWorldPos.y * 0.45);
        float microG = rkN(vRkWorldPos.xz * 5.8 + vRkWorldPos.y * 4.2);
        float crackG = 1.0 - smoothstep(0.02, 0.085, abs(rkFbm(vRkWorldPos.xz * 1.4 + vRkWorldPos.y * 1.1) - 0.5));
        diffuseColor.rgb *= (0.91 + macroG * 0.16 + (microG - 0.5) * 0.10);
        diffuseColor.rgb *= (1.0 - crackG * 0.16);
        float upSlope = smoothstep(0.22, 0.80, vRkWorldN.y);
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.95, 0.96, 0.99), diffuseColor.rgb * vec3(1.05, 1.02, 0.97), upSlope);
        // Warm sunlit dust matching island top rock ledges (18_floatingIslandBase.js vec3(0.72, 0.65, 0.56))
        float dustAmt = smoothstep(0.48, 0.84, macroG) * upSlope * (0.28 + uSeasonAutumn * 0.14);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.65, 0.56), dustAmt);
        // Subtle seasonal lichen/moss staining on shaded damp rock pockets (Spring/Summer/Rain!)
        float mossGrow = (uMossOverride >= 0.0) ? uMossOverride : clamp((uSeasonSpring * 0.65 + uSeasonSummer * 0.55) * (0.65 + uRainWetness * 0.40), 0.0, 0.85);
        float mossMask = smoothstep(0.46, 0.78, macroG) * smoothstep(0.05, 0.65, 1.0 - abs(vRkWorldN.y - 0.35));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.46, 0.22), mossMask * mossGrow * 0.42);
        // Coordinated frost/ice sheen tied to Snow & Water freezing
        float rockFreeze = clamp(max(uFrostRim * 0.65, uFreeze * uSnowCover * 0.85), 0.0, 0.9);
        if (rockFreeze > 0.005) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.91, 0.98), upSlope * rockFreeze * 0.36);
        }
        // Soft rain darkening without gloomy crushed blacks
        if (uRainWetness > 0.005) diffuseColor.rgb *= (1.0 - uRainWetness * 0.22);
        if (uSnowCover > 0.005) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), smoothstep(0.30, 0.74, vRkWorldN.y) * uSnowCover * 0.88);`,
      );
  };
  mat.customProgramCacheKey = () => key;
}

/**
 * Noise-masked soil-to-dusty-grey-rock splat shader for terrain edge blending:
 *   - Eliminates sharp orange-tan plane cutoffs near the rocky cliff rim!
 *   - Blends dark brown soil/thatch -> dusty earth -> weathered grey stone via FBM noise + feathered alpha.
 */
function patchTurfSplatMat(mat, stoneTex, key, isOuter = true) {
  mat.userData.uSnowCover = { value: 0 };
  mat.userData.uRainWetness = { value: 0 };
  mat.userData.uSeasonSpring = { value: 0 };
  mat.userData.uSeasonSummer = { value: 0 };
  mat.userData.uSeasonAutumn = { value: 1 };
  mat.userData.uSeasonWinter = { value: 0 };
  mat.userData.uStoneTex = { value: stoneTex };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mat.userData);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aRimT;\nvarying float vRimT;\nvarying vec3 vSpWorldN;\nvarying vec3 vSpWorldPos;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vRimT = aRimT;
        vSpWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vSpWorldN = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uSnowCover;
uniform float uRainWetness;
uniform float uSeasonSpring;
uniform float uSeasonSummer;
uniform float uSeasonAutumn;
uniform float uSeasonWinter;
uniform sampler2D uStoneTex;
varying float vRimT;
varying vec3 vSpWorldN;
varying vec3 vSpWorldPos;
float spH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float spN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(spH(i),spH(i+vec2(1,0)),f.x),mix(spH(i+vec2(0,1)),spH(i+vec2(1,1)),f.x),f.y);}
float spFbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*spN(p);p=p*2.09+vec2(1.9,3.1);a*=0.48;}return v;}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float spLarge = spFbm(vSpWorldPos.xz * 0.14);
        float spDetail = spFbm(vSpWorldPos.xz * 0.45 + 3.7);
        float splatN = spLarge * 0.68 + spDetail * 0.32;
        float tRad = clamp(length(vSpWorldPos.xz) / 42.0, 0.0, 1.0);
        float tWave = clamp(tRad * 0.42 + spLarge * 0.58, 0.0, 1.0);

        // Seasonal turf thatch in exact spatial lockstep with the GPU grass blades above!
        vec3 autSoil = diffuseColor.rgb * mix(0.68, 0.90, spDetail);
        autSoil = mix(autSoil, vec3(0.32, 0.25, 0.18), smoothstep(0.30, 0.72, 1.0 - spLarge) * 0.38);
        vec3 spTurf = mix(vec3(0.30, 0.44, 0.16), vec3(0.48, 0.68, 0.24), spDetail);
        vec3 suTurf = mix(vec3(0.18, 0.32, 0.10), vec3(0.34, 0.54, 0.16), spDetail);
        vec3 winSoil = mix(vec3(0.28, 0.25, 0.23), vec3(0.46, 0.47, 0.48), spDetail);
        vec3 soilCol = autSoil;
        if (uSeasonSpring > 0.005 && uSeasonSummer > 0.005) {
          soilCol = mix(spTurf, suTurf, smoothstep(tWave - 0.22, tWave + 0.22, uSeasonSummer * 1.15));
        } else if (uSeasonSummer > 0.005 && uSeasonAutumn > 0.005) {
          soilCol = mix(suTurf, autSoil, smoothstep((1.0 - tWave) - 0.22, (1.0 - tWave) + 0.22, uSeasonAutumn * 1.18));
        } else if (uSeasonAutumn > 0.005 && uSeasonWinter > 0.005) {
          soilCol = mix(autSoil, winSoil, smoothstep((1.0 - tWave) - 0.22, (1.0 - tWave) + 0.22, uSeasonWinter * 1.15));
        } else if (uSeasonWinter > 0.005 && uSeasonSpring > 0.005) {
          soilCol = mix(winSoil, spTurf, smoothstep(tWave - 0.22, tWave + 0.22, uSeasonSpring * 1.15));
        } else if (uSeasonSpring > 0.005) {
          soilCol = mix(autSoil, spTurf, uSeasonSpring);
        } else if (uSeasonSummer > 0.005) {
          soilCol = mix(autSoil, suTurf, uSeasonSummer);
        } else if (uSeasonWinter > 0.005) {
          soilCol = mix(autSoil, winSoil, uSeasonWinter);
        }

        vec3 dustyEarth = vec3(0.45, 0.41, 0.36) * (0.86 + spDetail * 0.26);
        vec3 rockCol = texture2D(uStoneTex, vSpWorldPos.xz * 0.12).rgb * vec3(0.90, 0.89, 0.87);
        float rimSplat = ${isOuter ? 'vRimT' : 'max(0.0, vRimT - 0.55)'};
        float earthMix = smoothstep(0.40, 0.72, rimSplat + (splatN - 0.5) * 0.56);
        float rockMix = smoothstep(0.58, 0.90, rimSplat + (splatN - 0.5) * 0.48);
        vec3 outCol = mix(soilCol, dustyEarth, earthMix);
        outCol = mix(outCol, rockCol, rockMix * 0.86);
        diffuseColor.rgb = outCol;
        // Feathered noise-masked alpha edge dissolves seamlessly into grey cliff rim & inner ring!
        float outerAlpha = ${isOuter ? '1.0 - smoothstep(0.66, 0.97, vRimT + (splatN - 0.5) * 0.38)' : '1.0 - smoothstep(0.76, 0.99, vRimT + (splatN - 0.5) * 0.26)'};
        float innerAlpha = ${isOuter ? 'smoothstep(0.0, 0.10, vRimT + (spDetail - 0.5) * 0.08)' : '1.0'};
        diffuseColor.a *= clamp(outerAlpha * innerAlpha, 0.0, 1.0);
        if (uRainWetness > 0.005) diffuseColor.rgb *= (1.0 - uRainWetness * 0.34);
        if (uSnowCover > 0.005) {
          float snowPatch = smoothstep(0.18, 0.82, uSnowCover * 1.15 - (1.0 - spLarge) * 0.28);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), smoothstep(0.30, 0.72, vSpWorldN.y) * snowPatch * 0.94);
        }`,
      );
  };
  mat.customProgramCacheKey = () => key;
}

/** Dedicated 3D cobblestone/flagstone shader reactive to Season, Weather, Water proximity, Grass edge & Ice Freeze! */
function patchCobblePaverMat(mat, key) {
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
      .replace('#include <common>', '#include <common>\nattribute float aEdgeAO;\nattribute float aWaterProx;\nattribute float aGrassProx;\nvarying float vEdgeAO;\nvarying float vWaterProx;\nvarying float vGrassProx;\nvarying vec3 vPvWorldN;\nvarying vec3 vPvWorldPos;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vEdgeAO = aEdgeAO;
        vWaterProx = aWaterProx;
        vGrassProx = aGrassProx;
        vec4 pvWp = modelMatrix * vec4(transformed, 1.0);
        vec3 pvN = objectNormal;
        #ifdef USE_INSTANCING
          pvWp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          pvN = mat3(instanceMatrix) * pvN;
        #endif
        vPvWorldPos = pvWp.xyz;
        vPvWorldN = normalize(mat3(modelMatrix) * pvN);`,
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
varying float vEdgeAO;
varying float vWaterProx;
varying float vGrassProx;
varying vec3 vPvWorldN;
varying vec3 vPvWorldPos;
float pvH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float pvN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(pvH(i),pvH(i+vec2(1,0)),f.x),mix(pvH(i+vec2(0,1)),pvH(i+vec2(1,1)),f.x),f.y);}
float pvFbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<3;i++){v+=a*pvN(p);p=p*2.17+vec2(2.3,1.9);a*=0.48;}return v;}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Harmonized with island rock & soil: reduced dark contrast, crisp sunlit bevels & gentle shine!
        float grain = pvFbm(vPvWorldPos.xz * 2.2);
        float micro = pvN(vPvWorldPos.xz * 9.5);
        float crack = 1.0 - smoothstep(0.015, 0.068, abs(pvFbm(vPvWorldPos.xz * 1.9 + 4.3) - 0.5));
        float upTop = smoothstep(0.32, 0.85, vPvWorldN.y);
        float edgeCrev = 1.0 - smoothstep(0.42, 0.88, vEdgeAO);
        vec3 baseStone = diffuseColor.rgb * (0.88 + grain * 0.18 + (micro - 0.5) * 0.10);
        baseStone *= (1.0 - crack * 0.18);
        baseStone *= mix(0.76, 1.06, vEdgeAO);
        baseStone = mix(baseStone * vec3(0.94, 0.95, 0.98), baseStone * vec3(1.06, 1.02, 0.96), upTop);
        // Subtle warm soil-rock harmony matching island rock ledges (vec3(0.72, 0.65, 0.56))
        baseStone = mix(baseStone, vec3(0.72, 0.65, 0.56), upTop * (0.18 + uSeasonAutumn * 0.12));

        // 1) Grass-edge proximity: fresh greenish moss in Spring/Summer, warm ochre dust in Autumn!
        float grassMoss = (uMossOverride >= 0.0) ? uMossOverride : clamp((uSeasonSpring * 0.85 + uSeasonSummer * 0.70) * (0.55 + vGrassProx * 0.72) * (0.72 + uRainWetness * 0.35), 0.0, 0.92);
        float mossPatch = smoothstep(0.30, 0.78, grain + vGrassProx * 0.25) * clamp(edgeCrev + vGrassProx * 0.28, 0.0, 1.0);
        baseStone = mix(baseStone, vec3(0.28, 0.46, 0.20), mossPatch * grassMoss * 0.72);
        baseStone = mix(baseStone, vec3(0.58, 0.46, 0.34), (edgeCrev + vGrassProx * 0.30) * uSeasonAutumn * 0.36);

        // 2) Water-edge proximity: gentle wet darkening (never gloomy black!) + mossy sheen
        float dampLocal = clamp(max(uRainWetness * 0.85, vWaterProx * (0.42 - uFreeze * 0.28)), 0.0, 1.0);
        if (dampLocal > 0.005) {
          baseStone *= (1.0 - dampLocal * 0.22);
          float wetMoss = vWaterProx * (1.0 - uFreeze * 0.75) * smoothstep(0.35, 0.78, grain) * 0.42;
          baseStone = mix(baseStone, vec3(0.26, 0.40, 0.22), wetMoss * (0.55 + uSeasonSpring * 0.45 + uSeasonSummer * 0.35));
        }

        // 3) Freeze / Snow-linked ice glaze on water-side & exposed stone crowns
        float iceEdge = clamp(uFreeze * (vWaterProx * 0.85 + uSnowCover * 0.35), 0.0, 0.90);
        if (iceEdge > 0.01) {
          baseStone = mix(baseStone, vec3(0.78, 0.89, 0.98), iceEdge * (0.45 + upTop * 0.50));
        }
        if (uFrostRim > 0.005) {
          baseStone = mix(baseStone, vec3(0.84, 0.90, 0.97), upTop * uFrostRim * 0.28);
        }

        // 4) Snowfall: drifts deeper along grass-edge stones & joints while gentle bevels stay crisp!
        if (uSnowCover > 0.005) {
          float snowMask = clamp((upTop * (0.52 + grain * 0.44) + edgeCrev * 0.32 + vGrassProx * 0.24) * uSnowCover * 1.08, 0.0, 0.92);
          baseStone = mix(baseStone, vec3(0.95, 0.98, 1.0), snowMask * smoothstep(0.16, 0.62, uSnowCover));
        }
        diffuseColor.rgb = baseStone;`,
      );
  };
  mat.customProgramCacheKey = () => key;
}

/** Shared stone snow/wetness patch for pavers, boulders & pebbles */
function patchStoneEnvMat(mat, key) {
  mat.userData.uSnowCover = { value: 0 };
  mat.userData.uRainWetness = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mat.userData);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStWorldN;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec3 stN = objectNormal;
        #ifdef USE_INSTANCING
          stN = mat3(instanceMatrix) * stN;
        #endif
        vStWorldN = normalize(mat3(modelMatrix) * stN);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnowCover;\nuniform float uRainWetness;\nvarying vec3 vStWorldN;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uRainWetness > 0.005) diffuseColor.rgb *= (1.0 - uRainWetness * 0.36);
        if (uSnowCover > 0.005) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), smoothstep(0.30, 0.72, vStWorldN.y) * uSnowCover * 0.92);`,
      );
  };
  mat.customProgramCacheKey = () => key;
}

/**
 * High-resolution 512x512 seamlessly tileable multi-octave tangent-space water normal map
 * for Three.js `Water` addon planar reflections and 3D volumetric waterfalls.
 */
function createWaterNormalMap(size = 512) {
  const height = new Float32Array(size * size);
  const twoPi = Math.PI * 2;
  // Sum of periodic directional Gerstner-like wave harmonics (100% seamless tile!)
  const waves = [
    [2, 1, 0.28, 0.4],
    [1, 3, 0.22, 1.7],
    [-3, 2, 0.19, 2.9],
    [4, -2, 0.14, 0.8],
    [3, 5, 0.11, 3.6],
    [-5, 4, 0.09, 5.1],
    [7, 3, 0.06, 1.2],
    [-6, -7, 0.05, 4.3],
    [9, -5, 0.038, 2.2],
    [11, 8, 0.028, 0.6],
    [-13, 6, 0.022, 3.1],
    [15, -11, 0.016, 4.9],
  ];
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0;
      for (let w = 0; w < waves.length; w++) {
        const [kx, ky, amp, ph] = waves[w];
        const a = (u * kx + v * ky) * twoPi + ph;
        h += amp * (Math.sin(a) + 0.22 * Math.sin(a * 2.0 + 0.7));
      }
      height[y * size + x] = h;
    }
  }
  const tex = buildNormalFromHeight(height, size, 1.85);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 3D Volumetric Multi-Angle Waterfall Material:
 *   - Uses the real tileable water normal map for glossy specular liquid highlights
 *   - Fresnel sky reflection & translucent deep-teal core so it looks thick from Front, Side, Back & Below!
 *   - Fast dual-scrolling aerated white-water ribbons, lip crest boil & feathered bottom mist fade
 */
function createVolumetricWaterfallMaterial(waterNormalTex, isOuterVeil = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uNormalMap: { value: waterNormalTex },
      uSunDir: { value: new THREE.Vector3(-0.35, 0.85, 0.42).normalize() },
      uSunColor: { value: new THREE.Color('#FFF6DF') },
      uNightFactor: { value: 0 },
      uFreeze: { value: 0 },
      uSnowOnIce: { value: 0 },
      uTurbidity: { value: 0 },
      uFoamBoost: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      uniform float uTime;
      uniform float uFreeze;
      void main() {
        vUv = uv;
        float speed = mix(3.2, 0.0, clamp(uFreeze * 1.15, 0.0, 1.0));
        // Organic pulsing volume displacement along surface normal (freezes solid into ice!)
        float bulge = (sin(uv.y * 15.0 - uTime * speed * 1.9 + uv.x * 12.566) * 0.16
                    + cos(uv.y * 27.0 - uTime * speed * 2.7 - uv.x * 18.85) * 0.08) * (1.0 - uFreeze * 0.90);
        vec3 p = position + normal * (bulge * smoothstep(0.0, 0.16, uv.y) * (1.0 - smoothstep(0.82, 1.0, uv.y) * 0.4));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      uniform sampler2D uNormalMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uNightFactor;
      uniform float uFreeze;
      uniform float uSnowOnIce;
      uniform float uTurbidity;
      uniform float uFoamBoost;

      float wfH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float wfN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(wfH(i),wfH(i+vec2(1,0)),f.x),mix(wfH(i+vec2(0,1)),wfH(i+vec2(1,1)),f.x),f.y);}
      float wfFbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<3;i++){v+=a*wfN(p);p=p*2.13+vec2(2.7,1.9);a*=0.48;}return v;}

      void main() {
        float flowSpeed = mix(${isOuterVeil ? '2.45' : '3.35'}, 0.12, uFreeze);
        // Sample real dual-scrolling liquid normal map wrapping smoothly around the 3D column!
        vec2 nUv1 = vec2(vUv.x * 5.0, vUv.y * 2.4 - uTime * flowSpeed * 0.55);
        vec2 nUv2 = vec2(vUv.x * 8.5 + 0.37, vUv.y * 4.2 - uTime * flowSpeed * 0.85);
        vec3 tn1 = texture2D(uNormalMap, nUv1).xyz * 2.0 - 1.0;
        vec3 tn2 = texture2D(uNormalMap, nUv2).xyz * 2.0 - 1.0;
        vec3 N = normalize(vWorldNormal + vec3(tn1.x + tn2.x, tn1.y * 0.5, tn1.y + tn2.y) * 0.34);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Fresnel grazing sheen makes curved side & back silhouettes glow naturally with sky light!
        float ndotv = abs(dot(N, V));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.8);
        vec3 R = reflect(-V, N);
        float spec = pow(max(0.0, dot(reflect(-L, N), V)), 42.0) * 1.45;

        float n1 = wfFbm(vec2(vUv.x * 16.0, vUv.y * 2.5 - uTime * flowSpeed));
        float n2 = wfFbm(vec2(vUv.x * 26.0 + 3.1, vUv.y * 4.6 - uTime * flowSpeed * 1.45));
        float streakCore = smoothstep(0.32 - uFoamBoost * 0.10, 0.78, n1 * 0.58 + n2 * 0.42);
        float streakFine = smoothstep(0.44 - uFoamBoost * 0.12, 0.84, n2);
        float lipBoil = smoothstep(0.18 + uFoamBoost * 0.06, 0.0, vUv.y) * (0.68 + n2 * 0.34 + uFoamBoost * 0.22);

        vec3 deepWater = mix(vec3(0.08, 0.29, 0.44), vec3(0.03, 0.08, 0.16), uNightFactor);
        vec3 midAqua = mix(vec3(0.24, 0.56, 0.72), vec3(0.10, 0.24, 0.40), uNightFactor);
        vec3 skyRefl = mix(vec3(0.84, 0.90, 0.96), vec3(0.18, 0.28, 0.46), uNightFactor);
        deepWater = mix(deepWater, vec3(0.18, 0.22, 0.20), uTurbidity * 0.45);
        midAqua = mix(midAqua, vec3(0.34, 0.37, 0.32), uTurbidity * 0.38);
        vec3 foamCol = mix(vec3(0.98, 0.99, 1.0), vec3(0.68, 0.78, 0.92), uNightFactor * 0.70);

        float lit = 0.58 + 0.42 * max(0.0, dot(N, L) * 0.5 + 0.5);
        vec3 col = mix(deepWater, midAqua, clamp(n1 * 0.65 + smoothstep(-0.3, 0.8, R.y) * 0.35, 0.0, 1.0));
        col = mix(col, skyRefl, fresnel * 0.55);
        col *= lit;
        col += uSunColor * spec * (0.55 + (1.0 - uTurbidity) * 0.35);
        float foamAmt = clamp(streakCore * 0.82 + streakFine * 0.42 + lipBoil * 0.98 + uFoamBoost * 0.14, 0.0, 1.0);
        col = mix(col, mix(foamCol, uSunColor, 0.08), foamAmt);
        // Glacial ice transition: vertical frozen icicle streaks, crystalline cracks & frosted lip!
        if (uFreeze > 0.01) {
          float icicleRib = smoothstep(0.32, 0.86, wfFbm(vec2(vUv.x * 34.0, vUv.y * 3.8)));
          float iceCrack = 1.0 - smoothstep(0.02, 0.12, abs(wfN(vec2(vUv.x * 14.0, vUv.y * 7.5)) - 0.5));
          vec3 iceCol = mix(vec3(0.56, 0.78, 0.92), vec3(0.92, 0.97, 1.0), icicleRib * 0.65 + iceCrack * 0.35 + fresnel * 0.38);
          iceCol = mix(iceCol, vec3(0.96, 0.98, 1.0), smoothstep(0.28, 0.0, vUv.y) * uSnowOnIce * 0.82);
          iceCol = mix(iceCol, iceCol * vec3(0.38, 0.50, 0.72), uNightFactor * 0.68);
          col = mix(col, iceCol + uSunColor * spec * 0.65, clamp(uFreeze * 1.05, 0.0, 1.0));
        }

        // Smooth top entry + natural mid-air sky dissolution (water disappears softly after falling!)
        float botNoise = wfFbm(vec2(vUv.x * 12.0, vUv.y * 2.2 - uTime * 1.1));
        float botFade = 1.0 - smoothstep(0.32 + botNoise * 0.22, 0.84, vUv.y);
        float topIn = smoothstep(0.0, 0.04, vUv.y);
        float baseAlpha = ${isOuterVeil ? '(0.22 + streakFine * 0.38 + lipBoil * 0.32 + fresnel * 0.22)' : '(0.76 + streakCore * 0.20 + lipBoil * 0.18)'};
        baseAlpha = mix(baseAlpha, ${isOuterVeil ? '0.45' : '0.94'}, uFreeze);
        // Outer veil dissolves softly at grazing silhouette edges so column blends organically into mist!
        float edgeSoft = ${isOuterVeil ? 'smoothstep(0.0, 0.42, ndotv)' : '1.0'};
        float alpha = clamp(baseAlpha * botFade * topIn * edgeSoft, 0.0, ${isOuterVeil ? '0.68' : '0.96'});
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Upgraded animated scrolling foam waterfall & clear rippling stream shader:
 *   - Fast dual-scrolling vertical streaks + droplet veil (no flat cyan-white ribbon!)
 *   - Churning bright white cliff-lip boil where water snaps over the rock edge
 *   - Ragged noise-eroded lateral & bottom alpha edges (zero straight rectangle edges!)
 *   - Deep slate-teal stream water with specular sun glints nestled in carved wet banks
 */
function createWaterShaderMaterial(isCascade = false, isVeil = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSunColor: { value: new THREE.Color('#FFF6DF') },
      uNightFactor: { value: 0 },
      uFreeze: { value: 0 },    // Winter/Snow crystalline ice freeze!
      uSnowOnIce: { value: 0 }, // Powdery snow dusting on frozen ice!
      uTurbidity: { value: 0 }, // Heavy rain muddy-slate runoff
      uFoamBoost: { value: 0 }, // Rain/windstorm churning foam surge
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uFreeze;
      void main() {
        vUv = uv;
        vec3 p = position;
        float mob = 1.0 - clamp(uFreeze * 1.1, 0.0, 1.0);
        ${isCascade
          ? `float wave = sin(uv.y * 16.0 - uTime * 6.4 + uv.x * 8.0) * 0.18
                        + cos(uv.y * 28.0 - uTime * 9.0 + uv.x * 13.0) * 0.08;
             p.z += wave * smoothstep(0.0, 0.22, uv.y) * mob;`
          : `p.y += (sin(uv.x * 12.0 + uTime * 2.8) * 0.035 + cos(uv.y * 22.0 - uTime * 4.6) * 0.045) * mob;`}
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uSunColor;
      uniform float uNightFactor;
      uniform float uFreeze;
      uniform float uSnowOnIce;
      uniform float uTurbidity;
      uniform float uFoamBoost;
      float wH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float wN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(wH(i),wH(i+vec2(1,0)),f.x),mix(wH(i+vec2(0,1)),wH(i+vec2(1,1)),f.x),f.y);}
      float wFbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<3;i++){v+=a*wN(p);p=p*2.11+vec2(3.1,1.7);a*=0.48;}return v;}
      void main() {
        float flowSpeed = mix(${isCascade ? (isVeil ? '2.25' : '3.25') : '1.45'}, 0.12, uFreeze);
        vec2 uvA = vec2(vUv.x * ${isCascade ? '9.5' : '5.5'}, vUv.y * ${isCascade ? '2.2' : '6.8'} - uTime * flowSpeed);
        vec2 uvB = vec2(vUv.x * ${isCascade ? '16.5' : '9.5'} + 2.7, vUv.y * ${isCascade ? '4.0' : '11.2'} - uTime * flowSpeed * 1.48);
        vec2 uvC = vec2(vUv.x * ${isCascade ? '24.0' : '14.0'} - 1.4, vUv.y * ${isCascade ? '6.5' : '15.0'} - uTime * flowSpeed * 0.85);
        float n1 = wFbm(uvA);
        float n2 = wFbm(uvB);
        float n3 = wN(uvC);

        vec3 deepWater = mix(vec3(0.05, 0.19, 0.30), vec3(0.02, 0.06, 0.12), uNightFactor);
        vec3 shallowTeal = mix(vec3(0.18, 0.44, 0.58), vec3(0.11, 0.22, 0.36), uNightFactor);
        deepWater = mix(deepWater, vec3(0.14, 0.17, 0.16), uTurbidity * 0.45);
        shallowTeal = mix(shallowTeal, vec3(0.28, 0.31, 0.27), uTurbidity * 0.40);
        vec3 foamCol = mix(vec3(0.98, 0.99, 1.0), vec3(0.68, 0.78, 0.92), uNightFactor * 0.72);

        ${isCascade
          ? `// Fast broken vertical streaks + wispy ragged edges (no flat straight rectangle!)
             float streakCore = smoothstep(0.30 - uFoamBoost * 0.10, 0.76, n1 * 0.58 + n2 * 0.42);
             float streakFine = smoothstep(0.42 - uFoamBoost * 0.12, 0.84, n2 * 0.52 + n3 * 0.48);
             float edgeJitter = (n1 - 0.5) * 0.24 + (n2 - 0.5) * 0.14;
             float distFromCenter = abs(vUv.x - 0.5) * 2.0;
             float raggedEdge = 1.0 - smoothstep(0.56 + edgeJitter, 0.98 + edgeJitter * 0.6, distFromCenter);
             float lipBoil = smoothstep(0.22 + uFoamBoost * 0.08, 0.0, vUv.y) * (0.52 + n2 * 0.30 + uFoamBoost * 0.24);
             float topIn = smoothstep(0.0, 0.06, vUv.y);
             float botNoise = wFbm(vec2(vUv.x * 7.5, vUv.y * 2.2 - uTime * 1.1));
             float botFade = 1.0 - smoothstep(0.46 + botNoise * 0.26, 0.96, vUv.y);
             // Deep translucent slate-blue core broken by bright frothy foam ribbons
             vec3 col = mix(deepWater, shallowTeal, n1 * 0.65 + 0.12);
             col = mix(col, mix(foamCol, uSunColor, 0.08), clamp(streakCore * 0.85 + streakFine * 0.45 + lipBoil * 0.95 + uFoamBoost * 0.16, 0.0, 1.0));
             float baseAlpha = ${isVeil ? '(0.18 + streakFine * 0.42 + lipBoil * 0.35 + uFoamBoost * 0.12)' : '(0.38 + streakCore * 0.52 + lipBoil * 0.38)'};
             float alpha = clamp(baseAlpha * raggedEdge * botFade * topIn, 0.0, ${isVeil ? '0.68' : '0.96'});`
          : `// Clear deep rippling stream nestled in wet carved banks + sun glints + white lip boil!
             float shoreJitter = (n1 - 0.5) * 0.16;
             float distSide = abs(vUv.x - 0.5) * 2.0;
             float edgeAlpha = 1.0 - smoothstep(0.70 + shoreJitter, 0.98 + shoreJitter * 0.5, distSide);
             float bankFoam = smoothstep(0.58 - uFoamBoost * 0.08, 0.90, distSide) * smoothstep(0.40, 0.78, n2);
             float riffles = smoothstep(0.54 - uFoamBoost * 0.12, 0.86, n1 * 0.48 + n2 * 0.52);
             float glint = pow(clamp(n2 * 0.6 + n3 * 0.4, 0.0, 1.0), 6.0) * 1.65;
             float crestFoam = smoothstep(0.70, 1.0, vUv.y) * (0.65 + n1 * 0.45 + uFoamBoost * 0.25);
             vec3 col = mix(deepWater, shallowTeal, smoothstep(0.18, 0.82, n1 * 0.55 + (1.0 - distSide) * 0.35));
             col += uSunColor * glint * 0.42 * (1.0 - uTurbidity * 0.65);
             col = mix(col, mix(foamCol, uSunColor, 0.06), clamp(riffles * 0.62 + bankFoam * 0.75 + crestFoam * 0.95 + uFoamBoost * 0.14, 0.0, 1.0));
             float startIn = smoothstep(0.0, 0.12, vUv.y);
             float endOut = 1.0 - smoothstep(0.92, 1.0, vUv.y);
             // Deep clear teal stream + riffle/bank-foam/crest overlay blended with live Three.js Water mirror!
             float alpha = clamp((0.46 + riffles * 0.36 + bankFoam * 0.40 + crestFoam * 0.44) * edgeAlpha * startIn * endOut, 0.0, 0.90);`}
        if (uFreeze > 0.01) {
          float iceCrackA = 1.0 - smoothstep(0.02, 0.10, abs(wN(vec2(vUv.x * 11.0, vUv.y * 16.0)) - 0.5));
          float iceCrackB = 1.0 - smoothstep(0.015, 0.08, abs(wN(vec2(vUv.x * 21.0 + 3.4, vUv.y * 26.0)) - 0.5));
          float frostNoise = wFbm(vec2(vUv.x * 8.0, vUv.y * 12.0));
          float bankSnow = smoothstep(0.46, 0.96, abs(vUv.x - 0.5) * 2.0 + (frostNoise - 0.45) * 0.42) * uSnowOnIce;
          vec3 iceSlab = mix(vec3(0.48, 0.72, 0.88), vec3(0.84, 0.93, 0.98), clamp(frostNoise * 0.65 + (iceCrackA + iceCrackB * 0.6) * 0.48, 0.0, 1.0));
          iceSlab = mix(iceSlab, vec3(0.95, 0.98, 1.0), clamp(bankSnow, 0.0, 0.95));
          iceSlab = mix(iceSlab, iceSlab * vec3(0.36, 0.48, 0.72), uNightFactor * 0.68);
          col = mix(col, iceSlab, clamp(uFreeze * 1.05, 0.0, 1.0));
          ${isCascade ? '' : 'alpha = mix(alpha, clamp(0.94 * edgeAlpha, 0.0, 0.98), uFreeze);'}
        }
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createItemsOnIslandSec03({
  islandScale = 4.33,
  getSurfaceHeight = null,
  islandMesh = null, // Optional read-only geometry ref strictly for raycast snapping!
} = {}) {
  const group = new THREE.Group();
  group.name = 'AutumnMaple_Section03_ItemsOnIsland';

  // Read-only raycaster helpers so streams, waterfalls & ivy hug exact rock plates & overhanging lips.
  // Collect ONLY top-surface meshes for fast cached top snapping (~15ms total vs 13k full-mesh rays!).
  const raycaster = islandMesh ? new THREE.Raycaster() : null;
  const rOrigin = new THREE.Vector3();
  const rDir = new THREE.Vector3();
  const topTargets = [];
  if (islandMesh) {
    islandMesh.updateMatrixWorld(true);
    islandMesh.traverse((o) => {
      if (o.isMesh && (o.name === 'Island_TopSoilTerrace' || o.name === 'Island_OuterCornerStoneSlabs')) {
        topTargets.push(o);
      }
    });
  }
  const heightCache = new Map();

  const probeTopY = (x, z, fallbackY = 0, fullMesh = false) => {
    if (!raycaster || !islandMesh) return fallbackY;
    rOrigin.set(x, 30.0, z);
    rDir.set(0, -1, 0);
    raycaster.set(rOrigin, rDir);
    const hits = (!fullMesh && topTargets.length > 0)
      ? raycaster.intersectObjects(topTargets, false)
      : raycaster.intersectObject(islandMesh, true);
    if (hits.length > 0 && hits[0].point.y > -3.5) return hits[0].point.y;
    return null;
  };

  const probeOuterFaceR = (ang, yLevel, maxR) => {
    if (!raycaster || !islandMesh) return null;
    const dx = Math.cos(ang), dz = Math.sin(ang);
    rOrigin.set(dx * (maxR + 28.0), yLevel, dz * (maxR + 28.0));
    rDir.set(-dx, 0, -dz);
    raycaster.set(rOrigin, rDir);
    const hits = raycaster.intersectObject(islandMesh, true);
    if (hits.length > 0) return Math.hypot(hits[0].point.x, hits[0].point.z);
    return null;
  };

  let s = 90127;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const groundY = (x, z) => (getSurfaceHeight ? getSurfaceHeight(x, z) : 0.0);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  // ONLY 2 hero streams & waterfalls (front-left & front-right!) matching carved island channels
  const STREAM_ANGLES = [2.28, 0.86];

  const isInStreamCorridor = (x, z, extraWidth = 1.6) => {
    const r = Math.hypot(x, z);
    if (r < 19.0) return false;
    const a = Math.atan2(z, x);
    for (let idx = 0; idx < STREAM_ANGLES.length; idx++) {
      const sAng = STREAM_ANGLES[idx];
      if (Math.abs(angleDelta(a, sAng)) > 0.50) continue;
      const edgeR = getIslandWorldRadiusAtAngle(sAng, islandScale);
      const t = THREE.MathUtils.clamp((r - 19.2) / Math.max(4.0, edgeR - 19.2), 0, 1);
      const wiggle = Math.sin(t * Math.PI * 1.8 + idx * 1.4) * 1.05 * (1 - t * 0.78);
      const dirX = Math.cos(sAng), dirZ = Math.sin(sAng);
      const sideX = -dirZ, sideZ = dirX;
      const cx = dirX * r + sideX * wiggle;
      const cz = dirZ * r + sideZ * wiggle;
      const halfW = THREE.MathUtils.lerp(3.2, 5.6, t) * 0.5 + extraWidth;
      if (Math.hypot(x - cx, z - cz) < halfW) return true;
    }
    return false;
  };

  const snapY = (x, z, extra = 0) => {
    // Inside the mound & cobblestone ring there are no corner stone plates -> exact analytic height!
    if (x * x + z * z < 19.0 * 19.0 || !raycaster || topTargets.length === 0) {
      return groundY(x, z) + extra;
    }
    // Cached 2.0m outer cell lookup against [topMesh, cornerPlates] only -> ~15ms total load!
    const gx = Math.round(x * 0.5);
    const gz = Math.round(z * 0.5);
    const key = gx * 2048 + gz;
    let baseY = heightCache.get(key);
    if (baseY === undefined) {
      const hit = probeTopY(gx * 2.0, gz * 2.0, null, false);
      baseY = hit !== null ? hit : groundY(gx * 2.0, gz * 2.0);
      heightCache.set(key, baseY);
    }
    return baseY + extra;
  };

  const stonePBR = createStonePBRSet(512);
  const turfTex = createAutumnTurfTexture(512);
  const mossTex = createMossTexture(128);
  const fernTex = createFernFrondTexture(256);
  const ivyPBR = createIvyVinePBR(192, 384);
  const mistTex = createMistTexture(128);
  const leafTex = getMapleLeafTexture();

  // -------------------------------------------------------------------------
  // 00. CONFORMING FEATHERED SOIL-TO-ROCK SPLAT TURF (Inner Mound + Outer Rim!)
  //     Noise-masked blend from dark brown soil/thatch into dusty grey rock rim.
  // -------------------------------------------------------------------------
  const outerTurfMat = new THREE.MeshStandardMaterial({
    map: turfTex,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexColors: true,
  });
  patchTurfSplatMat(outerTurfMat, stonePBR.map, 'sec03-turf-splat-outer-v2', true);

  const turfMat = new THREE.MeshStandardMaterial({
    map: turfTex,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexColors: true,
  });
  patchTurfSplatMat(turfMat, stonePBR.map, 'sec03-turf-splat-inner-v2', false);

  const buildTurfRingGeo = (rInnerFn, rOuterFn, radSegs, angSegs, isOuter) => {
    const pos = [], uvs = [], cols = [], rimT = [], idx = [];
    for (let ri = 0; ri <= radSegs; ri++) {
      const t = ri / radSegs;
      for (let ai = 0; ai <= angSegs; ai++) {
        const a = (ai / angSegs) * Math.PI * 2;
        const rIn = rInnerFn(a);
        const rOut = rOuterFn(a);
        const r = THREE.MathUtils.lerp(rIn, rOut, t);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const y = snapY(x, z, 0.08);
        pos.push(x, y, z);
        uvs.push(x * 0.14, z * 0.14);
        rimT.push(t);

        const inStream = isOuter && isInStreamCorridor(x, z, 0.85);
        const warm = 0.84 + fbm2(x * 0.14, z * 0.14, 307, 2) * 0.24;
        cols.push(warm * 0.98, warm * 0.92, warm * 0.84);
        if (inStream || (isOuter && t < 0.03)) {
          pos[pos.length - 2] = y - (inStream ? 1.8 : 0.14);
        }
      }
    }
    for (let ri = 0; ri < radSegs; ri++) {
      for (let ai = 0; ai < angSegs; ai++) {
        const a0 = ri * (angSegs + 1) + ai;
        const b0 = a0 + angSegs + 1;
        if (isOuter) {
          const cx = (pos[a0 * 3] + pos[b0 * 3] + pos[(a0 + 1) * 3]) / 3;
          const cz = (pos[a0 * 3 + 2] + pos[b0 * 3 + 2] + pos[(a0 + 1) * 3 + 2]) / 3;
          if (isInStreamCorridor(cx, cz, 0.75)) continue;
        }
        idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setAttribute('aRimT', new THREE.Float32BufferAttribute(rimT, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  const innerTurfGeo = buildTurfRingGeo(() => 0.1, () => 12.25, 14, 72, false);
  const outerTurfGeo = buildTurfRingGeo(
    () => 19.35,
    (a) => getIslandWorldRadiusAtAngle(a, islandScale) * 0.94,
    22,
    120,
    true,
  );
  const innerTurf = new THREE.Mesh(innerTurfGeo, turfMat);
  innerTurf.name = 'Sec03_InnerMoundTurf';
  innerTurf.receiveShadow = true;
  const outerTurf = new THREE.Mesh(outerTurfGeo, outerTurfMat);
  outerTurf.name = 'Sec03_OuterCornersTurf';
  outerTurf.receiveShadow = true;
  group.add(innerTurf, outerTurf);

  // -------------------------------------------------------------------------
  // 01. ORGANIC RANDOMIZED CIRCULAR STONE PATHWAY (4 distinct sculpted rock variants!)
  //     Reacts to Season, Weather, Water proximity (damp/icy near streams) & Grass edge (moss/snow)!
  // -------------------------------------------------------------------------
  const paverGeos = [
    createBeveledPaverGeo(0),
    createBeveledPaverGeo(1),
    createBeveledPaverGeo(2),
    createBeveledPaverGeo(3),
  ];
  const paverMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map,
    normalMap: stonePBR.normalMap,
    normalScale: new THREE.Vector2(1.22, 1.22),
    roughnessMap: stonePBR.roughnessMap,
    roughness: 0.78,
    metalness: 0.04,
  });
  patchCobblePaverMat(paverMat, 'sec03-paver-4var-v6');

  // Harmonized light warm grey-brown sandstone/buff swatches matching island rock & soil!
  const paverSwatches = [
    [0.94, 0.89, 0.81],
    [0.88, 0.85, 0.81],
    [0.98, 0.91, 0.80],
    [0.84, 0.80, 0.75],
    [0.91, 0.84, 0.75],
    [0.89, 0.88, 0.86],
    [0.95, 0.87, 0.77],
  ];
  const paverBuckets = [[], [], [], []];
  const courseRadii = [12.95, 14.8, 16.65, 18.5];
  courseRadii.forEach((baseR, ci) => {
    let a = rand() * 0.14;
    while (a < Math.PI * 2 - 0.04) {
      const wScale = (1.35 + rand() * 0.92);
      const dScale = (1.36 + rand() * 0.64);
      const arcStep = (wScale * 0.94 + 0.12 + rand() * 0.18) / baseR;
      const r = baseR + (rand() - 0.5) * 0.48;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = groundY(x, z);

      // Compute exact proximity to the 2 hero streams & grass borders!
      let minStreamD = 99;
      for (let si = 0; si < STREAM_ANGLES.length; si++) {
        const da = Math.abs(angleDelta(a, STREAM_ANGLES[si]));
        minStreamD = Math.min(minStreamD, da * r);
      }
      const waterProx = THREE.MathUtils.clamp(1.0 - (minStreamD - 1.5) / 4.2, 0.0, 1.0);
      const grassProx = THREE.MathUtils.clamp(
        Math.max(
          (14.3 - r) / 1.8,
          (r - 17.2) / 1.8,
        ),
        0.0,
        1.0,
      );

      // Pick randomly across all 4 distinct sculpted stone shapes!
      const vIdx = Math.floor(rand() * 4);
      const sw = paverSwatches[Math.floor(rand() * paverSwatches.length)];
      const shade = 0.88 + rand() * 0.20;
      paverBuckets[vIdx].push({
        x, y: y + 0.03 + (rand() - 0.5) * 0.06, z,
        rx: (rand() - 0.5) * 0.075,
        ry: -a + Math.PI * 0.5 + (rand() - 0.5) * 0.34,
        rz: (rand() - 0.5) * 0.075,
        sx: wScale,
        sy: 0.64 + rand() * 0.34,
        sz: dScale,
        cr: sw[0] * shade,
        cg: sw[1] * shade,
        cb: sw[2] * shade,
        waterProx,
        grassProx,
      });
      a += arcStep;
    }
  });

  const pavers = new THREE.Group();
  pavers.name = 'Sec03_CobblestonePathway';
  const paverMeshes = [];
  paverBuckets.forEach((items, vIdx) => {
    if (items.length === 0) return;
    const mesh = new THREE.InstancedMesh(paverGeos[vIdx], paverMat, items.length);
    mesh.name = `Sec03_CobblestoneVariant_${vIdx}`;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    const waterArr = new Float32Array(items.length);
    const grassArr = new Float32Array(items.length);
    items.forEach((it, idx) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(it.rx, it.ry, it.rz);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      cTmp.setRGB(it.cr, it.cg, it.cb);
      mesh.setColorAt(idx, cTmp);
      waterArr[idx] = it.waterProx;
      grassArr[idx] = it.grassProx;
    });
    mesh.geometry.setAttribute('aWaterProx', new THREE.InstancedBufferAttribute(waterArr, 1));
    mesh.geometry.setAttribute('aGrassProx', new THREE.InstancedBufferAttribute(grassArr, 1));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    pavers.add(mesh);
    paverMeshes.push(mesh);
  });
  group.add(pavers);

  // -------------------------------------------------------------------------
  // 02. WEATHERED FLAT-TOPPED BOULDERS (3 distinct cleaved granite variants — Image 06!)
  // -------------------------------------------------------------------------
  const boulderGeos = [
    createFlatBoulderGeo(5, true, 0),  // Variant A: Broad flat-topped stepped limestone slab
    createFlatBoulderGeo(13, true, 1), // Variant B: Chunky angular fractured granite block
    createFlatBoulderGeo(29, true, 2), // Variant C: Low embedded stepping boulder
  ];
  const boulderMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map,
    normalMap: stonePBR.normalMap,
    normalScale: new THREE.Vector2(0.90, 0.90),
    roughnessMap: stonePBR.roughnessMap,
    roughness: 0.90,
    metalness: 0.01,
    vertexColors: true,
  });
  patchRealisticBoulderMat(boulderMat, 'sec03-boulder-real-v3');

  const boulderSpots = [];
  const addBoulder = (a, r, sc, ry = rand() * Math.PI * 2, syMul = 0.82, variant = null) => {
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const v = variant !== null ? variant : (boulderSpots.length % 3);
    boulderSpots.push({ x, z, r, a, sc, ry, syMul, variant: v });
  };

  // A) Hero lower-front mound stepping boulders inside the cobble circle (exact top-down ref!)
  addBoulder(1.98, 10.6, 2.55, 0.35, 0.72, 0);
  addBoulder(1.16, 10.4, 2.15, -0.45, 0.78, 1);
  addBoulder(1.56, 11.4, 1.15, 0.90, 0.68, 2);
  addBoulder(2.48, 10.7, 1.45, 1.20, 0.75, 1);
  addBoulder(0.68, 10.8, 1.35, 2.10, 0.72, 0);
  addBoulder(-1.55, 10.9, 1.75, 0.65, 0.74, 2);

  // B) Front-center wedge hero boulder + companion angular stone (exact Image 06 composition!)
  addBoulder(1.57, 25.5, 2.45, 0.24, 0.76, 0);
  addBoulder(1.44, 23.6, 1.35, 1.32, 0.84, 1);
  addBoulder(1.68, 23.8, 1.08, -0.58, 0.68, 2);

  // C) Large weathered rim & corner boulders framing the island silhouette (exact top-down ref!)
  const rimAngles = [
    -1.92, -1.52, -1.12, -0.58, -0.18, 0.25, 0.56,
    1.18, 1.88, 2.66, 2.98, 3.80, 4.18, 4.65, 5.10, 5.52,
  ];
  for (const ra of rimAngles) {
    const eR = getIslandWorldRadiusAtAngle(ra, islandScale);
    const rr = eR * (0.86 + rand() * 0.06);
    const x = Math.cos(ra) * rr, z = Math.sin(ra) * rr;
    if (isInStreamCorridor(x, z, 2.6)) continue;
    addBoulder(ra, rr, 2.4 + rand() * 1.45, -ra + Math.PI * 0.5 + (rand() - 0.5) * 0.4, 0.85 + rand() * 0.28);
  }

  // D) Flanking stone pairs right beside all 3 waterfall crests & stream banks!
  STREAM_ANGLES.forEach((sAng, idx) => {
    const eR = getIslandWorldRadiusAtAngle(sAng, islandScale);
    for (const side of [-1, 1]) {
      addBoulder(sAng + side * 0.088, eR * 0.90, 1.85 + rand() * 0.75, -sAng + 0.2, 0.84, side < 0 ? 0 : 1);
      addBoulder(sAng + side * 0.115, eR * 0.74, 1.35 + rand() * 0.55, rand() * Math.PI * 2, 0.74, 2);
      addBoulder(sAng + side * 0.135, 22.8 + idx * 1.2, 1.18 + rand() * 0.45, rand() * Math.PI * 2, 0.72, 1);
    }
  });

  // E) Accent boulders resting out on the grass ledges (outside cobble circle)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.34;
    const eR = getIslandWorldRadiusAtAngle(a, islandScale);
    const r = 22.0 + rand() * Math.max(3.0, eR * 0.68 - 22.0);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (isInStreamCorridor(x, z, 2.5)) continue;
    addBoulder(a, r, 1.15 + rand() * 0.85, rand() * Math.PI * 2, 0.72);
  }

  const boulderMeshes = boulderGeos.map((g, vi) => {
    const spots = boulderSpots.filter((b) => b.variant === vi);
    const im = new THREE.InstancedMesh(g, boulderMat, Math.max(1, spots.length));
    im.name = `Sec03_WeatheredBoulders_Var${vi + 1}`;
    im.castShadow = true;
    im.receiveShadow = true;
    spots.forEach((b, i) => {
      // Sink boulders 20–35% deeper into the soil/rock mesh so zero boulders float on the rim!
      const y = snapY(b.x, b.z, -b.sc * 0.16);
      dummy.position.set(b.x, y, b.z);
      dummy.rotation.set((rand() - 0.5) * 0.09, b.ry, (rand() - 0.5) * 0.09);
      dummy.scale.set(b.sc * (0.94 + rand() * 0.28), b.sc * b.syMul, b.sc * (0.88 + rand() * 0.28));
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      const t = 0.86 + rand() * 0.20;
      cTmp.setRGB(t * 0.99, t * 0.98, t * 0.96);
      im.setColorAt(i, cTmp);
    });
    im.count = spots.length;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
    return im;
  });

  // -------------------------------------------------------------------------
  // 03. PEBBLES, COBBLES & ANGULAR SCREE (780 graded shadow-casting rocks — Image 06!)
  // -------------------------------------------------------------------------
  const pebbleGeoA = createFlatBoulderGeo(21, false, 1); // angular fractured scree chips
  const pebbleGeoB = createFlatBoulderGeo(37, false, 2); // worn rounded-angular small cobbles
  const pebbleMaxPer = 390;
  const pebblesA = new THREE.InstancedMesh(pebbleGeoA, boulderMat, pebbleMaxPer);
  const pebblesB = new THREE.InstancedMesh(pebbleGeoB, boulderMat, pebbleMaxPer);
  pebblesA.name = 'Sec03_AngularScreeChips';
  pebblesB.name = 'Sec03_SmallRiverCobbles';
  pebblesA.castShadow = pebblesB.castShadow = true;
  pebblesA.receiveShadow = pebblesB.receiveShadow = true;
  let piA = 0, piB = 0;

  const pushPebble = (x, z, sc, embedY = 0.06) => {
    const useA = (piA + piB) % 2 === 0;
    if (useA && piA >= pebbleMaxPer) return;
    if (!useA && piB >= pebbleMaxPer) return;
    // STRICT cliff-edge clamp: reject any pebble that would overhang & float outside the island rock!
    const r = Math.hypot(x, z);
    const eR = getIslandWorldRadiusAtAngle(Math.atan2(z, x), islandScale);
    if (r > eR * 0.895) return;
    if (isInStreamCorridor(x, z, 0.5)) return;
    const hitY = probeTopY(x, z, null, false);
    if (hitY === null) return;
    dummy.position.set(x, hitY + sc * 0.08 + embedY - 0.04, z);
    dummy.rotation.set(rand() * 0.45, rand() * Math.PI * 2, rand() * 0.45);
    dummy.scale.set(sc * (0.90 + rand() * 0.48), sc * (0.48 + rand() * 0.42), sc * (0.85 + rand() * 0.45));
    dummy.updateMatrix();
    const t = 0.78 + rand() * 0.30;
    cTmp.setRGB(t * 1.00, t * 0.97, t * 0.92);
    if (useA) {
      pebblesA.setMatrixAt(piA, dummy.matrix);
      pebblesA.setColorAt(piA, cTmp);
      piA++;
    } else {
      pebblesB.setMatrixAt(piB, dummy.matrix);
      pebblesB.setColorAt(piB, cTmp);
      piB++;
    }
  };

  // Dense multi-scale debris & cobble skirt tightly surrounding EVERY hero boulder (exact Image 06!)
  for (let i = 0; i < boulderSpots.length; i++) {
    const b = boulderSpots[i];
    const clusterN = i < 9 ? 18 : 10; // extra rich debris around foreground mound & wedge boulders!
    for (let k = 0; k < clusterN; k++) {
      const pa = rand() * Math.PI * 2;
      const pr = b.sc * (0.85 + Math.pow(rand(), 0.72) * 1.85);
      const x = b.x + Math.cos(pa) * pr;
      const z = b.z + Math.sin(pa) * pr;
      const rC = Math.hypot(x, z);
      if (rC > 12.5 && rC < 19.3) continue; // keep cobble circle clean!
      const isMedium = k < 3;
      const sc = isMedium ? (0.42 + rand() * 0.28) : (0.14 + Math.pow(rand(), 1.65) * 0.36);
      pushPebble(x, z, sc, isMedium ? 0.08 : 0.05);
    }
  }
  // Fill remaining pebbles along stream banks & outer transitions
  let pTries = 0;
  while ((piA + piB) < 760 && pTries < 1600) {
    pTries++;
    const useBank = pTries % 2 === 0;
    let x, z;
    if (useBank) {
      const sAng = STREAM_ANGLES[pTries % STREAM_ANGLES.length];
      const eR = getIslandWorldRadiusAtAngle(sAng, islandScale);
      const side = rand() < 0.5 ? -1 : 1;
      const a = sAng + side * (0.072 + rand() * 0.09);
      const r = 19.8 + rand() * Math.max(4.0, eR * 0.90 - 20.0);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
    } else {
      const a = rand() * Math.PI * 2;
      const eR = getIslandWorldRadiusAtAngle(a, islandScale);
      const r = rand() < 0.35 ? (5.5 + rand() * 6.4) : (19.6 + rand() * Math.max(4.0, eR * 0.92 - 20.0));
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      if (isInStreamCorridor(x, z, 0.9)) continue;
    }
    const sc = 0.14 + Math.pow(rand(), 1.75) * 0.42;
    pushPebble(x, z, sc, 0.06);
  }
  pebblesA.count = piA;
  pebblesB.count = piB;
  pebblesA.instanceMatrix.needsUpdate = true;
  pebblesB.instanceMatrix.needsUpdate = true;
  if (pebblesA.instanceColor) pebblesA.instanceColor.needsUpdate = true;
  if (pebblesB.instanceColor) pebblesB.instanceColor.needsUpdate = true;
  group.add(pebblesA, pebblesB);

  // -------------------------------------------------------------------------
  // 04. INTERACTIVE MULTI-STYLE GRASS SYSTEM (Up to 8,200 instanced tufts!)
  //     Pre-seeded deterministic entries so live panel sliders (density, height,
  //     width, range, area, clumpiness, turf underlay, style, texture) update
  //     in <4ms with zero geometry rebuilds. Cobble circle r=12.1..19.5 stays clear!
  // -------------------------------------------------------------------------
  const grassGeos = {
    wild: createGrassTuftGeo('wild'),
    fine: createGrassTuftGeo('fine'),
    tall: createGrassTuftGeo('tall'),
    clump: createGrassTuftGeo('clump'),
  };
  const grassTextures = {
    autumn: createGrassBladeTexture('autumn'),
    straw: createGrassBladeTexture('straw'),
    russet: createGrassBladeTexture('russet'),
    meadow: createGrassBladeTexture('meadow'),
  };
  const grassPalettes = {
    autumn: [
      new THREE.Color('#E3B64F'), // bright golden straw
      new THREE.Color('#D39634'), // golden ochre
      new THREE.Color('#BC7222'), // warm amber
      new THREE.Color('#9F4D1E'), // copper russet
      new THREE.Color('#B55E22'), // burnt sienna
      new THREE.Color('#8A6A28'), // dry olive thatch
    ],
    straw: [
      new THREE.Color('#EFE0AE'), // bleached wheat
      new THREE.Color('#E2C887'), // pale gold
      new THREE.Color('#D4B16B'), // dry hay
      new THREE.Color('#C49B54'), // toasted buff
      new THREE.Color('#B58C4A'), // warm oat
      new THREE.Color('#D9C38E'), // cream straw
    ],
    russet: [
      new THREE.Color('#C86428'), // ember orange
      new THREE.Color('#AE491C'), // copper rust
      new THREE.Color('#8F3416'), // deep russet
      new THREE.Color('#772E1A'), // mahogany
      new THREE.Color('#B85D2A'), // warm bronze
      new THREE.Color('#9A4420'), // burnt umber
    ],
    meadow: [
      new THREE.Color('#A8B05B'), // olive-gold
      new THREE.Color('#8F9C4E'), // sage moss
      new THREE.Color('#C0B262'), // warm dry meadow
      new THREE.Color('#7D8A44'), // meadow olive
      new THREE.Color('#B5A252'), // late-summer straw
      new THREE.Color('#969E56'), // soft herb green
    ],
  };

  const DEFAULT_GRASS_CONFIG = {
    enabled: true,
    style: 'wild',     // 'wild' | 'fine' | 'tall' | 'clump'
    texture: 'autumn', // 'autumn' | 'straw' | 'russet' | 'meadow'
    area: 'all',       // 'all' | 'mound' | 'outer' | 'rim'
    density: 0.78,     // 0.10 .. 1.00
    height: 0.72,      // 0.35 .. 1.60 (smaller finer default!)
    width: 0.82,       // 0.45 .. 1.60 (slimmer base!)
    outerRange: 0.92,  // 0.30 .. 1.00
    innerStart: 0.0,   // 0.00 .. 0.65
    clumpiness: 0.45,  // 0.00 .. 1.00
    turfBlend: 0.75,   // 0.00 .. 1.00
    windSway: 1.0,     // 0.00 .. 2.00
    seasonalGrowth: true, // true = follow 12-month growth/dormancy cycle
  };
  let grassConfig = { ...DEFAULT_GRASS_CONFIG };

  const grassMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    map: grassTextures.autumn,
    roughness: 0.88,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  patchFoliageWindMat(grassMat, 'sec03-grass-season-v4', 0.28, false, true);
  const grassMax = 8200;
  const grass = new THREE.InstancedMesh(grassGeos.wild, grassMat, grassMax);
  grass.name = 'Sec03_AutumnGrassTufts';
  grass.castShadow = false; // keeps thin blades acne-free on integrated GPUs
  grass.receiveShadow = true; // visibly catches dappled leaf, falling-leaf, trunk & boulder shadows!

  const isInsideBoulder = (x, z, pad = 0.82) => {
    for (let bi = 0; bi < boulderSpots.length; bi++) {
      const b = boulderSpots[bi];
      const rad = b.sc * pad;
      const dx = x - b.x, dz = z - b.z;
      if (dx * dx + dz * dz < rad * rad) return true;
    }
    return false;
  };

  // Pre-seed deterministic grass candidate pool once (~18ms total including cached snapY)
  const grassEntries = [];
  // Zone A: dense short carpet across Central Mound (r = 2.6 .. 12.05m)
  for (let i = 0; i < 2100 && grassEntries.length < grassMax; i++) {
    const a = rand() * Math.PI * 2;
    const r = 2.6 + Math.sqrt(rand()) * 9.45;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (isInsideBoulder(x, z, 0.96)) continue;
    const moundFrac = THREE.MathUtils.clamp((r - 2.6) / 9.45, 0, 1);
    grassEntries.push({
      x, y: snapY(x, z, -0.02), z,
      ry: rand() * Math.PI * 2,
      scBase: 0.72 + rand() * 0.62,
      wBase: 1.08,
      hBase: 0.70 + rand() * 0.42,
      zone: 'mound',
      rimFrac: 0.0,
      moundFrac,
      isCollar: false,
      palSeed: rand(),
      bright: 0.84 + rand() * 0.28,
      patchVal: fbm2(x * 0.14, z * 0.14, 521, 2),
      keepOrder: rand(),
    });
  }
  // Zone C: stratified full fill across ALL outer flanks & ALL 4 diamond corners!
  // (Leaving r = 12.05 .. 19.55m completely EMPTY around the cobblestone circle!)
  const angBins = 120;
  let attempts = 0;
  while (grassEntries.length < grassMax - 900 && attempts < 18500) {
    attempts++;
    const a = (((attempts % angBins) + rand()) / angBins) * Math.PI * 2;
    const edgeR = getIslandWorldRadiusAtAngle(a, islandScale);
    const maxR = edgeR * 0.92;
    if (maxR <= 19.8) continue;
    const r = Math.sqrt(THREE.MathUtils.lerp(19.6 * 19.6, maxR * maxR, rand()));
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (isInStreamCorridor(x, z, 1.3) || isInsideBoulder(x, z, 0.98)) continue;
    const rimFrac = THREE.MathUtils.clamp((r - 19.6) / Math.max(2.0, maxR - 19.6), 0, 1);
    const keepProb = THREE.MathUtils.lerp(1.0, 0.20, THREE.MathUtils.smoothstep(rimFrac, 0.56, 1.0));
    if (rand() > keepProb) continue;
    grassEntries.push({
      x, y: snapY(x, z, -0.015), z,
      ry: rand() * Math.PI * 2,
      scBase: 0.74 + rand() * 0.66,
      wBase: 1.12,
      hBase: 0.66 + rand() * 0.42,
      zone: 'outer',
      rimFrac,
      moundFrac: 0.0,
      isCollar: false,
      palSeed: rand(),
      bright: 0.82 + rand() * 0.30,
      patchVal: fbm2(x * 0.11, z * 0.11, 521, 2),
      keepOrder: rand(),
    });
  }
  // Zone B2: tight grass-tuft seam collars hugging EVERY boulder base
  for (let bi = 0; bi < boulderSpots.length && grassEntries.length < grassMax; bi++) {
    const b = boulderSpots[bi];
    const tufts = bi < 9 ? 14 : 8;
    for (let k = 0; k < tufts && grassEntries.length < grassMax; k++) {
      const ga = (k / tufts) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const gr = b.sc * (1.02 + rand() * 0.38);
      const x = b.x + Math.cos(ga) * gr;
      const z = b.z + Math.sin(ga) * gr;
      const rc = Math.hypot(x, z);
      if (rc > 12.2 && rc < 19.4) continue;
      if (isInStreamCorridor(x, z, 0.9)) continue;
      const isMound = rc < 12.2;
      const edgeR = getIslandWorldRadiusAtAngle(Math.atan2(z, x), islandScale);
      const rimFrac = isMound ? 0 : THREE.MathUtils.clamp((rc - 19.6) / Math.max(2.0, edgeR * 0.92 - 19.6), 0, 1);
      grassEntries.push({
        x, y: snapY(x, z, -0.02), z,
        ry: rand() * Math.PI * 2,
        scBase: 0.62 + rand() * 0.50,
        wBase: 1.08,
        hBase: 0.62 + rand() * 0.36,
        zone: isMound ? 'mound' : 'outer',
        rimFrac,
        moundFrac: isMound ? THREE.MathUtils.clamp((rc - 2.6) / 9.45, 0, 1) : 0,
        isCollar: true,
        palSeed: rand(),
        bright: 0.84 + rand() * 0.24,
        patchVal: fbm2(x * 0.14, z * 0.14, 521, 2),
        keepOrder: rand(),
      });
    }
  }

  let activeGrassCount = 0;
  const applyGrassConfig = (next = {}) => {
    Object.assign(grassConfig, next);
    grassConfig.enabled = Boolean(grassConfig.enabled);
    if (!grassGeos[grassConfig.style]) grassConfig.style = 'wild';
    if (!grassPalettes[grassConfig.texture]) grassConfig.texture = 'autumn';
    if (!['all', 'mound', 'outer', 'rim'].includes(grassConfig.area)) grassConfig.area = 'all';
    grassConfig.density = THREE.MathUtils.clamp(Number(grassConfig.density ?? 0.78), 0.10, 1.00);
    grassConfig.height = THREE.MathUtils.clamp(Number(grassConfig.height ?? 0.72), 0.35, 1.60);
    grassConfig.width = THREE.MathUtils.clamp(Number(grassConfig.width ?? 0.82), 0.45, 1.60);
    grassConfig.outerRange = THREE.MathUtils.clamp(Number(grassConfig.outerRange ?? 0.92), 0.30, 1.00);
    grassConfig.innerStart = THREE.MathUtils.clamp(Number(grassConfig.innerStart ?? 0.0), 0.0, 0.65);
    grassConfig.clumpiness = THREE.MathUtils.clamp(Number(grassConfig.clumpiness ?? 0.45), 0.0, 1.00);
    grassConfig.turfBlend = THREE.MathUtils.clamp(Number(grassConfig.turfBlend ?? 0.75), 0.0, 1.00);
    grassConfig.windSway = THREE.MathUtils.clamp(Number(grassConfig.windSway ?? 1.0), 0.0, 2.0);
    grassConfig.seasonalGrowth = Boolean(grassConfig.seasonalGrowth ?? true);

    const nextTex = grassTextures[grassConfig.texture];
    grass.geometry = grassGeos[grassConfig.style];
    if (grassMat.map !== nextTex) {
      grassMat.map = nextTex;
      grassMat.needsUpdate = true;
    }
    grass.visible = grassConfig.enabled;
    turfMat.opacity = grassConfig.turfBlend;
    outerTurfMat.opacity = grassConfig.turfBlend;
    innerTurf.visible = grassConfig.turfBlend > 0.02;
    outerTurf.visible = grassConfig.turfBlend > 0.02;

    const pal = grassPalettes[grassConfig.texture];
    const outerLimit = Math.max(0.20, grassConfig.outerRange);
    const innerCut = grassConfig.innerStart;
    const area = grassConfig.area;
    const clumpAmt = grassConfig.clumpiness;

    let out = 0;
    for (let i = 0; i < grassEntries.length; i++) {
      const e = grassEntries[i];
      // Area filter
      if (area === 'mound' && e.zone !== 'mound') continue;
      if (area === 'outer' && e.zone !== 'outer') continue;
      if (area === 'rim' && !(e.zone === 'outer' && e.rimFrac >= 0.45)) continue;

      // Range filter (inner clearance + outer cliff edge reach!)
      if (e.zone === 'outer') {
        if (e.rimFrac > outerLimit) continue;
        if (area !== 'rim' && e.rimFrac < innerCut * 0.65) continue;
      } else {
        if (e.moundFrac < innerCut) continue;
      }

      // Clumpiness smoothly groups density into natural organic meadow patches
      const clumpMask = THREE.MathUtils.lerp(1.0, THREE.MathUtils.smoothstep(e.patchVal, 0.24, 0.76) * 1.42 + 0.12, clumpAmt);
      const keepThresh = e.isCollar ? Math.min(1.0, grassConfig.density * 1.25) : grassConfig.density * clumpMask;
      if (e.keepOrder > keepThresh) continue;

      // Soft rim height taper so grass feathers naturally toward the outer cliff rock!
      const rimHeightMul = e.zone === 'outer'
        ? THREE.MathUtils.lerp(1.0, 0.42, THREE.MathUtils.smoothstep(e.rimFrac / outerLimit, 0.52, 1.0))
        : 1.0;

      const patchH = THREE.MathUtils.lerp(1.0, 0.76 + e.patchVal * 0.48, clumpAmt * 0.6);
      dummy.position.set(e.x, e.y, e.z);
      dummy.rotation.set(0, e.ry, 0);
      dummy.scale.set(
        e.scBase * e.wBase * grassConfig.width,
        e.scBase * e.hBase * grassConfig.height * rimHeightMul * patchH,
        e.scBase * e.wBase * grassConfig.width,
      );
      dummy.updateMatrix();
      grass.setMatrixAt(out, dummy.matrix);

      const palIdx = THREE.MathUtils.clamp(
        Math.floor(e.patchVal * pal.length + (e.palSeed - 0.5) * (2.6 - clumpAmt * 1.2)),
        0,
        pal.length - 1,
      );
      cTmp.copy(pal[palIdx]).multiplyScalar(e.bright);
      grass.setColorAt(out, cTmp);
      out++;
    }
    activeGrassCount = out;
    grass.count = out;
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    return { ...grassConfig, activeCount: activeGrassCount, maxPool: grassEntries.length };
  };

  applyGrassConfig(DEFAULT_GRASS_CONFIG);
  group.add(grass);

  // -------------------------------------------------------------------------
  // 05. FALLEN MAPLE LEAVES (6,400 crisp 5-lobed leaves tying canopy to ground!)
  //     Heavy gold->crimson carpet on central mound, spilling onto cobblestone ring & outer soil.
  // -------------------------------------------------------------------------
  const fallenGeo = new THREE.PlaneGeometry(0.72, 0.72);
  fallenGeo.rotateX(-Math.PI * 0.5);
  const fallenMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.74,
  });
  patchStoneEnvMat(fallenMat, 'sec03-fallen-v3');
  const fallenCount = 6400;
  const fallenLeaves = new THREE.InstancedMesh(fallenGeo, fallenMat, fallenCount);
  fallenLeaves.name = 'Sec03_FallenMapleLeaves';
  const leafPalette = [
    new THREE.Color('#FFAD32'), // golden amber
    new THREE.Color('#F25B18'), // vibrant orange
    new THREE.Color('#C92214'), // deep crimson
    new THREE.Color('#E37220'), // burnt sienna
    new THREE.Color('#A01C12'), // dark burgundy
    new THREE.Color('#F2C242'), // bright sunlit gold
  ];
  // Organic leaf-drift cluster centers matching Image 05 & top-down ref!
  const leafDriftCenters = [
    [1.58, 25.2, 6.2],   // front-center wedge between waterfalls
    [2.58, 28.0, 5.8],   // front-left outer pocket
    [0.25, 29.0, 5.8],   // right outer flank pocket
    [-0.95, 27.0, 6.2],  // upper-right pocket
    [-2.55, 27.5, 5.8],  // upper-left pocket
    [1.92, 9.2, 4.0],    // front-left mound pocket near boulder
    [1.12, 8.8, 3.8],    // front-right mound pocket near boulder
  ];
  let fiCount = 0;
  const fallenEntries = [];
  for (let i = 0; i < fallenCount; i++) {
    let x, z, isPathJoint = false, isMound = false;
    if (i < 2400) {
      // Rich carpet across central mound beneath the tree canopy
      const a = rand() * Math.PI * 2;
      const r = Math.pow(rand(), 0.72) * 12.2;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      isMound = true;
    } else if (i < 3250) {
      // Organic spill onto the cobblestone pathway (heavier near inner & outer ring edges!)
      const a = rand() * Math.PI * 2;
      const edgePick = rand();
      const r = edgePick < 0.42
        ? 12.3 + Math.pow(rand(), 1.4) * 2.4
        : (edgePick < 0.80 ? 19.2 - Math.pow(rand(), 1.4) * 2.4 : 13.0 + rand() * 5.8);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      isPathJoint = true;
    } else if (i < 4850) {
      // Lush clustered orange/crimson leaf drifts across outer soil & grass!
      const dc = leafDriftCenters[i % leafDriftCenters.length];
      const da = rand() * Math.PI * 2;
      const dr = Math.pow(rand(), 0.78) * dc[2];
      x = Math.cos(dc[0]) * dc[1] + Math.cos(da) * dr;
      z = Math.sin(dc[0]) * dc[1] + Math.sin(da) * dr;
      if (isInStreamCorridor(x, z, 1.0)) continue;
      const rc = Math.hypot(x, z);
      if (rc > 12.3 && rc < 19.4) continue;
    } else {
      // Scattered leaves drifting out across the feathered soil-to-rock rim
      const a = rand() * Math.PI * 2;
      const eR = getIslandWorldRadiusAtAngle(a, islandScale);
      const r = Math.sqrt(THREE.MathUtils.lerp(19.6 * 19.6, (eR * 0.92) * (eR * 0.92), rand()));
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      if (isInStreamCorridor(x, z, 1.0)) continue;
    }
    const sc = 0.65 + rand() * 0.82;
    const py = snapY(x, z, isPathJoint ? 0.28 : (0.14 + rand() * 0.14));
    const rx = (rand() - 0.5) * 0.34;
    const ry = rand() * Math.PI * 2;
    const rz = (rand() - 0.5) * 0.34;
    dummy.position.set(x, py, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    fallenLeaves.setMatrixAt(fiCount, dummy.matrix);
    // Echo the maple crown's gold (-X) to crimson (+X) color gradient on the central mound!
    if (isMound && rand() < 0.72) {
      const lr = THREE.MathUtils.clamp((x / 11.0 + 1.0) * 0.5, 0, 1);
      const goldIdx = rand() < 0.5 ? 0 : 5;
      const redIdx = rand() < 0.5 ? 2 : 4;
      cTmp.copy(leafPalette[goldIdx]).lerp(leafPalette[redIdx], lr).multiplyScalar(0.86 + rand() * 0.24);
    } else {
      cTmp.copy(leafPalette[Math.floor(rand() * leafPalette.length)]).multiplyScalar(0.84 + rand() * 0.26);
    }
    fallenLeaves.setColorAt(fiCount, cTmp);
    fallenEntries.push({
      x, y: py, z,
      origX: x, origZ: z,
      rx, ry, rz,
      sc,
      isMound,
      isPathJoint,
      r0: cTmp.r, g0: cTmp.g, b0: cTmp.b,
      life: 0.30 + rand() * 0.70,
      lifeSpeed: 0.65 + rand() * 0.75,
      scatter: 0.45 + rand() * 0.90,
      phase: rand() * Math.PI * 2,
      alive: true,
      seed: rand(),
      driftX: 0,
      driftZ: 0,
    });
    fiCount++;
  }
  fallenLeaves.count = fiCount;
  fallenLeaves.instanceMatrix.needsUpdate = true;
  if (fallenLeaves.instanceColor) fallenLeaves.instanceColor.needsUpdate = true;
  fallenLeaves.visible = false; // Removed per user request: eliminated glitching scattered ground leaves across seasons!
  group.add(fallenLeaves);

  // Staggered 4-slice ground-leaf lifecycle updater (zero CPU spike on integrated GPUs!)
  let glSlice = 0;
  let glAliveCount = fiCount;
  let glDisappearedCount = 0;
  let waterPhase = 0;
  let waterFlowMul = 1.0;
  let mistBaseOpacity = 0.56;
  let streamFreezeLevel = 0.0;
  let lastGroundLeavesCfg = {
    targetCoverage: 1.0,
    decayRate: 0.032,
    respawnRate: 0.085,
    wetness: 0.0,
    roughness: 0.76,
    snowCover: 0.0,
    windScatter: 0.0,
    curlFlatten: 0.0,
    paletteMode: 'autumn',
    tintHex: '#FFFFFF',
  };
  let glTint = new THREE.Color('#FFFFFF');
  let glDecayCol = new THREE.Color('#6F5036');
  let glRng = 44213;
  const glRand = () => {
    glRng = (glRng * 16807) % 2147483647;
    return (glRng - 1) / 2147483646;
  };
  const updateGroundLeavesLifecycle = () => {
    // Intentionally disabled: user asked to remove scattered/glitching ground leaves while keeping falling leaves!
  };

  // -------------------------------------------------------------------------
  // 06. FOREST FERNS (exact hero corner rosettes + damp stream banks!)
  // -------------------------------------------------------------------------
  const fernGeo = createFernClusterGeo();
  const fernMat = new THREE.MeshStandardMaterial({
    map: fernTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.80,
  });
  patchFoliageWindMat(fernMat, 'sec03-fern-wind-v2', 0.22, false);
  const fernCount = 165;
  const ferns = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  ferns.name = 'Sec03_ForestFerns';
  // Hero rosette locations directly matching the top-down reference corners!
  const heroFernSpots = [
    [1.92, 28.5, 1.75], // front-left outer wedge
    [2.78, 30.0, 1.85], // far-left corner flank
    [-2.58, 29.0, 1.65], // upper-left near stream head
    [0.32, 31.0, 1.80], // far-right outer flank
    [-0.42, 29.5, 1.55], // upper-right bank
  ];
  let fnIdx = 0;
  for (const [fa, fr, fsc] of heroFernSpots) {
    const eR = getIslandWorldRadiusAtAngle(fa, islandScale);
    const r = Math.min(fr, eR * 0.84);
    for (let k = 0; k < 4; k++) {
      const a = fa + (rand() - 0.5) * 0.14;
      const rr = r + (rand() - 0.5) * 2.4;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (isInStreamCorridor(x, z, 0.9)) continue;
      dummy.position.set(x, snapY(x, z, 0.08), z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(fsc * (0.78 + rand() * 0.38));
      dummy.updateMatrix();
      ferns.setMatrixAt(fnIdx, dummy.matrix);
      const sh = 0.84 + rand() * 0.22;
      cTmp.setRGB(sh * 0.96, sh, sh * 0.84);
      ferns.setColorAt(fnIdx, cTmp);
      fnIdx++;
    }
  }
  for (let i = fnIdx; i < fernCount; i++) {
    let x, z;
    if (i < 130) {
      const sAng = STREAM_ANGLES[i % STREAM_ANGLES.length];
      const a = sAng + (i % 2 === 0 ? 1 : -1) * (0.08 + rand() * 0.13);
      const edgeR = getIslandWorldRadiusAtAngle(a, islandScale);
      const r = 20.0 + rand() * Math.max(4.0, edgeR * 0.88 - 20.5);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      if (isInStreamCorridor(x, z, 0.9)) continue;
    } else {
      const a = rand() * Math.PI * 2;
      const r = 10.6 + rand() * 1.4; // tucked nicely against shaded mound boulders
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
    }
    const sc = 0.85 + rand() * 0.90;
    dummy.position.set(x, snapY(x, z, 0.06), z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    ferns.setMatrixAt(fnIdx, dummy.matrix);
    const sh = 0.80 + rand() * 0.28;
    cTmp.setRGB(sh * 0.96, sh, sh * 0.86);
    ferns.setColorAt(fnIdx, cTmp);
    fnIdx++;
  }
  ferns.count = fnIdx;
  ferns.instanceMatrix.needsUpdate = true;
  if (ferns.instanceColor) ferns.instanceColor.needsUpdate = true;
  ferns.visible = false; // Hidden pending green plant rework (keep code intact!)
  group.add(ferns);

  // -------------------------------------------------------------------------
  // 07. ORGANIC RIM MOSS CUSHIONS & CLUSTERED TAPERING IVY VINES
  //     Irregular clustered spacing, varied lengths, curved hugging cliff faces,
  //     normal/roughness leaf variation & a moss cushion gripping every vine cluster top!
  // -------------------------------------------------------------------------
  const mossGeo = createMossCushionGeo();
  const mossMat = new THREE.MeshStandardMaterial({
    map: mossTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  patchStoneEnvMat(mossMat, 'sec03-moss-v4');

  // Pre-build 22 irregular organic vine clusters gripping the cliff rim
  const vineClusters = [];
  const clusterCount = 22;
  for (let c = 0; c < clusterCount; c++) {
    // Non-uniform jittered angles around the rim (skip dead center of the 2 waterfalls!)
    const baseA = (c / clusterCount) * Math.PI * 2 + (rand() - 0.5) * 0.28;
    const nearWaterfall = STREAM_ANGLES.some((sa) => Math.abs(angleDelta(baseA, sa)) < 0.08);
    if (nearWaterfall) continue;
    const eR = getIslandWorldRadiusAtAngle(baseA, islandScale);
    const rProbe1 = probeOuterFaceR(baseA, -1.6, eR);
    const rProbe2 = probeOuterFaceR(baseA, -3.8, eR);
    const rProbe3 = probeOuterFaceR(baseA, -6.2, eR);
    const validR = [rProbe1, rProbe2, rProbe3].filter((v) => v !== null);
    const wallR = validR.length > 0 ? Math.max(...validR) : eR * 1.08;
    const lipProbe = probeTopY(Math.cos(baseA) * Math.max(20, wallR - 1.6), Math.sin(baseA) * Math.max(20, wallR - 1.6), -0.35, true);
    const topY = (lipProbe !== null ? lipProbe : -0.35);
    vineClusters.push({ a: baseA, wallR, topY, strands: 2 + Math.floor(rand() * 3) });
  }

  const extraRimMoss = vineClusters.length;
  const mossCount = 128 + extraRimMoss;
  const mossCushions = new THREE.InstancedMesh(mossGeo, mossMat, mossCount);
  mossCushions.name = 'Sec03_CliffMossCushions';
  let mi = 0;
  for (let i = 0; i < 128; i++) {
    const nearStream = i < 74;
    const a = nearStream
      ? STREAM_ANGLES[i % STREAM_ANGLES.length] + (i % 2 === 0 ? 1 : -1) * (0.06 + rand() * 0.14)
      : rand() * Math.PI * 2;
    const edgeR = getIslandWorldRadiusAtAngle(a, islandScale);
    const r = nearStream ? (20.2 + rand() * Math.max(2.0, edgeR - 23.0)) : (edgeR * (0.82 + rand() * 0.10));
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const sx = 0.78 + rand() * 1.55;
    const sy = 0.16 + rand() * 0.22;
    const sz = 0.78 + rand() * 1.45;
    const hitY = probeTopY(x, z, groundY(x, z));
    const py = (hitY !== null ? hitY : groundY(x, z)) - 0.02;
    dummy.position.set(x, py, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mossCushions.setMatrixAt(mi, dummy.matrix);
    const tone = 0.62 + rand() * 0.28;
    cTmp.setRGB(tone * 0.90, tone * 0.96, tone * 0.76);
    mossCushions.setColorAt(mi, cTmp);
    mi++;
  }
  // Anchor a lush moss cushion right over the lip gripping the top of EVERY vine cluster!
  for (const vc of vineClusters) {
    const mx = Math.cos(vc.a) * (vc.wallR + 0.10);
    const mz = Math.sin(vc.a) * (vc.wallR + 0.10);
    dummy.position.set(mx, vc.topY - 0.12, mz);
    dummy.rotation.set(0.22, -vc.a + Math.PI * 0.5, 0);
    dummy.scale.set(1.65 + rand() * 1.15, 0.48 + rand() * 0.28, 1.35 + rand() * 0.85);
    dummy.updateMatrix();
    mossCushions.setMatrixAt(mi, dummy.matrix);
    const tone = 0.72 + rand() * 0.24;
    cTmp.setRGB(tone * 0.88, tone * 1.00, tone * 0.72);
    mossCushions.setColorAt(mi, cTmp);
    mi++;
  }
  mossCushions.count = mi;
  mossCushions.instanceMatrix.needsUpdate = true;
  if (mossCushions.instanceColor) mossCushions.instanceColor.needsUpdate = true;
  mossCushions.visible = false; // Hidden pending green plant & moss rework (keep code intact!)
  group.add(mossCushions);

  // Curved organic clustered trailing ivy vines catching directional Noon light!
  const vineGeo = createCurvedVineGeo();
  const vineMat = new THREE.MeshStandardMaterial({
    map: ivyPBR.map,
    normalMap: ivyPBR.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: ivyPBR.roughnessMap,
    roughness: 0.72,
    metalness: 0.02,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  patchFoliageWindMat(vineMat, 'sec03-vine-wind-v4', 0.50, true);
  const maxVines = 90;
  const ivyVines = new THREE.InstancedMesh(vineGeo, vineMat, maxVines);
  ivyVines.name = 'Sec03_TrailingIvyVines';
  ivyVines.castShadow = true;
  let vi = 0;
  for (const vc of vineClusters) {
    for (let sIdx = 0; sIdx < vc.strands && vi < maxVines; sIdx++) {
      const a = vc.a + (sIdx - (vc.strands - 1) * 0.5) * (0.022 + rand() * 0.026);
      const r = vc.wallR + 0.52 + rand() * 0.34;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // Dramatically varied lengths (short sprigs 0.42x to long draping vines 1.85x!)
      const lenScale = sIdx === 0 ? (1.15 + rand() * 0.72) : (0.42 + rand() * 0.96);
      const wScale = 0.72 + rand() * 0.58;
      dummy.position.set(x, vc.topY - 0.16 + (rand() - 0.5) * 0.30, z);
      dummy.rotation.set(0.06 + rand() * 0.08, -a + Math.PI * 0.5 + (rand() - 0.5) * 0.24, (rand() - 0.5) * 0.14);
      dummy.scale.set(wScale, lenScale, 1.0);
      dummy.updateMatrix();
      ivyVines.setMatrixAt(vi, dummy.matrix);
      const sh = 0.78 + rand() * 0.28;
      cTmp.setRGB(sh * 0.92, sh * 1.00, sh * 0.80);
      ivyVines.setColorAt(vi, cTmp);
      vi++;
    }
  }
  ivyVines.count = vi;
  ivyVines.instanceMatrix.needsUpdate = true;
  if (ivyVines.instanceColor) ivyVines.instanceColor.needsUpdate = true;
  ivyVines.visible = false; // Hidden pending green plant & moss rework (keep code intact!)
  group.add(ivyVines);

  // -------------------------------------------------------------------------
  // 08. HANGING CLIFF ROOTS (reduced, sparse & natural — 14 main + 8 tendrils!)
  // -------------------------------------------------------------------------
  const rootGeos = [];
  const rootCount = 14;
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.26;
    const edgeR = getIslandWorldRadiusAtAngle(a, islandScale);
    const ring = i % 2;
    const rStart = edgeR * [0.74, 0.50][ring] * (0.93 + rand() * 0.10);
    const yStart = [-14.0, -24.5][ring] + (rand() - 0.5) * 4.0;
    const hangLen = (10.0 + rand() * 11.0) * (ring === 1 ? 0.85 : 1.0);
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      const sway = Math.sin(t * Math.PI * 1.4 + i) * 1.8 * t;
      const rad = rStart + Math.cos(t * 2.1 + i) * 1.2 * t;
      pts.push(new THREE.Vector3(Math.cos(a) * rad + Math.sin(a) * sway, yStart - t * hangLen, Math.sin(a) * rad - Math.cos(a) * sway));
    }
    const rCurve = new THREE.CatmullRomCurve3(pts);
    rootGeos.push(buildHangingRootGeo(rCurve, 0.44 + rand() * 0.24, 0.04, 12, 6));
    if (i < 8) {
      const sp = rCurve.getPointAt(0.45);
      const fPts = [
        sp.clone(),
        new THREE.Vector3(sp.x + (rand() - 0.5) * 2.4, sp.y - hangLen * 0.22, sp.z + (rand() - 0.5) * 2.4),
        new THREE.Vector3(sp.x + (rand() - 0.5) * 3.8, sp.y - hangLen * 0.44, sp.z + (rand() - 0.5) * 3.8),
      ];
      rootGeos.push(buildHangingRootGeo(new THREE.CatmullRomCurve3(fPts), 0.20, 0.025, 8, 5));
    }
  }
  const hangingRootMat = new THREE.MeshStandardMaterial({
    color: '#4E3B2E',
    roughness: 0.92,
    metalness: 0.0,
  });
  patchStoneEnvMat(hangingRootMat, 'sec03-hanging-roots-v1');
  const hangingRoots = new THREE.Mesh(mergePosNormIdx(rootGeos), hangingRootMat);
  hangingRoots.name = 'Sec03_HangingCliffRoots';
  hangingRoots.castShadow = true;
  group.add(hangingRoots);

  // -------------------------------------------------------------------------
  // 09. THREE.JS `Water` REFLECTIVE STREAMS + 360° VOLUMETRIC 3D WATERFALLS
  //     - Official `three/addons/objects/Water.js` planar mirror reflection pass!
  //     - Seamless 512x512 multi-octave water normal map
  //     - Thick closed-profile rounded 3D waterfall columns (visible from ALL 360° angles!)
  //     - Outer billowing spray veil + cliff-lip rolling crest + gravity-falling droplets + mist
  // -------------------------------------------------------------------------
  const waterNormalMap = createWaterNormalMap(512);
  const streamMat = createWaterShaderMaterial(false, false);
  const cascadeMat = createVolumetricWaterfallMaterial(waterNormalMap, false);
  const veilMat = createVolumetricWaterfallMaterial(waterNormalMap, true);
  const waterGroup = new THREE.Group();
  waterGroup.name = 'Sec03_StreamsAndWaterfalls';

  const mistGeo = new THREE.PlaneGeometry(4.8, 4.8);
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
  });
  const splashMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.32,
  });
  const dropletGeo = new THREE.SphereGeometry(0.065, 5, 4);
  dropletGeo.scale(0.55, 2.35, 0.55);
  const dropletMat = new THREE.MeshBasicMaterial({
    color: '#F0F9FF',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const mistPerFall = 64;
  const splashPerFall = 28;
  const dropletsPerFall = 90;
  const mistMesh = new THREE.InstancedMesh(mistGeo, mistMat, STREAM_ANGLES.length * mistPerFall);
  const splashMesh = new THREE.InstancedMesh(mistGeo, splashMat, STREAM_ANGLES.length * splashPerFall);
  const dropletMesh = new THREE.InstancedMesh(dropletGeo, dropletMat, STREAM_ANGLES.length * dropletsPerFall);
  mistMesh.name = 'Sec03_WaterfallMistSpray';
  splashMesh.name = 'Sec03_WaterfallLipSplash';
  dropletMesh.name = 'Sec03_WaterfallDroplets';
  const mistSeeds = [];
  const splashSeeds = [];
  const dropletSeeds = [];

  // Combine both flat stream bed footprints into ONE Three.js `Water` planar reflector mesh!
  const waterReflPositions = [];
  const waterReflIndices = [];
  let waterReflVBase = 0;
  let avgWaterY = 0;
  let avgWaterCount = 0;

  // Build closed-profile 3D volumetric waterfall column (rounded-rectangle cross-section)
  // so the plunging water has genuine liquid thickness from Front, Back, Left, Right & Underside!
  const buildVolumetricCascadeGeo = (lipX, lipZ, lipY, dirX, dirZ, sideX, sideZ, widthLip, thickStart, thickEnd, dropLen) => {
    const fSegs = 26;
    const ringSegs = 20;
    const fp = [], fu = [], fi = [];
    for (let j = 0; j <= fSegs; j++) {
      const t = j / fSegs;
      // Parabolic ballistic free-fall trajectory curving smoothly off the cliff lip
      const outArc = Math.sin(Math.min(1, t * 2.4) * Math.PI * 0.5) * 3.15 + Math.pow(t, 0.92) * 4.45;
      const halfW = THREE.MathUtils.lerp(widthLip * 0.98, widthLip * 1.62, Math.pow(t, 0.85)) * 0.5;
      const halfT = THREE.MathUtils.lerp(thickStart, thickEnd, Math.pow(t, 0.9)) * 0.5;
      const cx = lipX + dirX * outArc;
      const cz = lipZ + dirZ * outArc;
      const cy = lipY - Math.pow(t, 1.52) * dropLen * 0.54 - t * dropLen * 0.46;

      // Tangent tilt keeps cross-section orthogonal to falling stream curve at the lip!
      const pitch = Math.atan2(THREE.MathUtils.lerp(1.0, 0.08, Math.pow(t, 0.48)), 1.0);
      const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

      for (let k = 0; k <= ringSegs; k++) {
        const ang = (k / ringSegs) * Math.PI * 2;
        // Superellipse rounded-slab cross-section (flat broad front/back + lush rounded side edges!)
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.58) * halfW;
        const sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.68) * halfT;
        // Subtle billowing longitudinal flutes so side angles read as churning liquid sheets
        const flute = Math.sin(ang * 5.0 + t * 4.0) * 0.14 * halfT;
        const radialOut = sz + flute;
        fp.push(
          cx + sideX * sx + dirX * radialOut * cosP,
          cy + radialOut * sinP * 0.42,
          cz + sideZ * sx + dirZ * radialOut * cosP,
        );
        fu.push(k / ringSegs, t);
      }
    }
    const stride = ringSegs + 1;
    for (let j = 0; j < fSegs; j++) {
      for (let k = 0; k < ringSegs; k++) {
        const a = j * stride + k;
        const b = (j + 1) * stride + k;
        fi.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
    g.setIndex(fi);
    g.computeVertexNormals();
    return g;
  };

  STREAM_ANGLES.forEach((sAng, idx) => {
    const edgeR = getIslandWorldRadiusAtAngle(sAng, islandScale);
    const dirX = Math.cos(sAng), dirZ = Math.sin(sAng);
    const sideX = -dirZ, sideZ = dirX;
    const widthStart = 3.1;
    const widthLip = 5.6;

    // Raycast along stream axis & outer cliff face so water sits recessed inside carved bed
    // and breaks cleanly over the actual outermost rim rock!
    let maxSurfaceR = edgeR * 1.03;
    let lastValidLipY = groundY(dirX * (edgeR * 0.94), dirZ * (edgeR * 0.94));
    if (raycaster && islandMesh) {
      let foundEdge = 19.2;
      for (let rr = 19.2; rr <= edgeR * 1.32; rr += 0.9) {
        const hy = probeTopY(dirX * rr, dirZ * rr, null, true);
        if (hy !== null) {
          foundEdge = rr;
          lastValidLipY = hy;
        }
      }
      maxSurfaceR = foundEdge;
    }

    let maxWallR = maxSurfaceR;
    if (raycaster && islandMesh) {
      for (const yProbe of [lastValidLipY - 0.6, lastValidLipY - 2.2, lastValidLipY - 4.5, lastValidLipY - 7.5]) {
        for (const lat of [-widthLip * 0.35, 0, widthLip * 0.35]) {
          const ox = dirX * (maxSurfaceR + 24.0) + sideX * lat;
          const oz = dirZ * (maxSurfaceR + 24.0) + sideZ * lat;
          rOrigin.set(ox, yProbe, oz);
          rDir.set(-dirX, 0, -dirZ);
          raycaster.set(rOrigin, rDir);
          const hits = raycaster.intersectObject(islandMesh, true);
          if (hits.length > 0) {
            const projR = hits[0].point.x * dirX + hits[0].point.z * dirZ;
            if (projR > maxWallR) maxWallR = projR;
          }
        }
      }
    }
    const lipOutR = Math.max(maxSurfaceR, maxWallR) + 0.55;

    // 9a) Surface stream ribbon (foam overlay hugging carved wet bed) + planar `Water` reflector patch!
    const sSegs = 24;
    const sp = [], su = [], si = [];
    let prevY = groundY(dirX * 19.2, dirZ * 19.2) + 0.14;
    for (let j = 0; j <= sSegs; j++) {
      const t = j / sSegs;
      const r = THREE.MathUtils.lerp(19.2, lipOutR, t);
      const wiggle = Math.sin(t * Math.PI * 1.8 + idx * 1.4) * 1.05 * (1 - t * 0.78);
      const w = THREE.MathUtils.lerp(widthStart, widthLip, t) * 0.5;
      const cx = dirX * r + sideX * wiggle;
      const cz = dirZ * r + sideZ * wiggle;
      const hc = probeTopY(cx, cz, null, true);
      const baseTop = hc !== null ? hc : prevY - 0.14;
      const crestDrop = t > 0.88 ? Math.pow((t - 0.88) / 0.12, 2.0) * 0.24 : 0.0;
      const y = (t < 0.90 ? Math.max(baseTop, prevY - 0.24) : prevY - 0.06) + 0.48 - crestDrop;
      prevY = y - 0.48;
      sp.push(cx - sideX * w, y, cz - sideZ * w);
      sp.push(cx + sideX * w, y, cz + sideZ * w);
      su.push(0, t, 1, t);

      // Accumulate stream footprint into Three.js `Water` XY plane (rotated -PI/2 around X later!)
      const wy = y - 0.05;
      if (t >= 0.04 && t <= 0.94) { avgWaterY += wy; avgWaterCount++; }
      const rw = w * 0.94;
      waterReflPositions.push(cx - sideX * rw, -(cz - sideZ * rw), 0);
      waterReflPositions.push(cx + sideX * rw, -(cz + sideZ * rw), 0);
    }
    for (let j = 0; j < sSegs; j++) {
      const r0 = j * 2;
      si.push(r0, r0 + 1, r0 + 2, r0 + 1, r0 + 3, r0 + 2);
      const wr0 = waterReflVBase + j * 2;
      waterReflIndices.push(wr0, wr0 + 2, wr0 + 1, wr0 + 1, wr0 + 2, wr0 + 3);
    }
    waterReflVBase += (sSegs + 1) * 2;

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
    sGeo.setIndex(si);
    sGeo.computeVertexNormals();
    const sMesh = new THREE.Mesh(sGeo, streamMat);
    sMesh.name = `Sec03_Stream_${idx + 1}`;
    waterGroup.add(sMesh);

    const lipX = dirX * (lipOutR - 2.35);
    const lipZ = dirZ * (lipOutR - 2.35);
    const lipY = sp[sp.length - 2] + 0.04;

    // 9b) Thick 3D Volumetric Waterfall Core + Outer Translucent Spray Veil (fades cleanly into sky!)
    const coreFall = new THREE.Mesh(
      buildVolumetricCascadeGeo(lipX, lipZ, lipY, dirX, dirZ, sideX, sideZ, widthLip, 1.85, 3.30, 32.0),
      cascadeMat,
    );
    coreFall.name = `Sec03_Waterfall_${idx + 1}`;
    const sprayVeil = new THREE.Mesh(
      buildVolumetricCascadeGeo(lipX + dirX * 0.32, lipZ + dirZ * 0.32, lipY + 0.06, dirX, dirZ, sideX, sideZ, widthLip * 1.18, 2.55, 4.70, 30.0),
      veilMat,
    );
    sprayVeil.name = `Sec03_WaterfallVeil_${idx + 1}`;
    waterGroup.add(coreFall, sprayVeil);

    const splashOriginX = lipX + dirX * 2.15;
    const splashOriginZ = lipZ + dirZ * 2.15;

    // 9d) Tier 1: Cliff-lip splash ejecta bursts
    for (let m = 0; m < splashPerFall; m++) {
      splashSeeds.push({
        baseX: splashOriginX + dirX * (rand() * 2.4) + sideX * (rand() - 0.5) * widthLip * 1.25,
        baseY: lipY - 0.3 - rand() * 2.8,
        baseZ: splashOriginZ + dirZ * (rand() * 2.4) + sideZ * (rand() - 0.5) * widthLip * 1.25,
        phase: rand() * Math.PI * 2,
        scale: 0.72 + rand() * 0.96,
      });
    }
    // 9e) Tier 2 (mid-fall spray) & Tier 3 (lower plume mist clouds breaking up bottom fade!)
    for (let m = 0; m < mistPerFall; m++) {
      const isMid = m < 28;
      mistSeeds.push({
        baseX: splashOriginX + dirX * (isMid ? 2.2 + rand() * 4.2 : 4.0 + rand() * 6.4) + sideX * (rand() - 0.5) * widthLip * (isMid ? 1.65 : 2.25),
        baseY: lipY - (isMid ? 5.5 + rand() * 16.0 : 21.0 + rand() * 22.0),
        baseZ: splashOriginZ + dirZ * (isMid ? 2.2 + rand() * 4.2 : 4.0 + rand() * 6.4) + sideZ * (rand() - 0.5) * widthLip * (isMid ? 1.65 : 2.25),
        phase: rand() * Math.PI * 2,
        scale: isMid ? 1.15 + rand() * 1.65 : 1.95 + rand() * 3.15,
      });
    }
    // 9f) Fine gravity-accelerated water spray droplets hugging the plunging arc (no upward spikes!)
    for (let d = 0; d < dropletsPerFall; d++) {
      dropletSeeds.push({
        ox: splashOriginX + sideX * (rand() - 0.5) * widthLip * 1.12 + dirX * (0.2 + rand() * 1.2),
        oy: lipY - 0.45 - rand() * 1.1,
        oz: splashOriginZ + sideZ * (rand() - 0.5) * widthLip * 1.12 + dirZ * (0.2 + rand() * 1.2),
        dirX, dirZ,
        speedOut: 1.45 + rand() * 1.65,
        fallLen: 26.0 + rand() * 18.0,
        phase: rand(),
        scale: 0.65 + rand() * 0.90,
      });
    }
  });

  // Mount ONE shared Three.js `Water` planar mirror reflector covering BOTH streams!
  let reflectiveWater = null;
  if (waterReflIndices.length > 0) {
    const waterReflGeo = new THREE.BufferGeometry();
    waterReflGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterReflPositions, 3));
    waterReflGeo.setIndex(waterReflIndices);
    waterReflGeo.computeVertexNormals();
    reflectiveWater = new Water(waterReflGeo, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals: waterNormalMap,
      sunDirection: new THREE.Vector3(-0.35, 0.85, 0.42).normalize(),
      sunColor: 0xfff6df,
      waterColor: 0x164a64,
      distortionScale: 1.55,
      alpha: 0.92,
      fog: false,
    });
    reflectiveWater.name = 'Sec03_ReflectiveStreams_ThreeWater';
    reflectiveWater.rotation.x = -Math.PI * 0.5;
    reflectiveWater.position.y = avgWaterCount > 0 ? avgWaterY / avgWaterCount : -0.68;
    reflectiveWater.material.uniforms.size.value = 1.85;
    waterGroup.add(reflectiveWater);
  }

  waterGroup.add(mistMesh, splashMesh, dropletMesh);
  group.add(waterGroup);

  const windMats = [grassMat, fernMat, vineMat];
  const envMats = [turfMat, outerTurfMat, paverMat, boulderMat, fallenMat, grassMat, fernMat, mossMat, vineMat, hangingRootMat];

  return {
    mesh: group,
    update(elapsed, camera = null, windState = null, dt = 0.016, groundLeavesLive = false) {
      const safeDt = Math.min(Math.max(dt || 0.016, 0), 0.05);
      waterPhase += safeDt * waterFlowMul;
      streamMat.uniforms.uTime.value = waterPhase;
      cascadeMat.uniforms.uTime.value = waterPhase;
      veilMat.uniforms.uTime.value = waterPhase + 1.37;
      if (reflectiveWater) reflectiveWater.material.uniforms.time.value = waterPhase * 0.65;
      mistMat.opacity = mistBaseOpacity * Math.max(0.0, 1.0 - streamFreezeLevel * 1.08);
      updateGroundLeavesLifecycle(safeDt, windState, groundLeavesLive);
      const freezeDamp = Math.max(0.0, 1.0 - streamFreezeLevel * 1.15);
      const waterW = windState?.elements?.water ? (windState.elements.water.enabled ? windState.elements.water.weight : 0) : 1;
      const rawStr = windState?.rawStrength ?? windState?.effectiveStrength ?? 0;
      const wStr = rawStr * waterW;
      const wRad = THREE.MathUtils.degToRad(windState?.direction ?? 18);
      const wx = Math.cos(wRad) * wStr * 2.4;
      const wz = Math.sin(wRad) * wStr * 2.4;
      for (let i = 0; i < dropletSeeds.length; i++) {
        const ds = dropletSeeds[i];
        const t = ((waterPhase * 0.42 + ds.phase) % 1.0);
        const horiz = Math.sin(Math.min(1, t * 2.0) * Math.PI * 0.5) * ds.speedOut + t * 2.6;
        const dropY = 0.5 * 9.81 * Math.pow(t * 2.15, 2.0) * (ds.fallLen / 30.0);
        dummy.position.set(
          ds.ox + ds.dirX * horiz + wx * t * 1.15,
          ds.oy - dropY,
          ds.oz + ds.dirZ * horiz + wz * t * 1.15,
        );
        dummy.rotation.set(0.18 * ds.dirZ, 0, -0.18 * ds.dirX);
        // Taper droplets smoothly to zero before the cascade fades out in mid-air (and when frozen!)
        const fade = Math.pow(Math.max(0, 1.0 - t * 1.12), 1.45) * freezeDamp;
        dummy.scale.setScalar(ds.scale * fade);
        dummy.updateMatrix();
        dropletMesh.setMatrixAt(i, dummy.matrix);
      }
      dropletMesh.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < mistSeeds.length; i++) {
        const ms = mistSeeds[i];
        const drift = (elapsed * 0.52 + ms.phase) % 2.6;
        dummy.position.set(ms.baseX + wx * drift * 0.45, ms.baseY + drift * 1.25, ms.baseZ + wz * drift * 0.45);
        if (camera) dummy.quaternion.copy(camera.quaternion);
        else dummy.rotation.set(0, 0, 0);
        const sPop = ms.scale * (0.72 + Math.sin(drift * 1.22) * 0.38) * freezeDamp;
        dummy.scale.setScalar(sPop);
        dummy.updateMatrix();
        mistMesh.setMatrixAt(i, dummy.matrix);
      }
      mistMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < splashSeeds.length; i++) {
        const spSeed = splashSeeds[i];
        const cycle = (elapsed * 1.45 + spSeed.phase) % 1.8;
        const arc = Math.sin((cycle / 1.8) * Math.PI);
        dummy.position.set(
          spSeed.baseX + wx * cycle * 0.25,
          spSeed.baseY + arc * 1.15 - cycle * 0.85,
          spSeed.baseZ + wz * cycle * 0.25,
        );
        if (camera) dummy.quaternion.copy(camera.quaternion);
        else dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(spSeed.scale * (0.55 + arc * 0.65) * freezeDamp);
        dummy.updateMatrix();
        splashMesh.setMatrixAt(i, dummy.matrix);
      }
      splashMesh.instanceMatrix.needsUpdate = true;
    },
    setWind(shared, grassMult = 1.0, rawStrengthOverride = null) {
      if (!shared) return;
      for (const m of windMats) {
        if (m.userData.uWindTime) m.userData.uWindTime.value = shared.uWindTime.value;
        if (m.userData.uWindDir) m.userData.uWindDir.value.copy(shared.uWindDir.value);
        if (m.userData.uWindStrength) {
          const baseStr = rawStrengthOverride !== null ? rawStrengthOverride : shared.uWindStrength.value;
          m.userData.uWindStrength.value = (m === grassMat ? grassMult * (grassConfig.windSway ?? 1.0) : 1.0) * baseStr;
        }
      }
    },
    setSun(sunColor, nightFactor = 0, sunDir = null) {
      if (sunColor) {
        streamMat.uniforms.uSunColor.value.copy(sunColor);
        cascadeMat.uniforms.uSunColor.value.copy(sunColor);
        veilMat.uniforms.uSunColor.value.copy(sunColor);
        if (reflectiveWater) reflectiveWater.material.uniforms.sunColor.value.copy(sunColor);
      }
      if (sunDir) {
        cascadeMat.uniforms.uSunDir.value.copy(sunDir).normalize();
        veilMat.uniforms.uSunDir.value.copy(sunDir).normalize();
        if (reflectiveWater) reflectiveWater.material.uniforms.sunDirection.value.copy(sunDir).normalize();
      }
      streamMat.uniforms.uNightFactor.value = nightFactor;
      cascadeMat.uniforms.uNightFactor.value = nightFactor;
      veilMat.uniforms.uNightFactor.value = nightFactor;
      if (reflectiveWater) {
        reflectiveWater.material.uniforms.waterColor.value.set(nightFactor > 0.5 ? '#0B1E30' : '#164A64');
      }
    },
    setEnvironment(seasonOrMatrix, snowAmount = 0, rainWetness = 0, seasonStateOpt = null) {
      // Accepts either full environmentMatrix evaluation OR legacy (seasonState, snowAmount, rainWetness)
      const isMatrix = Boolean(seasonOrMatrix && seasonOrMatrix.soil && seasonOrMatrix.rock && seasonOrMatrix.groundLeaves);
      if (isMatrix) {
        const m = seasonOrMatrix;
        const ss = seasonStateOpt || { spring: 0, summer: 0, autumn: 1, winter: 0 };
        lastGroundLeavesCfg = m.groundLeaves;
        glTint.set(m.groundLeaves.tintHex);

        // Grass & Turf: keep white base multiplier so GPU patch shaders blend smoothly
        // across ALL 4 seasons & 1-month transitions with coherent growth/dormancy!
        grassMat.color.set('#FFFFFF');
        turfMat.color.set('#FFFFFF');
        outerTurfMat.color.set('#FFFFFF');
        const gSeason = grassConfig.seasonalGrowth ? ss : { spring: 0, summer: 0, autumn: 1, winter: 0 };
        for (const gm of [grassMat, turfMat, outerTurfMat]) {
          if (gm.userData.uSeasonSpring) {
            gm.userData.uSeasonSpring.value = gSeason.spring;
            gm.userData.uSeasonSummer.value = gSeason.summer;
            gm.userData.uSeasonAutumn.value = gSeason.autumn;
            gm.userData.uSeasonWinter.value = gSeason.winter;
          }
        }
        grassMat.userData.uSnowCover.value = m.grass.snowCover;
        grassMat.userData.uRainWetness.value = m.grass.moisture;
        turfMat.userData.uSnowCover.value = m.soil.snowCover;
        turfMat.userData.uRainWetness.value = m.soil.wetness;
        outerTurfMat.userData.uSnowCover.value = m.soil.snowCover;
        outerTurfMat.userData.uRainWetness.value = m.soil.wetness;
        turfMat.roughness = m.soil.roughness;
        outerTurfMat.roughness = m.soil.roughness;

        // Stones, Pavers & Boulders (independent season moss/dust/frost + water-edge freeze + fastest glossy wetting!)
        for (const sm of [paverMat, boulderMat]) {
          sm.userData.uSnowCover.value = m.rock.snowCover;
          sm.userData.uRainWetness.value = m.rock.wetness;
          if (sm.userData.uSeasonSpring) {
            sm.userData.uSeasonSpring.value = ss.spring;
            sm.userData.uSeasonSummer.value = ss.summer;
            sm.userData.uSeasonAutumn.value = ss.autumn;
            sm.userData.uSeasonWinter.value = ss.winter;
            sm.userData.uFrostRim.value = m.rock.frostRim ?? 0;
          }
          if (sm.userData.uFreeze) sm.userData.uFreeze.value = m.streams.freeze;
          const shineDrop = Math.max(m.streams.freeze * 0.18, m.rock.snowCover * 0.12);
          sm.roughness = sm === paverMat
            ? Math.max(0.34, Math.min(0.78, m.rock.roughness - 0.10 - shineDrop))
            : Math.max(0.42, Math.min(0.84, m.rock.roughness - shineDrop * 0.65));
        }

        // Hanging Cliff Roots (bark inertia)
        hangingRootMat.userData.uSnowCover.value = m.bark.snowCover;
        hangingRootMat.userData.uRainWetness.value = m.bark.wetness;
        hangingRootMat.roughness = m.bark.roughness;

        // Scattered ground leaves removed/hidden cleanly per user request (falling leaves remain active!)
        fallenLeaves.visible = false;

        // Moss, Ferns & Vines (kept synced cleanly even while hidden for later rework)
        for (const fm of [fernMat, mossMat, vineMat]) {
          fm.userData.uSnowCover.value = m.moss.snowCover;
          fm.userData.uRainWetness.value = m.moss.wetness;
        }

        // Streams, Waterfalls & Mist (freeze solid into glacial ice with snow edges in Winter & Snow!)
        streamFreezeLevel = m.streams.freeze;
        waterFlowMul = m.streams.flowSpeedMul;
        mistBaseOpacity = THREE.MathUtils.clamp(0.56 * m.streams.mistOpacityMul, 0.08, 0.85);
        if (reflectiveWater) {
          reflectiveWater.visible = m.streams.freeze < 0.82;
          if (reflectiveWater.material?.uniforms?.alpha) {
            reflectiveWater.material.uniforms.alpha.value = Math.max(0.0, 0.92 * (1.0 - m.streams.freeze * 1.1));
          }
        }
        for (const wm of [streamMat, cascadeMat, veilMat]) {
          wm.uniforms.uFreeze.value = m.streams.freeze;
          wm.uniforms.uSnowOnIce.value = m.streams.snowOnIce ?? (m.streams.freeze * m.soil.snowCover);
          wm.uniforms.uTurbidity.value = m.streams.turbidity;
          wm.uniforms.uFoamBoost.value = m.streams.foamBoost;
        }
        return;
      }

      const seasonState = seasonOrMatrix;
      const spring = seasonState?.spring ?? 0;
      const summer = seasonState?.summer ?? 0;
      const autumn = seasonState?.autumn ?? 1;
      const winter = seasonState?.winter ?? 0;
      if (spring > 0.4) {
        grassMat.color.set('#96C85A');
        turfMat.color.set('#84A84E');
        outerTurfMat.color.set('#84A84E');
      } else if (summer > 0.4) {
        grassMat.color.set('#5E9836');
        turfMat.color.set('#527E32');
        outerTurfMat.color.set('#527E32');
      } else if (winter > 0.4) {
        grassMat.color.set('#C9D2DC');
        turfMat.color.set('#C6CFD8');
        outerTurfMat.color.set('#C6CFD8');
      } else {
        grassMat.color.set('#FFFFFF');
        turfMat.color.set('#FFFFFF');
        outerTurfMat.color.set('#FFFFFF');
      }
      fallenLeaves.visible = false;
      waterFlowMul = Math.max(0.12, 1.0 - winter * 0.85);
      for (const wm of [streamMat, cascadeMat, veilMat]) wm.uniforms.uFreeze.value = winter;
      for (const m of envMats) {
        if (m.userData.uSnowCover) m.userData.uSnowCover.value = snowAmount;
        if (m.userData.uRainWetness) m.userData.uRainWetness.value = rainWetness;
      }
    },
    getGroundLeafStats() {
      return {
        total: fallenEntries.length,
        alive: 0,
        disappeared: fallenEntries.length,
        visible: fallenLeaves.visible,
        mode: 'removed',
      };
    },
    stepGroundLeaves() {
      return {
        total: fallenEntries.length,
        alive: 0,
        disappeared: fallenEntries.length,
        visible: fallenLeaves.visible,
        mode: 'removed',
      };
    },
    setGrass(next) {
      return applyGrassConfig(next);
    },
    getGrass() {
      return { ...grassConfig, activeCount: activeGrassCount, maxPool: grassEntries.length };
    },
    resetGrass() {
      return applyGrassConfig({ ...DEFAULT_GRASS_CONFIG });
    },
    setElementVisible(key, on) {
      const v = Boolean(on);
      if (key === 'pathway') pavers.visible = v;
      else if (key === 'boulders') boulderMeshes.forEach((b) => { b.visible = v; });
      else if (key === 'pebbles') { pebblesA.visible = v; pebblesB.visible = v; }
      else if (key === 'water') {
        waterGroup.traverse((o) => {
          if (o !== mistMesh && o !== splashMesh && o !== dropletMesh && o !== waterGroup) o.visible = v;
        });
      } else if (key === 'mist') {
        mistMesh.visible = v;
        splashMesh.visible = v;
        dropletMesh.visible = v;
      } else if (key === 'roots') hangingRoots.visible = v;
      else if (key === 'turf') { innerTurf.visible = v; outerTurf.visible = v; }
    },
    applyAdminOverrides({
      stoneRoughness = null,
      stoneSnow = null,
      stoneWet = null,
      stoneMoss = null,
      stoneFrost = null,
      iceFreeze = null,
      snowOnIce = null,
      flowSpeed = null,
      foamBoost = null,
      mistOpacity = null,
      turbidity = null,
    } = {}) {
      if (stoneRoughness !== null && Number.isFinite(stoneRoughness)) {
        paverMat.roughness = THREE.MathUtils.clamp(stoneRoughness, 0.25, 0.96);
        boulderMat.roughness = THREE.MathUtils.clamp(stoneRoughness + 0.04, 0.25, 0.96);
      }
      if (stoneSnow !== null && Number.isFinite(stoneSnow)) {
        const sn = THREE.MathUtils.clamp(stoneSnow, 0, 1);
        for (const sm of [paverMat, boulderMat]) if (sm.userData.uSnowCover) sm.userData.uSnowCover.value = sn;
      }
      if (stoneWet !== null && Number.isFinite(stoneWet)) {
        const wt = THREE.MathUtils.clamp(stoneWet, 0, 1);
        for (const sm of [paverMat, boulderMat]) if (sm.userData.uRainWetness) sm.userData.uRainWetness.value = wt;
      }
      for (const sm of [paverMat, boulderMat]) {
        if (sm.userData.uMossOverride) {
          sm.userData.uMossOverride.value = (stoneMoss !== null && Number.isFinite(stoneMoss))
            ? THREE.MathUtils.clamp(stoneMoss, 0, 1)
            : -1.0;
        }
      }
      if (stoneFrost !== null && Number.isFinite(stoneFrost)) {
        const fr = THREE.MathUtils.clamp(stoneFrost, 0, 1);
        for (const sm of [paverMat, boulderMat]) if (sm.userData.uFrostRim) sm.userData.uFrostRim.value = fr;
      }
      if (iceFreeze !== null && Number.isFinite(iceFreeze)) {
        const f = THREE.MathUtils.clamp(iceFreeze, 0, 1);
        streamFreezeLevel = f;
        if (reflectiveWater) reflectiveWater.visible = f < 0.82;
        if (reflectiveWater?.material?.uniforms?.alpha) {
          reflectiveWater.material.uniforms.alpha.value = Math.max(0.0, 0.92 * (1.0 - f * 1.1));
        }
        for (const wm of [streamMat, cascadeMat, veilMat]) wm.uniforms.uFreeze.value = f;
        if (paverMat.userData.uFreeze) paverMat.userData.uFreeze.value = f;
        if (boulderMat.userData.uFreeze) boulderMat.userData.uFreeze.value = f;
      }
      if (snowOnIce !== null && Number.isFinite(snowOnIce)) {
        const soi = THREE.MathUtils.clamp(snowOnIce, 0, 1);
        for (const wm of [streamMat, cascadeMat, veilMat]) wm.uniforms.uSnowOnIce.value = soi;
      }
      if (flowSpeed !== null && Number.isFinite(flowSpeed)) {
        waterFlowMul = THREE.MathUtils.clamp(flowSpeed, 0, 3.0);
      }
      if (foamBoost !== null && Number.isFinite(foamBoost)) {
        const fb = THREE.MathUtils.clamp(foamBoost, 0, 1.5);
        for (const wm of [streamMat, cascadeMat, veilMat]) wm.uniforms.uFoamBoost.value = fb;
      }
      if (mistOpacity !== null && Number.isFinite(mistOpacity)) {
        mistBaseOpacity = THREE.MathUtils.clamp(mistOpacity, 0, 1.0);
      }
      if (turbidity !== null && Number.isFinite(turbidity)) {
        const tb = THREE.MathUtils.clamp(turbidity, 0, 1.0);
        for (const wm of [streamMat, cascadeMat, veilMat]) wm.uniforms.uTurbidity.value = tb;
      }
    },
    dispose() {
      innerTurfGeo.dispose();
      outerTurfGeo.dispose();
      paverGeos.forEach((g) => g.dispose());
      boulderGeos.forEach((g) => g.dispose());
      pebbleGeoA.dispose();
      pebbleGeoB.dispose();
      Object.values(grassGeos).forEach((g) => g.dispose());
      Object.values(grassTextures).forEach((t) => t.dispose());
      fallenGeo.dispose();
      fernGeo.dispose();
      mossGeo.dispose();
      vineGeo.dispose();
      mistGeo.dispose();
      hangingRoots.geometry.dispose();
      waterGroup.traverse((o) => { if (o.isMesh && o !== mistMesh && o !== splashMesh && o !== dropletMesh && o !== reflectiveWater) o.geometry.dispose(); });
      if (reflectiveWater) {
        reflectiveWater.geometry.dispose();
        reflectiveWater.dispose();
      }
      dropletGeo.dispose();
      dropletMat.dispose();
      waterNormalMap.dispose();
      turfMat.dispose();
      outerTurfMat.dispose();
      paverMat.dispose();
      boulderMat.dispose();
      grassMat.dispose();
      fallenMat.dispose();
      fernMat.dispose();
      mossMat.dispose();
      vineMat.dispose();
      hangingRootMat.dispose();
      streamMat.dispose();
      cascadeMat.dispose();
      veilMat.dispose();
      mistMat.dispose();
      splashMat.dispose();
      stonePBR.map.dispose();
      stonePBR.normalMap.dispose();
      stonePBR.roughnessMap.dispose();
      turfTex.dispose();
      mossTex.dispose();
      fernTex.dispose();
      ivyPBR.map.dispose();
      ivyPBR.normalMap.dispose();
      ivyPBR.roughnessMap.dispose();
      mistTex.dispose();
    },
  };
}
