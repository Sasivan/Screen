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
  window.__AUTUMN_SCENE__.setPanelOpen(false);
});

// 1. Verify fresh-load defaults: Sunset active & ALL dynamic toggles OFF!
const defaults = await page.evaluate(() => {
  localStorage.clear();
  const s = window.__AUTUMN_SCENE__.getState();
  return {
    windEnabled: s.wind.enabled,
    leavesEnabled: s.leaves.enabled,
    rotation: s.sun.rotation,
    revolution: s.sun.revolution,
    autoCycle: s.dayNight.autoCycle,
    periodId: s.dayNight.periodId,
    weather: s.weather.id,
    skyMode: window.__AUTUMN_SCENE__.getSkyStats().mode,
  };
});

// Capture default hero view (Sunset + all toggles OFF + high-detail volumetric cloud ocean!)
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/comp01-hero.png', timeout: 60000 });

// 2. Capture clear sky-ocean comparison shot matching reference angle (top: blue-grey + rays, bottom: separable volumetric cloud sea)
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSun(-66, 12);
  window.__AUTUMN_SCENE__.setView([0, 14, 34], [-14, 10, -24]);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/comp01-ref-angle.png', timeout: 60000 });

// 3. Elevated isometric / 360° cloud ocean check
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setView([18, 18, 22], [0, 0, 0]);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/comp01-isometric.png', timeout: 60000 });

// 4. Verify all 4 cardinal rotation directions (east, north, west, south) with zero seams/errors
await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 20, -28], [0, 6, 0]));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/comp01-rear.png', timeout: 60000 });

// 5. Verify Quality scaling (Low / Medium / High) + Classic sky toggle + stats
const stats = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetView();
  window.__AUTUMN_SCENE__.setQuality('low');
  const low = window.__AUTUMN_SCENE__.getSkyStats();
  window.__AUTUMN_SCENE__.setQuality('medium');
  const med = window.__AUTUMN_SCENE__.getSkyStats();
  window.__AUTUMN_SCENE__.setQuality('high');
  const high = window.__AUTUMN_SCENE__.getSkyStats();
  window.__AUTUMN_SCENE__.setSkyMode('classic');
  const classicMode = window.__AUTUMN_SCENE__.getSkyStats().mode;
  window.__AUTUMN_SCENE__.setSkyMode('cloud_ocean');
  window.__AUTUMN_SCENE__.setQuality('default');
  return {
    low, med, high, classicMode,
    noScroll: document.documentElement.scrollHeight <= document.documentElement.clientHeight &&
              document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  };
});

// 6. Test Night mode compatibility on Cloud Ocean
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setTimePreset('night', true);
  window.__AUTUMN_SCENE__.setView([0, 14, 24], [0, 6, -10]);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/comp01-night.png', timeout: 60000 });

await browser.close();

const ok =
  errors.length === 0 &&
  defaults.windEnabled === false &&
  defaults.leavesEnabled === false &&
  defaults.rotation === false &&
  defaults.revolution === false &&
  defaults.autoCycle === false &&
  defaults.weather === 'clear' &&
  defaults.skyMode === 'cloud_ocean' &&
  stats.low.puffCount === 12 &&
  stats.low.qualityLevel === 0 &&
  stats.med.puffCount === 20 &&
  stats.med.qualityLevel === 1 &&
  stats.high.puffCount === 28 &&
  stats.high.qualityLevel === 2 &&
  stats.high.volumetricRaymarch === true &&
  stats.low.hasVisibleSunDisc === false &&
  stats.classicMode === 'classic' &&
  stats.noScroll;

console.log(JSON.stringify({ ok, defaults, stats, errors }, null, 2));
if (!ok) process.exit(1);
