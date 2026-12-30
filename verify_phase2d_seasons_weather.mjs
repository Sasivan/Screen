import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [];
const page = await browser.newPage({ viewport: { width: 1200, height: 740 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

await page.goto('http://127.0.0.1:4175/', { waitUntil: 'domcontentloaded' });
try {
  await page.waitForFunction(() => window.__AUTUMN_SCENE__?.ready === true, null, { timeout: 90000 });
} catch (err) {
  console.error('Startup timeout; errors:', errors);
  await browser.close();
  throw err;
}
await page.waitForTimeout(350);
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.pause();
  window.__AUTUMN_SCENE__.setPanelOpen(true);
  window.__AUTUMN_SCENE__.setSectionOpen('sun', false);
  window.__AUTUMN_SCENE__.setSectionOpen('season', true);
});

// 1. Test ALL 4 seasons & capture screenshots
await page.evaluate(() => window.__AUTUMN_SCENE__.setSeason('spring', true));
const springState = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
await page.waitForTimeout(180);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2d-spring.png', timeout: 60000 });

await page.evaluate(() => window.__AUTUMN_SCENE__.setSeason('summer', true));
const summerState = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
await page.waitForTimeout(180);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2d-summer.png', timeout: 60000 });

await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSeason('winter', true);
  window.__AUTUMN_SCENE__.setWeather('heavy_snow', true);
});
const winterSnowState = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
await page.waitForTimeout(180);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2d-winter-snow.png', timeout: 60000 });

// 2. Test ALL 7 weather presets on Autumn
const weatherIds = ['clear', 'rain', 'heavy_rain', 'snow', 'heavy_snow', 'fog', 'windstorm'];
const weatherResults = {};
await page.evaluate(() => window.__AUTUMN_SCENE__.setSeason('autumn', true));
for (const wid of weatherIds) {
  weatherResults[wid] = await page.evaluate((id) => {
    window.__AUTUMN_SCENE__.setWeather(id, true);
    const s = window.__AUTUMN_SCENE__.getState();
    return {
      rain: s.weather.rain,
      snow: s.weather.snow,
      fogAdd: s.weather.fogAdd,
      windBoost: s.weather.windBoost,
      counts: { r: s.weatherCounts.rain, s: s.weatherCounts.snow, b: s.weatherCounts.blossoms },
    };
  }, wid);
}

// Capture Heavy Rain on Autumn
await page.evaluate(() => window.__AUTUMN_SCENE__.setWeather('heavy_rain', true));
await page.waitForTimeout(280);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2d-autumn-rain.png', timeout: 60000 });

// 3. Test density/intensity controls & Low quality pool reduction
const lowScaleCheck = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setWeather('heavy_rain', true);
  const medCount = window.__AUTUMN_SCENE__.getState().weatherCounts.rain;
  window.__AUTUMN_SCENE__.setQuality('low');
  window.__AUTUMN_SCENE__.setWeatherOptions({ particleDensity: 1.0 });
  const lowCount = window.__AUTUMN_SCENE__.getState().weatherCounts.rain;
  window.__AUTUMN_SCENE__.setQuality('default');
  return { medCount, lowCount };
});

// 4. Test GLB mode preserves EXT_mesh_gpu_instancing across seasonal switch
const glbCheck = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSceneSource('glb');
  window.__AUTUMN_SCENE__.setSeason('spring', true);
  const sp = window.__AUTUMN_SCENE__.getState().glbInfo.totalInstances;
  window.__AUTUMN_SCENE__.setSeason('autumn', true);
  const au = window.__AUTUMN_SCENE__.getState().glbInfo.totalInstances;
  window.__AUTUMN_SCENE__.setSceneSource('classic');
  return { springInstances: sp, autumnInstances: au };
});

// 5. Reset Environment -> exact Autumn Clear restored
const resetEnv = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetEnvironment();
  const s = window.__AUTUMN_SCENE__.getState();
  return {
    season: s.season.id,
    weather: s.weather.id,
    rain: s.weatherCounts.rain,
    snow: s.weatherCounts.snow,
    blossoms: s.weatherCounts.blossoms,
    pageNoScroll: document.documentElement.scrollHeight <= document.documentElement.clientHeight &&
                  document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  };
});

await browser.close();

const ok =
  errors.length === 0 &&
  springState.weatherCounts.blossoms > 50 &&
  summerState.season.leafRateMul < 0.2 &&
  winterSnowState.season.snowBase > 0.8 &&
  winterSnowState.weatherCounts.snow > 300 &&
  weatherResults.rain.rain > 0.4 &&
  weatherResults.heavy_rain.counts.r > weatherResults.rain.counts.r &&
  weatherResults.heavy_snow.counts.s > weatherResults.snow.counts.s &&
  weatherResults.fog.fogAdd > 0.03 &&
  weatherResults.windstorm.windBoost > 1.0 &&
  lowScaleCheck.lowCount < lowScaleCheck.medCount &&
  glbCheck.springInstances === 6600 &&
  glbCheck.autumnInstances === 6600 &&
  resetEnv.season === 'autumn' &&
  resetEnv.weather === 'clear' &&
  resetEnv.rain === 0 &&
  resetEnv.snow === 0 &&
  resetEnv.blossoms === 0 &&
  resetEnv.pageNoScroll;

console.log(JSON.stringify({
  ok,
  springBlossoms: springState.weatherCounts.blossoms,
  summerLeafMul: summerState.season.leafRateMul,
  winterSnowBase: winterSnowState.season.snowBase,
  winterSnowParticles: winterSnowState.weatherCounts.snow,
  weatherResults,
  lowScaleCheck,
  glbCheck,
  resetEnv,
  errors,
}, null, 2));
if (!ok) process.exit(1);
