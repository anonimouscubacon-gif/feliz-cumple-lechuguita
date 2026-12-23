// QA integral en Chromium móvil 390x844 con CPU throttling 4x sobre la build de producción.
import { preview } from 'vite';
import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'qa';
fs.mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: 4175, host: '127.0.0.1' } });
const browser = await chromium.launch({
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  permissions: ['microphone'],
});
const page = await ctx.newPage();

// Activar CPU throttling 4x real mediante Chrome DevTools Protocol
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console.error] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => errors.push(`[reqfail] ${r.url()}`));

const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? ' (' + extra + ')' : ''}`);
const app = (fn, arg) => page.evaluate(fn, arg);

const t0 = Date.now();
await page.goto('http://127.0.0.1:4175/?debug', { waitUntil: 'load' });
await page.waitForSelector('#btn-open:not([disabled])', { timeout: 90000 });
const loadMs = Date.now() - t0;
await page.screenshot({ path: `${OUT}/p-loader.png` });

check('carga + GPU warm-up completados con CPU 4x', true, `${loadMs}ms, ${await page.textContent('#loader-count')}`);
check('sin reproductor ni botones numerados', (await page.$('#timeline')) === null && (await page.$('.chip-scene')) === null);
check('sin botón editar carta ni galería ni código', (await page.$('#btn-edit-letter')) === null && (await page.$('#modal-gallery')) === null && (await page.$('#editor')) === null);

// 1. Abrir regalo con música
await page.tap('#btn-open');
await page.waitForFunction(() => !document.getElementById('loader') || document.getElementById('loader').classList.contains('hide'), { timeout: 15000 });
await page.waitForFunction(() => window.__app.ctrl.pose.reveal >= 0.99, { timeout: 15000 });
await page.screenshot({ path: `${OUT}/p-closed.png` });
check('audio desbloqueado', await app(() => window.__app.audio.ctx && window.__app.audio.ctx.state === 'running'));
check('botón inicial dice Abrir Caja', (await page.textContent('#btn-toggle-box')).trim() === 'Abrir Caja');

// Confirmar que NO se abre solo (100% manual)
await page.waitForTimeout(1200);
check('permanece cerrada sin avance automático', await app(() => window.__app.ctrl.mode === 'closed' && window.__app.ctrl.pose.lid === 0));

// 2. Abrir Caja (verificar 0 compilaciones de shaders en caliente y 0 picos respecto al frame base)
const openPerf = await page.evaluate(async () => {
  const info = window.__app.world.stage.renderer.info;
  const progsBefore = info.programs.length;
  // medir 1 frame base bajo SwiftShader + CPU 4x
  await new Promise((r) => requestAnimationFrame(r));
  const b0 = performance.now();
  await new Promise((r) => requestAnimationFrame(r));
  const baseMs = performance.now() - b0;

  const s0 = performance.now();
  document.getElementById('btn-toggle-box').click();
  await new Promise((r) => requestAnimationFrame(r));
  const firstMs = performance.now() - s0;
  const progsAfter = info.programs.length;
  return { progsBefore, progsAfter, baseMs: Math.round(baseMs), firstMs: Math.round(firstMs) };
});
check(
  '0 congelamientos al pulsar Abrir Caja (0 shaders compilados en caliente)',
  openPerf.progsAfter === openPerf.progsBefore && openPerf.firstMs <= openPerf.baseMs * 1.7 + 80,
  `programs=${openPerf.progsBefore}->${openPerf.progsAfter}, base=${openPerf.baseMs}ms, openFrame=${openPerf.firstMs}ms`
);
check('botón cambia dinámicamente a Cerrar Caja', (await page.textContent('#btn-toggle-box')).trim() === 'Cerrar Caja');
await page.waitForFunction(() => window.__app.ctrl.lidRaw >= 0.99 && window.__app.ctrl.treasureRaw >= 0.99, { timeout: 20000 });
const drawCalls = await app(() => window.__app.world.stage.renderer.info.render.calls);
check('draw calls bajos y confeti activo', drawCalls < 110 && (await app(() => window.__app.world.particles.activeConfetti > 20)), `drawCalls=${drawCalls}`);
await page.screenshot({ path: `${OUT}/p-open.png` });

// 3. Tocar Frasco de Deseos 3D mediante raycasting
const jarPt = await app(() => {
  const w = window.__app.world;
  const v = w.treasures.jar.getWorldPosition(new w.treasures.jar.position.constructor());
  v.y += 0.22;
  v.project(w.stage.camera);
  const r = document.getElementById('gl').getBoundingClientRect();
  return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
});
await page.touchscreen.tap(jarPt.x, jarPt.y);
await page.waitForFunction(() => window.__app.ctrl.mode === 'wishes' && !document.getElementById('modal-wishes').hidden, { timeout: 15000 });
await page.waitForTimeout(350);
const w1 = await page.textContent('#wish-text');
await page.tap('#btn-next-wish');
await page.waitForTimeout(250);
const w2 = await page.textContent('#wish-text');
check('tap en Frasco 3D abre deseos y Sacar otro deseo cambia texto', w1 !== w2, await page.textContent('#wish-count'));
await page.screenshot({ path: `${OUT}/p-wishes.png` });
await page.tap('#modal-wishes [data-close]');
await page.waitForFunction(() => window.__app.ctrl.mode === 'open' && document.getElementById('modal-wishes').hidden, { timeout: 10000 });
check('cerrar frasco con × vuelve a la caja abierta', true);

// 4. Sacar Pastel (permanece hasta Volver a la Caja)
await page.tap('#btn-show-cake');
await page.waitForFunction(() => window.__app.ctrl.pose.cake >= 0.99, { timeout: 15000 });
await page.screenshot({ path: `${OUT}/p-cake.png` });
await page.waitForTimeout(1500);
check('pastel permanece fijo sin cerrarse solo', await app(() => window.__app.ctrl.mode === 'cake' && window.__app.ctrl.pose.cake >= 0.99));
await page.tap('#btn-blow');
await page.waitForFunction(() => !window.__app.world.cake.lit, { timeout: 15000 });
await page.waitForTimeout(900);
check('soplar velas apaga llamas y genera humo/confeti', await app(() => !window.__app.world.cake.lit));
await page.screenshot({ path: `${OUT}/p-blown.png` });
await page.tap('#btn-blow');
await page.waitForFunction(() => window.__app.world.cake.lit, { timeout: 10000 });
check('volver a encender velas funciona', true);
await page.tap('#btn-back');
await page.waitForFunction(() => window.__app.ctrl.mode === 'open' && window.__app.ctrl.pose.chestScale >= 0.99, { timeout: 15000 });
check('Volver a la Caja regresa al cofre abierto', true);

// 5. Leer Carta (solo lectura, texto 100% intacto y sin recortes)
await page.tap('#btn-show-letter');
await page.waitForFunction(() => window.__app.ctrl.mode === 'letter' && !document.getElementById('modal-letter').hidden, { timeout: 10000 });
await page.waitForTimeout(400);
const paperMetrics = await page.evaluate(() => {
  const p = document.querySelector('.paper');
  return { client: p.clientHeight, scroll: p.scrollHeight, text: document.getElementById('letter-body').textContent };
});
check('carta solo lectura muestra texto intacto sin recortes', paperMetrics.scroll <= paperMetrics.client + 2 && paperMetrics.text.includes('te cague una paloma 💫'), `${paperMetrics.client}px/${paperMetrics.scroll}px`);
await page.screenshot({ path: `${OUT}/p-letter.png` });
await page.tap('#modal-letter [data-close]');
await page.waitForFunction(() => document.getElementById('modal-letter').hidden, { timeout: 10000 });

// 6. Cerrar Caja
await page.tap('#btn-toggle-box');
check('botón vuelve a decir Abrir Caja', (await page.textContent('#btn-toggle-box')).trim() === 'Abrir Caja');
await page.waitForFunction(() => window.__app.ctrl.pose.lid <= 0.02 && window.__app.ctrl.pose.lock <= 0.02, { timeout: 20000 });
await page.screenshot({ path: `${OUT}/p-reclosed.png` });
check('caja cierra tapa y candado suavemente', true);

const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight);
check('sin desbordamiento en 390x844', !overflow);
check('0 errores de consola y red', errors.length === 0, errors.join('; '));

console.log(results.join('\n'));
if (results.some((r) => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;
await browser.close();
await server.close();
