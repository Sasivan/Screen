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

  // A) Combined Island + Tree default view (with sunset cloud ocean way below!)
  const combinedInfo = await page.evaluate(() => ({
    treeBounds: window.__AUTUMN_SCENE__.getSec02TreeBounds(),
    islandBounds: window.__AUTUMN_SCENE__.getIslandBounds(),
    noScroll: document.documentElement.scrollHeight <= window.innerHeight + 1 &&
              document.documentElement.scrollWidth <= window.innerWidth + 1,
  }));
  console.log('COMBINED_INFO:', JSON.stringify(combinedInfo, null, 2));

  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([30, 32, 134], [0, -5, 0]));
  await page.waitForTimeout(180);
  await shot('sec02-combined-hero.png');

  // Root-on-mound contact close-up!
  await page.evaluate(() => {
    const tb = window.__AUTUMN_SCENE__.getSec02TreeBounds();
    const ty = tb.min[1] + 2.8;
    window.__AUTUMN_SCENE__.setView([2.5, ty + 2.6, 15.5], [0, ty, 0]);
  });
  await page.waitForTimeout(180);
  await shot('sec02-combined-roots.png');

  // Top-down combined view verifying 96m island + unchanged central mound + same tree!
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 198, 1.0], [0, 0, 0]));
  await page.waitForTimeout(180);
  await shot('sec02-combined-top.png');

  // B) Strict Section 2 Isolation View (white studio background, NO island, NO clouds!)
  await page.evaluate(() => {
    window.__AUTUMN_SCENE__.setSceneMode('tree_sec02', { updateCamera: true });
    window.__AUTUMN_SCENE__.setSec02Drifting(true);
    // Neutral bright studio directional light from upper-left to mirror Image 1/3 reference sheet
    window.__AUTUMN_SCENE__.setSun(-52, 34, { intensity: 1.25, warmth: 5 });
    window.__AUTUMN_SCENE__.setView([0, 4.8, 25.5], [0, 4.2, 0]);
  });
  await page.waitForTimeout(200);
  const isolatedInfo = await page.evaluate(() => window.__AUTUMN_SCENE__.getSec02TreeBounds());
  console.log('ISOLATED_INFO:', JSON.stringify(isolatedInfo));
  await shot('sec02-tree-hero.png');

  // Top-Down
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 26.5, 0.2], [0, 4.2, 0]));
  await page.waitForTimeout(160);
  await shot('sec02-tree-top.png');

  // Back Elevation
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, 4.8, -25.5], [0, 4.2, 0]));
  await page.waitForTimeout(160);
  await shot('sec02-tree-back.png');

  // Left Profile
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([-25.5, 4.8, 0], [0, 4.2, 0]));
  await page.waitForTimeout(160);
  await shot('sec02-tree-left.png');

  // Right Profile
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([25.5, 4.8, 0], [0, 4.2, 0]));
  await page.waitForTimeout(160);
  await shot('sec02-tree-right.png');

  // Underside View (branch & root starburst!)
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0, -13.5, 16.5], [0, 3.8, 0]));
  await page.waitForTimeout(160);
  await shot('sec02-tree-underside.png');

  // Close-up: bark, flaring roots & primary branch junction
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0.4, 2.2, 10.6], [0, 2.2, 0]));
  await page.waitForTimeout(160);
  await shot('sec02-tree-closeup-roots.png');

  console.log('ERRORS:', errors);
  await browser.close();
  if (errors.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
