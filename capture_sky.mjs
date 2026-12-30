import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1120, height: 680 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

await page.goto('http://127.0.0.1:4175/', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__AUTUMN_SCENE__ && window.__AUTUMN_SCENE__.ready, { timeout: 25000 });
await page.waitForTimeout(300);
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());

// 1) Pure unobstructed sky shot looking UP above the tree (compare directly to uploaded sky screenshot!)
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setPanelOpen(false);
  window.__AUTUMN_SCENE__.setView([0, 3.2, 6.0], [0, 12.2, -16.0]);
  window.__AUTUMN_SCENE__.setTime(0.0, 0.0);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/sky-lookup.png', animations: 'disabled' });

// 2) Full wide hero view showing tree + crisp Shinkai sky + shredded cirrus + multi-shape leaves
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetView();
  window.__AUTUMN_SCENE__.setPanelOpen(false);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/sky-hero-wide.png', animations: 'disabled' });

// 3) Square 512x512 match view
await page.setViewportSize({ width: 512, height: 512 });
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetView();
  window.__AUTUMN_SCENE__.setPanelOpen(false);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/lettra-live-512.png', animations: 'disabled' });

const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));

await page.evaluate(() => window.__AUTUMN_SCENE__.resume());
console.log(JSON.stringify({ ok: true, noScroll, errors }));
await browser.close();
