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

// 1. Capture Wind UI panel open
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSectionOpen('sun', false);
  window.__AUTUMN_SCENE__.setSectionOpen('wind', true);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2a-wind-panel.png', timeout: 60000 });

// Check presets + UI controls
await page.click('[data-wind="calm"]');
const calmSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().wind);
await page.click('[data-wind="moderate"]');
const modSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().wind);
await page.click('[data-wind="strong"]');
const strongSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().wind);

// Hide dock for pure pixel-diff motion tests (Classic mode)
await page.evaluate(() => window.__AUTUMN_SCENE__.setDockOpen(false));
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setWind({ preset: 'strong' }, { instant: true });
  window.__AUTUMN_SCENE__.setTime(0.0, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2a-classic-t0.png', timeout: 60000 });

await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setTime(1.8, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2a-classic-t1.png', timeout: 60000 });

// Wind disabled: verify scene stops moving across time
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setWind({ enabled: false }, { instant: true });
  window.__AUTUMN_SCENE__.setTime(0.0, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2a-classic-off-t0.png', timeout: 60000 });
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setTime(1.8, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2a-classic-off-t1.png', timeout: 60000 });

// GLB mode: verify patched GPU branch + EXT_mesh_gpu_instancing foliage shaders compile cleanly with 0 errors!
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSceneSource('glb');
  window.__AUTUMN_SCENE__.setWind({ preset: 'strong', enabled: true }, { instant: true });
  window.__AUTUMN_SCENE__.setTime(0.0, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2a-glb-t0.png', timeout: 60000 });
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setTime(1.8, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase2a-glb-t1.png', timeout: 60000 });

const glbState = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
// Verify Low quality activates lowQuality wind fallback
await page.evaluate(() => window.__AUTUMN_SCENE__.setQuality('low'));
const lowWind = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().wind);

const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));

await browser.close();
console.log(JSON.stringify({
  ok: errors.length === 0 && lowWind.lowQuality === true && glbState.glbInfo?.totalInstances === 6600,
  noScroll,
  presets: { calm: calmSt.intensity, moderate: modSt.intensity, strong: strongSt.intensity },
  glbInstances: glbState.glbInfo?.totalInstances,
  lowQualityWindFallback: lowWind.lowQuality,
  errors,
}, null, 2));
