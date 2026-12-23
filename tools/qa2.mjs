// QA de interacciones reales en móvil 390x844 sobre la build de producción.
import { preview } from 'vite';
import { chromium } from 'playwright';
import fs from 'node:fs';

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
await page.tap('#btn-open');
await page.waitForTimeout(500);
check('loader oculto tras tocar', await page.evaluate(() => !document.getElementById('loader') || document.getElementById('loader').classList.contains('hide')));
check('audio desbloqueado (AudioContext running)', await app(() => window.__app.audio.ctx && window.__app.audio.ctx.state === 'running'));
check('música buffer decodificado', await app(() => window.__app.audio.duration > 19));

// escena 2: confeti real
await app(() => window.__app.timeline.seek(3.6));
await page.waitForFunction(() => window.__app.timeline.t >= 3.9, { timeout: 15000 });
check('confeti activo tras abrir', await app(() => window.__app.world.particles.activeConfetti > 20), String(await app(() => window.__app.world.particles.activeConfetti)));
await page.screenshot({ path: `${OUT}/i-confetti.png` });

// escena 3: tocar tesoro (espera a pose estable >= 6.15s)
await app(() => { const a = window.__app; a.timeline.jump(2); a.timeline.hold('explore'); });
await page.waitForFunction(() => window.__app.timeline.t >= 6.14, { timeout: 15000 });
const pos = (key) => app((k) => {
  const w = window.__app.world; const o = { cake: w.treasures.cake, photos: w.treasures.camera, letter: w.treasures.envelope }[k];
  const v = o.getWorldPosition(new o.position.constructor()); v.y += 0.2; v.project(w.stage.camera);
  const r = document.getElementById('gl').getBoundingClientRect();
  return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
}, key);
await page.screenshot({ path: `${OUT}/i-tesoros.png` });
let p = await pos('cake');
await page.touchscreen.tap(p.x, p.y);
await page.waitForFunction(() => window.__app.timeline.scene === 3 && window.__app.timeline.t >= 7.49, { timeout: 15000 });
check('tap en mini pastel salta a escena 4 con pastel 100%', await app(() => window.__app.timeline.scene === 3 && window.__app.world.pose.cake > 0.99), `t=${await app(() => window.__app.timeline.t.toFixed(2))}`);

// soplar velas
await page.tap('#btn-blow');
await page.waitForTimeout(2500);
check('soplar apaga las velas', await app(() => !window.__app.world.cake.lit));
check('botón cambia a Encender Velas', (await page.textContent('#btn-blow')).includes('Encender'));
check('confeti tras soplar', await app(() => window.__app.world.particles.activeConfetti > 10));
await page.screenshot({ path: `${OUT}/i-soplado.png` });
await page.tap('#btn-blow');
await page.waitForTimeout(800);
check('encender velas', await app(() => window.__app.world.cake.lit));
// micrófono (dispositivo falso)
await page.tap('#btn-mic');
await page.waitForTimeout(1200);
check('micrófono activo', await page.evaluate(() => document.getElementById('btn-mic').classList.contains('active')));
await page.tap('#btn-mic');
// volver
await page.tap('#btn-back');
await page.waitForFunction(() => window.__app.timeline.scene === 2 && window.__app.timeline.t >= 6.14, { timeout: 15000 });
check('Volver a la Caja → escena 3', await app(() => window.__app.timeline.scene) === 2);

// galería
p = await pos('photos');
await page.touchscreen.tap(p.x, p.y);
await page.waitForTimeout(1600);
check('tap en cámara abre galería', await page.evaluate(() => !document.getElementById('modal-gallery').hidden));
check('galería sin fotos muestra espacios limpios', await page.evaluate(() => document.querySelectorAll('#wheel-ring .polaroid.empty').length >= 3));
fs.mkdirSync('qa/fixtures', { recursive: true });
await page.setInputFiles('#file-input', 'ref/f_004.5.png');
await page.waitForTimeout(2500);
const photos = await page.evaluate(() => document.querySelectorAll('#wheel-ring .polaroid:not(.empty) img').length);
check('foto cargada y guardada en IndexedDB', photos === 1, `imgs=${photos}`);
check('object-fit cover', await page.evaluate(() => getComputedStyle(document.querySelector('#wheel-ring img')).objectFit) === 'cover');
await page.screenshot({ path: `${OUT}/i-galeria.png` });
// swipe táctil: con 1 foto no mueve, pero el handler debe existir sin error
await page.setInputFiles('#file-input', ['ref/f_006.0.png', 'ref/f_008.5.png']);
await page.waitForTimeout(2500);
const box = await (await page.$('#wheel')).boundingBox();
const before = await app(() => window.__app.gallery.target);
const sx0 = before > 0 ? box.x + box.width * 0.2 : box.x + box.width * 0.8;
const sx1 = before > 0 ? box.x + box.width * 0.8 : box.x + box.width * 0.2;
await page.mouse.move(sx0, box.y + 80); await page.mouse.down(); await page.mouse.move(sx1, box.y + 80, { steps: 6 }); await page.mouse.up();
await page.waitForTimeout(600);
check('swipe horizontal cambia de recuerdo', (await app(() => window.__app.gallery.target)) !== before, `${before}→${await app(() => window.__app.gallery.target)}`);
await page.screenshot({ path: `${OUT}/i-galeria3.png` });
// persistencia tras recargar
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('#btn-open:not([disabled])', { timeout: 90000 });
await page.tap('#btn-open');
await page.waitForTimeout(600);
check('fotos persisten tras recargar', (await app(async () => { await window.__app.gallery.load(); return window.__app.gallery.items.length; })) === 3);

// carta
await app(() => window.__app.userJump(5));
await page.waitForTimeout(1200);
check('modal carta visible', await page.evaluate(() => !document.getElementById('modal-letter').hidden));
await page.tap('#btn-edit-letter');
await page.fill('#letter-edit', 'Para Mi Cristalito: texto editado desde el móvil 💜');
await page.tap('#btn-edit-letter');
await page.waitForTimeout(400);
check('carta guardada en localStorage', await page.evaluate(() => (localStorage.getItem('cristalito.letter.v1') || '').includes('editado desde el móvil')));
await page.screenshot({ path: `${OUT}/i-carta.png` });
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('#btn-open:not([disabled])', { timeout: 90000 });
check('carta editada persiste', (await page.textContent('#letter-body')).includes('editado desde el móvil'));

// controles
await page.tap('#btn-open'); await page.waitForTimeout(500);
await page.tap('#c-play'); check('pausa', await app(() => !window.__app.timeline.playing));
await page.tap('#c-play'); check('reanudar', await app(() => window.__app.timeline.playing));
await page.tap('.chip-scene:nth-child(4)'); check('salto a escena 4', await app(() => window.__app.timeline.scene) === 3);
await page.tap('#c-restart'); check('reiniciar', await app(() => window.__app.timeline.t < 0.5 && window.__app.timeline.scene === 0));
await page.tap('#c-sound'); check('silenciar', await app(() => window.__app.audio.muted));
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight);
check('sin scroll/desbordamiento', !overflow);
console.log(results.join('\n'));
console.log(logs.length ? logs.join('\n') : 'consola sin errores');
await browser.close(); await server.close();
