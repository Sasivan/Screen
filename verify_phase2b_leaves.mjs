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

// Open Leaves module
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSectionOpen('sun', false);
  window.__AUTUMN_SCENE__.setSectionOpen('leaves', true);
});
const initL = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().leaves);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2b-leaves-panel.png', timeout: 60000 });

// Test wind direction changing leaf trajectories (+X vs -X)
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetLeaves();
  window.__AUTUMN_SCENE__.setWind({ preset: 'strong', direction: 0, enabled: true }, { instant: true });
});
const beforeRight = await page.evaluate(() => window.__AUTUMN_SCENE__.stepLeaves(1, 0.01));
const afterRight = await page.evaluate(() => window.__AUTUMN_SCENE__.stepLeaves(40, 0.04));
const avgDxRight = afterRight.samples.reduce((s, p, i) => s + (p.x - (beforeRight.samples[i]?.x ?? p.x)), 0) / afterRight.samples.length;

await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetLeaves();
  window.__AUTUMN_SCENE__.setWind({ preset: 'strong', direction: 180, enabled: true }, { instant: true });
});
const beforeLeft = await page.evaluate(() => window.__AUTUMN_SCENE__.stepLeaves(1, 0.01));
const afterLeft = await page.evaluate(() => window.__AUTUMN_SCENE__.stepLeaves(40, 0.04));
const avgDxLeft = afterLeft.samples.reduce((s, p, i) => s + (p.x - (beforeLeft.samples[i]?.x ?? p.x)), 0) / afterLeft.samples.length;

// Test terrain collisions & recycling over longer sim
const longSim = await page.evaluate(() => window.__AUTUMN_SCENE__.stepLeaves(160, 0.05));

// Test presets & bounded pool
await page.click('[data-leaf="gentle"]');
const gentleSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().leaves);
await page.click('[data-leaf="heavy"]');
const heavySt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().leaves);
await page.click('[data-leaf="windstorm"]');
const stormStep = await page.evaluate(() => window.__AUTUMN_SCENE__.stepLeaves(40, 0.04));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2b-leaves-storm.png', timeout: 60000 });

// Test Full Moon night visibility
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSectionOpen('leaves', false);
  window.__AUTUMN_SCENE__.setSectionOpen('sun', true);
});
await page.click('[data-mode="fullmoon"]');
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setDockOpen(false);
  window.__AUTUMN_SCENE__.setTime(1.4, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2b-leaves-night.png', timeout: 60000 });

// Test Low quality reduces particle cost
await page.evaluate(() => window.__AUTUMN_SCENE__.setQuality('low'));
await page.evaluate(() => window.__AUTUMN_SCENE__.stepLeaves(2, 0.04));
const lowQSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().leaves);

// Test Leaves Off stops rendering
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setLeaves({ enabled: false });
  window.__AUTUMN_SCENE__.stepLeaves(2, 0.04);
});
const offSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().leaves);

const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));

await browser.close();
console.log(JSON.stringify({
  ok:
    errors.length === 0 &&
    avgDxRight > 0.2 &&
    avgDxLeft < -0.2 &&
    longSim.state.totalRecycles > 0 &&
    stormStep.state.drawnCount <= stormStep.state.maxPool &&
    lowQSt.drawnCount < stormStep.state.drawnCount &&
    offSt.drawnCount === 0,
  noScroll,
  initial: { density: initL.density, drawn: initL.drawnCount, maxPool: initL.maxPool },
  windTrajectory: { avgDxRight: Number(avgDxRight.toFixed(3)), avgDxLeft: Number(avgDxLeft.toFixed(3)) },
  collisionAndRecycle: { landed: longSim.state.landedCount, recycles: longSim.state.totalRecycles, active: longSim.state.activeCount },
  presets: { gentle: gentleSt.density, heavy: heavySt.density, stormDrawn: stormStep.state.drawnCount, stormMax: stormStep.state.maxPool },
  lowQuality: { qualityScale: lowQSt.qualityScale, drawn: lowQSt.drawnCount },
  leavesOffDrawn: offSt.drawnCount,
  errors,
}, null, 2));
