import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const shot = (path) => page.screenshot({ path, timeout: 60000 });

await page.goto('http://127.0.0.1:4175/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__AUTUMN_SCENE__?.ready === true, null, { timeout: 60000 });
await page.waitForTimeout(550); // allow loading overlay fade-out transition
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.0, 0.016));

// 1 & 2. Verify original GLB + EXT_mesh_gpu_instancing preservation
const initState = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
const loaderHidden = await page.evaluate(() => document.getElementById('scene-loader').hidden);

// Open Camera & Quality sections to capture full desktop foundation UI
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSectionOpen('sun', false);
  window.__AUTUMN_SCENE__.setSectionOpen('camera', true);
  window.__AUTUMN_SCENE__.setSectionOpen('quality', true);
  window.__AUTUMN_SCENE__.setSectionOpen('export', true);
});
await shot('C:/sasivan/NextDoor/orca/phase1-desktop-ui.png');

// Collapse panel for clean camera preset visual captures
await page.evaluate(() => window.__AUTUMN_SCENE__.setDockOpen(false));
await shot('C:/sasivan/NextDoor/orca/phase1-cam-default.png');

// 3. Test all 5 camera presets + reset
const presets = ['closeup', 'wide', 'top', 'cinematic', 'default'];
const camResults = {};
for (const p of presets) {
  await page.evaluate((id) => window.__AUTUMN_SCENE__.setCameraPreset(id, true), p);
  const st = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
  camResults[p] = { preset: st.cameraPreset, pos: st.cameraPos.map((n) => Number(n.toFixed(2))) };
  if (p !== 'default') {
    await shot(`C:/sasivan/NextDoor/orca/phase1-cam-${p}.png`);
  }
}

// 4. Test rear orbit angle for multi-angle consistency
await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0.2, 2.75, -13.2], [0.2, 2.75, -0.5]));
await shot('C:/sasivan/NextDoor/orca/phase1-cam-back.png');
await page.evaluate(() => window.__AUTUMN_SCENE__.resetView());

// 6. Test Low / Medium / High quality settings actually change renderer state
const qualityResults = {};
for (const q of ['low', 'medium', 'high']) {
  qualityResults[q] = await page.evaluate((id) => window.__AUTUMN_SCENE__.setQuality(id), q);
}
await shot('C:/sasivan/NextDoor/orca/phase1-quality-high.png');
await page.evaluate(() => window.__AUTUMN_SCENE__.setQuality('medium'));

// 7. Test Tablet (768x1024) and Mobile (390x844) responsiveness & no scroll
const viewports = [
  { name: 'desktop', width: 1280, height: 720 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];
const respResults = {};
for (const vp of viewports) {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  await page.evaluate(() => window.__AUTUMN_SCENE__.setView([0.08, 2.35, 12.65], [0.18, 2.75, -0.35]));
  respResults[vp.name] = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
    scrollH: document.documentElement.scrollHeight,
    clientH: document.documentElement.clientHeight,
    noScroll: document.documentElement.scrollWidth <= document.documentElement.clientWidth &&
              document.documentElement.scrollHeight <= document.documentElement.clientHeight,
  }));
  if (vp.name === 'mobile') {
    await shot('C:/sasivan/NextDoor/orca/phase1-mobile.png');
  }
}

// 5. Test missing GLB error state + Retry UI (graceful handling, no uncaught crash!)
await page.setViewportSize({ width: 1280, height: 720 });
await page.evaluate(() => window.__AUTUMN_SCENE__.reloadAsset('/models/does-not-exist-phase1-test.glb'));
await page.waitForFunction(() => document.getElementById('scene-loader').classList.contains('is-error'), null, { timeout: 15000 });
const errState = await page.evaluate(() => ({
  hasErrorClass: document.getElementById('scene-loader').classList.contains('is-error'),
  retryVisible: !document.querySelector('[data-loader-error]').hidden,
  errorText: document.querySelector('[data-loader-error-text]').textContent,
}));
await shot('C:/sasivan/NextDoor/orca/phase1-loader-error.png');

// Note: filter out expected 404 console error from the intentional missing-asset test
const unexpectedErrors = errors.filter((e) => !e.includes('does-not-exist-phase1-test') && !e.includes('404'));

await browser.close();
console.log(JSON.stringify({
  ok: unexpectedErrors.length === 0,
  loaderHidden,
  glbInfo: initState.glbInfo,
  defaultCamPos: initState.cameraPos.map((n) => Number(n.toFixed(2))),
  camResults,
  qualityResults,
  respResults,
  errState,
  unexpectedErrors,
}, null, 2));
