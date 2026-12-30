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

// 1. Day (Ref)
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/dn-day.png', timeout: 60000 });

// 2. Sunset
await page.click('[data-mode="sunset"]');
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.2, 0.016));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/dn-sunset.png', timeout: 60000 });

// 3. Dusk (rose-violet twilight + first stars)
await page.click('[data-mode="dusk"]');
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.4, 0.016));
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/dn-dusk.png', timeout: 60000 });

// 4. Full Rear Moon (starlit velvet night + Milky Way + moonlit canopy + visible Full Moon!)
await page.click('[data-mode="fullmoon"]');
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.6, 0.016));
const fullSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().physics);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/dn-fullmoon.png', timeout: 60000 });

// 5. New Moon (deep moonless starlight + Milky Way)
await page.click('[data-mode="newmoon"]');
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.8, 0.016));
const newSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().physics);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/dn-newmoon.png', timeout: 60000 });

// 6. Look-Up test toward Full Moon using widened maxPolarAngle (camera low looking UP!)
await page.click('[data-mode="fullmoon"]');
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setDockOpen(false);
  window.__AUTUMN_SCENE__.setView([4.5, -1.5, 11.2], [-3.2, 7.2, -9.5]);
  window.__AUTUMN_SCENE__.setTime(2.0, 0.016);
});
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/dn-lookup.png', timeout: 60000 });

await browser.close();
console.log(JSON.stringify({
  ok: errors.length === 0 && fullSt.moonPhasePct >= 98 && newSt.moonPhasePct <= 5,
  fullMoon: { az: fullSt.lunarAzimuth, el: fullSt.lunarElevation, phase: fullSt.phaseName, pct: fullSt.moonPhasePct, body: fullSt.activeBody },
  newMoon: { az: newSt.lunarAzimuth, el: newSt.lunarElevation, phase: newSt.phaseName, pct: newSt.moonPhasePct, body: newSt.activeBody },
  errors,
}, null, 2));
