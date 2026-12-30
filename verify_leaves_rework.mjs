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
await page.waitForFunction(() => window.__AUTUMN_SCENE__?.ready === true, null, { timeout: 60000 });
await page.waitForTimeout(450);
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());

// 1. Verify ZERO fixed sky leaves and real displacement over time (single SwiftShader render per step!)
const t0 = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setTime(0.2, 0.016);
  return window.__AUTUMN_SCENE__.getAirborneLeaves();
});
const t1 = await page.evaluate(() => {
  return window.__AUTUMN_SCENE__.stepAirborneLeaves(35, 0.05, 0.2);
});
const tLand = await page.evaluate(() => {
  return window.__AUTUMN_SCENE__.stepAirborneLeaves(140, 0.05, 1.95);
});
const movedCount = t1.samples.filter((p, i) => {
  const q = t0.samples[i];
  return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > 0.12;
}).length;

// Capture clean Day hero (no frozen sky leaves!)
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/rework-leaves-day.png', timeout: 60000 });

// Zoom right onto a live airborne leaf to inspect botanical venation & 3D curl
const targetLeaf = tLand.samples.find((p) => !p.landed && p.y > 2.2) || tLand.samples[0];
await page.evaluate((leaf) => {
  window.__AUTUMN_SCENE__.setPanelOpen(false);
  window.__AUTUMN_SCENE__.setView(
    [leaf.x + 0.55, leaf.y + 0.28, leaf.z + 1.05],
    [leaf.x, leaf.y, leaf.z]
  );
}, targetLeaf);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/rework-leaves-closeup.png', timeout: 60000 });

// Restore default view & open multiple toggles to confirm hover-only scrollbars & zero page scroll
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetView();
  window.__AUTUMN_SCENE__.setPanelOpen(true);
  window.__AUTUMN_SCENE__.setSectionOpen('sun', true);
  window.__AUTUMN_SCENE__.setSectionOpen('wind', true);
  window.__AUTUMN_SCENE__.setSectionOpen('leaves', true);
});
const scrollStats = await page.evaluate(() => {
  const dock = document.getElementById('dock-body');
  const sun = document.getElementById('celestial-panel');
  const leaves = document.getElementById('leaves-panel');
  const orbitStage = document.querySelector('.orbit-stage');
  const cameraHeader = document.getElementById('camera-toggle');
  const exportHeader = document.getElementById('export-toggle');
  return {
    pageNoScroll: document.documentElement.scrollHeight <= document.documentElement.clientHeight &&
                  document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    dockOverflowY: getComputedStyle(dock).overflowY,
    sunOverflowY: getComputedStyle(sun).overflowY,
    leavesOverflowY: leaves ? getComputedStyle(leaves).overflowY : null,
    sunScrollable: sun.scrollHeight > sun.clientHeight,
    dockScrollable: dock.scrollHeight > dock.clientHeight,
    orbitStageHeight: Math.round(orbitStage.getBoundingClientRect().height),
    cameraHeaderHeight: Math.round(cameraHeader.getBoundingClientRect().height),
    exportHeaderHeight: Math.round(exportHeader.getBoundingClientRect().height),
  };
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/rework-panel-multi-open.png', timeout: 60000 });

await browser.close();
console.log(JSON.stringify({
  ok: errors.length === 0 &&
      t0.fixedCount === 0 &&
      movedCount === t1.samples.length &&
      scrollStats.pageNoScroll &&
      scrollStats.dockScrollable &&
      scrollStats.sunScrollable &&
      scrollStats.orbitStageHeight >= 120 &&
      scrollStats.cameraHeaderHeight >= 28 &&
      scrollStats.exportHeaderHeight >= 28,
  fixedCount: t0.fixedCount,
  totalAirborne: t0.totalCount,
  movedSamples: `${movedCount}/${t1.samples.length}`,
  landedAfterShortSim: t1.landedCount,
  landedAfterLongSim: tLand.landedCount,
  scrollStats,
  errors,
}, null, 2));
