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

await page.goto('http://127.0.0.1:4175/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__AUTUMN_SCENE__?.ready === true, null, { timeout: 60000 });
await page.waitForTimeout(500);
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());
await page.evaluate(() => window.__AUTUMN_SCENE__.setDockOpen(false));
await page.evaluate(() => window.__AUTUMN_SCENE__.setCameraPreset('closeup', true));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase1-cam-closeup.png', timeout: 60000 });

// Check existing Sun Studio & Export APIs still intact
await page.click('#dock-toggle');
await page.click('#sun-rotation');
await page.click('#sun-revolution');
const rotOn = await page.getAttribute('#sun-rotation', 'aria-pressed');
const revOn = await page.getAttribute('#sun-revolution', 'aria-pressed');
const preset = await page.evaluate(() => window.__AUTUMN_SCENE__.exportPresetJson());
await page.evaluate(() => window.__AUTUMN_SCENE__.setDockOpen(false));

// Mobile resize re-render check (must show tree, NOT blank sky!)
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => window.__AUTUMN_SCENE__.setCameraPreset('wide', true));
await page.waitForTimeout(150);
const mobileScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase1-mobile.png', timeout: 60000 });

// Friendly missing-asset error UI check
await page.setViewportSize({ width: 1280, height: 720 });
await page.evaluate(() => window.__AUTUMN_SCENE__.reloadAsset('/models/does-not-exist-phase1-test.glb'));
await page.waitForFunction(() => document.getElementById('scene-loader').classList.contains('is-error'), null, { timeout: 15000 });
const errorText = await page.textContent('[data-loader-error-text]');
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/phase1-loader-error.png', timeout: 60000 });

const unexpectedErrors = errors.filter((e) => !e.includes('does-not-exist-phase1-test') && !e.includes('404'));
await browser.close();
console.log(JSON.stringify({
  ok: unexpectedErrors.length === 0,
  rotOn,
  revOn,
  hasPresetExport: Boolean(preset?.camera && preset?.sun && preset?.quality),
  mobileScroll,
  errorText: errorText?.trim(),
  unexpectedErrors,
}, null, 2));
