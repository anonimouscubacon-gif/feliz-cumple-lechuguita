import { Configuration } from './Configuration.js';
import { Timeline, SCENE_DEFS } from './Timeline.js';
import { AudioManager } from './AudioManager.js';
import { loadAssets } from './Loader.js';
import { World } from '../three/World.js';
import { CodePanel } from '../components/CodePanel.js';
import { Gallery } from '../components/Gallery.js';
import { Letter } from '../components/Letter.js';
import { haptic, fullscreenSupported, toggleFullscreen, webglAvailable } from '../utils/device.js';

const $ = (id) => document.getElementById(id);

const HINTS = {
  0: '',
  1: '',
  2: 'Toca un tesoro: 🎂 pastel · 📷 recuerdos · 💌 carta',
  3: '', 4: '', 5: '', 6: '',
};

export class App {
  constructor() {
    this.audio = new AudioManager();
    this.timeline = new Timeline(Configuration.timing.scenes, Configuration.timing.total);
    this.timeline.playing = false;
    this.world = null;
    this.lastT = 0;
    this.openModal = null;
    this.micOn = false;
    this.events = [
      { t: 2.65, fn: () => this.audio.sfx('unlock') },
      { t: 3.25, fn: () => this.audio.sfx('creak') },
      { t: 3.75, fn: () => { this.world.confettiFromChest(200); this.audio.sfx('pop'); this.audio.sfx('chime'); haptic([20, 30, 20]); } },
      { t: 4.3, fn: () => { this.world.confettiFromChest(80); this.audio.sfx('pop'); } },
      { t: 18.6, fn: () => this.audio.sfx('tap') },
    ];
  }

  toast(msg, ms = 2600) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('show'), ms);
  }

  async boot() {
    const barFill = $('bar-fill'), count = $('loader-count'), btn = $('btn-open'), err = $('loader-err');
    if (!webglAvailable()) {
      err.hidden = false; err.textContent = 'Tu navegador no soporta WebGL. Prueba con Chrome o Safari actualizados.';
      count.textContent = ''; return;
    }
    try {
      const { textures, audioData } = await loadAssets((done, total) => {
        barFill.style.width = `${(done / total) * 100}%`;
        count.textContent = `${done} / ${total} recursos`;
      });
      this.audioData = audioData;
      this.world = new World($('gl'), $('stage'), textures);
    } catch (e) {
      console.error(e);
      err.hidden = false; err.textContent = 'No se pudo cargar el regalo. Revisa tu conexión y recarga.';
      return;
    }
    this.buildUi();
    this.loop = this.loop.bind(this);
    this.prev = performance.now();
    requestAnimationFrame(this.loop);
    btn.disabled = false;
    btn.addEventListener('click', () => this.start());
    $('loader').classList.add('ready');
  }

  buildUi() {
    this.code = new CodePanel($('code'));
    const hold = () => this.interact();
    this.gallery = new Gallery({ ring: $('wheel-ring'), caption: $('wheel-caption'), input: $('file-input'), uploadBtn: $('btn-upload'), toast: (m) => this.toast(m), onInteract: hold, audio: this.audio });
    this.gallery.load();
    this.letter = new Letter({ title: $('let-title'), body: $('letter-body'), sign: $('letter-sign'), textarea: $('letter-edit'), editBtn: $('btn-edit-letter'), toast: (m) => this.toast(m), onInteract: hold });

    // escenas / controles
    const row = $('scene-row');
    SCENE_DEFS.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'chip-scene'; b.textContent = s.id; b.setAttribute('aria-label', `Escena ${s.id}: ${s.label}`); b.title = s.label;
      b.addEventListener('click', () => { this.userJump(i); });
      row.appendChild(b);
    });
    const ticks = $('tl-ticks');
    Configuration.timing.scenes.slice(1).forEach((s) => { const k = document.createElement('i'); k.style.left = `${(s / Configuration.timing.total) * 100}%`; ticks.appendChild(k); });
    $('c-play').addEventListener('click', () => this.togglePlay());
    $('c-restart').addEventListener('click', () => { haptic(); this.restart(); });
    $('c-sound').addEventListener('click', () => this.toggleSound());
    this.bindTimelineScrub();
    if (fullscreenSupported()) { const f = $('btn-fs'); f.hidden = false; f.addEventListener('click', () => toggleFullscreen().catch(() => {})); }

    // cofre: arrastrar para orbitar, tap en tesoros
    this.bindCanvas();
    // cake
    const press = () => { this.timeline.hold('cake'); };
    $('btn-blow').addEventListener('click', () => { haptic(); press(); this.blow(); });
    $('btn-mic').addEventListener('click', () => { haptic(); press(); this.toggleMic(); });
    $('btn-back').addEventListener('click', () => { haptic(); this.backToChest(); });
    // modales
    document.querySelectorAll('.modal [data-close]').forEach((b) => b.addEventListener('click', () => { haptic(); this.closeAndExplore(); }));
    $('btn-gal-close').addEventListener('click', () => { haptic([15, 30, 15]); this.world.confettiFromChest(160); this.audio.sfx('cheer'); this.timeline.jump(5); });
    $('btn-let-close').addEventListener('click', () => { haptic(); this.timeline.jump(4); this.interact(); });
    ['modal-gallery', 'modal-letter'].forEach((id) => $(id).addEventListener('pointerdown', () => this.interact()));

    this.timeline.on('scene', (s, prev) => this.onScene(s, prev));
    this.timeline.on('seek', (t) => { this.lastT = t; });
    this.timeline.on('loop', () => { this.lastT = 0; this.audio.playMusic(0); this.world.cake.relight(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.audio.pause(); else if (this.timeline.playing) this.audio.resume(); });
    this.updateButtons();
    this.onScene(0, -1);
    if (new URLSearchParams(location.search).has('debug')) window.__app = this;
  }

  async start() {
    const btn = $('btn-open');
    btn.disabled = true; haptic(25);
    // el desbloqueo de audio debe ocurrir dentro del gesto táctil
    try { await this.audio.unlock(this.audioData); } catch (e) { console.warn('audio', e); }
    $('loader').classList.add('hide');
    setTimeout(() => $('loader').remove(), 700);
    this.timeline.restart();
    this.timeline.playing = true;
    this.audio.playMusic(0);
    this.updateButtons();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  /* ---------- interacción ---------- */
  interact() { if (this.timeline.scene >= 3 && this.timeline.scene <= 5) this.timeline.hold('user'); }

  userJump(i) {
    haptic(); this.audio.sfx('tap');
    this.timeline.jump(i);
    if (!this.timeline.playing) this.timeline.playing = true;
    this.audio.resume();
    if (i === 2) this.timeline.hold('explore');
    if (i >= 3 && i <= 5) this.timeline.hold('user');
    this.updateButtons();
  }

  backToChest() {
    this.timeline.jump(2); this.timeline.hold('explore');
  }
  closeAndExplore() {
    this.letter.stopEditing();
    this.timeline.jump(2); this.timeline.hold('explore');
  }

  togglePlay() {
    haptic();
    if (this.timeline.holds.size) { this.timeline.clearHolds(); this.timeline.playing = true; }
    else this.timeline.toggle();
    if (this.timeline.playing) this.audio.resume(); else this.audio.pause();
    this.updateButtons();
  }
  restart() {
    this.timeline.restart(); this.audio.resume(); this.audio.playMusic(0); this.world.cake.relight(); this.updateButtons();
  }
  toggleSound() {
    this.audio.setMuted(!this.audio.muted);
    $('c-sound').textContent = this.audio.muted ? '🔇' : '🔊';
    $('c-sound').setAttribute('aria-pressed', String(this.audio.muted));
    haptic(8);
  }

  bindTimelineScrub() {
    const el = $('timeline');
    const set = (e) => {
      const r = el.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      this.timeline.seek(k * Configuration.timing.total);
      this.timeline.clearHolds(); this.world.cake.relight();
    };
    let on = false;
    el.addEventListener('pointerdown', (e) => { on = true; el.setPointerCapture(e.pointerId); set(e); });
    el.addEventListener('pointermove', (e) => { if (on) set(e); });
    const end = () => { if (!on) return; on = false; if (this.timeline.playing) this.audio.playMusic(this.timeline.t); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') this.timeline.seek(this.timeline.t + 1);
      if (e.key === 'ArrowLeft') this.timeline.seek(this.timeline.t - 1);
    });
  }

  bindCanvas() {
    const cv = $('gl');
    let st = null;
    cv.addEventListener('pointerdown', (e) => { st = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }; cv.setPointerCapture(e.pointerId); this.world.stage.orbit.dragging = true; });
    cv.addEventListener('pointermove', (e) => {
      if (!st) return;
      if (Math.hypot(e.clientX - st.x, e.clientY - st.y) > 8) st.moved = true;
      if (st.moved) this.world.stage.dragBy(e.clientX - st.lx, e.clientY - st.ly);
      st.lx = e.clientX; st.ly = e.clientY;
    });
    const end = (e) => {
      if (!st) return;
      this.world.stage.orbit.dragging = false;
      if (!st.moved && e.type === 'pointerup') this.tapScene(e.clientX, e.clientY);
      st = null;
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }

  tapScene(x, y) {
    if (this.world.pose.chestScale < 0.9 || this.world.treasures.root.visible === false) return;
    const act = this.world.stage.pick(x, y, this.world.interactive);
    if (!act) return;
    haptic(18); this.audio.sfx('tap'); this.world.treasures.tap(act);
    const idx = { cake: 3, photos: 4, letter: 5 }[act];
    setTimeout(() => { this.timeline.jump(idx); this.timeline.hold(act === 'cake' ? 'cake' : 'user'); this.audio.resume(); this.timeline.playing = true; this.updateButtons(); }, 260);
  }

  /* ---------- pastel ---------- */
  blow() {
    const cake = this.world.cake;
    if (cake.lit) {
      cake.blowOut(); this.audio.sfx('blow'); haptic([30, 40, 60]);
      setTimeout(() => { this.world.confettiFromCake(150); this.audio.sfx('cheer'); haptic([20, 20, 20]); this.toast('¡Pide un deseo, Mi Cristalito! 💜✨', 3200); }, 700);
    } else { cake.relight(); this.audio.sfx('chime'); }
    this.refreshBlowBtn();
  }
  refreshBlowBtn() { $('btn-blow').textContent = this.world.cake.lit ? 'Soplar Velas' : 'Encender Velas'; }
  async toggleMic() {
    if (this.micOn) { this.audio.stopMic(); this.micOn = false; $('btn-mic').classList.remove('active'); this.toast('Micrófono apagado'); return; }
    if (!this.audio.ctx) { await this.audio.unlock(this.audioData).catch(() => {}); }
    try {
      await this.audio.startMic(() => { if (this.world.cake.lit) { this.blow(); this.audio.stopMic(); this.micOn = false; $('btn-mic').classList.remove('active'); } });
      this.micOn = true; $('btn-mic').classList.add('active'); this.toast('Escuchando… sopla fuerte hacia el micrófono 🎤', 3500);
    } catch (e) {
      this.toast('No pude usar el micrófono. Toca "Soplar Velas" 🕯️', 3500);
    }
  }

  /* ---------- escenas ---------- */
  onScene(s, prev) {
    const cakeActions = $('cake-actions');
    cakeActions.hidden = s !== 3;
    $('hint').textContent = HINTS[s] || '';
    $('hint').classList.toggle('show', !!HINTS[s]);
    if (s !== 3 && this.micOn) { this.audio.stopMic(); this.micOn = false; $('btn-mic').classList.remove('active'); }
    if (s === 3 && prev !== 3) { this.world.cake.relight(); this.refreshBlowBtn(); }
    if (s !== 3) this.timeline.release('cake');
    if (s !== 2) this.timeline.release('explore');
    if (s !== 3 && s !== 4 && s !== 5) this.timeline.release('user');
    this.setModal(s === 4 ? 'modal-gallery' : s === 5 ? 'modal-letter' : null);
    if (s === 0) { this.world.cake.relight(); this.refreshBlowBtn(); }
    this.world.stage.orbit.enabled = s < 3 || s === 6;
    document.querySelectorAll('.chip-scene').forEach((c, i) => c.classList.toggle('on', i === s));
    if (s === 4) this.gallery.layout();
  }
  setModal(id) {
    ['modal-gallery', 'modal-letter'].forEach((m) => {
      const el = $(m); const show = m === id;
      if (!show && !el.hidden) { el.classList.remove('in'); el.hidden = true; if (m === 'modal-letter') this.letter.stopEditing(); }
      if (show && el.hidden) { el.hidden = false; requestAnimationFrame(() => el.classList.add('in')); }
    });
    this.openModal = id;
  }

  updateButtons() {
    const playing = this.timeline.playing && this.timeline.holds.size === 0;
    $('c-play').textContent = playing ? '⏸' : '▶';
    $('c-play').setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
  }

  /* ---------- bucle ---------- */
  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (now - this.prev) / 1000); this.prev = now;
    const tl = this.timeline;
    const before = tl.t;
    tl.update(dt);
    const t = tl.t;
    // eventos puntuales (solo cuando el tiempo avanza de forma continua)
    if (tl.advancing && t > before) this.events.forEach((e) => { if (before < e.t && t >= e.t) e.fn(); });
    this.lastT = t;
    this.world.update(t, dt);
    this.code.update(t);
    $('tl-fill').style.width = `${(t / tl.total) * 100}%`;
    $('timeline').setAttribute('aria-valuenow', t.toFixed(1));
    if (this._playIcon !== (tl.running)) { this._playIcon = tl.running; this.updateButtons(); }
  }
}
