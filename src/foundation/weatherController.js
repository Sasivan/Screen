// src/foundation/weatherController.js
// Reusable Phase 2D Dynamic Weather Controller.
// Supports Clear, Light Rain, Heavy Rain, Light Snow, Heavy Snow, Fog, and Windstorm.
// Integrates cleanly with WindController, LeafParticleSystem, DayNightController & SeasonController.
import * as THREE from 'three';

export const WEATHER_PRESETS = Object.freeze({
  clear: Object.freeze({
    id: 'clear',
    label: 'Clear',
    rain: 0.0,
    snow: 0.0,
    fogAdd: 0.0,
    windBoost: 0.0,
    leafBoost: 1.0,
    lightDim: 1.0,
    coolTint: 0.0,
    overcast: 0.0,
    fogColor: '#BCE6FF',
  }),
  rain: Object.freeze({
    id: 'rain',
    label: 'Rain',
    rain: 0.55,
    snow: 0.0,
    fogAdd: 0.0085,
    windBoost: 0.25,
    leafBoost: 1.25,
    lightDim: 0.78,
    coolTint: 0.32,
    overcast: 0.45,
    fogColor: '#8CA3BA',
  }),
  heavy_rain: Object.freeze({
    id: 'heavy_rain',
    label: 'Heavy Rain',
    rain: 1.0,
    snow: 0.0,
    fogAdd: 0.0155,
    windBoost: 0.65,
    leafBoost: 1.75,
    lightDim: 0.58,
    coolTint: 0.48,
    overcast: 0.78,
    fogColor: '#6C8096',
  }),
  snow: Object.freeze({
    id: 'snow',
    label: 'Snow',
    rain: 0.0,
    snow: 0.55,
    fogAdd: 0.0095,
    windBoost: 0.14,
    leafBoost: 0.25,
    lightDim: 0.88,
    coolTint: 0.42,
    overcast: 0.42,
    fogColor: '#CFDDF0',
  }),
  heavy_snow: Object.freeze({
    id: 'heavy_snow',
    label: 'Heavy Snow',
    rain: 0.0,
    snow: 1.0,
    fogAdd: 0.021,
    windBoost: 0.52,
    leafBoost: 0.12,
    lightDim: 0.72,
    coolTint: 0.58,
    overcast: 0.76,
    fogColor: '#C2D3E6',
  }),
  fog: Object.freeze({
    id: 'fog',
    label: 'Fog',
    rain: 0.0,
    snow: 0.0,
    fogAdd: 0.036,
    windBoost: -0.25,
    leafBoost: 0.65,
    lightDim: 0.82,
    coolTint: 0.22,
    overcast: 0.55,
    fogColor: '#C8D6E2',
  }),
  windstorm: Object.freeze({
    id: 'windstorm',
    label: 'Windstorm',
    rain: 0.18,
    snow: 0.0,
    fogAdd: 0.011,
    windBoost: 1.15,
    leafBoost: 2.35,
    lightDim: 0.68,
    coolTint: 0.34,
    overcast: 0.65,
    fogColor: '#8B9AA8',
  }),
});

// Markov-like smooth realistic weather transitions (avoids jarring Clear -> Windstorm jumps!)
const AUTO_TRANSITIONS = {
  spring: {
    clear: ['clear', 'fog', 'rain'],
    fog: ['clear', 'rain'],
    rain: ['clear', 'heavy_rain', 'fog'],
    heavy_rain: ['rain', 'windstorm'],
    windstorm: ['rain', 'clear'],
    snow: ['clear', 'rain'],
    heavy_snow: ['snow', 'rain'],
  },
  summer: {
    clear: ['clear', 'clear', 'fog', 'rain'],
    fog: ['clear', 'rain'],
    rain: ['clear', 'heavy_rain'],
    heavy_rain: ['rain', 'windstorm', 'clear'],
    windstorm: ['rain', 'clear'],
    snow: ['clear'],
    heavy_snow: ['clear'],
  },
  autumn: {
    clear: ['clear', 'fog', 'rain'],
    fog: ['clear', 'rain', 'windstorm'],
    rain: ['fog', 'heavy_rain', 'clear'],
    heavy_rain: ['windstorm', 'rain', 'fog'],
    windstorm: ['rain', 'clear'],
    snow: ['fog', 'clear'],
    heavy_snow: ['snow', 'fog'],
  },
  winter: {
    clear: ['clear', 'fog', 'snow'],
    fog: ['clear', 'snow'],
    snow: ['clear', 'heavy_snow', 'fog'],
    heavy_snow: ['snow', 'windstorm', 'fog'],
    windstorm: ['snow', 'clear'],
    rain: ['fog', 'snow'],
    heavy_rain: ['rain', 'snow'],
  },
};

export function createWeatherController(initialWeather = 'clear') {
  let targetId = WEATHER_PRESETS[initialWeather] ? initialWeather : 'clear';
  let intensity = 1.0;
  let particleDensity = 1.0;
  let transitionSpeed = 1.2;
  let autoWeather = false;
  let autoTimer = 0;
  let autoNextWait = 4.0; // trigger first transition promptly when Auto Weather / Revolution turns ON!
  let lastSeasonId = 'autumn';
  let snowAccumulation = 0; // builds slowly during snow/heavy_snow; melts during clear/rain!
  // Independent physical moisture states with realistic wetting vs slow drying inertia!
  let soilWetness = 0;
  let rockWetness = 0;
  let barkWetness = 0;
  let grassMoisture = 0;

  const init = WEATHER_PRESETS[targetId];
  const cur = {
    rain: init.rain,
    snow: init.snow,
    fogAdd: init.fogAdd,
    windBoost: init.windBoost,
    leafBoost: init.leafBoost,
    lightDim: init.lightDim,
    coolTint: init.coolTint,
    overcast: init.overcast,
  };
  const fogColor = new THREE.Color(init.fogColor);
  const tmpFog = new THREE.Color();
  const listeners = new Set();

  function getState() {
    const def = WEATHER_PRESETS[targetId];
    return {
      id: targetId,
      label: def.label,
      intensity,
      particleDensity,
      transitionSpeed,
      autoWeather,
      rain: Number((cur.rain * intensity).toFixed(3)),
      snow: Number((cur.snow * intensity).toFixed(3)),
      fogAdd: Number((cur.fogAdd * intensity).toFixed(5)),
      windBoost: Number((cur.windBoost * intensity).toFixed(3)),
      leafBoost: Number(cur.leafBoost.toFixed(3)),
      lightDim: Number(THREE.MathUtils.lerp(1.0, cur.lightDim, Math.min(1.25, intensity)).toFixed(3)),
      coolTint: Number(THREE.MathUtils.clamp(cur.coolTint * intensity, 0, 1).toFixed(3)),
      overcast: Number(THREE.MathUtils.clamp(cur.overcast * intensity, 0, 1).toFixed(3)),
      snowAccumulation: Number(snowAccumulation.toFixed(3)),
      soilWetness: Number(soilWetness.toFixed(3)),
      rockWetness: Number(rockWetness.toFixed(3)),
      barkWetness: Number(barkWetness.toFixed(3)),
      grassMoisture: Number(grassMoisture.toFixed(3)),
      fogColor,
      fogColorHex: `#${fogColor.getHexString()}`,
    };
  }

  function emit() {
    const st = getState();
    listeners.forEach((fn) => fn(st));
    return st;
  }

  function snapTo(def) {
    cur.rain = def.rain;
    cur.snow = def.snow;
    cur.fogAdd = def.fogAdd;
    cur.windBoost = def.windBoost;
    cur.leafBoost = def.leafBoost;
    cur.lightDim = def.lightDim;
    cur.coolTint = def.coolTint;
    cur.overcast = def.overcast;
    fogColor.set(def.fogColor);
    if (def.snow > 0.25) snowAccumulation = Math.max(snowAccumulation, def.snow * 0.85);
    else if (def.rain > 0.3) snowAccumulation = 0;
    else if (def.id === 'clear') snowAccumulation = 0;
    const wet = THREE.MathUtils.clamp(def.rain * intensity, 0, 1);
    const dew = def.id === 'fog' ? 0.24 : 0;
    soilWetness = Math.max(wet, dew * 0.6);
    rockWetness = Math.max(wet, dew * 0.75);
    barkWetness = Math.max(wet * 0.92, dew * 0.55);
    grassMoisture = Math.max(wet, dew * 1.1);
  }

  function setWeather(id, { instant = false } = {}) {
    if (!WEATHER_PRESETS[id]) return getState();
    targetId = id;
    if (instant) snapTo(WEATHER_PRESETS[id]);
    return emit();
  }

  function setOptions(partial = {}) {
    if (Number.isFinite(partial.intensity)) {
      intensity = THREE.MathUtils.clamp(partial.intensity, 0.1, 1.5);
    }
    if (Number.isFinite(partial.particleDensity)) {
      particleDensity = THREE.MathUtils.clamp(partial.particleDensity, 0.2, 1.5);
    }
    if (Number.isFinite(partial.transitionSpeed)) {
      transitionSpeed = THREE.MathUtils.clamp(partial.transitionSpeed, 0.3, 3.0);
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'autoWeather')) {
      autoWeather = Boolean(partial.autoWeather);
      autoTimer = 0;
      autoNextWait = 3.5; // user sees weather respond quickly after toggling ON!
    }
    return emit();
  }

  function update(dtSec, seasonId = 'autumn') {
    const safeDt = Math.min(Math.max(dtSec, 0), 0.05);
    let changed = false;

    if (autoWeather) {
      // Immediately bias weather smoothly toward the new season's signature pattern when season shifts!
      if (seasonId !== lastSeasonId) {
        lastSeasonId = seasonId;
        const sigMap = { winter: 'snow', spring: 'rain', summer: 'clear', autumn: 'fog' };
        targetId = sigMap[seasonId] || 'clear';
        autoTimer = 0;
        autoNextWait = 8.0 + Math.random() * 6.0;
        changed = true;
      } else {
        autoTimer += safeDt;
        if (autoTimer >= autoNextWait) {
          autoTimer = 0;
          autoNextWait = 7.5 + Math.random() * 6.5;
          const graph = AUTO_TRANSITIONS[seasonId] || AUTO_TRANSITIONS.autumn;
          const options = graph[targetId] || ['clear'];
          // Prefer actually changing away from current preset so auto weather feels alive
          const alts = options.filter((o) => o !== targetId);
          const pool = alts.length > 0 ? alts : options;
          targetId = pool[Math.floor(Math.random() * pool.length)];
          changed = true;
        }
      }
    } else {
      lastSeasonId = seasonId;
    }

    const def = WEATHER_PRESETS[targetId];
    // Silky-smooth damped crossfade between weather presets (no jarring cuts!)
    const k = 1 - Math.exp(-safeDt * 1.15 * transitionSpeed);
    const diff =
      Math.abs(def.rain - cur.rain) +
      Math.abs(def.snow - cur.snow) +
      Math.abs(def.fogAdd - cur.fogAdd) +
      Math.abs(def.windBoost - cur.windBoost);

    if (diff > 0.001) {
      cur.rain = THREE.MathUtils.lerp(cur.rain, def.rain, k);
      cur.snow = THREE.MathUtils.lerp(cur.snow, def.snow, k);
      cur.fogAdd = THREE.MathUtils.lerp(cur.fogAdd, def.fogAdd, k);
      cur.windBoost = THREE.MathUtils.lerp(cur.windBoost, def.windBoost, k);
      cur.leafBoost = THREE.MathUtils.lerp(cur.leafBoost, def.leafBoost, k);
      cur.lightDim = THREE.MathUtils.lerp(cur.lightDim, def.lightDim, k);
      cur.coolTint = THREE.MathUtils.lerp(cur.coolTint, def.coolTint, k);
      cur.overcast = THREE.MathUtils.lerp(cur.overcast, def.overcast, k);
      fogColor.lerp(tmpFog.set(def.fogColor), k);
      changed = true;
    }

    // Independent physical snowpack + moisture inertia (rain-on-snow melts fast; soil dries slowest!)
    const rainActive = THREE.MathUtils.clamp(cur.rain * intensity, 0, 1);
    const dewTarget = targetId === 'fog' ? 0.26 * intensity : 0.0;
    const snowTarget = cur.snow > 0.05
      ? Math.min(1.0, cur.snow * intensity)
      : (seasonId === 'winter' && rainActive < 0.25 ? 0.34 : 0.0);
    const accRate = cur.snow > 0.05 ? 0.08 : (rainActive > 0.2 ? 0.22 : 0.045);
    if (Math.abs(snowTarget - snowAccumulation) > 0.002) {
      snowAccumulation = THREE.MathUtils.lerp(snowAccumulation, snowTarget, Math.min(1, safeDt * accRate * transitionSpeed));
      changed = true;
    }

    const stepMoisture = (curVal, targetVal, wetRate, dryRate) => {
      const rate = targetVal > curVal ? wetRate : dryRate;
      return THREE.MathUtils.lerp(curVal, targetVal, Math.min(1, safeDt * rate * transitionSpeed));
    };
    const nextSoil = stepMoisture(soilWetness, Math.max(rainActive, dewTarget * 0.65), 0.28, 0.035);
    const nextRock = stepMoisture(rockWetness, Math.max(rainActive, dewTarget * 0.80), 0.42, 0.075);
    const nextBark = stepMoisture(barkWetness, Math.max(rainActive * 0.92, dewTarget * 0.55), 0.22, 0.048);
    const nextGrass = stepMoisture(grassMoisture, Math.max(rainActive, dewTarget * 1.15), 0.48, 0.095);
    if (
      Math.abs(nextSoil - soilWetness) > 0.001 ||
      Math.abs(nextRock - rockWetness) > 0.001 ||
      Math.abs(nextBark - barkWetness) > 0.001 ||
      Math.abs(nextGrass - grassMoisture) > 0.001
    ) {
      soilWetness = nextSoil;
      rockWetness = nextRock;
      barkWetness = nextBark;
      grassMoisture = nextGrass;
      changed = true;
    }

    return changed ? emit() : null;
  }

  return {
    getState,
    setWeather,
    setOptions,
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
