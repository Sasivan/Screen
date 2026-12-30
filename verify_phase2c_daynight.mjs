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
await page.waitForTimeout(400);
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());

// 1. Verify all 7 presets & collect fog / rays / sun telemetry
const presetIds = ['sunrise', 'morning', 'noon', 'afternoon', 'sunset', 'dusk', 'night'];
const results = {};
for (const id of presetIds) {
  results[id] = await page.evaluate((p) => {
    window.__AUTUMN_SCENE__.setTimePreset(p, true);
    const s = window.__AUTUMN_SCENE__.getState();
    return {
      timeLabel: s.dayNight.timeLabel,
      periodId: s.dayNight.periodId,
      az: s.sun.azimuth,
      el: s.sun.elevation,
      fogColor: s.dayNight.fogColorHex,
      fogDensity: s.dayNight.fogDensity,
      rays: s.dayNight.rayStrength,
      nightFactor: Number(s.physics.nightFactor.toFixed(2)),
    };
  }, id);
}

// Capture visual screenshots of the key Phase 2C states (with Time & Lighting panel open!)
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setPanelOpen(true);
  window.__AUTUMN_SCENE__.setSectionOpen('sun', false);
  window.__AUTUMN_SCENE__.setSectionOpen('time', true);
  window.__AUTUMN_SCENE__.setTimePreset('sunrise', true);
});
await page.waitForTimeout(220);
const sunriseBadge = await page.textContent('#sun-phase');
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2c-sunrise.png', timeout: 60000 });

await page.evaluate(() => window.__AUTUMN_SCENE__.setTimePreset('sunset', true));
await page.waitForTimeout(220);
const sunsetBadge = await page.textContent('#sun-phase');
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2c-sunset.png', timeout: 60000 });

await page.evaluate(() => window.__AUTUMN_SCENE__.setTimePreset('night', true));
await page.waitForTimeout(220);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2c-night.png', timeout: 60000 });

// Test light rays toggle OFF at sunset
const raysToggleCheck = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setTimePreset('sunset', true);
  const on = window.__AUTUMN_SCENE__.getState().dayNight.rayStrength;
  window.__AUTUMN_SCENE__.setDayNightOptions({ lightRaysEnabled: false });
  const off = window.__AUTUMN_SCENE__.getState().dayNight.rayStrength;
  window.__AUTUMN_SCENE__.setDayNightOptions({ lightRaysEnabled: true });
  return { on, off };
});

// 4. Test Auto Cycle advances smoothly
const autoCheck = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setTimeOfDay(8.0, true);
  window.__AUTUMN_SCENE__.setDayNightOptions({ autoCycle: true, cycleSpeed: 2.0 });
  const before = window.__AUTUMN_SCENE__.getState().dayNight.timeOfDay;
  window.__AUTUMN_SCENE__.stepDayNight(20, 0.05); // +1.0s * 2.0 h/s = +2.0h
  const after = window.__AUTUMN_SCENE__.getState().dayNight.timeOfDay;
  const active = window.__AUTUMN_SCENE__.getState().dayNight.autoCycle;
  return { before, after, active };
});

// 5. Test Manual Sun override cancels Auto Cycle cleanly
const manualOverrideCheck = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSun(-20, 48);
  const s = window.__AUTUMN_SCENE__.getState();
  return { autoCycle: s.dayNight.autoCycle, manualSunOverride: s.dayNight.manualSunOverride, az: s.sun.azimuth, el: s.sun.elevation };
});

// 6. Test Reset Lighting restores original JSON preset exactly!
const resetCheck = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetLighting();
  const s = window.__AUTUMN_SCENE__.getState();
  return {
    az: s.sun.azimuth,
    el: s.sun.elevation,
    intensity: s.sun.intensity,
    warmth: s.sun.warmth,
    exposure: s.sun.exposure,
    shadows: s.sun.shadows,
    timeLabel: s.dayNight.timeLabel,
    periodId: s.dayNight.periodId,
  };
});

// Capture Morning (Ref) with Time & Lighting panel expanded
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2c-panel-ref.png', timeout: 60000 });

const pageNoScroll = await page.evaluate(() => (
  document.documentElement.scrollHeight <= document.documentElement.clientHeight &&
  document.documentElement.scrollWidth <= document.documentElement.clientWidth
));

await browser.close();

const ok =
  errors.length === 0 &&
  pageNoScroll &&
  results.sunrise.rays > 0.5 &&
  results.sunset.rays > 0.5 &&
  results.noon.rays === 0 &&
  results.night.nightFactor > 0.9 &&
  results.sunrise.fogColor !== results.night.fogColor &&
  raysToggleCheck.on > 0.5 &&
  raysToggleCheck.off === 0 &&
  autoCheck.active === true &&
  autoCheck.after > autoCheck.before + 1.5 &&
  manualOverrideCheck.autoCycle === false &&
  manualOverrideCheck.manualSunOverride === true &&
  resetCheck.az === -56 &&
  resetCheck.el === 34 &&
  resetCheck.intensity === 1 &&
  resetCheck.warmth === 0 &&
  resetCheck.exposure === 1.08 &&
  sunriseBadge?.trim() === 'Sunrise' &&
  sunsetBadge?.trim() === 'Sunset';

console.log(JSON.stringify({
  ok,
  pageNoScroll,
  sunriseBadge: sunriseBadge?.trim(),
  sunsetBadge: sunsetBadge?.trim(),
  results,
  raysToggleCheck,
  autoCheck,
  manualOverrideCheck,
  resetCheck,
  errors,
}, null, 2));
if (!ok) process.exit(1);
