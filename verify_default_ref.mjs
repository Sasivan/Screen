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
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.0, 0.016));

// Capture Default opening view (must match [Image #1]!)
const st = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/quality-default-ref.png', timeout: 60000 });

// Open Quality module to verify Classic (Ref) | GLB Mesh toggle & Manual bars
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSectionOpen('sun', false);
  window.__AUTUMN_SCENE__.setSectionOpen('quality', true);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/quality-panel-final.png', timeout: 60000 });

// Verify GLB switch works cleanly
await page.click('[data-source="glb"]');
const glbSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());

// Verify Default button restores Classic (Ref) + default quality
await page.click('[data-quality="default"]');
const backSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());

await browser.close();
console.log(JSON.stringify({
  ok: errors.length === 0 && st.source === 'classic' && st.quality.id === 'default' && glbSt.source === 'glb' && glbSt.quality.id === 'manual' && backSt.source === 'classic' && backSt.quality.id === 'default',
  defaultSource: st.source,
  defaultQuality: st.quality.id,
  glbInstances: st.glbInfo?.totalInstances,
  switchedSource: glbSt.source,
  switchedQuality: glbSt.quality.id,
  restoredSource: backSt.source,
  restoredQuality: backSt.quality.id,
  errors,
}, null, 2));
