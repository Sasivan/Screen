// src/foundation/environmentMatrix.js
// Unified Environmental Interaction & Permutation Matrix (Pure JS — browser + Node CLI).
// Computes physically grounded, independent per-element responses across ALL permutations of:
//   4 Seasons  (spring, summer, autumn, winter)
//   7 Weathers (clear, rain, heavy_rain, snow, heavy_snow, fog, windstorm)
//   4 Times    (sunrise, noon, sunset, night)
//   = 112 distinct environmental scenarios!
//
// Also defines real calendar season durations (Mar–May 92d, Jun–Aug 92d, Sep–Nov 91d, Dec–Feb 90d)
// and realistic weather probability weights per season for continuous Revolution playback.

export const SEASON_IDS = Object.freeze(['spring', 'summer', 'autumn', 'winter']);
export const WEATHER_IDS = Object.freeze(['clear', 'rain', 'heavy_rain', 'snow', 'heavy_snow', 'fog', 'windstorm']);
export const TIME_PERIOD_IDS = Object.freeze(['sunrise', 'noon', 'sunset', 'night']);

/** Real northern-hemisphere meteorological season durations summing to 365 days */
export const SEASON_CALENDAR = Object.freeze({
  winter: Object.freeze({ months: [11, 0, 1], durationDays: 90, startDay: 334, midDay: 15,  label: 'Winter', signatureWeather: 'snow' }),
  spring: Object.freeze({ months: [2, 3, 4],  durationDays: 92, startDay: 59,  midDay: 105, label: 'Spring', signatureWeather: 'rain' }),
  summer: Object.freeze({ months: [5, 6, 7],  durationDays: 92, startDay: 151, midDay: 196, label: 'Summer', signatureWeather: 'clear' }),
  autumn: Object.freeze({ months: [8, 9, 10], durationDays: 91, startDay: 243, midDay: 288, label: 'Autumn', signatureWeather: 'fog' }),
});

export const SEASON_WEATHER_POOL = Object.freeze({
  spring: Object.freeze(['clear', 'rain', 'heavy_rain', 'fog', 'windstorm']),
  summer: Object.freeze(['clear', 'clear', 'rain', 'heavy_rain', 'fog', 'windstorm']),
  autumn: Object.freeze(['clear', 'fog', 'rain', 'heavy_rain', 'windstorm']),
  winter: Object.freeze(['clear', 'snow', 'heavy_snow', 'fog', 'windstorm']),
});

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Resolve exact scenario inputs into independent, non-overlapping physical parameters
 * for every single scene element (soil, rock, bark, canopy, grass, groundLeaves,
 * fallingLeaves, streams, moss, skyClouds).
 *
 * Accepts either continuous controller states OR discrete preset IDs for batch testing.
 */
export function evaluateEnvironmentMatrix({
  season = null,
  weather = null,
  nightFactor = 0,
  twilightFactor = 0,
  windStrength = 0,
} = {}) {
  const s = season || { id: 'autumn', spring: 0, summer: 0, autumn: 1, winter: 0, snowBase: 0, leafRateMul: 1 };
  const w = weather || { id: 'clear', rain: 0, snow: 0, fogAdd: 0, windBoost: 0, leafBoost: 1, overcast: 0, snowAccumulation: 0 };

  const sp = s.spring ?? (s.id === 'spring' ? 1 : 0);
  const su = s.summer ?? (s.id === 'summer' ? 1 : 0);
  const au = s.autumn ?? (s.id === 'autumn' ? 1 : 0);
  const wi = s.winter ?? (s.id === 'winter' ? 1 : 0);

  const rain = clamp01(w.rain ?? 0);
  const snow = clamp01(w.snow ?? 0);
  const fog = clamp01((w.fogAdd ?? 0) / 0.036);
  const storm = clamp01((w.windBoost ?? 0) / 1.15);
  const overcast = clamp01(w.overcast ?? 0);
  const night = clamp01(nightFactor);
  const twilight = clamp01(twilightFactor);
  const wind = Math.max(0, windStrength);

  // Rain-on-snow physically melts snowpack; Clear winter holds crisp frost base!
  const rainMelt = clamp01(rain * 1.4);
  const baseSnow = Math.max((s.snowBase ?? wi * 0.34) * (1 - rainMelt * 0.85), w.snowAccumulation ?? (snow * 0.88));
  const snowPack = clamp01(baseSnow);
  const snowMeltSlush = clamp01(rainMelt * Math.max(wi * 0.72, snowPack));

  // Independent wetness inertia (falls back gracefully when called statelessly in CLI test)
  const dew = fog * 0.28 + (night * 0.08 * (1 - wi));
  const soilWet = clamp01(w.soilWetness ?? Math.max(rain * 1.05, dew * 0.65, snowMeltSlush * 0.72));
  const rockWet = clamp01(w.rockWetness ?? Math.max(rain * 1.08, dew * 0.82, snowMeltSlush * 0.65));
  const barkWet = clamp01(w.barkWetness ?? Math.max(rain * 0.96, dew * 0.58, snowMeltSlush * 0.45));
  const grassWet = clamp01(w.grassMoisture ?? Math.max(rain * 1.12, dew * 1.15, snowMeltSlush * 0.55));

  // Surface film classification for quick UI/test inspection across all 112 permutations
  const frostBase = clamp01(wi * 0.68 * (1 - rainMelt * 0.82) + snow * 0.85 * (1 - rainMelt * 0.7));
  const surfaceFilm =
    (wi > 0.45 || snow > 0.35) && rainMelt < 0.35 && snowPack > 0.52 ? 'snow_capped'
      : snowMeltSlush > 0.28 ? 'slush'
        : rain > 0.28 ? 'rain_beaded'
          : (wi > 0.45 || snow > 0.22) && rainMelt < 0.45 ? 'frosted'
            : fog > 0.35 || dew > 0.18 ? 'dewy'
              : soilWet > 0.12 ? 'damp'
                : 'dry';

  // 1) Soil / Terrain (darkens slowest, stays muddy/damp longest, catches thick snowpack)
  const soil = {
    wetness: Number(soilWet.toFixed(3)),
    snowCover: Number(clamp01(snowPack * (snow > 0.7 ? 1.05 : (snow > 0.3 ? 0.92 : 0.72))).toFixed(3)),
    snowMeltSlush: Number(snowMeltSlush.toFixed(3)),
    frostRim: Number(frostBase.toFixed(3)),
    roughness: Number(lerp(0.93, 0.52, soilWet).toFixed(3)),
    mudTint: Number(clamp01(soilWet * (1 - snowPack * 0.7)).toFixed(3)),
    tintHex: wi > 0.5 ? '#C6CFD8' : (sp > 0.5 ? '#84A84E' : (su > 0.5 ? '#527E32' : '#FFFFFF')),
  };

  // 2) Rock / Cliffs / Boulders / Pavers / Pebbles (wets fastest, glossy specular in rain, crisp caps)
  const rock = {
    wetness: Number(rockWet.toFixed(3)),
    snowCover: Number(clamp01(snowPack * (w.id === 'clear' && wi > 0.5 ? 0.48 : 1.08)).toFixed(3)),
    roughness: Number(lerp(0.90, 0.44, rockWet).toFixed(3)),
    creviceDarken: Number(clamp01(0.18 + rockWet * 0.34).toFixed(3)),
    frostRim: Number(frostBase.toFixed(3)),
    icicleFactor: Number(clamp01(wi * 0.75 * (1 - rainMelt * 0.65) + snow * 0.72).toFixed(3)),
  };

  // 3) Bark / Trunk / Limbs / Hanging Roots (Autumn default untouched; moss in Spring/Summer, wet furrows in Rain, frost/ice & snow pillows in Winter/Snow!)
  const barkMoss = clamp01((sp * 0.85 + su * 0.62) * (0.68 + barkWet * 0.42));
  const barkIceGlaze = clamp01(Math.max(wi * 0.72, snow * 0.80) * (1 - rainMelt * 0.65) * Math.max(frostBase, snowPack));
  const bark = {
    wetness: Number(barkWet.toFixed(3)),
    wetSheen: Number(clamp01(barkWet * 0.92 + barkIceGlaze * 0.45).toFixed(3)),
    mossMix: Number(barkMoss.toFixed(3)),
    snowCover: Number(clamp01(snowPack * (w.id === 'clear' && wi > 0.5 ? 0.35 : 0.96)).toFixed(3)),
    frostRim: Number(frostBase.toFixed(3)),
    iceGlaze: Number(barkIceGlaze.toFixed(3)),
    roughness: Number(Math.max(0.38, lerp(0.90, 0.42, clamp01(Math.max(barkWet, barkIceGlaze * 0.5)))).toFixed(3)),
    windFlex: Number(clamp01(0.12 + wind * 0.25 + storm * 0.55).toFixed(3)),
  };

  // 4) Tree Canopy Foliage (gradual whole-winter shedding via winterShed, bare only briefly at Jan peak;
  //    snow clings to leaves & rain beads glossy droplets in ANY season!)
  const canopySnowAttach = clamp01(Math.max(snowPack * 0.96, snow * 0.92) * (1 - rainMelt * 0.85));
  const canopyRainDrops = clamp01(rain * 1.15 + fog * 0.22);
  const wShed = s.winterShed !== undefined ? clamp01(s.winterShed) : (wi * 0.72);
  const canopyRetain = clamp01(Math.min(1.0, sp * 0.92 + su * 1.0 + au * 0.94 + wi * 1.0) * (1.0 - wShed));
  const canopy = {
    density: Number(canopyRetain.toFixed(3)),
    leafRetention: Number(canopyRetain.toFixed(3)),
    winterShed: Number(wShed.toFixed(3)),
    blossomMix: Number(clamp01(sp * 0.42).toFixed(3)),
    wetness: Number(clamp01(rain * 1.02 + fog * 0.24).toFixed(3)),
    rainDroplets: Number(canopyRainDrops.toFixed(3)),
    snowCover: Number(canopySnowAttach.toFixed(3)),
    snowAttach: Number(canopySnowAttach.toFixed(3)),
    frostRim: Number(frostBase.toFixed(3)),
    swayAmp: Number(clamp01(wind * 0.85 + storm * 0.65 - rain * 0.10 - canopySnowAttach * 0.18).toFixed(3)),
  };

  // 5) Interactive Grass (retains ~62% sheltered tufts in winter; snow clings & rain beads in ANY season!)
  const grassSnowAttach = clamp01(Math.max(snowPack * 0.94, snow * 0.90) * (1 - rainMelt * 0.85));
  const grass = {
    retention: Number(clamp01(sp * 0.94 + su * 1.0 + au * 0.96 + wi * 0.62).toFixed(3)),
    moisture: Number(grassWet.toFixed(3)),
    rainDroplets: Number(clamp01(rain * 1.12 + fog * 0.36).toFixed(3)),
    wetSheen: Number(clamp01(grassWet * 0.88).toFixed(3)),
    snowCover: Number(grassSnowAttach.toFixed(3)),
    snowAttach: Number(grassSnowAttach.toFixed(3)),
    frostRim: Number(frostBase.toFixed(3)),
    droop: Number(clamp01(grassWet * 0.55 + grassSnowAttach * 0.62).toFixed(3)),
    swayMul: Number(lerp(1.0, 0.68, grassWet * 0.55 + grassSnowAttach * 0.55).toFixed(3)),
    colorTintHex: sp > 0.4 ? '#96C85A' : (su > 0.4 ? '#5E9836' : (wi > 0.4 ? '#C9D2DC' : '#FFFFFF')),
    turfTintHex: sp > 0.4 ? '#84A84E' : (su > 0.4 ? '#527E32' : (wi > 0.4 ? '#C6CFD8' : '#FFFFFF')),
  };

  // 6) Dynamic Ground Leaves (lifecycle decay, disappearance, rain pinning, wind scatter, snow burial!)
  //    Dry autumn leaves scatter briskly in wind; rain pins them flat & darkens/accelerates decay;
  //    snow buries them; spring switches to scattered pink blossoms; summer holds sparse green leaves!
  const targetCoverage = clamp01(
    au * (1.0 - snowPack * 0.86) +
    sp * 0.48 * (1.0 - snowPack * 0.8) +
    su * 0.14 +
    wi * 0.12 * (1.0 - snowPack * 0.75),
  );
  const pinnedByRain = clamp01(rain * 1.15 + snowPack * 0.9);
  const groundLeaves = {
    targetCoverage: Number(targetCoverage.toFixed(3)),
    // How quickly individual ground leaves age, shrink & disappear (higher in rain/storm/winter!)
    decayRate: Number((0.032 + rain * 0.085 + storm * 0.055 + wi * 0.045 + (su + sp) * 0.035).toFixed(4)),
    // Rate new leaves replenish from canopy/drifts (0 in deep winter unless storm shakes remnants)
    respawnRate: Number((au * (0.085 + storm * 0.16 + rain * 0.05) + sp * (0.04 + storm * 0.06) + su * 0.015 + wi * 0.008).toFixed(4)),
    wetness: Number(clamp01(rain * 1.15 + fog * 0.25).toFixed(3)),
    roughness: Number(lerp(0.76, 0.28, clamp01(rain * 1.15)).toFixed(3)),
    snowCover: Number(clamp01(snowPack * 0.96).toFixed(3)),
    // Dry wind scatters ground leaves along windDir; rain/snow pins them flat to the soil!
    windScatter: Number(clamp01(Math.max(wind, storm) * (1.0 - pinnedByRain * 0.88)).toFixed(3)),
    curlFlatten: Number(clamp01(pinnedByRain * 0.92).toFixed(3)),
    paletteMode: sp >= 0.45 ? 'blossom' : (su >= 0.45 ? 'green' : (wi >= 0.45 ? 'decay' : 'autumn')),
    tintHex: sp >= 0.45 ? '#FFB8D2' : (su >= 0.45 ? '#6EA346' : (wi >= 0.45 ? '#8C7A6B' : '#FFFFFF')),
  };

  // 7) Falling Airborne Leaves (linked to season, wind, rain drag, snow override)
  const fallingLeaves = {
    activeRatio: Number(clamp01((s.leafRateMul ?? au) * (w.leafBoost ?? 1) * (1 - snow * 0.85)).toFixed(3)),
    gravityDrag: Number(lerp(1.0, 1.48, rain).toFixed(3)), // soaked leaves fall faster/heavier!
    windDrift: Number(clamp01(0.35 + wind * 0.65 + storm * 0.85).toFixed(3)),
    paletteMode: sp >= 0.45 ? 'blossom' : (su >= 0.45 ? 'green' : 'autumn'),
  };

  // 8) Streams & Waterfalls (freeze into crystalline glacial ice in Winter AND during Snow/Heavy Snow in ANY season!)
  const snowFreeze = snow > 0.05 ? clamp01(snow * 1.18) : 0.0;
  const freeze = Number(clamp01(Math.max(wi * 0.86, snowFreeze) * (1 - rainMelt * 0.62)).toFixed(3));
  const iceThickness = Number(clamp01(freeze * 1.05).toFixed(3));
  const iceCracks = Number(clamp01((freeze - 0.25) / 0.55).toFixed(3));
  const snowOnIce = Number(clamp01(freeze * Math.max(snowPack, snow * 0.9) * 0.95).toFixed(3));
  const surge = Number(clamp01(rain * 0.95 + storm * 0.32).toFixed(3));
  const streams = {
    freeze,
    iceThickness,
    iceCracks,
    snowOnIce,
    surge,
    flowSpeedMul: Number(Math.max(0.02, lerp(1.0, 2.15, surge) * lerp(1.0, 0.02, freeze)).toFixed(3)),
    turbidity: Number(clamp01(rain * 0.62 + storm * 0.18).toFixed(3)),
    foamBoost: Number(clamp01(rain * 0.72 + storm * 0.55).toFixed(3)),
    mistOpacityMul: Number(Math.min(1.8, Math.max(0.08, lerp(1.0, 1.65, Math.max(fog, rain * 0.8)) * lerp(1.0, 0.14, freeze))).toFixed(3)),
  };

  // 9) Moss & Ferns (ready in code for when re-enabled: thrive in damp fog/rain/spring!)
  const moss = {
    lushness: Number(clamp01(sp * 0.85 + su * 0.90 + rain * 0.35 + fog * 0.30 - wi * 0.65).toFixed(3)),
    wetness: Number(clamp01(rain * 1.1 + fog * 0.45).toFixed(3)),
    snowCover: Number(clamp01(snowPack * 0.92).toFixed(3)),
  };

  // 10) Sky & Clouds (overcast storm dimming, fog haze, lunar night)
  const skyClouds = {
    overcast,
    fogDensityAdd: Number((w.fogAdd ?? 0).toFixed(5)),
    lightDimMul: Number((w.lightDim ?? 1.0).toFixed(3)),
    rayVisibility: Number(clamp01((1 - overcast * 0.88) * (1 - fog * 0.75) * (1 - night * 0.92) * (0.65 + twilight * 0.35)).toFixed(3)),
    starVisibility: Number(clamp01(night * (1 - overcast * 0.92) * (1 - fog * 0.85)).toFixed(3)),
  };

  // 11) Night x Season x Weather Lunar Reflection Rules (hue-preserving moonlight,
  //     distinct pink petals vs icy blue-white snow, crisp wet specular glints in rain!)
  const nightAlbedo = sp >= 0.45
    ? { r: 0.30, g: 0.42, b: 0.34, mood: 'spring_jade_rose' }
    : (su >= 0.45
        ? { r: 0.24, g: 0.44, b: 0.32, mood: 'summer_emerald' }
        : (wi >= 0.45
            ? { r: 0.30, g: 0.26, b: 0.28, mood: 'winter_umber' }
            : { r: 0.38, g: 0.22, b: 0.22, mood: 'autumn_crimson' }));
  const nightReflection = {
    active: night > 0.35,
    huePreserve: true,
    mood: nightAlbedo.mood,
    lunarAlbedoMul: { r: nightAlbedo.r, g: nightAlbedo.g, b: nightAlbedo.b },
    pinkPetalPreserve: Number((sp >= 0.25 && wi < 0.005 ? 1.0 : 0.0).toFixed(2)),
    snowIceColor: '#8099C7', // distinct icy silver-blue strictly for actual snow caps
    wetLunarSpecular: Number(clamp01(night * rain * 1.15).toFixed(3)),
    frostLunarGlint: Number(clamp01(night * frostBase * 0.85).toFixed(3)),
    rimStrength: Number(clamp01(night * (1 - overcast * 0.75) * (1 - fog * 0.60)).toFixed(3)),
  };

  return {
    ids: {
      season: s.id || 'autumn',
      weather: w.id || 'clear',
      timePeriod: night > 0.5 ? 'night' : (twilight > 0.35 ? 'twilight' : 'day'),
    },
    surfaceFilm,
    snowPack: Number(snowPack.toFixed(3)),
    snowMeltSlush: Number(snowMeltSlush.toFixed(3)),
    rainMelt: Number(rainMelt.toFixed(3)),
    soil,
    rock,
    bark,
    canopy,
    grass,
    groundLeaves,
    fallingLeaves,
    streams,
    moss,
    skyClouds,
    nightReflection,
  };
}

/** Generate all 4 × 7 × 4 = 112 discrete permutations for audit & regression testing */
export function generateAllPermutations() {
  const weatherDefs = {
    clear:      { id: 'clear',      rain: 0.00, snow: 0.00, fogAdd: 0.0000, windBoost:  0.00, leafBoost: 1.00, overcast: 0.00, lightDim: 1.00, snowAccumulation: 0.00 },
    rain:       { id: 'rain',       rain: 0.55, snow: 0.00, fogAdd: 0.0085, windBoost:  0.25, leafBoost: 1.25, overcast: 0.45, lightDim: 0.78, snowAccumulation: 0.00 },
    heavy_rain: { id: 'heavy_rain', rain: 1.00, snow: 0.00, fogAdd: 0.0155, windBoost:  0.65, leafBoost: 1.75, overcast: 0.78, lightDim: 0.58, snowAccumulation: 0.00 },
    snow:       { id: 'snow',       rain: 0.00, snow: 0.55, fogAdd: 0.0095, windBoost:  0.14, leafBoost: 0.25, overcast: 0.42, lightDim: 0.88, snowAccumulation: 0.55 },
    heavy_snow: { id: 'heavy_snow', rain: 0.00, snow: 1.00, fogAdd: 0.0210, windBoost:  0.52, leafBoost: 0.12, overcast: 0.76, lightDim: 0.72, snowAccumulation: 0.96 },
    fog:        { id: 'fog',        rain: 0.00, snow: 0.00, fogAdd: 0.0360, windBoost: -0.25, leafBoost: 0.65, overcast: 0.55, lightDim: 0.82, snowAccumulation: 0.00 },
    windstorm:  { id: 'windstorm',  rain: 0.18, snow: 0.00, fogAdd: 0.0110, windBoost:  1.15, leafBoost: 2.35, overcast: 0.65, lightDim: 0.68, snowAccumulation: 0.00 },
  };
  const timeDefs = {
    sunrise: { nightFactor: 0.15, twilightFactor: 0.85, windStrength: 0.25 },
    noon:    { nightFactor: 0.00, twilightFactor: 0.00, windStrength: 0.50 },
    sunset:  { nightFactor: 0.20, twilightFactor: 0.90, windStrength: 0.45 },
    night:   { nightFactor: 1.00, twilightFactor: 0.00, windStrength: 0.20 },
  };
  const seasonDefs = {
    spring: { id: 'spring', spring: 1, summer: 0, autumn: 0, winter: 0, snowBase: 0.00, leafRateMul: 0.18 },
    summer: { id: 'summer', spring: 0, summer: 1, autumn: 0, winter: 0, snowBase: 0.00, leafRateMul: 0.12 },
    autumn: { id: 'autumn', spring: 0, summer: 0, autumn: 1, winter: 0, snowBase: 0.00, leafRateMul: 1.00 },
    winter: { id: 'winter', spring: 0, summer: 0, autumn: 0, winter: 1, snowBase: 0.34, leafRateMul: 0.00 },
  };

  const out = [];
  for (const sId of SEASON_IDS) {
    for (const wId of WEATHER_IDS) {
      for (const tId of TIME_PERIOD_IDS) {
        const res = evaluateEnvironmentMatrix({
          season: seasonDefs[sId],
          weather: weatherDefs[wId],
          ...timeDefs[tId],
        });
        out.push({ key: `${sId}__${wId}__${tId}`, season: sId, weather: wId, time: tId, state: res });
      }
    }
  }
  return out;
}
