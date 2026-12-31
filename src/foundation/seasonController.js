// src/foundation/seasonController.js
// Reusable Phase 2D Four-Season Controller.
// Drives smooth, fully reversible visual transitions across Spring, Summer, Autumn, Winter
// WITHOUT mutating or deleting any original tree geometry, textures, or GLB instancing buffers.
import * as THREE from 'three';
import { evaluateCalendarWeights } from './worldPhysics.js';

export const SEASON_PRESETS = Object.freeze({
  spring: Object.freeze({
    id: 'spring',
    label: 'Spring',
    spring: 1,
    summer: 0,
    autumn: 0,
    winter: 0,
    winterShed: 0.0,
    snowBase: 0.0,
    blossomRate: 1.0,
    leafRateMul: 0.18,
    intensityMul: 1.08,
    warmthOffset: -8,
    fogTint: '#D2F0E8',
    fogTintMix: 0.35,
    terrainColor: '#699B45',
    terrainEmissive: '#1E3D10',
    grassColor: '#72AE48',
    fallenLeafColor: '#8FB05C',
    fallenVisible: true,
    barkTint: '#DFC9B4',
  }),
  summer: Object.freeze({
    id: 'summer',
    label: 'Summer',
    spring: 0,
    summer: 1,
    autumn: 0,
    winter: 0,
    winterShed: 0.0,
    snowBase: 0.0,
    blossomRate: 0.0,
    leafRateMul: 0.12,
    intensityMul: 1.14,
    warmthOffset: 4,
    fogTint: '#BCE8FA',
    fogTintMix: 0.18,
    terrainColor: '#4B8232',
    terrainEmissive: '#142F0A',
    grassColor: '#5B9838',
    fallenLeafColor: '#61823B',
    fallenVisible: true,
    barkTint: '#D6B89A',
  }),
  autumn: Object.freeze({
    id: 'autumn',
    label: 'Autumn',
    spring: 0,
    summer: 0,
    autumn: 1,
    winter: 0,
    winterShed: 0.0,
    snowBase: 0.0,
    blossomRate: 0.0,
    leafRateMul: 1.0,
    intensityMul: 1.0,
    warmthOffset: 0,
    fogTint: '#BCE6FF',
    fogTintMix: 0.0,
    terrainColor: '#FFFFFF', // leaves original Classic EarthTexture untouched!
    terrainEmissive: '#6E280B',
    grassColor: '#C4681C',
    fallenLeafColor: '#FFFFFF',
    fallenVisible: true,
    barkTint: '#E2C09E',
  }),
  winter: Object.freeze({
    id: 'winter',
    label: 'Winter',
    spring: 0,
    summer: 0,
    autumn: 0,
    winter: 1,
    winterShed: 0.72,
    // Frosty clear base only — deep blankets come naturally from Snow / Heavy Snow weather!
    snowBase: 0.34,
    frostBase: 0.65,
    blossomRate: 0.0,
    leafRateMul: 0.0,
    intensityMul: 0.92,
    warmthOffset: -28,
    fogTint: '#CBDDF2',
    fogTintMix: 0.52,
    terrainColor: '#CBD6E2',
    terrainEmissive: '#2B3E54',
    grassColor: '#B8C4D0',
    fallenLeafColor: '#CBD6E4',
    fallenVisible: false,
    barkTint: '#A6B0BE',
  }),
});

export function createSeasonController(initialSeason = 'autumn') {
  let targetId = SEASON_PRESETS[initialSeason] ? initialSeason : 'autumn';
  let transitionSpeed = 1.2;
  let calendarPhaseLabel = SEASON_PRESETS[targetId].label;
  let calendarMode = false;
  let calendarTransitionPct = 0;

  const init = SEASON_PRESETS[targetId];
  const cur = {
    spring: init.spring,
    summer: init.summer,
    autumn: init.autumn,
    winter: init.winter,
    winterShed: init.winterShed,
    snowBase: init.snowBase,
    blossomRate: init.blossomRate,
    leafRateMul: init.leafRateMul,
    intensityMul: init.intensityMul,
    warmthOffset: init.warmthOffset,
    fogTintMix: init.fogTintMix,
  };
  const terrainColor = new THREE.Color(init.terrainColor);
  const terrainEmissive = new THREE.Color(init.terrainEmissive);
  const grassColor = new THREE.Color(init.grassColor);
  const fallenLeafColor = new THREE.Color(init.fallenLeafColor);
  const fogTintColor = new THREE.Color(init.fogTint);
  const barkTintColor = new THREE.Color(init.barkTint);

  const tmpTerrain = new THREE.Color();
  const tmpEmissive = new THREE.Color();
  const tmpGrass = new THREE.Color();
  const tmpFallen = new THREE.Color();
  const tmpFog = new THREE.Color();
  const tmpBark = new THREE.Color();

  const listeners = new Set();

  function getState() {
    const target = SEASON_PRESETS[targetId];
    return {
      id: targetId,
      label: target.label,
      phaseLabel: calendarMode ? calendarPhaseLabel : target.label,
      transitionPct: calendarTransitionPct,
      calendarMode,
      spring: Number(cur.spring.toFixed(3)),
      summer: Number(cur.summer.toFixed(3)),
      autumn: Number(cur.autumn.toFixed(3)),
      winter: Number(cur.winter.toFixed(3)),
      winterShed: Number(cur.winterShed.toFixed(3)),
      snowBase: Number(cur.snowBase.toFixed(3)),
      blossomRate: Number(cur.blossomRate.toFixed(3)),
      leafRateMul: Number(cur.leafRateMul.toFixed(3)),
      intensityMul: Number(cur.intensityMul.toFixed(3)),
      warmthOffset: Number(cur.warmthOffset.toFixed(1)),
      fogTintMix: Number(cur.fogTintMix.toFixed(3)),
      fogTintColor,
      terrainColor,
      terrainEmissive,
      grassColor,
      fallenLeafColor,
      barkTintColor,
      transitionSpeed,
    };
  }

  function emit() {
    const st = getState();
    listeners.forEach((fn) => fn(st));
    return st;
  }

  function snapTo(def) {
    cur.spring = def.spring;
    cur.summer = def.summer;
    cur.autumn = def.autumn;
    cur.winter = def.winter;
    cur.winterShed = def.winterShed ?? 0;
    cur.snowBase = def.snowBase;
    cur.blossomRate = def.blossomRate;
    cur.leafRateMul = def.leafRateMul;
    cur.intensityMul = def.intensityMul;
    cur.warmthOffset = def.warmthOffset;
    cur.fogTintMix = def.fogTintMix;
    terrainColor.set(def.terrainColor);
    terrainEmissive.set(def.terrainEmissive);
    grassColor.set(def.grassColor);
    fallenLeafColor.set(def.fallenLeafColor);
    fogTintColor.set(def.fogTint);
    barkTintColor.set(def.barkTint);
  }

  function setSeason(id, { instant = false } = {}) {
    if (!SEASON_PRESETS[id]) return getState();
    calendarMode = false;
    calendarPhaseLabel = SEASON_PRESETS[id].label;
    calendarTransitionPct = 0;
    targetId = id;
    if (instant) snapTo(SEASON_PRESETS[id]);
    return emit();
  }

  /** Directly lock seasonal blend to exact 12-month calendar date (2m peak + 1m smooth transition!) */
  function setFromEpochDays(epochDays) {
    const cal = evaluateCalendarWeights(epochDays);
    const w = cal.weights;
    calendarMode = true;
    calendarPhaseLabel = cal.phaseLabel;
    calendarTransitionPct = cal.transitionPct;
    targetId = cal.seasonFromEpoch;

    cur.spring = w.spring;
    cur.summer = w.summer;
    cur.autumn = w.autumn;
    cur.winter = w.winter;
    cur.winterShed = cal.winterShed ?? (w.winter * 0.72);

    const blendScalar = (field) =>
      SEASON_PRESETS.spring[field] * w.spring +
      SEASON_PRESETS.summer[field] * w.summer +
      SEASON_PRESETS.autumn[field] * w.autumn +
      SEASON_PRESETS.winter[field] * w.winter;

    cur.snowBase = blendScalar('snowBase');
    cur.blossomRate = blendScalar('blossomRate');
    cur.leafRateMul = blendScalar('leafRateMul');
    cur.intensityMul = blendScalar('intensityMul');
    cur.warmthOffset = blendScalar('warmthOffset');
    cur.fogTintMix = blendScalar('fogTintMix');

    const blendColor = (out, field, tmp) => {
      out.setRGB(0, 0, 0);
      for (const k of ['spring', 'summer', 'autumn', 'winter']) {
        if (w[k] > 0.0001) {
          tmp.set(SEASON_PRESETS[k][field]);
          out.r += tmp.r * w[k];
          out.g += tmp.g * w[k];
          out.b += tmp.b * w[k];
        }
      }
    };
    blendColor(terrainColor, 'terrainColor', tmpTerrain);
    blendColor(terrainEmissive, 'terrainEmissive', tmpEmissive);
    blendColor(grassColor, 'grassColor', tmpGrass);
    blendColor(fallenLeafColor, 'fallenLeafColor', tmpFallen);
    blendColor(fogTintColor, 'fogTint', tmpFog);
    blendColor(barkTintColor, 'barkTint', tmpBark);
    return getState();
  }

  function setTransitionSpeed(spd) {
    transitionSpeed = THREE.MathUtils.clamp(spd, 0.3, 3.0);
    return emit();
  }

  function update(dtSec) {
    if (calendarMode) return null; // calendar directly controls smooth exact blend!
    const safeDt = Math.min(Math.max(dtSec, 0), 0.05);
    const def = SEASON_PRESETS[targetId];
    const diff =
      Math.abs(def.spring - cur.spring) +
      Math.abs(def.summer - cur.summer) +
      Math.abs(def.autumn - cur.autumn) +
      Math.abs(def.winter - cur.winter) +
      Math.abs((def.winterShed ?? 0) - cur.winterShed);

    if (diff < 0.002) {
      snapTo(def);
      return null;
    }

    const k = 1 - Math.exp(-safeDt * 1.9 * transitionSpeed);
    cur.spring = THREE.MathUtils.lerp(cur.spring, def.spring, k);
    cur.summer = THREE.MathUtils.lerp(cur.summer, def.summer, k);
    cur.autumn = THREE.MathUtils.lerp(cur.autumn, def.autumn, k);
    cur.winter = THREE.MathUtils.lerp(cur.winter, def.winter, k);
    cur.winterShed = THREE.MathUtils.lerp(cur.winterShed, def.winterShed ?? 0, k);
    cur.snowBase = THREE.MathUtils.lerp(cur.snowBase, def.snowBase, k);
    cur.blossomRate = THREE.MathUtils.lerp(cur.blossomRate, def.blossomRate, k);
    cur.leafRateMul = THREE.MathUtils.lerp(cur.leafRateMul, def.leafRateMul, k);
    cur.intensityMul = THREE.MathUtils.lerp(cur.intensityMul, def.intensityMul, k);
    cur.warmthOffset = THREE.MathUtils.lerp(cur.warmthOffset, def.warmthOffset, k);
    cur.fogTintMix = THREE.MathUtils.lerp(cur.fogTintMix, def.fogTintMix, k);

    terrainColor.lerp(tmpTerrain.set(def.terrainColor), k);
    terrainEmissive.lerp(tmpEmissive.set(def.terrainEmissive), k);
    grassColor.lerp(tmpGrass.set(def.grassColor), k);
    fallenLeafColor.lerp(tmpFallen.set(def.fallenLeafColor), k);
    fogTintColor.lerp(tmpFog.set(def.fogTint), k);
    barkTintColor.lerp(tmpBark.set(def.barkTint), k);

    return emit();
  }

  return {
    getState,
    setSeason,
    setFromEpochDays,
    setTransitionSpeed,
    update,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      listeners.clear();
    },
  };
}
