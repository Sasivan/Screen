// 05. High-Res Japanese Maple Leaf & Side-Leaflet Sprays + Curled 3D Petal Geometry
// Matches the zoomed-in lettra.dev foliage detail: deep-notched pointed star maple leaves,
// slender serrated teardrop side-leaflets, delicate twigs, and warm layered depth shading.
import * as THREE from 'three';

let cachedLeafTexture = null;
let cachedSprigTextures = null;

/**
 * Draws a crisp, slender, deeply-notched 5-to-7-lobed Japanese maple (Acer palmatum) leaf.
 */
function drawJapaneseMaplePath(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.30);
  ctx.lineTo(-r * 0.04, r * 0.10);
  // Basal left lobe (small pointed)
  ctx.quadraticCurveTo(-r * 0.36, r * 0.24, -r * 0.64, r * 0.09);
  ctx.quadraticCurveTo(-r * 0.36, -r * 0.02, -r * 0.26, -r * 0.08);
  // Deep narrow sinus -> Lower-mid left lobe (sharp tapered tip)
  ctx.quadraticCurveTo(-r * 0.68, -r * 0.06, -r * 1.00, -r * 0.34);
  ctx.quadraticCurveTo(-r * 0.66, -r * 0.34, -r * 0.36, -r * 0.28);
  // Deep narrow sinus -> Upper-left lobe
  ctx.quadraticCurveTo(-r * 0.66, -r * 0.56, -r * 0.78, -r * 0.92);
  ctx.quadraticCurveTo(-r * 0.46, -r * 0.68, -r * 0.22, -r * 0.44);
  // Deep narrow sinus -> Center spire lobe
  ctx.quadraticCurveTo(-r * 0.20, -r * 0.90, 0, -r * 1.28);
  ctx.quadraticCurveTo(r * 0.20, -r * 0.90, r * 0.22, -r * 0.44);
  // Upper-right lobe
  ctx.quadraticCurveTo(r * 0.46, -r * 0.68, r * 0.78, -r * 0.92);
  ctx.quadraticCurveTo(r * 0.66, -r * 0.56, r * 0.36, -r * 0.28);
  // Lower-mid right lobe
  ctx.quadraticCurveTo(r * 0.66, -r * 0.34, r * 1.00, -r * 0.34);
  ctx.quadraticCurveTo(r * 0.68, -r * 0.06, r * 0.26, -r * 0.08);
  // Basal right lobe
  ctx.quadraticCurveTo(r * 0.36, -r * 0.02, r * 0.64, r * 0.09);
  ctx.quadraticCurveTo(r * 0.36, r * 0.24, r * 0.04, r * 0.10);
  ctx.closePath();
}

/**
 * Draws a slender pointed teardrop side-leaflet (seen poking out in the zoomed lettra.dev crop!).
 */
function drawSideLeaflet(ctx, x, y, r, angle, shade = 1.0, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip, 1);

  const hi = Math.min(255, Math.round(255 * shade));
  const lo = Math.min(255, Math.round(224 * shade));
  const grad = ctx.createLinearGradient(0, r * 0.35, 0, -r * 0.95);
  grad.addColorStop(0, `rgb(${lo},${Math.round(lo * 0.95)},${Math.round(lo * 0.92)})`);
  grad.addColorStop(0.55, `rgb(${hi},${hi},${Math.round(hi * 0.97)})`);
  grad.addColorStop(1, `rgb(${hi},${hi},${hi})`);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.35);
  ctx.quadraticCurveTo(-r * 0.34, r * 0.08, -r * 0.28, -r * 0.34);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.72, 0, -r * 0.98);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.72, r * 0.28, -r * 0.34);
  ctx.quadraticCurveTo(r * 0.34, r * 0.08, 0, r * 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(170, 118, 96, 0.22)';
  ctx.lineWidth = Math.max(1.0, r * 0.025);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.28);
  ctx.lineTo(0, -r * 0.78);
  ctx.stroke();

  ctx.restore();
}

function drawPaintedMapleLeaf(ctx, x, y, r, angle, shade = 1.0, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip, 1);

  const hi = Math.min(255, Math.round(255 * shade));
  const mid = Math.min(255, Math.round(244 * shade));
  const edge = Math.min(255, Math.round(218 * shade));
  const grad = ctx.createRadialGradient(0, -r * 0.12, r * 0.05, 0, -r * 0.28, r * 1.24);
  grad.addColorStop(0, `rgb(${edge},${Math.round(edge * 0.95)},${Math.round(edge * 0.92)})`);
  grad.addColorStop(0.55, `rgb(${mid},${mid},${mid})`);
  grad.addColorStop(1, `rgb(${hi},${hi},${hi})`);

  ctx.fillStyle = grad;
  drawJapaneseMaplePath(ctx, r);
  ctx.fill();

  // Whisper-crisp edge rim (kept ultra-light so vivid red/orange/gold hues never turn brownish!)
  ctx.strokeStyle = 'rgba(180, 128, 114, 0.10)';
  ctx.lineWidth = Math.max(1.0, r * 0.018);
  ctx.stroke();

  // Delicate tapered radial veins
  ctx.strokeStyle = 'rgba(215, 162, 138, 0.18)';
  ctx.lineWidth = Math.max(0.9, r * 0.018);
  ctx.lineCap = 'round';
  const veins = [
    [0, r * 0.20, 0, -r * 1.06],
    [0, r * 0.02, -r * 0.64, -r * 0.74],
    [0, r * 0.02, r * 0.64, -r * 0.74],
    [0, r * 0.04, -r * 0.80, -r * 0.28],
    [0, r * 0.04, r * 0.80, -r * 0.28],
    [0, r * 0.06, -r * 0.44, r * 0.06],
    [0, r * 0.06, r * 0.44, r * 0.06],
  ];
  for (const [x1, y1, x2, y2] of veins) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSprigStem(ctx, size) {
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 82, 62, 0.32)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.50, size * 0.76);
  ctx.quadraticCurveTo(size * 0.49, size * 0.54, size * 0.50, size * 0.30);
  ctx.moveTo(size * 0.49, size * 0.58);
  ctx.quadraticCurveTo(size * 0.36, size * 0.50, size * 0.26, size * 0.38);
  ctx.moveTo(size * 0.50, size * 0.58);
  ctx.quadraticCurveTo(size * 0.64, size * 0.49, size * 0.74, size * 0.38);
  ctx.stroke();
  ctx.restore();
}

export function getMapleLeafTexture() {
  if (cachedLeafTexture) return cachedLeafTexture;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  drawPaintedMapleLeaf(ctx, size * 0.5, size * 0.68, size * 0.41, 0, 1.0, 1);

  cachedLeafTexture = new THREE.CanvasTexture(canvas);
  cachedLeafTexture.colorSpace = THREE.SRGBColorSpace;
  cachedLeafTexture.anisotropy = 4;
  cachedLeafTexture.needsUpdate = true;
  return cachedLeafTexture;
}

/**
 * Generates 3 crisp 512x512 Japanese maple + side-leaflet bouquet textures
 * with layered warm depth shading and airy breathing gaps between tips.
 */
export function getMapleSprigTextures() {
  if (cachedSprigTextures) return cachedSprigTextures;

  const variants = [
    {
      maples: [
        { x: 0.50, y: 0.66, r: 0.145, a: 0.04, s: 0.80, f: 1 },
        { x: 0.29, y: 0.60, r: 0.14, a: -1.26, s: 0.83, f: -1 },
        { x: 0.72, y: 0.59, r: 0.14, a: 1.24, s: 0.82, f: 1 },
        { x: 0.25, y: 0.39, r: 0.15, a: -0.84, s: 0.92, f: 1 },
        { x: 0.75, y: 0.40, r: 0.15, a: 0.82, s: 0.91, f: -1 },
        { x: 0.38, y: 0.26, r: 0.155, a: -0.40, s: 0.98, f: -1 },
        { x: 0.63, y: 0.27, r: 0.155, a: 0.42, s: 0.98, f: 1 },
        { x: 0.50, y: 0.47, r: 0.165, a: -0.10, s: 0.96, f: -1 },
        { x: 0.50, y: 0.20, r: 0.15, a: 0.04, s: 1.00, f: 1 },
      ],
      leaflets: [
        { x: 0.17, y: 0.52, r: 0.105, a: -1.55, s: 0.90, f: 1 },
        { x: 0.83, y: 0.51, r: 0.105, a: 1.52, s: 0.90, f: -1 },
        { x: 0.22, y: 0.25, r: 0.095, a: -0.78, s: 0.97, f: 1 },
        { x: 0.78, y: 0.24, r: 0.095, a: 0.76, s: 0.97, f: -1 },
        { x: 0.42, y: 0.14, r: 0.088, a: -0.25, s: 1.00, f: 1 },
        { x: 0.58, y: 0.14, r: 0.088, a: 0.28, s: 1.00, f: -1 },
      ],
    },
    {
      maples: [
        { x: 0.32, y: 0.65, r: 0.138, a: -1.42, s: 0.81, f: 1 },
        { x: 0.68, y: 0.63, r: 0.138, a: 1.38, s: 0.82, f: -1 },
        { x: 0.49, y: 0.58, r: 0.155, a: 0.18, s: 0.88, f: 1 },
        { x: 0.24, y: 0.44, r: 0.148, a: -0.96, s: 0.94, f: -1 },
        { x: 0.74, y: 0.43, r: 0.148, a: 0.88, s: 0.93, f: 1 },
        { x: 0.39, y: 0.29, r: 0.155, a: -0.52, s: 0.99, f: 1 },
        { x: 0.62, y: 0.25, r: 0.155, a: 0.36, s: 1.00, f: -1 },
        { x: 0.50, y: 0.42, r: 0.16, a: -0.06, s: 0.97, f: 1 },
      ],
      leaflets: [
        { x: 0.14, y: 0.42, r: 0.098, a: -1.32, s: 0.94, f: 1 },
        { x: 0.86, y: 0.42, r: 0.098, a: 1.28, s: 0.94, f: -1 },
        { x: 0.28, y: 0.21, r: 0.092, a: -0.68, s: 0.99, f: -1 },
        { x: 0.73, y: 0.20, r: 0.092, a: 0.62, s: 0.99, f: 1 },
        { x: 0.51, y: 0.14, r: 0.095, a: 0.06, s: 1.00, f: 1 },
      ],
    },
    {
      maples: [
        { x: 0.33, y: 0.61, r: 0.142, a: -1.10, s: 0.83, f: 1 },
        { x: 0.67, y: 0.61, r: 0.142, a: 1.08, s: 0.84, f: -1 },
        { x: 0.21, y: 0.47, r: 0.135, a: -1.24, s: 0.90, f: -1 },
        { x: 0.79, y: 0.47, r: 0.135, a: 1.20, s: 0.91, f: 1 },
        { x: 0.35, y: 0.35, r: 0.155, a: -0.60, s: 0.97, f: -1 },
        { x: 0.65, y: 0.34, r: 0.155, a: 0.56, s: 0.97, f: 1 },
        { x: 0.50, y: 0.23, r: 0.158, a: 0.02, s: 1.00, f: 1 },
        { x: 0.50, y: 0.49, r: 0.162, a: -0.14, s: 0.94, f: -1 },
      ],
      leaflets: [
        { x: 0.16, y: 0.31, r: 0.095, a: -0.92, s: 0.96, f: 1 },
        { x: 0.84, y: 0.31, r: 0.095, a: 0.90, s: 0.96, f: -1 },
        { x: 0.37, y: 0.16, r: 0.090, a: -0.34, s: 1.00, f: -1 },
        { x: 0.63, y: 0.16, r: 0.090, a: 0.34, s: 1.00, f: 1 },
        { x: 0.48, y: 0.72, r: 0.086, a: 2.95, s: 0.82, f: 1 },
      ],
    },
  ];

  cachedSprigTextures = variants.map((v) => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    drawSprigStem(ctx, size);
    for (const lf of v.leaflets) {
      drawSideLeaflet(ctx, lf.x * size, lf.y * size, lf.r * size, lf.a, lf.s, lf.f);
    }
    for (const lf of v.maples) {
      drawPaintedMapleLeaf(ctx, lf.x * size, lf.y * size, lf.r * size, lf.a, lf.s, lf.f);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  });

  return cachedSprigTextures;
}

export function createMapleLeafGeometry(scale = 0.28) {
  return new THREE.PlaneGeometry(scale, scale, 1, 1);
}

/**
 * Strongly wind-curled 3D maple petal/leaf geometry for drifting sky leaves.
 */
export function createCurledLeafGeometry(scale = 0.32) {
  const geo = new THREE.PlaneGeometry(scale, scale, 4, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (scale * 0.5);
    const ny = y / (scale * 0.5);
    pos.setZ(i, (nx * nx * 0.34 - ny * ny * 0.20 + Math.sin(nx * 1.4) * 0.06) * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createCrossedSprigGeometry(size = 0.90) {
  const planeA = new THREE.PlaneGeometry(size, size, 2, 2);
  const posA = planeA.attributes.position;
  for (let i = 0; i < posA.count; i++) {
    const x = posA.getX(i);
    const y = posA.getY(i);
    const r2 = (x * x + y * y) / (size * size * 0.5);
    posA.setZ(i, (1.0 - r2) * size * 0.16);
  }

  const planeB = planeA.clone();
  planeB.rotateY(Math.PI * 0.45);
  planeB.rotateX(0.32);

  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'uv']) {
    const a = planeA.attributes[name].array;
    const b = planeB.attributes[name].array;
    const out = new Float32Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    merged.setAttribute(name, new THREE.BufferAttribute(out, planeA.attributes[name].itemSize));
  }

  const idxA = planeA.index.array;
  const idxB = planeB.index.array;
  const vOffset = planeA.attributes.position.count;
  const indices = new Uint32Array(idxA.length + idxB.length);
  indices.set(idxA, 0);
  for (let i = 0; i < idxB.length; i++) indices[idxA.length + i] = idxB[i] + vOffset;
  merged.setIndex(new THREE.BufferAttribute(indices, 1));

  const pos = merged.attributes.position;
  const normals = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i) * 0.65, pos.getY(i) * 0.65 + size * 0.9, pos.getZ(i) * 0.65).normalize();
    normals[i * 3] = v.x;
    normals[i * 3 + 1] = v.y;
    normals[i * 3 + 2] = v.z;
  }
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

  planeA.dispose();
  planeB.dispose();
  return merged;
}

export function createMapleLeafCardSample(colorHex = 0xe6321f) {
  const geo = createMapleLeafGeometry(0.45);
  const mat = new THREE.MeshStandardMaterial({
    map: getMapleLeafTexture(),
    color: colorHex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = '05_MapleLeafCard';
  return mesh;
}
