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
await page.waitForFunction(() => window.__AUTUMN_SCENE__?.ready === true, null, { timeout: 90000 });
await page.waitForTimeout(300);
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());

// 1. Check initial state
const t0 = await page.evaluate(() => {
  const s = window.__AUTUMN_SCENE__.getState();
  return {
    month: s.physics.monthName,
    day: s.physics.dayOfMonth,
    season: s.season.id,
    weather: s.weather.id,
    hour: s.dayNight.timeOfDay,
  };
});

// 2. Turn on BOTH Rotation + Revolution simultaneously! Verify Month, Season, Hour & Weather ALL change!
const c1 = await page.evaluate(() => window.__AUTUMN_SCENE__.stepFullCoupled(240, 0.05, { rotate: true, revolve: true, speedMul: 1.0 }));
const c2 = await page.evaluate(() => window.__AUTUMN_SCENE__.stepFullCoupled(320, 0.05, { rotate: true, revolve: true, speedMul: 1.0 }));

// 3. Verify Windstorm & Fog dynamically boost/calm Wind effectiveStrength WITHOUT losing user preset!
const windCouple = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setWeather('clear', true);
  window.__AUTUMN_SCENE__.stepFullCoupled(10, 0.05, { rotate: false, revolve: false });
  const clearWind = window.__AUTUMN_SCENE__.getState().wind;

  window.__AUTUMN_SCENE__.setWeather('windstorm', true);
  window.__AUTUMN_SCENE__.stepFullCoupled(10, 0.05, { rotate: false, revolve: false });
  const stormWind = window.__AUTUMN_SCENE__.getState().wind;

  window.__AUTUMN_SCENE__.setWeather('fog', true);
  window.__AUTUMN_SCENE__.stepFullCoupled(10, 0.05, { rotate: false, revolve: false });
  const fogWind = window.__AUTUMN_SCENE__.getState().wind;

  return {
    clearEff: clearWind.effectiveStrength,
    stormEff: stormWind.effectiveStrength,
    fogEff: fogWind.effectiveStrength,
    presetKept: stormWind.preset === clearWind.preset,
  };
});

// 4. Verify manual season buttons sync calendar month!
const calSync = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSeason('winter', true);
  const w = window.__AUTUMN_SCENE__.getState().physics.monthName;
  window.__AUTUMN_SCENE__.setSeason('spring', true);
  const sp = window.__AUTUMN_SCENE__.getState().physics.monthName;
  window.__AUTUMN_SCENE__.setSeason('summer', true);
  const su = window.__AUTUMN_SCENE__.getState().physics.monthName;
  window.__AUTUMN_SCENE__.resetEnvironment();
  const au = window.__AUTUMN_SCENE__.getState().physics.monthName;
  return { winter: w, spring: sp, summer: su, autumn: au };
});

await browser.close();

const ok =
  errors.length === 0 &&
  t0.month === 'Oct' &&
  c1.month !== t0.month &&
  c1.season !== t0.season &&
  c1.weather !== t0.weather &&
  c2.season !== c1.season &&
  windCouple.stormEff > windCouple.clearEff + 0.8 &&
  windCouple.fogEff < windCouple.clearEff &&
  windCouple.presetKept === true &&
  calSync.winter === 'Jan' &&
  calSync.spring === 'Apr' &&
  calSync.summer === 'Jul' &&
  calSync.autumn === 'Oct';

console.log(JSON.stringify({ ok, t0, c1, c2, windCouple, calSync, errors }, null, 2));
if (!ok) process.exit(1);
