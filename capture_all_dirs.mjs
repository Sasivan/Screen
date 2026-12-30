import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 880, height: 560 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

await page.goto('http://127.0.0.1:4175/', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__AUTUMN_SCENE__ && window.__AUTUMN_SCENE__.ready, { timeout: 25000 });
await page.waitForTimeout(250);
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.pause();
  window.__AUTUMN_SCENE__.setPanelOpen(false);
  window.__AUTUMN_SCENE__.setTime(0.0, 0.0);
});

const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));

// Hero shot at t=0s and t=8s to prove live flowing parallax clouds!
await page.evaluate(() => window.__AUTUMN_SCENE__.resetView());
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/alldir-hero.png', animations: 'disabled' });
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(8.0, 0.0));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/alldir-hero-t8.png', animations: 'disabled' });
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(0.0, 0.0));

// Full 360° + Top-Down + Sky Look-Up!
const center = await page.evaluate(() => window.__AUTUMN_SCENE__.getTreeCenter());
const d = 14.2;
const views = [
  ['front', [center[0], center[1] + 0.1, center[2] + d]],
  ['back', [center[0], center[1] + 0.1, center[2] - d]],
  ['left', [center[0] - d, center[1] + 0.3, center[2]]],
  ['right', [center[0] + d, center[1] + 0.3, center[2]]],
  ['top', [center[0], center[1] + 16.5, center[2] + 3.2]],
  ['lookup', [center[0], center[1] - 1.2, center[2] + 11.5]],
];

for (const [name, pos] of views) {
  const tgt = name === 'lookup' ? [center[0], center[1] + 12.0, center[2] - 14.0] : center;
  await page.evaluate(({ p, t }) => window.__AUTUMN_SCENE__.setView(p, t), { p: pos, t: tgt });
  await page.screenshot({ path: `C:/sasivan/NextDoor/orca/alldir-${name}.png`, animations: 'disabled' });
}

await page.evaluate(() => window.__AUTUMN_SCENE__.resume());
console.log(JSON.stringify({ ok: true, noScroll, errors }));
await browser.close();
