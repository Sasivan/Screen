// src/foundation/dayNightController.js
// Reusable Phase 2C Dynamic Day/Night & Time Simulation Controller.
// Single authoritative orchestrator for:
//  - Continuous 24-hour timeOfDay (0..24) with all 7 named environmental states:
//      Sunrise, Morning (Ref), Noon, Afternoon, Sunset, Dusk, Night
//  - Smooth keyframe interpolation across sun position, color temperature, fog, and light rays
//  - Smooth preset transitions (no abrupt lighting snaps) & manual override handling
//  - Full synchronization with worldPhysics (Moon & real solar constants) and JSON preset restore
import * as THREE from 'three';

export const DAY_NIGHT_PRESETS = Object.freeze({
  sunrise: Object.freeze({
    id: 'sunrise',
    label: 'Sunrise',
    hour: 6.15,
    azimuth: -102,
    elevation: 5,
    warmthBoost: 24,
    fogColor: '#EAB88C',
    fogDensity: 0.0068,
    rayFactor: 0.95,
    lunarElongationDeg: 162,
  }),
  morning: Object.freeze({
    id: 'morning',
    label: 'Morning',
    hour: 9.25,
    // Exact approved Classic (Ref) preset default!
    azimuth: -56,
    elevation: 34,
    warmthBoost: 0,
    fogColor: '#BCE6FF',
    fogDensity: 0.0024,
    rayFactor: 0.0,
    lunarElongationDeg: 162,
  }),
  noon: Object.freeze({
    id: 'noon',
    label: 'Noon',
    hour: 12.25,
    azimuth: -28,
    elevation: 64,
    warmthBoost: -4,
    fogColor: '#C9ECFF',
    fogDensity: 0.0018,
    rayFactor: 0.0,
    lunarElongationDeg: 162,
  }),
  afternoon: Object.freeze({
    id: 'afternoon',
    label: 'Afternoon',
    hour: 15.40,
    azimuth: 54,
    elevation: 36,
    warmthBoost: 12,
    fogColor: '#CFE5F8',
    fogDensity: 0.0028,
    rayFactor: 0.06,
    lunarElongationDeg: 162,
  }),
  sunset: Object.freeze({
    id: 'sunset',
    label: 'Sunset',
    hour: 18.10,
    // Warm upper-left golden sunset matching the master cloud-ocean reference!
    azimuth: -68,
    elevation: 11,
    warmthBoost: 24,
    fogColor: '#E8B88C',
    fogDensity: 0.0056,
    rayFactor: 1.0,
    lunarElongationDeg: 162,
  }),
  dusk: Object.freeze({
    id: 'dusk',
    label: 'Dusk',
    hour: 19.05,
    azimuth: 98,
    elevation: -5,
    warmthBoost: 18,
    fogColor: '#483D68',
    fogDensity: 0.0086,
    rayFactor: 0.34,
    lunarElongationDeg: 165,
  }),
  night: Object.freeze({
    id: 'night',
    label: 'Night',
    hour: 23.00,
    azimuth: 158,
    elevation: -26,
    warmthBoost: 0,
    fogColor: '#101C38',
    fogDensity: 0.0082,
    rayFactor: 0.0,
    lunarElongationDeg: 180,
  }),
});

// Ordered 24h loop keyframes (wraps cleanly from 23:00 -> 00:00 -> 06:15)
const KEYFRAMES = [
  { hour: 0.00, az: 174, el: -30, warmth: 0, fogColor: new THREE.Color('#0E1A33'), fogDensity: 0.0084, rayFactor: 0.0 },
  { hour: 3.50, az: -145, el: -24, warmth: 0, fogColor: new THREE.Color('#132242'), fogDensity: 0.0085, rayFactor: 0.0 },
  { hour: 5.15, az: -118, el: -5, warmth: 16, fogColor: new THREE.Color('#4B436E'), fogDensity: 0.0084, rayFactor: 0.32 },
  { hour: 6.15, az: -102, el: 5, warmth: 24, fogColor: new THREE.Color('#EAB88C'), fogDensity: 0.0068, rayFactor: 0.95 },
  { hour: 9.25, az: -56, el: 34, warmth: 0, fogColor: new THREE.Color('#BCE6FF'), fogDensity: 0.0024, rayFactor: 0.0 },
  { hour: 12.25, az: -28, el: 64, warmth: -4, fogColor: new THREE.Color('#C9ECFF'), fogDensity: 0.0018, rayFactor: 0.0 },
  { hour: 15.40, az: 54, el: 36, warmth: 12, fogColor: new THREE.Color('#CFE5F8'), fogDensity: 0.0028, rayFactor: 0.06 },
  { hour: 18.10, az: -68, el: 11, warmth: 24, fogColor: new THREE.Color('#E8B88C'), fogDensity: 0.0056, rayFactor: 1.0 },
  { hour: 19.05, az: 98, el: -5, warmth: 18, fogColor: new THREE.Color('#483D68'), fogDensity: 0.0086, rayFactor: 0.34 },
  { hour: 21.00, az: 132, el: -18, warmth: 0, fogColor: new THREE.Color('#162447'), fogDensity: 0.0084, rayFactor: 0.0 },
  { hour: 23.00, az: 158, el: -26, warmth: 0, fogColor: new THREE.Color('#101C38'), fogDensity: 0.0082, rayFactor: 0.0 },
  { hour: 24.00, az: 174, el: -30, warmth: 0, fogColor: new THREE.Color('#0E1A33'), fogDensity: 0.0084, rayFactor: 0.0 },
];

function wrap24(h) {
  return ((h % 24) + 24) % 24;
}

function wrap180(deg) {
  return ((deg + 540) % 360) - 180;
}

function lerpAngleDeg(a, b, t) {
  const diff = wrap180(b - a);
  return wrap180(a + diff * t);
}

function smoothT(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

export function formatTimeHHMM(hour) {
  const hNorm = wrap24(hour);
  const hh = Math.floor(hNorm);
  const mm = Math.floor((hNorm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function classifyTimeOfDay(hour, sunElevation) {
  if (sunElevation <= -9) return { id: 'night', label: 'Night' };
  if (sunElevation <= -2) {
    return hour < 12 ? { id: 'sunrise', label: 'Dawn' } : { id: 'dusk', label: 'Dusk' };
  }
  if (sunElevation <= 12) {
    return hour < 12 ? { id: 'sunrise', label: 'Sunrise' } : { id: 'sunset', label: 'Sunset' };
  }
  if (sunElevation >= 58) return { id: 'noon', label: 'Noon' };
  return hour < 12 ? { id: 'morning', label: 'Morning' } : { id: 'afternoon', label: 'Afternoon' };
}

export function createDayNightController(initial = {}) {
  let timeOfDay = wrap24(initial.timeOfDay ?? DAY_NIGHT_PRESETS.morning.hour);
  let targetTimeOfDay = timeOfDay;
  let transitioning = false;
  let autoCycle = Boolean(initial.autoCycle);
  let cycleSpeed = THREE.MathUtils.clamp(initial.cycleSpeed ?? 0.65, 0.05, 4.0); // hours per real second!
  let lightRaysEnabled = initial.lightRaysEnabled !== undefined ? Boolean(initial.lightRaysEnabled) : true;
  let fogEnabled = initial.fogEnabled !== undefined ? Boolean(initial.fogEnabled) : true;
  let manualSunOverride = false;
  let activePreset = 'morning';

  const fogColorOut = new THREE.Color('#BCE6FF');
  const sampled = {
    azimuth: -56,
    elevation: 34,
    warmthBoost: 0,
    fogColor: fogColorOut,
    fogDensity: 0.0024,
    rayFactor: 0.0,
  };
  const listeners = new Set();

  function sampleAtHour(hour) {
    const h = wrap24(hour);
    let a = KEYFRAMES[0];
    let b = KEYFRAMES[1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
        a = KEYFRAMES[i];
        b = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, b.hour - a.hour);
    const t = smoothT((h - a.hour) / span);
    sampled.azimuth = lerpAngleDeg(a.az, b.az, t);
    sampled.elevation = THREE.MathUtils.lerp(a.el, b.el, t);
    sampled.warmthBoost = THREE.MathUtils.lerp(a.warmth, b.warmth, t);
    fogColorOut.copy(a.fogColor).lerp(b.fogColor, t);
    sampled.fogDensity = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t);
    sampled.rayFactor = THREE.MathUtils.lerp(a.rayFactor, b.rayFactor, t);
    return sampled;
  }

  function getAtmosphereForElevation(sunAz, sunEl) {
    // Keep fog & light rays synchronized even when user manually drags the Sun or Moon!
    const lowSun = 1.0 - THREE.MathUtils.smoothstep(Math.abs(sunEl - 4.0), 3.0, 18.0);
    const night = 1.0 - THREE.MathUtils.smoothstep(sunEl, -10.0, 4.0);
    const isEast = sunAz < 0;
    const dayFog = new THREE.Color('#BCE6FF');
    const warmFog = new THREE.Color(isEast ? '#EAB88C' : '#E59B6D');
    const duskFog = new THREE.Color('#483D68');
    const nightFog = new THREE.Color('#101C38');

    fogColorOut.copy(dayFog).lerp(warmFog, lowSun * 0.85);
    const duskMix = Math.max(0, Math.min(1, 1.0 - Math.abs(sunEl + 3.0) / 8.0)) * (1.0 - smoothT((sunEl - 2) / 10));
    fogColorOut.lerp(duskFog, duskMix * 0.72);
    fogColorOut.lerp(nightFog, smoothT((-sunEl - 2) / 10));

    const fogDensity = fogEnabled
      ? THREE.MathUtils.lerp(0.0022, 0.0072, lowSun) * (1 - night) + 0.0082 * night
      : 0.0;
    const rayStrength = lightRaysEnabled
      ? Math.max(0, lowSun * (1.0 - smoothT((-sunEl - 2) / 6.0)))
      : 0.0;

    return { fogColor: fogColorOut, fogDensity, rayStrength };
  }

  function getState(overrideSun = null) {
    const cur = sampleAtHour(timeOfDay);
    const sunAz = overrideSun ? overrideSun.azimuth : cur.azimuth;
    const sunEl = overrideSun ? overrideSun.elevation : cur.elevation;
    const cls = classifyTimeOfDay(timeOfDay, sunEl);
    const atmo = manualSunOverride || overrideSun
      ? getAtmosphereForElevation(sunAz, sunEl)
      : {
          fogColor: cur.fogColor,
          fogDensity: fogEnabled ? cur.fogDensity : 0.0,
          rayStrength: lightRaysEnabled ? cur.rayFactor : 0.0,
        };

    return {
      timeOfDay: Number(timeOfDay.toFixed(2)),
      timeLabel: formatTimeHHMM(timeOfDay),
      periodId: cls.id,
      periodLabel: cls.label,
      preset: activePreset,
      autoCycle,
      cycleSpeed,
      lightRaysEnabled,
      fogEnabled,
      transitioning,
      manualSunOverride,
      azimuth: Number(cur.azimuth.toFixed(2)),
      elevation: Number(cur.elevation.toFixed(2)),
      warmthBoost: Number(cur.warmthBoost.toFixed(1)),
      fogColorHex: `#${atmo.fogColor.getHexString()}`,
      fogColor: atmo.fogColor,
      fogDensity: Number(atmo.fogDensity.toFixed(5)),
      rayStrength: Number(atmo.rayStrength.toFixed(3)),
    };
  }

  function emit() {
    const st = getState();
    listeners.forEach((fn) => fn(st));
    return st;
  }

  function setTimeOfDay(hour, { instant = true, cancelAuto = true } = {}) {
    const next = wrap24(hour);
    manualSunOverride = false;
    if (cancelAuto) autoCycle = false;
    if (instant) {
      timeOfDay = next;
      targetTimeOfDay = next;
      transitioning = false;
    } else {
      targetTimeOfDay = next;
      transitioning = true;
    }
    const cls = classifyTimeOfDay(next, sampleAtHour(next).elevation);
    activePreset = cls.id;
    return emit();
  }

  function applyPreset(presetId, { instant = false } = {}) {
    const def = DAY_NIGHT_PRESETS[presetId];
    if (!def) return getState();
    activePreset = def.id;
    autoCycle = false;
    manualSunOverride = false;
    if (instant) {
      timeOfDay = def.hour;
      targetTimeOfDay = def.hour;
      transitioning = false;
    } else {
      targetTimeOfDay = def.hour;
      transitioning = true;
    }
    return emit();
  }

  function notifyManualSun(azDeg, elDeg) {
    // Manual drag or azimuth/elevation edit overrides automatic cycling cleanly
    autoCycle = false;
    transitioning = false;
    manualSunOverride = true;
    // Estimate best matching clock hour from solar azimuth for UI slider sync
    const est = wrap24(12 + (azDeg / 15));
    timeOfDay = est;
    targetTimeOfDay = est;
    activePreset = classifyTimeOfDay(est, elDeg).id;
    return emit();
  }

  function setOptions(partial = {}) {
    if (Object.prototype.hasOwnProperty.call(partial, 'autoCycle')) {
      autoCycle = Boolean(partial.autoCycle);
      if (autoCycle) {
        manualSunOverride = false;
        transitioning = false;
      }
    }
    if (Number.isFinite(partial.cycleSpeed)) {
      cycleSpeed = THREE.MathUtils.clamp(partial.cycleSpeed, 0.05, 4.0);
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'lightRaysEnabled')) {
      lightRaysEnabled = Boolean(partial.lightRaysEnabled);
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'fogEnabled')) {
      fogEnabled = Boolean(partial.fogEnabled);
    }
    return emit();
  }

  function resetToPreset(presetSun = {}) {
    autoCycle = false;
    transitioning = false;
    manualSunOverride = false;
    activePreset = 'morning';
    timeOfDay = DAY_NIGHT_PRESETS.morning.hour;
    targetTimeOfDay = timeOfDay;
    if (Number.isFinite(presetSun.azimuth) && Math.abs(presetSun.azimuth - (-56)) > 2) {
      manualSunOverride = true;
    }
    return emit();
  }

  function update(dtSec) {
    const safeDt = Math.min(Math.max(dtSec, 0), 0.05);
    let changed = false;

    if (autoCycle) {
      timeOfDay = wrap24(timeOfDay + safeDt * cycleSpeed);
      targetTimeOfDay = timeOfDay;
      const cls = classifyTimeOfDay(timeOfDay, sampleAtHour(timeOfDay).elevation);
      activePreset = cls.id;
      changed = true;
    } else if (transitioning) {
      // Shortest circular distance around 24h clock for graceful preset transitions!
      let diff = ((targetTimeOfDay - timeOfDay + 36) % 24) - 12;
      if (Math.abs(diff) < 0.015) {
        timeOfDay = targetTimeOfDay;
        transitioning = false;
      } else {
        const k = 1 - Math.exp(-safeDt * 4.5);
        timeOfDay = wrap24(timeOfDay + diff * k);
      }
      changed = true;
    }

    return changed ? emit() : null;
  }

  return {
    getState,
    setTimeOfDay,
    applyPreset,
    notifyManualSun,
    setOptions,
    resetToPreset,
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
