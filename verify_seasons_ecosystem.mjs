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
try {
  await page.waitForFunction(() => window.__AUTUMN_SCENE__?.ready === true, null, { timeout: 90000 });
} catch (err) {
  console.error('Startup timeout; errors:', errors);
  await browser.close();
  throw err;
}
await page.waitForTimeout(350);
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.pause();
  window.__AUTUMN_SCENE__.setPanelOpen(true);
  window.__AUTUMN_SCENE__.setSectionOpen('sun', false);
  window.__AUTUMN_SCENE__.setSectionOpen('season', true);
  window.__AUTUMN_SCENE__.setSectionOpen('weather', true);
});

// 1. Winter + Clear (100% BARE skeletal twigs, crisp frost base, NOT forced blizzard!)
await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setSeason('winter', true);
  window.__AUTUMN_SCENE__.setWeather('clear', true);
});
await page.waitForTimeout(260);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/perm-winter-clear.png', timeout: 60000 });

// 2. Winter + Heavy Snow (thick snow pillows on bare branches & twigs, deep snowpack!)
await page.evaluate(() => window.__AUTUMN_SCENE__.setWeather('heavy_snow', true));
await page.waitForTimeout(260);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/perm-winter-snow.png', timeout: 60000 });

// 3. Winter + Heavy Rain (rain-on-snow thaw: melted snow, glistening dark bark & glossy wet stone!)
await page.evaluate(() => window.__AUTUMN_SCENE__.setWeather('heavy_rain', true));
await page.waitForTimeout(260);
await page.screenshot({ path: 'C:/sasivan/NextDoor/orca/perm-winter-rain.png', timeout: 60000 });

// 4. Confirm independent moisture values across weather presets
const moistureCheck = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.setWeather('heavy_rain', true);
  const rain = window.__AUTUMN_SCENE__.getState().weather;
  window.__AUTUMN_SCENE__.setWeather('fog', true);
  const fog = window.__AUTUMN_SCENE__.getState().weather;
  window.__AUTUMN_SCENE__.resetEnvironment();
  return {
    rainSnow: rain.snowAccumulation,
    fogAdd: fog.fogAdd,
  };
});

// 5. Revolution -> Month -> Season + Auto Weather Markov transition
const startMonth = await page.evaluate(() => window.__AUTUMN_SCENE__.getState().physics.monthName);
const rev1 = await page.evaluate(() => window.__AUTUMN_SCENE__.stepRevolution(18, 0.05, 10.0));
const rev2 = await page.evaluate(() => window.__AUTUMN_SCENE__.stepRevolution(24, 0.05, 10.0));
const resetState = await page.evaluate(() => {
  window.__AUTUMN_SCENE__.resetEnvironment();
  const s = window.__AUTUMN_SCENE__.getState();
  return { season: s.season.id, weather: s.weather.id, noScroll: document.documentElement.scrollHeight <= document.documentElement.clientHeight };
});

await browser.close();

const ok =
  errors.length === 0 &&
  startMonth === 'Oct' &&
  rev1.autoWeather === true &&
  rev1.season === 'winter' &&
  rev2.season === 'spring' &&
  resetState.season === 'autumn' &&
  resetState.weather === 'clear' &&
  resetState.noScroll;

console.log(JSON.stringify({ ok, startMonth, rev1, rev2, moistureCheck, resetState, errors }, null, 2));
if (!ok) process.exit(1);
