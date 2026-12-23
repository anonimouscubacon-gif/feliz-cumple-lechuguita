// QA móvil 390x844 sobre la build de producción (Lechuguita, sin Style.css ni Galería).
import { preview } from 'vite';
import { chromium } from 'playwright';

const OUT = 'qa';
const server = await preview({ preview: { port: 4174, host: '127.0.0.1' } });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['microphone'] });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(`[error] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()}`));
const results = [];
const check = (name, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${name} ${extra}`); };
const app = (fn, arg) => page.evaluate(fn, arg);

await page.goto('http://127.0.0.1:4174/?debug', { waitUntil: 'load' });
await page.waitForSelector('#btn-open:not([disabled])', { timeout: 90000 });
check('cabecera LECHUGUITA 💜💫', (await page.textContent('.top-name .name')).trim() === 'LECHUGUITA 💜💫');
check('panel Style.css eliminado', (await page.$('#editor')) === null);
check('modal galería eliminado', (await page.$('#modal-gallery')) === null);
check('6 botones de escena (sin galería)', (await page.$$('.chip-scene')).length === 6);
await page.tap('#btn-open');
await page.waitForTimeout(500);
check('loader oculto tras tocar', await page.evaluate(() => !document.getElementById('loader') || document.getElementById('loader').classList.contains('hide')));
check('audio desbloqueado (AudioContext running)', await app(() => window.__app.audio.ctx && window.__app.audio.ctx.state === 'running'));

// escena 2: confeti real
await app(() => window.__app.timeline.seek(3.6));
await page.waitForFunction(() => window.__app.timeline.t >= 3.9, { timeout: 15000 });
check('confeti activo tras abrir', await app(() => window.__app.world.particles.activeConfetti > 20));
await page.screenshot({ path: `${OUT}/l-confetti.png` });

// escena 3: solo 2 tesoros (mini pastel + carta, sin cámara Polaroid)
await app(() => { const a = window.__app; a.timeline.jump(2); a.timeline.hold('explore'); });
await page.waitForFunction(() => window.__app.timeline.t >= 6.14, { timeout: 15000 });
check('solo 2 tesoros en el cofre (sin Polaroid)', await app(() => window.__app.world.treasures.items.length === 2 && !window.__app.world.treasures.camera));
await page.screenshot({ path: `${OUT}/l-tesoros.png` });

const pos = (key) => app((k) => {
  const w = window.__app.world; const o = { cake: w.treasures.cake, letter: w.treasures.envelope }[k];
  const v = o.getWorldPosition(new o.position.constructor()); v.y += 0.2; v.project(w.stage.camera);
  const r = document.getElementById('gl').getBoundingClientRect();
  return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
}, key);

let p = await pos('cake');
await page.touchscreen.tap(p.x, p.y);
await page.waitForFunction(() => window.__app.timeline.scene === 3 && window.__app.timeline.t >= 7.49, { timeout: 15000 });
check('tap en mini pastel → escena 4 Pastel', await app(() => window.__app.timeline.scene === 3 && window.__app.world.pose.cake > 0.99));

await page.tap('#btn-blow');
await page.waitForTimeout(2200);
check('soplar apaga las velas', await app(() => !window.__app.world.cake.lit));
await page.screenshot({ path: `${OUT}/l-soplado.png` });
await page.tap('#btn-back');
await page.waitForFunction(() => window.__app.timeline.scene === 2 && window.__app.timeline.t >= 6.14, { timeout: 15000 });

// tap en sobre → carta
p = await pos('letter');
await page.touchscreen.tap(p.x, p.y);
await page.waitForFunction(() => window.__app.timeline.scene === 4, { timeout: 15000 });
await page.waitForTimeout(500);
check('tap en sobre → modal carta visible', await page.evaluate(() => !document.getElementById('modal-letter').hidden));
check('botón fotos en carta eliminado', (await page.$('#btn-let-close')) === null);
const letterTitle = (await page.textContent('#let-title')).trim();
const letterBody = await page.textContent('#letter-body');
check('título exacto de carta', letterTitle === '¡Feliz cumpleaños, Lechuguita! 💜💫', letterTitle);
check('texto completo de carta presente', letterBody.includes('te cague una paloma 💫') && letterBody.includes('¡Que tengas un cumpleaños inolvidable! 💜💫'));
const paperFit = await page.evaluate(() => {
  const el = document.querySelector('.paper');
  return { client: el.clientHeight, scroll: el.scrollHeight };
});
check('carta visible en papel', paperFit.client > 240, `${paperFit.client}px / ${paperFit.scroll}px`);
await page.screenshot({ path: `${OUT}/l-carta.png` });

// edición y restauración de carta
await page.tap('#btn-edit-letter');
await page.fill('#letter-edit', 'Edición rápida para Lechuguita 💜');
await page.tap('#btn-edit-letter');
check('carta guardada en localStorage', await page.evaluate(() => (localStorage.getItem('lechuguita.letter.v1') || '').includes('Edición rápida')));

const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight);
check('sin scroll/desbordamiento global', !overflow);
console.log(results.join('\n'));
console.log(logs.length ? logs.join('\n') : 'consola sin errores');
if (results.some((r) => r.startsWith('FAIL')) || logs.length) process.exitCode = 1;
await browser.close(); await server.close();
