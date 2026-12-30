// src/foundation/qualityManager.js
// Adaptive graphics quality presets (Default / Low / Medium / High / Manual)
// Default matches commit 3ab3a09 (1.75x DPR, 1536px PCF shadows, 4x anisotropy, no IBL/bloom).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const SHADOW_TYPES = Object.freeze({
  basic: THREE.BasicShadowMap,
  pcf: THREE.PCFShadowMap,
  soft: THREE.PCFSoftShadowMap,
});

export const QUALITY_PRESETS = Object.freeze({
  default: Object.freeze({
    id: 'default',
    label: 'Default',
    maxPixelRatio: 1.75,
    shadows: true,
    shadowMapSize: 1536,
    shadowFilter: 'pcf',
    anisotropy: 4,
    useEnvironmentIBL: false,
    postProcessing: false,
    bloomStrength: 0.16,
  }),
  low: Object.freeze({
    id: 'low',
    label: 'Low',
    maxPixelRatio: 1.0,
    shadows: false,
    shadowMapSize: 512,
    shadowFilter: 'basic',
    anisotropy: 1,
    useEnvironmentIBL: false,
    postProcessing: false,
    bloomStrength: 0.0,
  }),
  medium: Object.freeze({
    id: 'medium',
    label: 'Medium',
    maxPixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    shadowFilter: 'pcf',
    anisotropy: 4,
    useEnvironmentIBL: false,
    postProcessing: false,
    bloomStrength: 0.12,
  }),
  high: Object.freeze({
    id: 'high',
    label: 'High',
    maxPixelRatio: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    shadowFilter: 'soft',
    anisotropy: 8,
    useEnvironmentIBL: true,
    postProcessing: true,
    bloomStrength: 0.18,
  }),
});

export function detectRecommendedQuality() {
  const isSmall = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 640;
  const lowCores = typeof navigator !== 'undefined' && (navigator.hardwareConcurrency || 4) <= 2;
  const lowMem = typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory <= 2;
  if (isSmall || lowCores || lowMem) return 'low';
  return 'default';
}

export function createQualityManager({ renderer, scene, camera, sunLight, lighting, getMaterials }) {
  let activeId = 'default';
  let userShadowsEnabled = true;
  let settings = {
    maxPixelRatio: QUALITY_PRESETS.default.maxPixelRatio,
    shadows: QUALITY_PRESETS.default.shadows,
    shadowMapSize: QUALITY_PRESETS.default.shadowMapSize,
    shadowFilter: QUALITY_PRESETS.default.shadowFilter,
    anisotropy: QUALITY_PRESETS.default.anisotropy,
    useEnvironmentIBL: QUALITY_PRESETS.default.useEnvironmentIBL,
    postProcessing: QUALITY_PRESETS.default.postProcessing,
    bloomStrength: QUALITY_PRESETS.default.bloomStrength,
  };

  let composer = null;
  let bloomPass = null;
  let renderPass = null;
  let outputPass = null;
  const listeners = new Set();

  function disposeComposer() {
    if (!composer) return;
    renderPass?.dispose?.();
    bloomPass?.dispose?.();
    outputPass?.dispose?.();
    composer.renderTarget1?.dispose?.();
    composer.renderTarget2?.dispose?.();
    composer.dispose?.();
    composer = null;
    renderPass = null;
    bloomPass = null;
    outputPass = null;
  }

  function ensureComposer() {
    if (!settings.postProcessing) {
      disposeComposer();
      return;
    }
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    if (!composer) {
      try {
        composer = new EffectComposer(renderer);
        renderPass = new RenderPass(scene, camera);
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(width, height),
          settings.bloomStrength,
          0.42,
          0.92,
        );
        outputPass = new OutputPass();
        composer.addPass(renderPass);
        composer.addPass(bloomPass);
        composer.addPass(outputPass);
      } catch {
        disposeComposer();
        return;
      }
    } else if (bloomPass) {
      bloomPass.strength = settings.bloomStrength;
    }
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
  }

  function updateAnisotropy(maxAniso) {
    const cap = Math.min(maxAniso, renderer.capabilities.getMaxAnisotropy?.() || 1);
    const mats = getMaterials?.() || [];
    for (const mat of mats) {
      if (!mat) continue;
      for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) {
        const tex = mat[key];
        if (tex && tex.anisotropy !== cap) {
          tex.anisotropy = cap;
          tex.needsUpdate = true;
        }
      }
    }
  }

  function commitSettings() {
    const dpr = Math.min(window.devicePixelRatio || 1, settings.maxPixelRatio);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const shadowType = SHADOW_TYPES[settings.shadowFilter] ?? THREE.PCFShadowMap;
    const shadowsOn = settings.shadows && userShadowsEnabled;
    if (renderer.shadowMap.enabled !== shadowsOn) renderer.shadowMap.enabled = shadowsOn;
    if (renderer.shadowMap.type !== shadowType) renderer.shadowMap.type = shadowType;

    if (sunLight) {
      sunLight.castShadow = shadowsOn;
      if (
        sunLight.shadow.mapSize.x !== settings.shadowMapSize ||
        sunLight.shadow.mapSize.y !== settings.shadowMapSize
      ) {
        sunLight.shadow.map?.dispose?.();
        sunLight.shadow.map = null;
        sunLight.shadow.mapSize.set(settings.shadowMapSize, settings.shadowMapSize);
      }
    }
    renderer.shadowMap.needsUpdate = true;

    updateAnisotropy(settings.anisotropy);
    lighting?.setEnvironmentEnabled?.(settings.useEnvironmentIBL);
    ensureComposer();

    const state = getState();
    listeners.forEach((fn) => fn(state));
    return state;
  }

  function apply(id = 'default') {
    if (id === 'manual') {
      activeId = 'manual';
      return commitSettings();
    }
    const preset = QUALITY_PRESETS[id] || QUALITY_PRESETS.default;
    activeId = preset.id;
    userShadowsEnabled = preset.shadows;
    settings = {
      maxPixelRatio: preset.maxPixelRatio,
      shadows: preset.shadows,
      shadowMapSize: preset.shadowMapSize,
      shadowFilter: preset.shadowFilter,
      anisotropy: preset.anisotropy,
      useEnvironmentIBL: preset.useEnvironmentIBL,
      postProcessing: preset.postProcessing,
      bloomStrength: preset.bloomStrength,
    };
    return commitSettings();
  }

  function setManual(partial = {}) {
    activeId = 'manual';
    if (Object.prototype.hasOwnProperty.call(partial, 'shadows')) {
      settings.shadows = Boolean(partial.shadows);
      userShadowsEnabled = settings.shadows;
    }
    if (partial.maxPixelRatio !== undefined) {
      settings.maxPixelRatio = THREE.MathUtils.clamp(Number(partial.maxPixelRatio), 0.75, 2.0);
    }
    if (partial.shadowMapSize !== undefined) {
      settings.shadowMapSize = Number(partial.shadowMapSize);
    }
    if (partial.shadowFilter && SHADOW_TYPES[partial.shadowFilter] !== undefined) {
      settings.shadowFilter = partial.shadowFilter;
    }
    if (partial.anisotropy !== undefined) {
      settings.anisotropy = Number(partial.anisotropy);
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'useEnvironmentIBL')) {
      settings.useEnvironmentIBL = Boolean(partial.useEnvironmentIBL);
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'postProcessing')) {
      settings.postProcessing = Boolean(partial.postProcessing);
    }
    if (partial.bloomStrength !== undefined) {
      settings.bloomStrength = THREE.MathUtils.clamp(Number(partial.bloomStrength), 0, 0.5);
    }
    return commitSettings();
  }

  function setShadowsAllowed(enabled) {
    userShadowsEnabled = Boolean(enabled);
    settings.shadows = userShadowsEnabled;
    if (activeId !== 'manual') {
      const preset = QUALITY_PRESETS[activeId];
      if (preset && preset.shadows !== userShadowsEnabled) activeId = 'manual';
    }
    return commitSettings();
  }

  function resize(width, height) {
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
      bloomPass?.resolution?.set(width, height);
    }
  }

  function render() {
    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  function getState() {
    const label = activeId === 'manual'
      ? 'Manual'
      : (QUALITY_PRESETS[activeId]?.label || 'Default');
    return {
      id: activeId,
      label,
      maxPixelRatio: settings.maxPixelRatio,
      pixelRatio: renderer.getPixelRatio(),
      shadowsEnabled: renderer.shadowMap.enabled,
      shadowMapSize: sunLight?.shadow?.mapSize?.x || settings.shadowMapSize,
      shadowFilter: settings.shadowFilter,
      shadowType: renderer.shadowMap.type,
      postProcessing: Boolean(composer),
      bloomEnabled: settings.postProcessing,
      bloomStrength: settings.bloomStrength,
      environmentIBL: Boolean(scene.environment),
      anisotropy: Math.min(settings.anisotropy, renderer.capabilities.getMaxAnisotropy?.() || 1),
      requestedAnisotropy: settings.anisotropy,
    };
  }

  return {
    apply,
    setManual,
    setShadowsAllowed,
    resize,
    render,
    getState,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      disposeComposer();
      listeners.clear();
    },
  };
}
