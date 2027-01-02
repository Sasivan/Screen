import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const OUT = 'C:/Users/Sasiv/AppData/Roaming/orca/agy-sessions/eb61fd75151abf2e3e3af690d8f12c84/brain/2547ab78-2bc1-4ad4-bf13-2d266614daf4/scratch';
const URL = 'http://127.0.0.1:4175/';

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1024, height: 576 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.__AUTUMN_SCENE__ && window.__AUTUMN_SCENE__.getState?.().ready), null, { timeout: 120000 });
  await page.evaluate(() => {
    const s = window.__AUTUMN_SCENE__;
    s.pause();
    s.setView([-1.8, 22.0, 42.0], [0.0, 12.8, 0.0]);
    // Set Night with bright Full Moon (elongation AFTER night preset!)
    s.setTimePreset('night', true);
    s.setMoonElongation(178);
  });

  // 1. Summer Night (Clear Full Moon) -> MUST look green, NOT autumn red!
  await page.evaluate(() => {
    const s = window.__AUTUMN_SCENE__;
    s.setSeason('summer', true);
    s.setWeather('clear', true);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${OUT}/night-summer-clear.png`, timeout: 120000 });

  // 2. Spring Night (Clear Full Moon) -> green + soft ROSE-PINK (NOT white snow!)
  await page.evaluate(() => {
    const s = window.__AUTUMN_SCENE__;
    s.setSeason('spring', true);
    s.setWeather('clear', true);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${OUT}/night-spring-clear.png`, timeout: 120000 });

  // 3. Spring Night + Heavy Snow -> pink blossoms vs crisp icy blue-white snow!
  await page.evaluate(() => {
    const s = window.__AUTUMN_SCENE__;
    s.setSeason('spring', true);
    s.setWeather('heavy_snow', true);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${OUT}/night-spring-snow.png`, timeout: 120000 });

  // 4. Summer Night + Heavy Rain -> glossy wet green lunar glints!
  await page.evaluate(() => {
    const s = window.__AUTUMN_SCENE__;
    s.setSeason('summer', true);
    s.setWeather('heavy_rain', true);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${OUT}/night-summer-rain.png`, timeout: 120000 });

  // 5. Autumn Night (Clear Full Moon) -> rich crimson-amber preserved!
  await page.evaluate(() => {
    const s = window.__AUTUMN_SCENE__;
    s.setSeason('autumn', true);
    s.setWeather('clear', true);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${OUT}/night-autumn-clear.png`, timeout: 120000 });

  console.log('ERRORS:', JSON.stringify(errors));
  await browser.close();
}

run().catch((e) => { console.error(e); process.exit(1); });
