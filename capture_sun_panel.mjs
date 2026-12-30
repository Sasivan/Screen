import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1120, height: 700 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

await page.goto('http://127.0.0.1:4175/', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__AUTUMN_SCENE__ && window.__AUTUMN_SCENE__.ready, { timeout: 25000 });
await page.waitForTimeout(300);
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());

// Verify toggle button collapses and re-opens cleanly
const expandedInitial = await page.getAttribute('#sun-toggle', 'aria-expanded');
await page.click('#sun-toggle');
const expandedAfterClose = await page.getAttribute('#sun-toggle', 'aria-expanded');
await page.click('#sun-toggle');
const expandedAfterOpen = await page.getAttribute('#sun-toggle', 'aria-expanded');

const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));

// Default Match Ref with open right Sun panel
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetView();
  window.__AUTUMN_SCENE__.setSun(-56, 34);
  window.__AUTUMN_SCENE__.setTime(0.0, 0.0);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/sun-panel-desktop.png', animations: 'disabled' });

// Capture 4 live sun direction presets (panel closed for clean tree inspection)
await page.evaluate(() => window.__AUTUMN_SCENE__.setPanelOpen(false));
const presets = [
  ['left', -56, 34],
  ['noon', 0, 76],
  ['right', 56, 34],
  ['sunset', -78, 17],
];
for (const [name, az, el] of presets) {
  await page.evaluate(({ az, el }) => window.__AUTUMN_SCENE__.setSun(az, el), { az, el });
  await page.screenshot({ path: `C:/sasivan/NextDoor/orca/sun-preset-${name}.png`, animations: 'disabled' });
}

await page.evaluate(() => window.__AUTUMN_SCENE__.resume());
console.log(JSON.stringify({ ok: true, toggle: [expandedInitial, expandedAfterClose, expandedAfterOpen], noScroll, errors }));
await browser.close();
