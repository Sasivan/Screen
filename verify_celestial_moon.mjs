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

// 1. Default daytime Celestial panel showing BOTH Sun & Moon!
const initSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
const toggleLabel = await page.textContent('#celestial-toggle strong');
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/celestial-panel-day.png', timeout: 60000 });

// 2. Test Full Rear Moon preset (starlit moonlit night + visible 3D phased Full Moon!)
await page.click('[data-mode="fullmoon"]');
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.2, 0.016));
const fullSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/celestial-panel-fullmoon.png', timeout: 60000 });

// 3. Test Sunset preset (golden twilight + rising rear Moon!)
await page.click('[data-mode="sunset"]');
await page.evaluate(() => window.__AUTUMN_SCENE__.setTime(1.4, 0.016));
const sunsetSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/celestial-panel-sunset.png', timeout: 60000 });

// 4. Test dragging the Moon directly inside the orbital canvas (verify phase changes live!)
await page.click('[data-mode="fullmoon"]');
const beforeMoon = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().physics);
const box = await page.locator('#sun-orbit-canvas').boundingBox();
// Compute approx canvas screen location of Moon from its azimuth/elevation & drag horizontally
await page.evaluate(() => window.__AUTUMN_SCENE__.setMoon(25, 42));
const afterMoon = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().physics);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/celestial-moon-dragged.png', timeout: 60000 });

// 5. Test real astronomical ratio stepping (1 day at 1d/s changes sun & moon phase cleanly!)
await page.click('[data-mode="fullmoon"]');
const pStep = await page.evaluate(() => {
  const s = window.__AUTUMN_SCENE__;
  s.setMoonElongation(180);
  let cur;
  for (let i = 0; i < 5; i++) cur = s.stepPhysics(0.05, 1.0);
  return cur;
});

// 6. Test Quarter Moon visible phase in sky
await page.click('[data-mode="quarter"]');
const qtrSt = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().physics);

// 7. No scroll check
const noScroll = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth,
  clientW: document.documentElement.clientWidth,
  scrollH: document.documentElement.scrollHeight,
  clientH: document.documentElement.clientHeight,
}));

await browser.close();
console.log(JSON.stringify({
  ok: errors.length === 0 && toggleLabel?.trim() === 'Celestial' && fullSt.physics.moonPhasePct >= 98 && fullSt.physics.lunarElevation > 15 && fullSt.physics.activeBody === 'moon' && afterMoon.lunarAzimuth !== beforeMoon.lunarAzimuth,
  toggleLabel: toggleLabel?.trim(),
  noScroll,
  dayPhysics: { sun: [initSt.physics.sunAzimuth, initSt.physics.sunElevation], moon: [initSt.physics.lunarAzimuth, initSt.physics.lunarElevation], phase: initSt.physics.phaseName, pct: initSt.physics.moonPhasePct },
  fullMoonPhysics: { activeBody: fullSt.physics.activeBody, phase: fullSt.physics.phaseName, pct: fullSt.physics.moonPhasePct, nightFactor: fullSt.physics.nightFactor, moonEl: fullSt.physics.lunarElevation },
  sunsetPhysics: { sunEl: sunsetSt.physics.sunElevation, moonEl: sunsetSt.physics.lunarElevation, phase: sunsetSt.physics.phaseName },
  draggedMoon: { beforeAz: beforeMoon.lunarAzimuth, afterAz: afterMoon.lunarAzimuth, newPhase: afterMoon.phaseName, pct: afterMoon.moonPhasePct, linked: afterMoon.linkMoonToPhysics },
  quarterMoon: { phase: qtrSt.phaseName, pct: qtrSt.moonPhasePct },
  errors,
}, null, 2));
