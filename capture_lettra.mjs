import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

await page.goto('http://127.0.0.1:4175/', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__AUTUMN_SCENE__ && window.__AUTUMN_SCENE__.ready, { timeout: 25000 });
await page.waitForTimeout(300);
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());

// Exact square match screenshot matching lettra.dev reference!
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetView();
  window.__AUTUMN_SCENE__.setTime(0.0, 0.0);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/lettra-live-512.png', animations: 'disabled' });

// Verify real wind & floating leaf movement between t=0s and t=2.0s!
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(2.0, 0.5));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/lettra-motion-t2.png', animations: 'disabled' });

// Resize same page (no extra WebGL context!) for hero wide + turnaround views
await page.setViewportSize({ width: 720, height: 540 });
const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));
const center = await page.evaluate(() => window.__AUTUMN_SCENE__.getTreeCenter());
await page.evaluate(() => window.__AUTUMN_SCENE__.resetView());
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/lettra-hero-wide.png', animations: 'disabled' });

const d = 14.8;
const views = [
  ['back', [center[0], center[1] + 0.2, center[2] - d]],
  ['left', [center[0] - d, center[1] + 0.4, center[2]]],
  ['right', [center[0] + d, center[1] + 0.4, center[2]]],
  ['top', [center[0], center[1] + 15.0, center[2] + 0.9]],
];
for (const [name, pos] of views) {
  await page.evaluate(({ p, t }) => window.__AUTUMN_SCENE__.setView(p, t), { p: pos, t: center });
  await page.screenshot({ path: `C:/sasivan/NextDoor/orca/lettra-turn-${name}.png`, animations: 'disabled' });
}

await page.evaluate(() => window.__AUTUMN_SCENE__.resume());
console.log(JSON.stringify({ ok: true, noScroll, errors }));
await browser.close();
