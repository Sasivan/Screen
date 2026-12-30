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
await page.waitForTimeout(450);
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());

// Open Quality module with Sun collapsed so all Manual option bars show crisply
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSectionOpen('sun', false);
  window.__AUTUMN_SCENE__.setSectionOpen('quality', true);
});
const defaultQ = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().quality);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/quality-default-open.png', timeout: 60000 });

// Test manual feature clicks auto-switch preset badge to "Manual"
await page.click('[data-shadow-size="2048"]');
await page.click('[data-shadow-filter="soft"]');
await page.click('[data-aniso="8"]');
await page.click('#q-ibl');
await page.click('#q-bloom');
const manualQ = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().quality);
const badgeText = await page.textContent('#quality-badge');
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/quality-manual-open.png', timeout: 60000 });

// Switch back to Default preset and verify reset
await page.click('[data-quality="default"]');
const backDefaultQ = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().quality);

const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));

await browser.close();
console.log(JSON.stringify({
  ok: errors.length === 0 && defaultQ.id === 'default' && manualQ.id === 'manual' && backDefaultQ.id === 'default',
  noScroll,
  defaultQ: { id: defaultQ.id, dpr: defaultQ.maxPixelRatio, shadow: defaultQ.shadowMapSize, filter: defaultQ.shadowFilter, aniso: defaultQ.requestedAnisotropy, ibl: defaultQ.environmentIBL, bloom: defaultQ.bloomEnabled },
  manualQ: { id: manualQ.id, badgeText, shadow: manualQ.shadowMapSize, filter: manualQ.shadowFilter, aniso: manualQ.requestedAnisotropy, ibl: manualQ.environmentIBL, bloom: manualQ.bloomEnabled },
  backDefaultQ: { id: backDefaultQ.id, shadow: backDefaultQ.shadowMapSize, filter: backDefaultQ.shadowFilter, aniso: backDefaultQ.requestedAnisotropy, ibl: backDefaultQ.environmentIBL, bloom: backDefaultQ.bloomEnabled },
  errors,
}, null, 2));
