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
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.2, 0.016));

// 1. Capture desktop default open panel
const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/sun-studio-open.png' });

// 2. Test inner Sun section toggle
await page.click('#sun-toggle');
const sunExpandedAfter = await page.getAttribute('#sun-toggle', 'aria-expanded');
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/sun-studio-sun-collapsed.png' });
await page.click('#sun-toggle');

// 3. Test master ^ dock toggle (hide all / show all)
await page.click('#dock-toggle');
const dockExpandedAfter = await page.getAttribute('#dock-toggle', 'aria-expanded');
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/sun-studio-dock-hidden.png' });
await page.click('#dock-toggle');

// 4. Test Rotation & Revolution toggles + live orbit canvas drag + golden trail
await page.click('#sun-rotation');
await page.click('#sun-revolution');
const rotOn = await page.getAttribute('#sun-rotation', 'aria-pressed');
const revOn = await page.getAttribute('#sun-revolution', 'aria-pressed');

// Simulate a short golden-hour orbit sweep with trail
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSun(-82, 22, { warmth: 45, intensity: 1.25 });
  window.__AUTUMN_SCENE__.setSun(-45, 34, { warmth: 35, intensity: 1.2 });
  window.__AUTUMN_SCENE__.setSun(-8, 48, { warmth: 20, intensity: 1.15 });
  window.__AUTUMN_SCENE__.setSun(36, 38, { warmth: 15, intensity: 1.15 });
  window.__AUTUMN_SCENE__.setSun(68, 22, { warmth: 55, intensity: 1.25 });
  window.__AUTUMN_SCENE__.setTime(2.6, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/sun-studio-live-orbit.png' });

// 5. Test dragging directly inside the orbit canvas (from right 68° to left −80°)
const beforeDrag = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().sun);
const box = await page.locator('#sun-orbit-canvas').boundingBox();
await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.45);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25, { steps: 6 });
await page.mouse.up();
const afterDrag = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().sun);

// 6. Test Shadows toggle
await page.click('#sun-shadows');
const shadowsOff = await page.getAttribute('#sun-shadows', 'aria-pressed');

// 7. Reset Sun check
await page.click('#sun-reset');
const afterReset = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().sun);

await browser.close();
console.log(JSON.stringify({
  ok: errors.length === 0,
  noScroll,
  sunExpandedAfter,
  dockExpandedAfter,
  rotOn,
  revOn,
  dragChanged: Math.abs(afterDrag.azimuth - beforeDrag.azimuth) > 5,
  shadowsOff,
  resetAz: afterReset.azimuth,
  resetEl: afterReset.elevation,
  errors,
}));
