// scripts/verify_environment_matrix.mjs
// Exhaustive Node verification script testing ALL 4 × 7 × 4 = 112 environmental permutations
// (Seasons × Weathers × Times of Day) + real physical invariants across every scene element.
import { generateAllPermutations, SEASON_CALENDAR } from '../src/foundation/environmentMatrix.js';

const perms = generateAllPermutations();
const failures = [];
const check = (cond, msg) => { if (!cond) failures.push(msg); };

// 1) Verify calendar sums to exact 365 meteorological days
const totalDays = Object.values(SEASON_CALENDAR).reduce((s, d) => s + d.durationDays, 0);
check(totalDays === 365, `Season calendar must sum to 365 days, got ${totalDays}`);

// 2) Verify permutation count >= 112 and zero NaN / out-of-range values across ALL elements
check(perms.length === 112, `Expected 112 permutations, got ${perms.length}`);
const byKey = new Map(perms.map((p) => [p.key, p.state]));

function assertBounds(obj, path) {
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'number') {
      check(Number.isFinite(v), `${path}.${k} is not finite: ${v}`);
    } else if (v && typeof v === 'object') {
      assertBounds(v, `${path}.${k}`);
    }
  }
}
for (const p of perms) {
  assertBounds(p.state, p.key);
  check(p.state.soil.roughness >= 0.4 && p.state.soil.roughness <= 1.0, `${p.key} soil.roughness out of range`);
  check(p.state.rock.roughness >= 0.35 && p.state.rock.roughness <= 1.0, `${p.key} rock.roughness out of range`);
  check(p.state.groundLeaves.decayRate > 0, `${p.key} groundLeaves.decayRate must be > 0`);
  check(p.state.streams.flowSpeedMul > 0, `${p.key} streams.flowSpeedMul must be > 0`);
}

// 3) Key physical cross-feature invariants
const autClearNoon = byKey.get('autumn__clear__noon');
const autRainNoon  = byKey.get('autumn__heavy_rain__noon');
const autStormNoon = byKey.get('autumn__windstorm__noon');
const winClearNoon = byKey.get('winter__clear__noon');
const winRainNoon  = byKey.get('winter__rain__noon');
const winSnowNoon  = byKey.get('winter__heavy_snow__noon');
const sprFogRise   = byKey.get('spring__fog__sunrise');
const sprClearNoon = byKey.get('spring__clear__noon');
const sumClearNoon = byKey.get('summer__clear__noon');
const autClearNight= byKey.get('autumn__clear__night');
const autStormNight= byKey.get('autumn__windstorm__night');

check(autRainNoon.soil.wetness > autClearNoon.soil.wetness + 0.8, 'Heavy rain must saturate soil');
check(autRainNoon.rock.roughness < autClearNoon.rock.roughness - 0.3, 'Heavy rain must make rock glossy');
check(autRainNoon.groundLeaves.wetness > 0.9, 'Heavy rain must soak ground leaves');
check(autRainNoon.groundLeaves.windScatter < autStormNoon.groundLeaves.windScatter, 'Rain must pin ground leaves vs windstorm scatter');
check(autRainNoon.groundLeaves.decayRate > autClearNoon.groundLeaves.decayRate * 2, 'Rain must accelerate ground leaf decay');
check(autRainNoon.streams.flowSpeedMul > autClearNoon.streams.flowSpeedMul * 1.5, 'Heavy rain must surge streams & waterfalls');
check(autRainNoon.streams.turbidity > 0.5, 'Heavy rain must add runoff turbidity');

check(winClearNoon.canopy.density >= 0.22 && winClearNoon.canopy.density <= 0.34, 'Manual winter preset must retain sheltered bronze-russet leaves (~28%) before brief Jan bare peak');
check(winClearNoon.grass.retention >= 0.55 && winClearNoon.grass.retention <= 0.70, 'Winter grass must retain sheltered snow-tipped tufts (~62%)');
check(winClearNoon.rock.snowCover < winSnowNoon.rock.snowCover, 'Clear winter rock frost must be thinner than Heavy Snow');
check(winRainNoon.snowPack < winClearNoon.snowPack, 'Winter rain-on-snow must thaw snowpack');
check(winRainNoon.snowMeltSlush > 0.3, 'Winter rain-on-snow must produce slush');
check(winSnowNoon.streams.freeze > 0.85, 'Winter heavy snow must freeze streams into ice');
check(winSnowNoon.streams.snowOnIce > 0.7, 'Winter heavy snow must dust snow onto frozen ice');
check(winSnowNoon.streams.flowSpeedMul < autClearNoon.streams.flowSpeedMul * 0.2, 'Frozen streams must slow sharply');
check(winSnowNoon.groundLeaves.targetCoverage < autClearNoon.groundLeaves.targetCoverage * 0.15, 'Winter snow must bury ground leaves');

// Cross-season Snowfall & Rain rules: Snow attaches to leaves/grass AND freezes water in ANY season!
for (const sId of ['spring', 'summer', 'autumn']) {
  const sHeavySnow = byKey.get(`${sId}__heavy_snow__noon`);
  const sRain = byKey.get(`${sId}__heavy_rain__noon`);
  check(sHeavySnow.canopy.snowAttach > 0.8, `${sId} heavy_snow must attach snow to leaves`);
  check(sHeavySnow.grass.snowAttach > 0.8, `${sId} heavy_snow must attach snow to grass`);
  check(sHeavySnow.streams.freeze > 0.8, `${sId} heavy_snow must freeze water into ice`);
  check(sRain.canopy.rainDroplets > 0.9, `${sId} heavy_rain must place rainwater droplets on leaves`);
  check(sRain.grass.rainDroplets > 0.9, `${sId} heavy_rain must place rainwater droplets on grass`);
  check(sRain.surfaceFilm === 'rain_beaded', `${sId} heavy_rain surfaceFilm must be rain_beaded`);
}
check(winSnowNoon.surfaceFilm === 'snow_capped', 'Winter heavy_snow surfaceFilm must be snow_capped');
check(winRainNoon.surfaceFilm === 'slush', 'Winter rain surfaceFilm must be slush');

check(sprClearNoon.groundLeaves.paletteMode === 'blossom', 'Spring ground leaves must switch to blossoms');
check(sprClearNoon.bark.mossMix > autClearNoon.bark.mossMix + 0.5, 'Spring bark must develop damp lower-root & fork moss');
check(autRainNoon.bark.roughness < autClearNoon.bark.roughness - 0.35, 'Heavy rain must wet & darken bark furrows with sheen');
check(winSnowNoon.bark.iceGlaze > winClearNoon.bark.iceGlaze, 'Winter heavy snow must increase bark ice glaze vs clear winter');
check(sumClearNoon.groundLeaves.targetCoverage < autClearNoon.groundLeaves.targetCoverage * 0.25, 'Summer ground leaves must be sparse');
check(sprFogRise.grass.moisture > sprClearNoon.grass.moisture, 'Morning fog must add grass dew moisture');
check(sprFogRise.streams.mistOpacityMul > autClearNoon.streams.mistOpacityMul, 'Fog must thicken waterfall mist');

check(autClearNight.skyClouds.starVisibility > 0.8, 'Clear night must show stars');
check(autStormNight.skyClouds.starVisibility < 0.35, 'Windstorm night must obscure stars');

// 4) Night x Season x Weather lunar reflection invariants (hue preservation + wet specular + snow separation)
for (const sId of ['spring', 'summer', 'autumn', 'winter']) {
  const nClear = byKey.get(`${sId}__clear__night`);
  const nRain = byKey.get(`${sId}__heavy_rain__night`);
  const nSnow = byKey.get(`${sId}__heavy_snow__night`);
  check(nClear.nightReflection?.huePreserve === true, `${sId} clear night must preserve leaf hue`);
  check(nRain.nightReflection?.wetLunarSpecular > 0.9, `${sId} heavy_rain night must enable wet lunar specular glints`);
  check(nSnow.nightReflection?.rimStrength < nClear.nightReflection?.rimStrength, `${sId} heavy_snow night must diffuse lunar rim vs clear`);
}
check(byKey.get('summer__clear__night').nightReflection.lunarAlbedoMul.g > byKey.get('summer__clear__night').nightReflection.lunarAlbedoMul.r, 'Summer night moonlight must keep green > red (no autumn shift!)');
check(byKey.get('spring__clear__night').nightReflection.lunarAlbedoMul.g > byKey.get('spring__clear__night').nightReflection.lunarAlbedoMul.r, 'Spring night moonlight must keep green > red (no autumn shift!)');
check(byKey.get('spring__clear__night').nightReflection.pinkPetalPreserve === 1.0, 'Spring night must preserve pink petals separately from snow');
check(byKey.get('winter__clear__night').nightReflection.pinkPetalPreserve === 0.0, 'Winter night must have zero pink petal preserve');
check(byKey.get('autumn__clear__night').nightReflection.lunarAlbedoMul.r > byKey.get('autumn__clear__night').nightReflection.lunarAlbedoMul.g, 'Autumn night must keep warm crimson red > green');

console.log(JSON.stringify({
  totalScenariosTested: perms.length,
  calendarDays: totalDays,
  failures,
  samples: {
    autumn_clear_noon: { soilRough: autClearNoon.soil.roughness, rockRough: autClearNoon.rock.roughness, groundDecay: autClearNoon.groundLeaves.decayRate, streamFlow: autClearNoon.streams.flowSpeedMul },
    autumn_heavy_rain_noon: { soilWet: autRainNoon.soil.wetness, rockRough: autRainNoon.rock.roughness, leafScatter: autRainNoon.groundLeaves.windScatter, leafDecay: autRainNoon.groundLeaves.decayRate, streamFlow: autRainNoon.streams.flowSpeedMul },
    autumn_windstorm_noon: { leafScatter: autStormNoon.groundLeaves.windScatter, leafRespawn: autStormNoon.groundLeaves.respawnRate, foamBoost: autStormNoon.streams.foamBoost },
    winter_clear_noon: { snowPack: winClearNoon.snowPack, rockSnow: winClearNoon.rock.snowCover, canopyDensity: winClearNoon.canopy.density, freeze: winClearNoon.streams.freeze },
    winter_rain_thaw: { snowPack: winRainNoon.snowPack, rainMelt: winRainNoon.rainMelt, rockWet: winRainNoon.rock.wetness },
    winter_heavy_snow_noon: { snowPack: winSnowNoon.snowPack, streamFlow: winSnowNoon.streams.flowSpeedMul, groundCoverage: winSnowNoon.groundLeaves.targetCoverage },
    spring_fog_sunrise: { grassDew: sprFogRise.grass.moisture, groundPalette: sprFogRise.groundLeaves.paletteMode, mistMul: sprFogRise.streams.mistOpacityMul },
  },
}, null, 2));

if (failures.length > 0) process.exit(1);
