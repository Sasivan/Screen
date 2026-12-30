// 01. Sculpted Organic Bonsai Maple Trunk & Twisting Branches
// Features:
//  - EXACT original tileable domain-warped FBM scaly maple bark texture (createBarkTextures)
//  - Smooth-union SDF Surface Nets mesh eliminates every pipe-clip seam & joint glitch
//  - Hierarchical staggered Y-fork branching matched to the bare-tree reference diagram
//    (NO starfish lump where 5 limbs collide at one point — exact same branch count!)
//  - Delicate crooked Y-twigs snapped precisely to parent arm centerline with zero gap
import * as THREE from 'three';
import { GLSL_BRANCH_WIND_FN } from '../foundation/windController.js';

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  let v = 0;
  let a = 0.5;
  for (let i = 0; i < 4; i++) {
    v += a * vnoise(x, y);
    x *= 2.04;
    y *= 2.04;
    a *= 0.5;
  }
  return v;
}

/**
 * ORIGINAL tileable domain-warped FBM scaly maple bark texture + height map (unchanged).
 */
function createBarkTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');
  const cImg = ctx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');
  const bImg = bctx.createImageData(size, size);

  const cData = cImg.data;
  const bData = bImg.data;

  for (let py = 0; py < size; py++) {
    const ny = py / size;
    for (let px = 0; px < size; px++) {
      const nx = px / size;
      const angle = nx * Math.PI * 2;
      const sx = Math.cos(angle) * 2.2 + 4.1;
      const sz = Math.sin(angle) * 2.2 + 7.3;
      const sy = ny * 11.5;

      const warpX = fbm(sx * 1.4 + sy * 0.25, sz * 1.4 - sy * 0.18) - 0.5;
      const warpY = fbm(sx * 1.2 - sy * 0.22 + 5.1, sz * 1.2 + 3.4) - 0.5;

      const ridges = Math.abs(fbm(sx * 2.8 + warpX * 2.4, sy * 0.62 + warpY * 1.8) * 2.0 - 1.0);
      const cracks = Math.pow(Math.min(1, ridges * 1.55), 0.72);
      const crossSplit = Math.abs(fbm(sx * 1.8 + 8.3, sy * 2.4 + warpX * 1.4) * 2.0 - 1.0);
      const plateBreak = 0.72 + 0.28 * Math.min(1, crossSplit * 2.2);
      const micro = fbm(sx * 7.5 + 2.1, sy * 5.2 + sz * 3.1);

      const h = Math.max(0, Math.min(1, cracks * plateBreak * 0.85 + micro * 0.15));

      let r, g, b;
      if (h < 0.28) {
        const t = h / 0.28;
        r = 28 + (72 - 28) * t;
        g = 17 + (52 - 17) * t;
        b = 11 + (38 - 11) * t;
      } else if (h < 0.72) {
        const t = (h - 0.28) / 0.44;
        r = 72 + (120 - 72) * t;
        g = 52 + (94 - 52) * t;
        b = 38 + (74 - 38) * t;
      } else {
        const t = (h - 0.72) / 0.28;
        r = 120 + (158 - 120) * t;
        g = 94 + (128 - 94) * t;
        b = 74 + (102 - 74) * t;
      }

      const idx = (py * size + px) * 4;
      cData[idx] = Math.round(r);
      cData[idx + 1] = Math.round(g);
      cData[idx + 2] = Math.round(b);
      cData[idx + 3] = 255;

      const bh = Math.round(h * 255);
      bData[idx] = bh;
      bData[idx + 1] = bh;
      bData[idx + 2] = bh;
      bData[idx + 3] = 255;
    }
  }

  ctx.putImageData(cImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

// Fast subtle 3D noise for gentle organic surface variation (avoids smooth plastic look)
function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function vnoise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);
  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;
  return (x00 + (x10 - x00) * uy) + ((x01 + (x11 - x01) * uy) - (x00 + (x10 - x00) * uy)) * uz;
}

// ---------------------------------------------------------------------------
// EXACT same branch count (18 entries) — staggered hierarchical Y-forks matching
// the natural bare-tree diagram (NO 5 branches colliding at one flat palm point!)
// ---------------------------------------------------------------------------
export const BRANCH_SPECS = [
  // 0: Leaning lower trunk — thicker sturdy base flowing into the upper middle Y-fork (y ≈ 1.84)
  {
    pts: [[-0.56, -0.78, -0.04], [-0.28, 0.04, 0.04], [0.02, 0.78, 0.05], [0.16, 1.38, 0.0], [0.13, 1.88, -0.01]],
    radii: [0.53, 0.40, 0.32, 0.25, 0.18],
    knotPos: -1, cragAmp: 0.055, seed: 0.4, blendK: 0.11,
  },
  // 1-3: Slightly fuller buried root anchors
  { pts: [[-0.36, -0.14, 0.08], [-0.74, -0.50, 0.40], [-1.08, -0.78, 0.68]], radii: [0.19, 0.11, 0.05], seed: 1.1, blendK: 0.105 },
  { pts: [[-0.18, -0.14, 0.10], [0.18, -0.50, 0.46], [0.52, -0.78, 0.76]], radii: [0.18, 0.10, 0.048], seed: 2.2, blendK: 0.105 },
  { pts: [[-0.36, -0.14, -0.12], [-0.72, -0.50, -0.46], [-1.04, -0.78, -0.72]], radii: [0.18, 0.10, 0.048], seed: 3.1, blendK: 0.105 },

  // 4-5: Left Flowing Elbow Arm (exact same shape, slightly thicker!)
  {
    pts: [[0.10, 1.46, 0.01], [-0.36, 1.68, 0.13], [-0.90, 2.00, 0.20], [-1.42, 2.42, 0.14], [-1.98, 2.92, 0.06]],
    radii: [0.20, 0.155, 0.118, 0.082, 0.042],
    knotPos: 0.36, cragAmp: 0.065, seed: 1.5, blendK: 0.105,
  },
  {
    pts: [[-0.86, 1.98, 0.18], [-1.26, 2.50, 0.42], [-1.66, 3.04, 0.36]],
    radii: [0.095, 0.064, 0.032],
    seed: 2.0, blendK: 0.078,
  },

  // 6-7: TWO clean staggered middle rising limbs (exact same count & shape, slightly thicker!)
  {
    pts: [[0.12, 1.82, -0.02], [-0.14, 2.28, -0.09], [-0.40, 2.82, -0.18], [-0.66, 3.38, -0.26]],
    radii: [0.155, 0.118, 0.082, 0.042],
    knotPos: 0.42, cragAmp: 0.065, seed: 3.7, blendK: 0.088,
  },
  {
    pts: [[0.15, 1.84, 0.01], [0.34, 2.34, 0.10], [0.56, 2.88, 0.22], [0.74, 3.46, 0.30]],
    radii: [0.158, 0.120, 0.084, 0.042],
    knotPos: 0.44, cragAmp: 0.065, seed: 4.5, blendK: 0.088,
  },

  // 8: Right-Center J/S-Hook Bough (exact same shape, slightly thicker!)
  {
    pts: [[0.64, 1.46, 0.10], [0.96, 1.78, 0.17], [1.18, 2.18, 0.20], [1.26, 2.62, 0.14], [1.12, 3.08, 0.04]],
    radii: [0.142, 0.110, 0.082, 0.056, 0.034],
    knotPos: 0.48, cragAmp: 0.065, seed: 5.4, blendK: 0.084,
  },

  // 9: Wavy Horizontal Right Arm (exact same shape, slightly thicker!)
  {
    pts: [[0.14, 1.24, 0.02], [0.68, 1.44, 0.10], [1.38, 1.36, 0.12], [2.04, 1.56, 0.08], [2.62, 1.66, 0.04], [2.98, 1.78, 0.02]],
    radii: [0.192, 0.144, 0.108, 0.078, 0.052, 0.032],
    knotPos: 0.40, cragAmp: 0.06, seed: 6.8, blendK: 0.105,
  },

  // 10-13: Crisp sharp crooked Y-twigs tucked cleanly under the right elbow
  { pts: [[1.24, 1.38, 0.11], [1.30, 1.16, 0.15], [1.18, 0.98, 0.18]], radii: [0.028, 0.016, 0.007], twig: true, parentIdx: 9, seed: 7.4 },
  { pts: [[1.30, 1.16, 0.15], [1.46, 1.06, 0.15]], radii: [0.016, 0.007], twig: true, parentIdx: 10, seed: 7.5 },
  { pts: [[1.28, 1.24, 0.14], [1.12, 1.14, 0.16]], radii: [0.013, 0.006], twig: true, parentIdx: 10, seed: 7.6 },
  { pts: [[1.48, 1.37, 0.12], [1.42, 1.20, 0.15]], radii: [0.019, 0.007], twig: true, parentIdx: 9, seed: 7.8 },

  // 14-15: Right arm back-depth forks (supports full 360° lush right lobe)
  { pts: [[1.66, 1.44, 0.10], [2.20, 1.98, 0.72], [2.66, 2.52, 1.02]], radii: [0.105, 0.068, 0.030], seed: 8.2, blendK: 0.078 },
  { pts: [[1.74, 1.46, 0.08], [2.30, 1.96, -0.62], [2.76, 2.48, -0.92]], radii: [0.105, 0.068, 0.030], seed: 8.5, blendK: 0.078 },

  // 16-17: Upper-crown Front & Back Depth Limbs (branch high inside canopy so exposed fork stays cleanly 2-branched)
  { pts: [[0.56, 2.66, 0.18], [0.48, 3.04, 1.12], [0.44, 3.48, 2.02]], radii: [0.102, 0.070, 0.032], seed: 9.4, blendK: 0.078 },
  { pts: [[-0.32, 2.62, -0.16], [-0.30, 3.02, -1.16], [-0.28, 3.48, -2.08]], radii: [0.102, 0.070, 0.032], seed: 10.2, blendK: 0.078 },
];

// ---------------------------------------------------------------------------
// Tapered capsule segment builder with arc-length tracking (for original bark UV!)
// ---------------------------------------------------------------------------
function buildBranchSegments(specs) {
  const segments = [];
  const curveMap = new Map();

  for (let bi = 0; bi < specs.length; bi++) {
    const spec = specs[bi];
    const curve = new THREE.CatmullRomCurve3(spec.pts.map((p) => new THREE.Vector3(...p)));
    curveMap.set(bi, curve);
    if (spec.twig) continue;

    const samples = spec.radii[0] > 0.3 ? 14 : 10;
    const knotPos = spec.knotPos ?? -1;
    const blendK = spec.blendK ?? 0.09;

    const samplePts = [];
    const sampleRadii = [];
    const sampleArc = [];
    let arcAcc = 0;

    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const p = curve.getPointAt(u);
      const rf = u * (spec.radii.length - 1);
      const ri = Math.min(spec.radii.length - 2, Math.floor(rf));
      const rt = rf - ri;
      let r = THREE.MathUtils.lerp(spec.radii[ri], spec.radii[ri + 1], rt);
      if (knotPos >= 0) {
        r *= 1.0 + 0.09 * Math.exp(-Math.pow((u - knotPos) / 0.13, 2));
      }
      const env = Math.sin(u * Math.PI);
      const crook = (spec.cragAmp || 0.035) * 0.35 * env;
      const px = p.x + Math.sin(u * 11.2 + (spec.seed || 0)) * crook;
      const py = p.y + Math.cos(u * 9.4 + (spec.seed || 0) * 1.3) * crook * 0.65;
      const pz = p.z + Math.sin(u * 8.6 - (spec.seed || 0) * 0.7) * crook;

      const vp = new THREE.Vector3(px, py, pz);
      if (i > 0) arcAcc += vp.distanceTo(samplePts[i - 1]);
      samplePts.push(vp);
      sampleRadii.push(r);
      sampleArc.push(arcAcc);
    }

    for (let i = 0; i < samples; i++) {
      const a = samplePts[i];
      const b = samplePts[i + 1];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abz = b.z - a.z;
      const lenSq = abx * abx + aby * aby + abz * abz;
      const r0 = sampleRadii[i];
      const r1 = sampleRadii[i + 1];
      const pad = Math.max(r0, r1) + blendK + 0.14;

      segments.push({
        bi,
        ax: a.x, ay: a.y, az: a.z,
        bx: b.x, by: b.y, bz: b.z,
        abx, aby, abz,
        invLenSq: 1 / Math.max(lenSq, 1e-6),
        r0, r1,
        arc0: sampleArc[i],
        arc1: sampleArc[i + 1],
        k: blendK,
        minX: Math.min(a.x, b.x) - pad,
        maxX: Math.max(a.x, b.x) + pad,
        minY: Math.min(a.y, b.y) - pad,
        maxY: Math.max(a.y, b.y) + pad,
        minZ: Math.min(a.z, b.z) - pad,
        maxZ: Math.max(a.z, b.z) + pad,
      });
    }
  }

  return { segments, curveMap };
}

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function capsuleDist(seg, x, y, z) {
  const pax = x - seg.ax;
  const pay = y - seg.ay;
  const paz = z - seg.az;
  let t = (pax * seg.abx + pay * seg.aby + paz * seg.abz) * seg.invLenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = pax - seg.abx * t;
  const dy = pay - seg.aby * t;
  const dz = paz - seg.abz * t;
  const r = seg.r0 + (seg.r1 - seg.r0) * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
}

const branchDistBuf = new Float64Array(BRANCH_SPECS.length);
const branchKBuf = new Float64Array(BRANCH_SPECS.length);
const branchUsed = new Int32Array(BRANCH_SPECS.length);

function evalSDF(x, y, z, list) {
  let usedCount = 0;
  for (let i = 0; i < list.length; i++) {
    const seg = list[i];
    const d = capsuleDist(seg, x, y, z);
    const bi = seg.bi;
    if (branchUsed[bi] === 0) {
      branchUsed[bi] = 1;
      branchDistBuf[bi] = d;
      branchKBuf[bi] = seg.k;
      usedCount++;
    } else if (d < branchDistBuf[bi]) {
      branchDistBuf[bi] = d;
    }
  }

  let acc = 1e6;
  if (usedCount === 0) return acc;

  let first = true;
  for (let i = 0; i < list.length; i++) {
    const bi = list[i].bi;
    if (branchUsed[bi] === 0) continue;
    const d = branchDistBuf[bi];
    const k = branchKBuf[bi];
    branchUsed[bi] = 0;
    if (first) {
      acc = d;
      first = false;
    } else {
      acc = smin(acc, d, k);
    }
  }

  if (Math.abs(acc) < 0.20) {
    const n1 = vnoise3(x * 3.1 + 1.7, y * 1.9 + 4.3, z * 3.1 - 2.1) - 0.5;
    const n2 = vnoise3(x * 7.6 - 3.2, y * 4.4 + 1.1, z * 7.6 + 5.4) - 0.5;
    const rootFade = Math.min(1, Math.max(0, (y + 0.55) / 0.8));
    acc += (n1 * 0.030 + n2 * 0.012) * (0.45 + 0.55 * rootFade);
  }
  return acc;
}

function evalGradient(x, y, z, list, out) {
  const e = 0.014;
  const gx = evalSDF(x + e, y, z, list) - evalSDF(x - e, y, z, list);
  const gy = evalSDF(x, y + e, z, list) - evalSDF(x, y - e, z, list);
  const gz = evalSDF(x, y, z + e, list) - evalSDF(x, y, z - e, list);
  const len = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
  out[0] = gx / len;
  out[1] = gy / len;
  out[2] = gz / len;
}

// Compute smooth blended arc-length along branch so the original bark texture flows across joints!
function evalArcLength(x, y, z, list) {
  let num = 0;
  let den = 0;
  for (let i = 0; i < list.length; i++) {
    const seg = list[i];
    const pax = x - seg.ax;
    const pay = y - seg.ay;
    const paz = z - seg.az;
    let t = (pax * seg.abx + pay * seg.aby + paz * seg.abz) * seg.invLenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const dx = pax - seg.abx * t;
    const dy = pay - seg.aby * t;
    const dz = paz - seg.abz * t;
    const r = seg.r0 + (seg.r1 - seg.r0) * t;
    const d = Math.max(0, Math.sqrt(dx * dx + dy * dy + dz * dz) - r);
    const w = Math.exp(-d * 10.0);
    num += (seg.arc0 + (seg.arc1 - seg.arc0) * t) * w;
    den += w;
  }
  return den > 1e-5 ? num / den : y;
}

const CUBE_CORNERS = [
  [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
  [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
];
const CUBE_EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

function buildSmoothUnionTreeGeometry(segments) {
  let minX = 1e9, minY = 1e9, minZ = 1e9;
  let maxX = -1e9, maxY = -1e9, maxZ = -1e9;
  for (const s of segments) {
    if (s.minX < minX) minX = s.minX;
    if (s.minY < minY) minY = s.minY;
    if (s.minZ < minZ) minZ = s.minZ;
    if (s.maxX > maxX) maxX = s.maxX;
    if (s.maxY > maxY) maxY = s.maxY;
    if (s.maxZ > maxZ) maxZ = s.maxZ;
  }

  const step = 0.042;
  minX -= step * 2; minY -= step * 2; minZ -= step * 2;
  maxX += step * 2; maxY += step * 2; maxZ += step * 2;

  const nx = Math.ceil((maxX - minX) / step) + 1;
  const ny = Math.ceil((maxY - minY) / step) + 1;
  const nz = Math.ceil((maxZ - minZ) / step) + 1;
  const nxy = nx * ny;

  const field = new Float32Array(nx * ny * nz);
  field.fill(1.0);

  const block = 4;
  const bnx = Math.ceil(nx / block);
  const bny = Math.ceil(ny / block);
  const bnz = Math.ceil(nz / block);
  const blockRadius = block * step * 0.87;
  const activeBlock = new Uint8Array(bnx * bny * bnz);
  const blockCandidates = new Map();

  for (let bz = 0; bz < bnz; bz++) {
    const z0 = bz * block;
    const z1 = Math.min(nz, z0 + block);
    const cz = minZ + ((z0 + z1 - 1) * 0.5) * step;
    for (let by = 0; by < bny; by++) {
      const y0 = by * block;
      const y1 = Math.min(ny, y0 + block);
      const cy = minY + ((y0 + y1 - 1) * 0.5) * step;
      for (let bx = 0; bx < bnx; bx++) {
        const x0 = bx * block;
        const x1 = Math.min(nx, x0 + block);
        const cx = minX + ((x0 + x1 - 1) * 0.5) * step;

        const bMinX = cx - blockRadius, bMaxX = cx + blockRadius;
        const bMinY = cy - blockRadius, bMaxY = cy + blockRadius;
        const bMinZ = cz - blockRadius, bMaxZ = cz + blockRadius;

        const cand = [];
        for (let i = 0; i < segments.length; i++) {
          const s = segments[i];
          if (
            s.maxX < bMinX || s.minX > bMaxX ||
            s.maxY < bMinY || s.minY > bMaxY ||
            s.maxZ < bMinZ || s.minZ > bMaxZ
          ) continue;
          cand.push(s);
        }
        if (cand.length === 0) continue;

        const bIdx = bx + bnx * (by + bny * bz);
        activeBlock[bIdx] = 1;
        blockCandidates.set(bIdx, cand);

        for (let z = z0; z < z1; z++) {
          const wz = minZ + z * step;
          const zOff = z * nxy;
          for (let y = y0; y < y1; y++) {
            const wy = minY + y * step;
            const yzOff = zOff + y * nx;
            for (let x = x0; x < x1; x++) {
              const wx = minX + x * step;
              field[yzOff + x] = evalSDF(wx, wy, wz, cand);
            }
          }
        }
      }
    }
  }

  function getLocalSegments(wx, wy, wz) {
    const bx = Math.max(0, Math.min(bnx - 1, Math.floor((wx - minX) / (step * block))));
    const by = Math.max(0, Math.min(bny - 1, Math.floor((wy - minY) / (step * block))));
    const bz = Math.max(0, Math.min(bnz - 1, Math.floor((wz - minZ) / (step * block))));
    return blockCandidates.get(bx + bnx * (by + bny * bz)) || segments;
  }

  const cellVert = new Int32Array(nx * ny * nz);
  cellVert.fill(-1);

  const positions = [];
  const normals = [];
  const arcs = [];
  const aos = [];
  const grad = [0, 1, 0];
  const cornerVals = new Float32Array(8);

  for (let bz = 0; bz < bnz; bz++) {
    const z0 = bz * block;
    const z1 = Math.min(nz - 1, z0 + block);
    for (let by = 0; by < bny; by++) {
      const y0 = by * block;
      const y1 = Math.min(ny - 1, y0 + block);
      for (let bx = 0; bx < bnx; bx++) {
        if (!activeBlock[bx + bnx * (by + bny * bz)]) continue;
        const x0 = bx * block;
        const x1 = Math.min(nx - 1, x0 + block);

        for (let z = z0; z < z1; z++) {
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              let mask = 0;
              for (let c = 0; c < 8; c++) {
                const cc = CUBE_CORNERS[c];
                const d = field[x + cc[0] + (y + cc[1]) * nx + (z + cc[2]) * nxy];
                cornerVals[c] = d;
                if (d < 0) mask |= 1 << c;
              }
              if (mask === 0 || mask === 255) continue;

              let vx = 0, vy = 0, vz = 0, count = 0;
              for (let e = 0; e < 12; e++) {
                const a = CUBE_EDGES[e][0];
                const b = CUBE_EDGES[e][1];
                const da = cornerVals[a];
                const db = cornerVals[b];
                if ((da < 0) === (db < 0)) continue;
                const t = da / (da - db);
                const ca = CUBE_CORNERS[a];
                const cb = CUBE_CORNERS[b];
                vx += ca[0] + (cb[0] - ca[0]) * t;
                vy += ca[1] + (cb[1] - ca[1]) * t;
                vz += ca[2] + (cb[2] - ca[2]) * t;
                count++;
              }

              let wx = minX + (x + vx / count) * step;
              let wy = minY + (y + vy / count) * step;
              let wz = minZ + (z + vz / count) * step;

              const list = getLocalSegments(wx, wy, wz);
              for (let iter = 0; iter < 2; iter++) {
                const d = evalSDF(wx, wy, wz, list);
                evalGradient(wx, wy, wz, list, grad);
                wx -= grad[0] * d * 0.85;
                wy -= grad[1] * d * 0.85;
                wz -= grad[2] * d * 0.85;
              }
              evalGradient(wx, wy, wz, list, grad);

              // Natural 3D cavity AO inside crotches
              let occ = 0;
              let weight = 1.0;
              for (let tap = 1; tap <= 4; tap++) {
                const dist = tap * 0.11;
                const sd = evalSDF(wx + grad[0] * dist, wy + grad[1] * dist, wz + grad[2] * dist, segments);
                occ += Math.max(0, dist - sd) * weight;
                weight *= 0.56;
              }
              const ao = THREE.MathUtils.clamp(Math.pow(Math.max(0, 1.0 - occ * 1.15), 1.25), 0.34, 1.0);

              cellVert[x + y * nx + z * nxy] = positions.length / 3;
              positions.push(wx, wy, wz);
              normals.push(grad[0], grad[1], grad[2]);
              arcs.push(evalArcLength(wx, wy, wz, list));
              aos.push(ao);
            }
          }
        }
      }
    }
  }

  const indices = [];
  function pushQuad(v0, v1, v2, v3) {
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return;
    const ax = positions[v1 * 3] - positions[v0 * 3];
    const ay = positions[v1 * 3 + 1] - positions[v0 * 3 + 1];
    const az = positions[v1 * 3 + 2] - positions[v0 * 3 + 2];
    const bx = positions[v2 * 3] - positions[v0 * 3];
    const by = positions[v2 * 3 + 1] - positions[v0 * 3 + 1];
    const bz = positions[v2 * 3 + 2] - positions[v0 * 3 + 2];
    const fx = ay * bz - az * by;
    const fy = az * bx - ax * bz;
    const fz = ax * by - ay * bx;
    const nxAvg = normals[v0 * 3] + normals[v1 * 3] + normals[v2 * 3] + normals[v3 * 3];
    const nyAvg = normals[v0 * 3 + 1] + normals[v1 * 3 + 1] + normals[v2 * 3 + 1] + normals[v3 * 3 + 1];
    const nzAvg = normals[v0 * 3 + 2] + normals[v1 * 3 + 2] + normals[v2 * 3 + 2] + normals[v3 * 3 + 2];
    if (fx * nxAvg + fy * nyAvg + fz * nzAvg >= 0) {
      indices.push(v0, v1, v2, v0, v2, v3);
    } else {
      indices.push(v0, v2, v1, v0, v3, v2);
    }
  }

  for (let z = 1; z < nz - 1; z++) {
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const idx = x + y * nx + z * nxy;
        const s0 = field[idx] < 0;
        if (s0 !== (field[idx + 1] < 0)) {
          pushQuad(
            cellVert[x + (y - 1) * nx + (z - 1) * nxy],
            cellVert[x + y * nx + (z - 1) * nxy],
            cellVert[x + y * nx + z * nxy],
            cellVert[x + (y - 1) * nx + z * nxy],
          );
        }
        if (s0 !== (field[idx + nx] < 0)) {
          pushQuad(
            cellVert[(x - 1) + y * nx + (z - 1) * nxy],
            cellVert[x + y * nx + (z - 1) * nxy],
            cellVert[x + y * nx + z * nxy],
            cellVert[(x - 1) + y * nx + z * nxy],
          );
        }
        if (s0 !== (field[idx + nxy] < 0)) {
          pushQuad(
            cellVert[(x - 1) + (y - 1) * nx + z * nxy],
            cellVert[x + (y - 1) * nx + z * nxy],
            cellVert[x + y * nx + z * nxy],
            cellVert[(x - 1) + y * nx + z * nxy],
          );
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aArc', new THREE.Float32BufferAttribute(arcs, 1));
  geo.setAttribute('aForkAO', new THREE.Float32BufferAttribute(aos, 1));
  geo.setIndex(indices);
  return geo;
}

function closestPointOnCurve(curve, target) {
  let bestT = 0;
  let bestDistSq = Infinity;
  const p = new THREE.Vector3();
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    curve.getPointAt(t, p);
    const dSq = p.distanceToSquared(target);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }
  return curve.getPointAt(bestT);
}

function buildAnchoredTwig(points, radii, { tubularSegments = 14, radialSegments = 8 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const arcs = [];
  const forkAOs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    const p = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const rf = u * (radii.length - 1);
    const ri = Math.min(radii.length - 2, Math.floor(rf));
    const rt = rf - ri;
    let r = THREE.MathUtils.lerp(radii[ri], radii[ri + 1], rt);
    if (u < 0.25) r *= 1.0 + 0.35 * Math.pow(1.0 - u / 0.25, 2.0);
    const ao = 0.44 + 0.56 * THREE.MathUtils.smoothstep(u, 0.0, 0.32);

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);
      positions.push(
        p.x + r * (cos * N.x + sin * B.x),
        p.y + r * (cos * N.y + sin * B.y),
        p.z + r * (cos * N.z + sin * B.z),
      );
      arcs.push(u * 0.6);
      forkAOs.push(ao);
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
  geo.setAttribute('aArc', new THREE.Float32BufferAttribute(arcs, 1));
  geo.setAttribute('aForkAO', new THREE.Float32BufferAttribute(forkAOs, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Uses the EXACT ORIGINAL createBarkTextures() maps (uMap, uBump) and lighting model,
 * sampled triplanarly along the blended branch arc-length so there are ZERO UV seams at joints!
 */
function createPainterlyBarkMaterial(map, bumpMap) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uBump: { value: bumpMap },
      uSunDir: { value: new THREE.Vector3(-0.69, 0.56, 0.46).normalize() },
      uSunColor: { value: new THREE.Color('#FFE8B2') },
      uNightFactor: { value: 0.0 },
      uMoonLux: { value: 0.85 },
      uSnowCover: { value: 0.0 },
      uRainWetness: { value: 0.0 },
      uWinterFrost: { value: 0.0 },
      uCanopyBounceCol: { value: new THREE.Color(0.95, 0.30, 0.10) },
      uWindTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(0.95, 0.31) },
      uWindStrength: { value: 0.58 },
      uWindTurbulence: { value: 0.38 },
      uWindLowQuality: { value: 0.0 },
    },
    vertexShader: `
      attribute float aForkAO;
      attribute float aArc;
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vArc;
      varying float vForkAO;
      ${GLSL_BRANCH_WIND_FN}
      void main() {
        vLocalPos = position;
        vArc = aArc;
        vForkAO = aForkAO;
        vec3 bentPos = position + computeBranchWindOffset(position);
        vec4 worldPos = modelMatrix * vec4(bentPos, 1.0);
        vWorldPos = worldPos.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform sampler2D uBump;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uNightFactor;
      uniform float uMoonLux;
      uniform float uSnowCover;
      uniform float uRainWetness;
      uniform float uWinterFrost;
      uniform vec3 uCanopyBounceCol;
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vArc;
      varying float vForkAO;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 s = normalize(uSunDir);

        // Seamless triplanar projection of the EXACT original bark CanvasTexture along branch arc length
        vec3 w = pow(abs(n), vec3(4.0));
        w /= (w.x + w.y + w.z + 1e-5);
        vec2 uvZ = vec2(vLocalPos.x * 1.15, vArc * 0.52);
        vec2 uvX = vec2(vLocalPos.z * 1.15, vArc * 0.52);
        vec2 uvY = vec2(vLocalPos.x * 1.15, vLocalPos.z * 1.15);

        vec3 base =
          texture2D(uMap, uvX).rgb * w.x +
          texture2D(uMap, uvY).rgb * w.y +
          texture2D(uMap, uvZ).rgb * w.z;
        float h =
          texture2D(uBump, uvX).r * w.x +
          texture2D(uBump, uvY).r * w.y +
          texture2D(uBump, uvZ).r * w.z;

        // Exact original shading & color balance
        float ndl = clamp(dot(n, s) * 0.5 + 0.5, 0.0, 1.0);
        float ridgeSun = smoothstep(0.42, 0.86, h) * smoothstep(0.42, 0.90, ndl);
        float creviceAO = 0.52 + 0.48 * smoothstep(0.12, 0.82, h);

        float skyBounce = clamp((1.0 - ndl) * 0.55 + (n.x * 0.25 + 0.15), 0.0, 1.0) * 0.18;
        float canopyBounce = smoothstep(1.3, 2.7, vWorldPos.y) * clamp(n.y * 0.5 + 0.5, 0.0, 1.0) * 0.24;

        vec3 lit = base * creviceAO * vForkAO * (0.56 + 0.62 * ndl);
        lit += uSunColor * ridgeSun * 0.16 * vForkAO;
        lit += vec3(0.32, 0.62, 0.82) * skyBounce * 0.28;
        lit += uCanopyBounceCol * canopyBounce * 0.38;

        // Seasonal winter frost & real snow caps on upward-facing branches & trunk elbows
        if (uWinterFrost > 0.005) {
          vec3 frostTint = mix(lit, vec3(dot(lit, vec3(0.3, 0.59, 0.11))) * vec3(0.88, 0.94, 1.05), uWinterFrost * 0.55);
          lit = frostTint;
        }
        if (uRainWetness > 0.005) {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float wetSpec = pow(max(0.0, dot(reflect(-s, n), viewDir)), 20.0) * 0.26;
          lit = lit * (1.0 - uRainWetness * 0.28) + vec3(0.76, 0.86, 0.98) * wetSpec * uRainWetness;
        }
        if (uSnowCover > 0.005) {
          // Crisp thicker snow pillows resting clearly on upward-facing branches & trunk elbows!
          float snowMask = smoothstep(0.18, 0.58, n.y) * smoothstep(0.26, 0.82, h * 0.55 + 0.48) * smoothstep(0.38, 1.25, vWorldPos.y);
          vec3 snowCol = mix(vec3(0.80, 0.88, 0.96), vec3(0.98, 0.995, 1.0), clamp(ndl * 0.7 + 0.3, 0.0, 1.0));
          lit = mix(lit, snowCol, snowMask * uSnowCover * 0.96);
        }

        if (uNightFactor > 0.005) {
          float moonRim = pow(clamp(dot(n, s), 0.0, 1.0), 1.8) * vForkAO;
          vec3 nightBark = base * creviceAO * vForkAO * vec3(0.28, 0.36, 0.54) * (0.35 + 0.75 * uMoonLux);
          nightBark += vec3(0.36, 0.54, 0.85) * moonRim * 0.26 * uMoonLux;
          lit = mix(lit, nightBark, uNightFactor);
        }

        gl_FragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createTrunkAndBranches() {
  const group = new THREE.Group();
  group.name = '01_GnarledTrunkAndBranches';

  const { map, bumpMap } = createBarkTextures();
  const barkMat = createPainterlyBarkMaterial(map, bumpMap);

  const { segments, curveMap } = buildBranchSegments(BRANCH_SPECS);
  const mainGeo = buildSmoothUnionTreeGeometry(segments);
  const mainMesh = new THREE.Mesh(mainGeo, barkMat);
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  group.add(mainMesh);

  for (let i = 0; i < BRANCH_SPECS.length; i++) {
    const spec = BRANCH_SPECS[i];
    if (!spec.twig) continue;

    const pts = spec.pts.map((p) => [...p]);
    if (spec.parentIdx !== undefined && curveMap.has(spec.parentIdx)) {
      const parentCurve = curveMap.get(spec.parentIdx);
      const anchor = closestPointOnCurve(parentCurve, new THREE.Vector3(...pts[0]));
      pts[0] = [anchor.x, anchor.y + 0.015, anchor.z];
    }

    const twigGeo = buildAnchoredTwig(pts, spec.radii);
    const twigMesh = new THREE.Mesh(twigGeo, barkMat);
    twigMesh.castShadow = true;
    twigMesh.receiveShadow = true;
    group.add(twigMesh);
  }

  // Graceful skeletal Japanese maple (Acer palmatum) fine winter twigs radiating from outer branch tips
  // (Hidden in Spring/Summer/Autumn to keep exact Classic Ref look; revealed cleanly in Winter!)
  const winterTwigGroup = new THREE.Group();
  winterTwigGroup.name = 'WinterSkeletalMapleTwigs';
  winterTwigGroup.visible = false;
  const winterAnchors = [4, 5, 6, 7, 8, 9, 14, 15, 16, 17];
  let twSeed = 91827;
  const twRand = () => {
    twSeed = (twSeed * 16807) % 2147483647;
    return (twSeed - 1) / 2147483646;
  };
  for (const bIdx of winterAnchors) {
    const parentCurve = curveMap.get(bIdx);
    if (!parentCurve) continue;
    const forks = bIdx === 9 ? 5 : 4;
    for (let f = 0; f < forks; f++) {
      const tStart = 0.52 + (f / Math.max(1, forks - 1)) * 0.46;
      const start = parentCurve.getPointAt(Math.min(0.98, tStart));
      const outDir = new THREE.Vector3(
        start.x + (twRand() - 0.5) * 1.4,
        Math.max(0.2, start.y * 0.55 - 0.6),
        start.z + (twRand() - 0.5) * 1.4,
      ).normalize();
      const len = 0.85 + twRand() * 0.85;
      const mid = start.clone().addScaledVector(outDir, len * 0.52).add(new THREE.Vector3(0, 0.22 + twRand() * 0.25, 0));
      const tip = start.clone().addScaledVector(outDir, len).add(new THREE.Vector3((twRand() - 0.5) * 0.35, 0.42 + twRand() * 0.45, (twRand() - 0.5) * 0.35));
      const fineGeo = buildAnchoredTwig(
        [[start.x, start.y, start.z], [mid.x, mid.y, mid.z], [tip.x, tip.y, tip.z]],
        [0.032, 0.017, 0.007],
      );
      const m = new THREE.Mesh(fineGeo, barkMat);
      m.castShadow = false;
      m.receiveShadow = true;
      winterTwigGroup.add(m);

      // Forked tertiary Y-twigs catching delicate snow outlines
      const subDir = outDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (twRand() > 0.5 ? 1 : -1) * (0.45 + twRand() * 0.45));
      const subLen = 0.45 + twRand() * 0.48;
      const subTip = mid.clone().addScaledVector(subDir, subLen).add(new THREE.Vector3(0, 0.28 + twRand() * 0.28, 0));
      const subGeo = buildAnchoredTwig(
        [[mid.x, mid.y, mid.z], [mid.x * 0.5 + subTip.x * 0.5, mid.y * 0.5 + subTip.y * 0.5 + 0.08, mid.z * 0.5 + subTip.z * 0.5], [subTip.x, subTip.y, subTip.z]],
        [0.018, 0.010, 0.005],
      );
      const sm = new THREE.Mesh(subGeo, barkMat);
      sm.castShadow = false;
      winterTwigGroup.add(sm);
    }
  }
  group.add(winterTwigGroup);

  group.userData.setEnvironment = (seasonState, snowAmount = 0, rainWetness = 0) => {
    barkMat.uniforms.uSnowCover.value = snowAmount;
    barkMat.uniforms.uRainWetness.value = rainWetness;
    barkMat.uniforms.uWinterFrost.value = seasonState.winter;
    winterTwigGroup.visible = seasonState.winter > 0.22;
    const b = barkMat.uniforms.uCanopyBounceCol.value;
    // Autumn warm red-orange bounce -> Spring/Summer lush green bounce -> Winter icy blue bounce!
    b.setRGB(
      0.95 * seasonState.autumn + 0.32 * seasonState.spring + 0.24 * seasonState.summer + 0.58 * seasonState.winter,
      0.30 * seasonState.autumn + 0.68 * seasonState.spring + 0.58 * seasonState.summer + 0.72 * seasonState.winter,
      0.10 * seasonState.autumn + 0.20 * seasonState.spring + 0.16 * seasonState.summer + 0.92 * seasonState.winter,
    );
  };

  group.userData.setSun = (sunDir, sunColor, nightFactor = 0, moonLux = 0.85) => {
    barkMat.uniforms.uSunDir.value.copy(sunDir).normalize();
    if (sunColor) barkMat.uniforms.uSunColor.value.copy(sunColor);
    barkMat.uniforms.uNightFactor.value = nightFactor;
    barkMat.uniforms.uMoonLux.value = moonLux;
  };

  group.userData.setWind = (shared) => {
    barkMat.uniforms.uWindTime.value = shared.uWindTime.value;
    barkMat.uniforms.uWindDir.value.copy(shared.uWindDir.value);
    barkMat.uniforms.uWindStrength.value = shared.uWindStrength.value;
    barkMat.uniforms.uWindTurbulence.value = shared.uWindTurbulence.value;
    barkMat.uniforms.uWindLowQuality.value = shared.uWindLowQuality.value;
  };

  return group;
}
