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
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.0, 0.016));

// Collapse Sun briefly? First capture BOTH Sun + Export open!
await page.click('#export-toggle');
const exportExpanded = await page.getAttribute('#export-toggle', 'aria-expanded');
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/export-panel-open.png' });

// Test GLB export + JSON preset payload
const glbResult = await page.evaluate(() => window.__AUTUMN_SCENE__.exportSceneGlb());
const preset = await page.evaluate(() => window.__AUTUMN_SCENE__.exportPresetJson());
const statusText = await page.textContent('#export-status');

// Test PNG export download event
const [dl] = await Promise.all([
  page.waitForEvent('download', { timeout: 10000 }),
  page.click('#export-png'),
]);
const pngFilename = dl.suggestedFilename();

const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));

await browser.close();
console.log(JSON.stringify({
  ok: errors.length === 0 && glbResult.ok && glbResult.bytes > 1000,
  noScroll,
  exportExpanded,
  glbResult,
  pngFilename,
  hasPresetSun: Boolean(preset?.sun && preset?.camera),
  statusText: statusText?.trim(),
  errors,
}));
