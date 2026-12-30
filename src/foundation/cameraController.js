// src/foundation/cameraController.js
// OrbitControls wrapper with configurable limits, smooth preset transitions,
// JSON preset restore, and clean disposal.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const CAMERA_PRESETS = Object.freeze({
  default: Object.freeze({
    id: 'default',
    label: 'Default',
    position: [0.08, 2.35, 12.65],
    target: [0.18, 2.75, -0.35],
  }),
  closeup: Object.freeze({
    id: 'closeup',
    label: 'Close-up',
    position: [-1.15, 2.55, 6.85],
    target: [0.18, 2.68, -0.45],
  }),
  wide: Object.freeze({
    id: 'wide',
    label: 'Wide',
    position: [-2.6, 4.1, 18.8],
    target: [0.18, 2.5, -0.35],
  }),
  top: Object.freeze({
    id: 'top',
    label: 'Top View',
    position: [0.18, 17.5, 2.2],
    target: [0.18, 2.6, -0.35],
  }),
  cinematic: Object.freeze({
    id: 'cinematic',
    label: 'Cinematic',
    position: [7.6, 1.85, 11.4],
    target: [0.05, 2.95, -0.45],
  }),
});

export function createCameraController({ camera, domElement, presetConfig = {} }) {
  const defaultPos = new THREE.Vector3(...(presetConfig.position || CAMERA_PRESETS.default.position));
  const defaultTarget = new THREE.Vector3(...(presetConfig.target || CAMERA_PRESETS.default.target));

  if (Number.isFinite(presetConfig.fov)) {
    camera.fov = presetConfig.fov;
    camera.updateProjectionMatrix();
  }
  camera.position.copy(defaultPos);

  const controls = new OrbitControls(camera, domElement);
  controls.target.copy(defaultTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.minDistance = presetConfig.minDistance ?? 5.0;
  controls.maxDistance = presetConfig.maxDistance ?? 34;
  controls.minPolarAngle = presetConfig.minPolarAngle ?? 0.06;
  controls.maxPolarAngle = presetConfig.maxPolarAngle ?? 2.26; // ~130° lets mouse tilt up to see Sun & Moon!
  controls.update();
  controls.saveState();

  let activePreset = 'default';
  let transition = null;
  const listeners = new Set();

  // Cancel scripted transitions immediately when the user grabs or scrolls
  const cancelTransition = () => {
    transition = null;
  };
  controls.addEventListener('start', cancelTransition);

  function notify() {
    listeners.forEach((fn) => fn(activePreset));
  }

  function applyPresetConfig(cfg = {}) {
    if (Array.isArray(cfg.position) && cfg.position.length === 3) {
      defaultPos.set(cfg.position[0], cfg.position[1], cfg.position[2]);
    }
    if (Array.isArray(cfg.target) && cfg.target.length === 3) {
      defaultTarget.set(cfg.target[0], cfg.target[1], cfg.target[2]);
    }
    if (Number.isFinite(cfg.fov)) {
      camera.fov = cfg.fov;
      camera.updateProjectionMatrix();
    }
    if (Number.isFinite(cfg.minDistance)) controls.minDistance = cfg.minDistance;
    if (Number.isFinite(cfg.maxDistance)) controls.maxDistance = cfg.maxDistance;
    if (Number.isFinite(cfg.minPolarAngle)) controls.minPolarAngle = cfg.minPolarAngle;
    if (Number.isFinite(cfg.maxPolarAngle)) controls.maxPolarAngle = cfg.maxPolarAngle;

    camera.position.copy(defaultPos);
    controls.target.copy(defaultTarget);
    controls.update();
    controls.saveState();
    activePreset = 'default';
    notify();
  }

  function goToPreset(id, { instant = false, duration = 0.72 } = {}) {
    const def = CAMERA_PRESETS[id] || CAMERA_PRESETS.default;
    const goalPos = id === 'default' ? defaultPos.clone() : new THREE.Vector3(...def.position);
    const goalTarget = id === 'default' ? defaultTarget.clone() : new THREE.Vector3(...def.target);
    activePreset = def.id;

    if (instant || duration <= 0) {
      transition = null;
      camera.position.copy(goalPos);
      controls.target.copy(goalTarget);
      controls.update();
    } else {
      transition = {
        startPos: camera.position.clone(),
        startTarget: controls.target.clone(),
        goalPos,
        goalTarget,
        elapsed: 0,
        duration,
      };
    }
    notify();
  }

  function setImmediate(pos, lookAt) {
    transition = null;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(lookAt[0], lookAt[1], lookAt[2]);
    controls.update();
  }

  function reset({ instant = false } = {}) {
    goToPreset('default', { instant, duration: 0.65 });
  }

  function update(dt) {
    if (transition) {
      transition.elapsed += dt;
      const t = Math.min(1, transition.elapsed / transition.duration);
      // Cubic ease-in-out for cinematic camera feel
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      camera.position.lerpVectors(transition.startPos, transition.goalPos, e);
      controls.target.lerpVectors(transition.startTarget, transition.goalTarget, e);
      if (t >= 1) transition = null;
    }
    controls.update();
  }

  return {
    controls,
    goToPreset,
    applyPresetConfig,
    setImmediate,
    reset,
    update,
    getActivePreset: () => activePreset,
    getDefaultPose: () => ({
      position: defaultPos.toArray(),
      target: defaultTarget.toArray(),
    }),
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      listeners.clear();
    },
  };
}
