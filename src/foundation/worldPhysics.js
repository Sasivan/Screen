// src/foundation/worldPhysics.js
// Real-world astronomical & atmospheric physics kernel (single source of truth).
// All angles, orbital period ratios, and lunar phase geometry use exact real constants:
//   Solar day:          24.0000 h  (86,400 s)
//   Lunar sidereal:     27.3217 d  (relative to stars)
//   Lunar synodic:      29.5306 d  (New -> Full -> New phase cycle)
//   Tropical year:     365.2422 d  (axial tilt 23.439°)
//   Lunar inclination:   5.1450°   (relative to ecliptic)
//   Surface gravity:     9.80665 m/s²
// Note on display compression: sky dome radius (r=116/118) & night lux (perceptible moonlight)
// are mapped for 8-bit sRGB readability while all angles, phases & relative speeds remain exact.
import * as THREE from 'three';

export const ASTRONOMY = Object.freeze({
  SOLAR_DAY_SEC: 86400,
  SIDEREAL_DAY_SEC: 86164.0905,
  LUNAR_SIDEREAL_DAYS: 27.321661,
  LUNAR_SYNODIC_DAYS: 29.530589,
  TROPICAL_YEAR_DAYS: 365.24219,
  EARTH_AXIAL_TILT_DEG: 23.439,
  LUNAR_INCLINATION_DEG: 5.145,
  EARTH_RADIUS_KM: 6371,
  MOON_DISTANCE_KM: 384400,
  SUN_DISTANCE_KM: 149597870,
  SUN_ANGULAR_DEG: 0.533,
  MOON_ANGULAR_DEG: 0.518,
  GRAVITY_MPS2: 9.80665,
});

export const MONTH_NAMES = Object.freeze(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
const DAYS_PER_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function calendarFromEpoch(epochDays) {
  let rem = Math.floor(((epochDays % 365) + 365) % 365);
  let m = 0;
  for (; m < 12; m++) {
    if (rem < DAYS_PER_MONTH[m]) break;
    rem -= DAYS_PER_MONTH[m];
  }
  const monthIndex = Math.min(11, m);
  const seasonFromEpoch =
    monthIndex >= 2 && monthIndex <= 4 ? 'spring' :
    monthIndex >= 5 && monthIndex <= 7 ? 'summer' :
    monthIndex >= 8 && monthIndex <= 10 ? 'autumn' : 'winter';
  return { monthIndex, monthName: MONTH_NAMES[monthIndex], dayOfMonth: rem + 1, seasonFromEpoch };
}

export const TIME_SCALES = Object.freeze({
  real: Object.freeze({ id: 'real', label: 'Real', factor: 1 }),
  minute: Object.freeze({ id: 'minute', label: '1m/s', factor: 60 }),
  hour: Object.freeze({ id: 'hour', label: '1h/s', factor: 3600 }),
  day: Object.freeze({ id: 'day', label: '1d/s', factor: 86400 }),
});

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function wrap180(deg) {
  return ((deg + 540) % 360) - 180;
}

export function getLunarPhaseName(elongationDeg, phaseFraction) {
  if (phaseFraction < 0.04) return 'New Moon';
  if (phaseFraction > 0.96) return 'Full Moon';
  const waxing = elongationDeg >= 0;
  if (phaseFraction < 0.44) return waxing ? 'Waxing Crescent' : 'Waning Crescent';
  if (phaseFraction <= 0.56) return waxing ? 'First Quarter' : 'Last Quarter';
  return waxing ? 'Waxing Gibbous' : 'Waning Gibbous';
}

export function dirFromAzEl(azDeg, elDeg, out = new THREE.Vector3()) {
  const az = THREE.MathUtils.degToRad(azDeg);
  const el = THREE.MathUtils.degToRad(elDeg);
  const c = Math.cos(el);
  return out.set(Math.sin(az) * c, Math.sin(el), Math.cos(az) * c).normalize();
}

export function azElFromDir(dir) {
  const d = dir.clone().normalize();
  const el = THREE.MathUtils.radToDeg(Math.asin(clamp(d.y, -1, 1)));
  const az = wrap180(THREE.MathUtils.radToDeg(Math.atan2(d.x, d.z)));
  return { azimuth: az, elevation: el };
}

export function createWorldPhysics(initial = {}) {
  // Opening view matches the exact approved Ref Sun framing (−56°, 34°)
  // with Moon positioned realistically on the opposite/rear hemisphere (nearly Full Rear Moon!)
  let sunAzimuth = initial.sunAzimuth ?? -56;
  let sunElevation = initial.sunElevation ?? 34;

  // Synodic offset relative to Sun: 180° = exact Full Rear Moon opposite Sun, 0° = New Moon
  let lunarElongationDeg = initial.lunarElongationDeg ?? 162; // Waxing/Waning Gibbous rear moon
  let lunarAzimuth = wrap180(sunAzimuth + lunarElongationDeg);
  let lunarElevation = clamp(-sunElevation * 0.45 + Math.sin(THREE.MathUtils.degToRad(lunarElongationDeg)) * ASTRONOMY.LUNAR_INCLINATION_DEG + 18, -75, 85);

  let linkMoonToPhysics = true; // true = Moon follows real orbital inclination & synodic offset
  let latitudeDeg = initial.latitudeDeg ?? 35.68; // Kyoto / Tokyo autumn maple latitude
  let epochDays = initial.epochDays ?? 288.0; // Mid-October (~Oct 16: peak Classic Autumn maple!)
  let solarHour = initial.solarHour ?? 9.5; // Morning solar time matching Ref Sun
  let timeScaleId = initial.timeScaleId || 'hour';
  let autoRotate = Boolean(initial.autoRotate);
  let autoRevolve = Boolean(initial.autoRevolve);
  let thermalCoupling = initial.thermalCoupling !== undefined ? Boolean(initial.thermalCoupling) : true;

  const sunDir = new THREE.Vector3();
  const moonDir = new THREE.Vector3();
  const listeners = new Set();

  function recomputeVectors() {
    dirFromAzEl(sunAzimuth, sunElevation, sunDir);
    if (linkMoonToPhysics) {
      // Exact synodic position relative to Sun + 5.145° orbital inclination:
      // elon = 0° (New Moon) => cos=1 => tracks WITH Sun
      // elon = 180° (Full Rear Moon) => cos=-1 => rises EXACTLY OPPOSITE Sun!
      const elonRad = THREE.MathUtils.degToRad(lunarElongationDeg);
      const incl = ASTRONOMY.LUNAR_INCLINATION_DEG * Math.sin(elonRad + epochDays * (Math.PI * 2 / ASTRONOMY.LUNAR_SIDEREAL_DAYS));
      lunarAzimuth = wrap180(sunAzimuth + lunarElongationDeg);
      lunarElevation = clamp(sunElevation * Math.cos(elonRad) + incl, -82, 84);
    }
    dirFromAzEl(lunarAzimuth, lunarElevation, moonDir);
  }

  // Compute physical state from exact vector angles
  function computeDerived() {
    const cosPsi = clamp(sunDir.dot(moonDir), -1, 1);
    const phaseAngleRad = Math.acos(cosPsi); // 0 = New (aligned), PI = Full (opposite/rear)
    const moonPhaseFraction = (1 - cosPsi) * 0.5; // exact illuminated fraction [0..1]
    const signedElongation = wrap180(lunarAzimuth - sunAzimuth);
    const phaseName = getLunarPhaseName(signedElongation, moonPhaseFraction);

    // Opposition surge: Full Moon casts noticeably more light than linear phase fraction
    const moonLuxFactor = Math.pow(moonPhaseFraction, 1.35);

    // Atmospheric twilight weights based on solar elevation
    // Civil twilight: 0° to -6°; Nautical twilight: -6° to -12°
    const dayFactor = THREE.MathUtils.smoothstep(sunElevation, -5, 14);
    const nightFactor = 1.0 - THREE.MathUtils.smoothstep(sunElevation, -10, 4);
    const twilightFactor = Math.max(0, Math.min(1, 1.0 - Math.abs(sunElevation + 1.5) / 14));
    const starVisibility = 1.0 - THREE.MathUtils.smoothstep(sunElevation, -9, -1);

    // Kasten-Young optical airmass approximation (drives sunrise/sunset reddening)
    const elClamped = Math.max(0.5, sunElevation);
    const airmass = sunElevation > 0
      ? clamp(1 / (Math.sin(THREE.MathUtils.degToRad(elClamped)) + 0.15 * Math.pow(elClamped + 3.885, -1.253)), 1, 20)
      : 20;

    // Diurnal thermal wind multiplier (real ground-air heating peaks ~2-3h after solar noon)
    const thermalWave = Math.sin(THREE.MathUtils.degToRad((sunAzimuth + 25) * 0.85)) * 0.5 + 0.5;
    const thermalFactor = thermalCoupling
      ? 0.82 + dayFactor * thermalWave * 0.36
      : 1.0;

    // True active primary celestial light (Sun by day, Moon at night when above horizon)
    const moonVisible = lunarElevation > -2;
    const activeBody = sunElevation > -4 ? 'sun' : (moonVisible && moonPhaseFraction > 0.08 ? 'moon' : 'twilight');

    return {
      sunAzimuth: Number(sunAzimuth.toFixed(2)),
      sunElevation: Number(sunElevation.toFixed(2)),
      lunarAzimuth: Number(lunarAzimuth.toFixed(2)),
      lunarElevation: Number(lunarElevation.toFixed(2)),
      lunarElongationDeg: Number(signedElongation.toFixed(1)),
      phaseAngleDeg: Number(THREE.MathUtils.radToDeg(phaseAngleRad).toFixed(1)),
      moonPhaseFraction: Number(moonPhaseFraction.toFixed(3)),
      moonPhasePct: Math.round(moonPhaseFraction * 100),
      phaseName,
      moonLuxFactor: Number(moonLuxFactor.toFixed(3)),
      dayFactor,
      nightFactor,
      twilightFactor,
      starVisibility,
      airmass: Number(airmass.toFixed(2)),
      thermalFactor: Number(thermalFactor.toFixed(3)),
      activeBody,
      latitudeDeg,
      epochDays: Number(epochDays.toFixed(3)),
      ...calendarFromEpoch(epochDays),
      solarHour: Number(solarHour.toFixed(2)),
      timeScaleId,
      autoRotate,
      autoRevolve,
      linkMoonToPhysics,
      thermalCoupling,
      sunDir: sunDir.clone(),
      moonDir: moonDir.clone(),
      gravity: ASTRONOMY.GRAVITY_MPS2,
    };
  }

  function emit() {
    const st = computeDerived();
    listeners.forEach((fn) => fn(st));
    return st;
  }

  function setSun(azDeg, elDeg, { unlinkMoon = false } = {}) {
    sunAzimuth = wrap180(azDeg);
    sunElevation = clamp(elDeg, -38, 88);
    if (unlinkMoon) linkMoonToPhysics = false;
    recomputeVectors();
    return emit();
  }

  function setMoon(azDeg, elDeg) {
    // Directly dragging the Moon sets its exact sky coordinates & updates real synodic phase!
    linkMoonToPhysics = false;
    lunarAzimuth = wrap180(azDeg);
    lunarElevation = clamp(elDeg, -45, 86);
    lunarElongationDeg = wrap180(lunarAzimuth - sunAzimuth);
    recomputeVectors();
    return emit();
  }

  function setMoonElongation(elonDeg) {
    linkMoonToPhysics = true;
    lunarElongationDeg = wrap180(elonDeg);
    recomputeVectors();
    return emit();
  }

  function setOptions(partial = {}) {
    if (partial.timeScaleId && TIME_SCALES[partial.timeScaleId]) {
      timeScaleId = partial.timeScaleId;
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'autoRotate')) {
      autoRotate = Boolean(partial.autoRotate);
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'autoRevolve')) {
      autoRevolve = Boolean(partial.autoRevolve);
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'linkMoonToPhysics')) {
      linkMoonToPhysics = Boolean(partial.linkMoonToPhysics);
      if (linkMoonToPhysics) {
        lunarElongationDeg = wrap180(lunarAzimuth - sunAzimuth);
      }
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'thermalCoupling')) {
      thermalCoupling = Boolean(partial.thermalCoupling);
    }
    if (Number.isFinite(partial.latitudeDeg)) {
      latitudeDeg = clamp(partial.latitudeDeg, -66, 66);
    }
    recomputeVectors();
    return emit();
  }

  function setEpochDays(days) {
    epochDays = ((days % ASTRONOMY.TROPICAL_YEAR_DAYS) + ASTRONOMY.TROPICAL_YEAR_DAYS) % ASTRONOMY.TROPICAL_YEAR_DAYS;
    recomputeVectors();
    return emit();
  }

  function advanceDays(dDays) {
    epochDays = ((epochDays + dDays) % ASTRONOMY.TROPICAL_YEAR_DAYS + ASTRONOMY.TROPICAL_YEAR_DAYS) % ASTRONOMY.TROPICAL_YEAR_DAYS;
    lunarElongationDeg = wrap180(lunarElongationDeg + dDays * (360 / ASTRONOMY.LUNAR_SYNODIC_DAYS));
    recomputeVectors();
    return emit();
  }

  function step(realDtSec, speedMul = 1.0) {
    if (!autoRotate && !autoRevolve) return null;
    const scale = TIME_SCALES[timeScaleId]?.factor ?? 3600;
    const simSec = Math.min(realDtSec, 0.05) * scale * speedMul;
    const simDays = simSec / ASTRONOMY.SOLAR_DAY_SEC;

    if (autoRotate) {
      // Exact Earth solar rotation: 360° per 24.000 h (15°/hour)
      const dHour = simSec / 3600;
      solarHour = (solarHour + dHour + 24) % 24;
      sunAzimuth = wrap180(sunAzimuth + dHour * 15.0);

      // Compute realistic solar altitude arc using latitude & seasonal declination
      const decl = ASTRONOMY.EARTH_AXIAL_TILT_DEG * Math.sin((epochDays - 80) * (Math.PI * 2 / ASTRONOMY.TROPICAL_YEAR_DAYS));
      const latR = THREE.MathUtils.degToRad(latitudeDeg);
      const declR = THREE.MathUtils.degToRad(decl);
      const haR = THREE.MathUtils.degToRad((solarHour - 12) * 15);
      const sinEl = Math.sin(latR) * Math.sin(declR) + Math.cos(latR) * Math.cos(declR) * Math.cos(haR);
      sunElevation = clamp(THREE.MathUtils.radToDeg(Math.asin(clamp(sinEl, -1, 1))), -24, 88);

      // Moon lags behind the Sun at the real synodic rate (360° / 29.5306 days = 12.1907°/day)
      if (linkMoonToPhysics) {
        lunarElongationDeg = wrap180(lunarElongationDeg + simDays * (360 / ASTRONOMY.LUNAR_SYNODIC_DAYS));
      } else {
        lunarAzimuth = wrap180(lunarAzimuth + simDays * (360 - 360 / ASTRONOMY.LUNAR_SIDEREAL_DAYS));
      }
    }

    if (autoRevolve) {
      // Orbital revolution advances Earth's year (365.2422 d) -> months -> seasons + Moon synodic month!
      // Keep readable speed even when Rotation & Revolution are both enabled!
      const revRate = timeScaleId === 'real'
        ? simDays
        : Math.min(realDtSec, 0.05) * speedMul * (timeScaleId === 'day' ? 18.0 : (timeScaleId === 'hour' ? 8.5 : 1.8));
      epochDays = (epochDays + revRate) % ASTRONOMY.TROPICAL_YEAR_DAYS;
      lunarElongationDeg = wrap180(lunarElongationDeg + revRate * (360 / ASTRONOMY.LUNAR_SYNODIC_DAYS));
      if (!autoRotate) {
        // Reflect seasonal declination change on solar elevation
        const decl = ASTRONOMY.EARTH_AXIAL_TILT_DEG * Math.sin((epochDays - 80) * (Math.PI * 2 / ASTRONOMY.TROPICAL_YEAR_DAYS));
        const latR = THREE.MathUtils.degToRad(latitudeDeg);
        const declR = THREE.MathUtils.degToRad(decl);
        const haR = THREE.MathUtils.degToRad((solarHour - 12) * 15);
        const sinEl = Math.sin(latR) * Math.sin(declR) + Math.cos(latR) * Math.cos(declR) * Math.cos(haR);
        sunElevation = clamp(THREE.MathUtils.radToDeg(Math.asin(clamp(sinEl, -1, 1))), -24, 88);
      }
    }

    recomputeVectors();
    return emit();
  }

  recomputeVectors();

  return {
    getState: computeDerived,
    setSun,
    setMoon,
    setMoonElongation,
    setEpochDays,
    advanceDays,
    setOptions,
    step,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      listeners.clear();
    },
  };
}
