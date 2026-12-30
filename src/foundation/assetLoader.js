// src/foundation/assetLoader.js
// Loads autumn-maple.glb (preserving hierarchy, textures, materials & EXT_mesh_gpu_instancing)
// and restores optional autumn-maple-preset.json with graceful fallback & disposal helpers.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const DEFAULT_PRESET = Object.freeze({
  scene: 'Autumn Maple — Interactive 3D Scene',
  version: 1,
  asset: '/models/autumn-maple.glb',
  camera: {
    position: [0.08, 2.35, 12.65],
    target: [0.18, 2.75, -0.35],
    fov: 44,
    minDistance: 5.2,
    maxDistance: 28,
    minPolarAngle: 0.12,
    maxPolarAngle: 1.72,
  },
  sun: {
    azimuth: -56,
    elevation: 34,
    intensity: 1.0,
    warmth: 0,
    exposure: 1.08,
    shadows: true,
    speed: 1.0,
    rotation: false,
    revolution: false,
  },
  quality: 'default',
});

function mergePreset(raw) {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_PRESET);
  const cam = raw.camera && typeof raw.camera === 'object' ? raw.camera : {};
  const sun = raw.sun && typeof raw.sun === 'object' ? raw.sun : {};
  const numVec3 = (arr, fallback) =>
    Array.isArray(arr) && arr.length === 3 && arr.every((v) => typeof v === 'number' && Number.isFinite(v))
      ? [...arr]
      : [...fallback];

  return {
    scene: typeof raw.scene === 'string' ? raw.scene : DEFAULT_PRESET.scene,
    version: Number.isFinite(raw.version) ? raw.version : DEFAULT_PRESET.version,
    asset: typeof raw.asset === 'string' ? raw.asset : DEFAULT_PRESET.asset,
    camera: {
      position: numVec3(cam.position, DEFAULT_PRESET.camera.position),
      target: numVec3(cam.target, DEFAULT_PRESET.camera.target),
      fov: Number.isFinite(cam.fov) ? cam.fov : DEFAULT_PRESET.camera.fov,
      minDistance: Number.isFinite(cam.minDistance) ? cam.minDistance : DEFAULT_PRESET.camera.minDistance,
      maxDistance: Number.isFinite(cam.maxDistance) ? cam.maxDistance : DEFAULT_PRESET.camera.maxDistance,
      minPolarAngle: Number.isFinite(cam.minPolarAngle) ? cam.minPolarAngle : DEFAULT_PRESET.camera.minPolarAngle,
      maxPolarAngle: Number.isFinite(cam.maxPolarAngle) ? cam.maxPolarAngle : DEFAULT_PRESET.camera.maxPolarAngle,
    },
    sun: {
      azimuth: Number.isFinite(sun.azimuth) ? sun.azimuth : DEFAULT_PRESET.sun.azimuth,
      elevation: Number.isFinite(sun.elevation) ? sun.elevation : DEFAULT_PRESET.sun.elevation,
      intensity: Number.isFinite(sun.intensity) ? sun.intensity : DEFAULT_PRESET.sun.intensity,
      warmth: Number.isFinite(sun.warmth) ? sun.warmth : DEFAULT_PRESET.sun.warmth,
      exposure: Number.isFinite(sun.exposure) ? sun.exposure : DEFAULT_PRESET.sun.exposure,
      shadows: typeof sun.shadows === 'boolean' ? sun.shadows : DEFAULT_PRESET.sun.shadows,
      speed: Number.isFinite(sun.speed) ? sun.speed : DEFAULT_PRESET.sun.speed,
      rotation: Boolean(sun.rotation),
      revolution: Boolean(sun.revolution),
    },
    quality: raw.quality === 'default' || raw.quality === 'low' || raw.quality === 'medium' || raw.quality === 'high' || raw.quality === 'manual'
      ? raw.quality
      : DEFAULT_PRESET.quality,
  };
}

/**
 * Loads preset JSON safely; falls back to DEFAULT_PRESET if missing or malformed.
 */
export async function loadScenePreset(url = '/presets/autumn-maple-preset.json', onProgress) {
  onProgress?.(6, 'Loading scene preset...');
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Preset HTTP ${res.status}`);
    const data = await res.json();
    onProgress?.(14, 'Preset loaded');
    return { preset: mergePreset(data), fromFile: true, warning: null };
  } catch (err) {
    onProgress?.(14, 'Using default preset');
    return {
      preset: structuredClone(DEFAULT_PRESET),
      fromFile: false,
      warning: `Preset unavailable (${err?.message || err}); using defaults.`,
    };
  }
}

/**
 * Summarizes hierarchy & verifies EXT_mesh_gpu_instancing meshes remain instanced.
 */
export function inspectLoadedModel(root) {
  const summary = {
    nodeCount: 0,
    meshCount: 0,
    instancedMeshes: [],
    totalInstances: 0,
    materials: new Set(),
    textures: new Set(),
    groups: {
      tree: null,
      trunkMeshes: [],
      foliageMeshes: [],
      terrainMeshes: [],
    },
  };

  root.traverse((obj) => {
    summary.nodeCount++;
    if (obj.name === 'SwirlingAutumnMaple') summary.groups.tree = obj;

    if (obj.isInstancedMesh) {
      summary.meshCount++;
      summary.instancedMeshes.push({
        name: obj.name || '(unnamed)',
        count: obj.count,
        hasInstanceColor: Boolean(obj.instanceColor),
      });
      summary.totalInstances += obj.count;
      summary.groups.foliageMeshes.push(obj);
    } else if (obj.isMesh) {
      summary.meshCount++;
      const lower = `${obj.name} ${obj.parent?.name || ''} ${obj.material?.name || ''}`.toLowerCase();
      if (lower.includes('terrain') || lower.includes('hill')) {
        summary.groups.terrainMeshes.push(obj);
      } else {
        summary.groups.trunkMeshes.push(obj);
      }
    }

    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        summary.materials.add(m.name || m.type);
        ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'].forEach((k) => {
          if (m[k]) summary.textures.add(m[k].uuid);
        });
      });
    }
  });

  return {
    nodeCount: summary.nodeCount,
    meshCount: summary.meshCount,
    instancedMeshes: summary.instancedMeshes,
    totalInstances: summary.totalInstances,
    materialCount: summary.materials.size,
    textureCount: summary.textures.size,
    groups: summary.groups,
  };
}

/**
 * Loads GLB using native Three.js GLTFLoader (preserves EXT_mesh_gpu_instancing + _COLOR_0).
 */
export function loadAutumnMapleGLB(url = '/models/autumn-maple.glb', { onProgress } = {}) {
  const loader = new GLTFLoader();

  return new Promise((resolve, reject) => {
    onProgress?.(20, 'Downloading autumn-maple.glb...');
    loader.load(
      url,
      (gltf) => {
        onProgress?.(82, 'Preparing geometry & instanced foliage...');
        const root = gltf.scene;
        const info = inspectLoadedModel(root);
        if (info.meshCount === 0) {
          reject(new Error(`GLB loaded from "${url}" contains no renderable meshes.`));
          return;
        }
        onProgress?.(94, `Loaded ${info.totalInstances.toLocaleString()} instanced leaves`);
        resolve({ gltf, root, info });
      },
      (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(78, 20 + Math.round((event.loaded / event.total) * 58));
          const mb = (event.loaded / (1024 * 1024)).toFixed(2);
          const totalMb = (event.total / (1024 * 1024)).toFixed(2);
          onProgress?.(pct, `Downloading model (${mb} / ${totalMb} MB)...`);
        } else {
          onProgress?.(48, 'Downloading autumn-maple.glb...');
        }
      },
      (err) => {
        const raw = err?.message || String(err || 'Unknown network or parse error');
        const friendly = raw.includes('<!doctype') || raw.includes('<!DOCTYPE')
          ? 'Asset not found or invalid GLB file (server returned HTML instead of binary glTF).'
          : raw;
        reject(new Error(`Failed to load "${url}": ${friendly}`));
      },
    );
  });
}

/**
 * Safely disposes geometries, materials, and textures owned by a loaded object hierarchy.
 */
export function disposeObjectResources(root) {
  if (!root) return;
  const disposedGeos = new Set();
  const disposedMats = new Set();
  const disposedTexs = new Set();

  root.traverse((obj) => {
    if (obj.geometry && !disposedGeos.has(obj.geometry)) {
      disposedGeos.add(obj.geometry);
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat || disposedMats.has(mat)) return;
        disposedMats.add(mat);
        ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap'].forEach((k) => {
          const tex = mat[k];
          if (tex && !disposedTexs.has(tex)) {
            disposedTexs.add(tex);
            tex.dispose();
          }
        });
        mat.dispose();
      });
    }
  });
}
