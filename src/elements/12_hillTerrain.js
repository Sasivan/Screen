// 12. Ground Hill Terrain Mesh — Painterly warm burnt-sienna hillside with dappled leaf shadows
import * as THREE from 'three';
import { PALETTE } from './14_paletteAndConfig.js';

function createEarthTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  // Rich cohesive sunlit copper/burnt-sienna base (matches reference ground warmth!)
  ctx.fillStyle = '#B84B18';
  ctx.fillRect(0, 0, 1024, 1024);

  let seed = 12741;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Broad painterly warm-sunlit vs deep-rust soil patches
  for (let i = 0; i < 420; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const r = 18 + rand() * 68;
    const isLight = rand() > 0.45;
    ctx.globalAlpha = 0.14 + rand() * 0.16;
    ctx.fillStyle = isLight ? '#E26F28' : '#7A2610';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.38 + rand() * 0.35), rand() * 0.5 - 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft blended painterly autumn leaf carpet (harmonious terracotta/crimson/amber, NOT loud confetti)
  const pigments = ['#C83814', '#D84E1A', '#E86E22', '#A62B12', '#B83914', '#F08828', '#8F2110'];
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const size = 0.55 + rand() * 0.85;
    const angle = rand() * Math.PI * 2;
    const color = pigments[Math.floor(rand() * pigments.length)];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(size, size * (0.7 + rand() * 0.4));
    ctx.globalAlpha = 0.52 + rand() * 0.32;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(-3, 8); ctx.lineTo(-15, 11); ctx.lineTo(-10, 2);
    ctx.lineTo(-21, -2); ctx.lineTo(-10, -7); ctx.lineTo(-13, -17);
    ctx.lineTo(-3, -12); ctx.lineTo(0, -26); ctx.lineTo(3, -12);
    ctx.lineTo(13, -17); ctx.lineTo(10, -7); ctx.lineTo(21, -2);
    ctx.lineTo(10, 2); ctx.lineTo(15, 11); ctx.lineTo(3, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(12, 12);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Deterministic hillside ridge matching the reference image:
 * Soft mound cresting behind/around the trunk, sloping smoothly down to the right,
 * and tapering gently into a continuous rolling plain at far distances (zero floating box edge!).
 */
export function getTerrainHeight(x, z) {
  const dist2 = x * x + z * z;
  const dist = Math.sqrt(dist2);
  const edgeFade = Math.exp(-dist2 / 420);
  const slopeX = (x < -0.8 ? (-x - 0.8) * -0.05 : -(x + 0.8) * 0.25) * edgeFade;
  const mound = Math.exp(-(((x + 0.5) ** 2) / 48 + ((z + 0.4) ** 2) / 24)) * 1.35;
  const ridge = Math.exp(-(z * z) / 38) * 0.82 * edgeFade;
  const undulation =
    (Math.sin(x * 0.34 + 0.5) * Math.cos(z * 0.28) * 0.20 +
      Math.sin(x * 0.82 - z * 0.55) * 0.07) *
    (0.35 + 0.65 * edgeFade);
  // Gently drop far slopes downward so the lone hilltop silhouette stands cleanly against the sky & clouds
  // (while remaining a giant continuous terrain mesh with ZERO floating square corners in top-down!)
  const hillDrop = -Math.max(0, dist - 10.5) * 0.28;
  return slopeX + mound + ridge + undulation + hillDrop - 1.15;
}

export function createHillTerrain({ size = 64, depth = 44, centerZ = 4, segments = 128 } = {}) {
  const geo = new THREE.PlaneGeometry(size, depth, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  // Measured from uploaded_media_1798630842712.jpg: sunlit golden-copper #C75824 / #E79C52 -> crisp rust shadow #721A0B!
  const cSunlit = new THREE.Color('#FFD298');
  const cWarm = new THREE.Color('#E88538');
  const cShadow = new THREE.Color('#5E180A');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) + centerZ;
    pos.setZ(i, z);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    // Painterly dappled canopy shadow sweeping diagonally down-right across the foreground slope
    const dx = x - 0.1;
    const dz = z - 1.4;
    const underCanopy = Math.exp(-(dx * dx * 0.055 + dz * dz * 0.095));
    const dapple =
      0.5 +
      0.5 *
        Math.sin(x * 1.45 + z * 1.1 + Math.sin(z * 0.8) * 1.3) *
        Math.cos(x * 0.95 - z * 1.65);
    const shadowMask = underCanopy * (0.48 + 0.52 * dapple);

    // Slight sunlit glow along left crest and foreground ridge
    const crestLight = Math.max(0, Math.min(1, (-x + 2.5) * 0.06 + (z - 1.0) * 0.04));

    tmp.copy(cSunlit).lerp(cWarm, (1 - crestLight) * 0.35).lerp(cShadow, shadowMask * 0.72);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: createEarthTexture(),
    roughness: 0.88,
    metalness: 0.0,
    emissive: new THREE.Color('#6E280B'),
    emissiveIntensity: 0.26,
  });

  // Reversible seasonal meadow, rain wetness & snow accumulation blend (0 in Autumn = untouched EarthTexture!)
  mat.userData.uMeadowMix = { value: 0.0 };
  mat.userData.uMeadowCol = { value: new THREE.Color('#5A9238') };
  mat.userData.uSnowCover = { value: 0.0 };
  mat.userData.uRainWetness = { value: 0.0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMeadowMix = mat.userData.uMeadowMix;
    shader.uniforms.uMeadowCol = mat.userData.uMeadowCol;
    shader.uniforms.uSnowCover = mat.userData.uSnowCover;
    shader.uniforms.uRainWetness = mat.userData.uRainWetness;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uMeadowMix;\nuniform vec3 uMeadowCol;\nuniform float uSnowCover;\nuniform float uRainWetness;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float texLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        if (uMeadowMix > 0.005) {
          vec3 greenGround = mix(uMeadowCol * 0.55, uMeadowCol * 1.18, clamp(texLuma * 2.1, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, greenGround, uMeadowMix);
        }
        if (uRainWetness > 0.005) {
          diffuseColor.rgb *= (1.0 - uRainWetness * 0.30);
        }
        if (uSnowCover > 0.005) {
          vec3 snowCol = mix(vec3(0.76, 0.84, 0.94), vec3(0.95, 0.98, 1.0), clamp(texLuma * 2.0, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, uSnowCover);
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'hill-terrain-seasons-v2';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = '12_GroundHillTerrain';
  mesh.receiveShadow = true;
  return mesh;
}
