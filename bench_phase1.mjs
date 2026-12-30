import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Sasiv/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1024, height: 600 }, deviceScaleFactor: 1 });
page.on('console', (m) => console.log(`[console:${m.type()}]`, m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));

const t0 = Date.now();
await page.goto('http://127.0.0.1:4175/', { waitUntil: 'domcontentloaded' });
console.log('goto done', Date.now() - t0, 'ms');
await page.waitForFunction(() => window.__AUTUMN_SCENE__?.ready === true, null, { timeout: 60000 });
console.log('ready!', Date.now() - t0, 'ms');
await page.evaluate(() => window.__AUTUMN_SCENE__.pause());
const st = await page.evaluate(() => window.__AUTUMN_SCENE__.getState());
console.log('state:', JSON.stringify({ glbInfo: st.glbInfo, quality: st.quality, warning: st.warning }));
const t1 = Date.now();
await page.evaluate(() => window.__AUTUMN_SCENE__.setQuality('low'));
console.log('low render:', Date.now() - t1, 'ms');
const t2 = Date.now();
await page.evaluate(() => window.__AUTUMN_SCENE__.setQuality('medium'));
console.log('medium render:', Date.now() - t2, 'ms');
await browser.close();
