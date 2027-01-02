import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const URL = 'http://127.0.0.1:4175/';
const WAIT_TIMEOUT = 45000;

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
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__AUTUMN_SCENE__?.ready), null, { timeout: WAIT_TIMEOUT });

  // Wait a couple frames and collapse dock for unobstructed hero & turnaround captures
  await page.evaluate(() => {
    window.__AUTUMN_SCENE__.setDockOpen(false);
    window.__AUTUMN_SCENE__.pause();
  });
  await page.waitForTimeout(400);

  const info = await page.evaluate(() => ({
    bounds: window.__AUTUMN_SCENE__.getIslandBounds(),
    sky: window.__AUTUMN_SCENE__.getSkyStats(),
    noScroll: document.documentElement.scrollHeight <= window.innerHeight + 1 &&
              document.documentElement.scrollWidth <= window.innerWidth + 1,
    cam: window.__AUTUMN_SCENE__.getState().cameraPos,
    target: window.__AUTUMN_SCENE__.getState().target,
  }));

  console.log('ISLAND_INFO:', JSON.stringify(info, null, 2));

  const shot = (name) => page.screenshot({ path: name, timeout: 60000 });

  // 1) Hero (default load camera)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([16, 15.5, 50], [0, -2.5, 0]));
  await page.waitForTimeout(160);
  await shot('island-hero.png');

  // 2) Top-Down View (exact N/S/E/W diamond orientation matching attached sheet!)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 62, 0.2], [0, 0, 0]));
  await page.waitForTimeout(160);
  await shot('island-top.png');

  // 3) Front Elevation
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 0.8, 50], [0, -3.5, 0]));
  await page.waitForTimeout(180);
  await shot('island-front.png');

  // 4) Back Elevation
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 0.8, -50], [0, -3.5, 0]));
  await page.waitForTimeout(180);
  await shot('island-back.png');

  // 5) Left Side Profile
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([-50, 0.8, 0], [0, -3.5, 0]));
  await page.waitForTimeout(180);
  await shot('island-left.png');

  // 6) Right Side Profile
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([50, 0.8, 0], [0, -3.5, 0]));
  await page.waitForTimeout(180);
  await shot('island-right.png');

  // 7) Underside View
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, -25.5, 36], [0, -4.5, 0]));
  await page.waitForTimeout(180);
  await shot('island-underside.png');

  // 8) Geological PBR Close-up A (Panels #01, #05, #08: rim blocks, cracked bedrock plates & step lip)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([14.5, 5.8, 22.5], [5.5, -1.0, 5.5]));
  await page.waitForTimeout(180);
  await shot('island-closeup-rim.png');

  // 8b) Geological Close-up B (Panels #02 & #03: horizontal strata shelves, dusty silt & deep fractures)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([8.5, -3.2, 23.5], [2.5, -3.6, 12.0]));
  await page.waitForTimeout(180);
  await shot('island-closeup-strata.png');

  // 8c) Geological Close-up C (Panels #06, #07 & #09: cloddy central mound, gravel shards & terrace ring)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([2.0, 5.4, 15.8], [0.0, 0.8, 0.0]));
  await page.waitForTimeout(180);
  await shot('island-closeup-mound.png');

  // 9) Verify legacy scene toggle restores tree & ground intact (not deleted!)
  const restoreCheck = await page.evaluate(() => {
    window.__AUTUMN_SCENE__.setSceneMode('classic_scene', { updateCamera: true });
    const b1 = window.__AUTUMN_SCENE__.getIslandBounds();
    window.__AUTUMN_SCENE__.setSceneMode('island_sec01', { updateCamera: true });
    const b2 = window.__AUTUMN_SCENE__.getIslandBounds();
    return { inClassic: b1, backInIsland: b2 };
  });

  console.log('RESTORE_CHECK:', JSON.stringify({
    classicShowsLegacy: restoreCheck.inClassic.legacyVisible.classicGroup && !restoreCheck.inClassic.visible,
    islandHidesLegacy: !restoreCheck.backInIsland.legacyVisible.classicGroup && restoreCheck.backInIsland.visible,
  }));
  console.log('ERRORS:', errors);

  await browser.close();
  if (errors.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
