// QA móvil: sirve dist/ y captura escenas en viewport 390x844 con Chromium (WebGL por software).
import { preview } from 'vite';
import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'qa';
fs.mkdirSync(OUT, { recursive: true });
const times = (process.env.TIMES || '0.3,2.3,4.6,6.3,8.5,12,16,18.3').split(',').map(Number);
const server = await preview({ preview: { port: 4173, host: '127.0.0.1' } });
const url = 'http://127.0.0.1:4173/?debug';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['microphone'] });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()}`));
await page.goto(url, { waitUntil: 'load' });
await page.waitForSelector('#btn-open:not([disabled])', { timeout: 60000 });
await page.screenshot({ path: `${OUT}/00-loader.png` });
console.log('loader count:', await page.textContent('#loader-count'));
await page.tap('#btn-open');
await page.waitForTimeout(800);
await page.evaluate(() => { window.__app.timeline.playing = false; });
for (const t of times) {
  await page.evaluate((t) => window.__app.timeline.seek(t), t);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/s-${t.toFixed(1).padStart(5, '0')}.png` });
}
console.log('fps estimate:', await page.evaluate(() => window.__app.world.stage.fps));
console.log(logs.length ? logs.join('\n') : 'console limpia');
await browser.close();
await server.close();

