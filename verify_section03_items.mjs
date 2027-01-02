import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const URL = 'http://127.0.0.1:4175/';
const WAIT_TIMEOUT = 90000;

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__AUTUMN_SCENE__?.ready), null, { timeout: WAIT_TIMEOUT });

  await page.evaluate(() => {
    window.__AUTUMN_SCENE__.setDockOpen(false);
    window.__AUTUMN_SCENE__.pause();
  });
  await page.waitForTimeout(300);

  const shot = (name) => page.screenshot({ path: name, timeout: 60000 });

  // A) Full Scene (Sec 01 Island + Sec 02 Tree + Sec 03 Items + Sunset Cloud Ocean)
  const fullInfo = await page.evaluate(() => ({
    sec03: window.__AUTUMN_SCENE__.getSec03ItemsBounds(),
    island: window.__AUTUMN_SCENE__.getIslandBounds(),
    noScroll: document.documentElement.scrollHeight <= window.innerHeight + 1 &&
              document.documentElement.scrollWidth <= window.innerWidth + 1,
  }));
  console.log('FULL_INFO:', JSON.stringify(fullInfo, null, 2));

  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([26, 26, 126], [0, -6, 0]));
  await page.waitForTimeout(180);
  await shot('sec03-full-hero.png');

  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 185, 1.0], [0, 0, 0]));
  await page.waitForTimeout(180);
  await shot('sec03-full-top.png');

  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([10, -78, 92], [0, -24, 0]));
  await page.waitForTimeout(180);
  await shot('sec03-full-underside.png');

  // Close-up: Circular cobblestone pathway, autumn grass, fallen leaves, boulders & tree mound
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([6, 9.5, 29], [0, 1.2, 8]));
  await page.waitForTimeout(180);
  await shot('sec03-closeup-path.png');

  // Close-up: Front-right stream (angle 0.86 rad -> ~[29, 0, 34]) spilling over cliff lip w/ ferns, moss & ivy!
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([42, 8.5, 58], [26, -6, 30]));
  await page.waitForTimeout(180);
  await shot('sec03-closeup-waterfall.png');

  // Close-up: Front-center wedge & mound boulders + autumn grass & fallen leaf drifts (Images 05 & 06)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([2.5, 6.2, 37.5], [-0.5, 0.2, 23.0]));
  await page.waitForTimeout(180);
  await shot('sec03-closeup-grass-rock.png');

  // Tight close-up: Front boulder & multi-scale graded pebble skirt under Noon sun (Image 06)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([4.2, 4.4, 32.2], [0.2, 0.1, 24.8]));
  await page.waitForTimeout(180);
  await shot('sec03-closeup-boulders.png');

  // Tight close-up: Sedimentary cliff rim blocks & thin top slabs (exact Reference Board inspection!)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([16.0, 2.5, 56.0], [10.0, -5.0, 36.0]));
  await page.waitForTimeout(180);
  await shot('sec03-closeup-cliffs.png');

  // B) Strict Section 3 Isolation View (NO island, NO tree, NO sky/clouds!)
  await page.evaluate(() => {
    window.__AUTUMN_SCENE__.setSceneMode('items_sec03', { updateCamera: true });
    window.__AUTUMN_SCENE__.setSun(-48, 36, { intensity: 1.2, warmth: 4 });
    window.__AUTUMN_SCENE__.setView([32, 34, 122], [0, -10, 0]);
  });
  await page.waitForTimeout(200);
  console.log('ISOLATED_INFO:', JSON.stringify(await page.evaluate(() => window.__AUTUMN_SCENE__.getSec03ItemsBounds())));
  await shot('sec03-items-hero.png');

  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 165, 1.0], [0, 0, 0]));
  await page.waitForTimeout(160);
  await shot('sec03-items-top.png');

  console.log('ERRORS:', errors);
  await browser.close();
  if (errors.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
