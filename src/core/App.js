import { ManualController } from './ManualController.js';
import { AudioManager } from './AudioManager.js';
import { loadAssets } from './Loader.js';
import { World } from '../three/World.js';
import { Letter } from '../components/Letter.js';
import { Wishes } from '../components/Wishes.js';
import { haptic, fullscreenSupported, toggleFullscreen, webglAvailable } from '../utils/device.js';

const $ = (id) => document.getElementById(id);

const HINTS = {
  closed: 'Toca el cofre o pulsa "Abrir Caja" ✨',
  open: 'Toca un regalo: 🎂 pastel · 💌 carta · ✨ deseos',
  cake: '',
  letter: '',
  wishes: '',
};

export class App {
  constructor() {
    this.audio = new AudioManager();
    this.ctrl = new ManualController();
    this.world = null;
    this.micOn = false;
    this.started = false;
    this.loopActive = false;
    this.raf = 0;
  }

  toast(msg, ms = 2600) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('show'), ms);
  }

  async boot() {
    const barFill = $('bar-fill'), count = $('loader-count'), btn = $('btn-open'), err = $('loader-err'), sub = $('loader-sub');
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
      if (sub) sub.textContent = 'Afinando luces y reflejos 3D…';
      await this.world.warmup(this.ctrl);
      if (sub) sub.textContent = '¡Tu regalo está listo!';
    } catch (e) {
      console.error(e);
      err.hidden = false; err.textContent = 'No se pudo cargar el regalo. Revisa tu conexión y recarga.';
      return;
    }
    this.buildUi();
    this.loop = this.loop.bind(this);
    this.startLoop();
    btn.disabled = false;
    btn.addEventListener('click', () => this.start());
    $('loader').classList.add('ready');
  }

  buildUi() {
    this.letter = new Letter({ title: $('let-title'), body: $('letter-body'), sign: $('letter-sign') });
    this.wishes = new Wishes({
      textEl: $('wish-text'),
      countEl: $('wish-count'),
      nextBtn: $('btn-next-wish'),
      cardEl: $('wish-paper'),
      onNext: () => {
        haptic(14);
        this.audio.sfx('chime');
        this.world.confettiFromChest(55);
      },
    });

    // Barra inferior 100 % manual
    $('btn-toggle-box').addEventListener('click', () => {
      haptic(15);
      this.ctrl.toggleBox();
    });
    $('btn-show-cake').addEventListener('click', () => {
      haptic(15);
      this.audio.sfx('tap');
      this.ctrl.openCake();
    });
    $('btn-show-letter').addEventListener('click', () => {
      haptic(15);
      this.audio.sfx('tap');
      this.ctrl.openLetter();
    });
    $('btn-show-wishes').addEventListener('click', () => {
      haptic([15, 25, 15]);
      this.audio.sfx('chime');
      this.ctrl.openWishes();
      this.world.confettiFromChest(75);
    });
    $('c-sound').addEventListener('click', () => this.toggleSound());

    if (fullscreenSupported()) {
      const f = $('btn-fs'); f.hidden = false;
      f.addEventListener('click', () => toggleFullscreen().catch(() => {}));
    }

    // Interacción táctil 3D (órbita + tap sobre cofre / 3 tesoros)
    this.bindCanvas();

    // Acciones del pastel (permanece en pantalla hasta pulsar Volver a la Caja u otro botón)
    $('btn-blow').addEventListener('click', () => { haptic(); this.blow(); });
    $('btn-mic').addEventListener('click', () => { haptic(); this.toggleMic(); });
    $('btn-back').addEventListener('click', () => {
      haptic(14);
      this.audio.sfx('tap');
      this.ctrl.openBox();
    });

    // Cerrar modales solo cuando ella pulse ×
    document.querySelectorAll('.modal [data-close]').forEach((b) =>
      b.addEventListener('click', () => {
        haptic(12);
        this.audio.sfx('tap');
        this.ctrl.openBox();
      })
    );

    // Eventos sonoros y de partículas sincronizados con la física de la caja
    this.ctrl.on('unlock', () => this.audio.sfx('unlock'));
    this.ctrl.on('creak', () => this.audio.sfx('creak'));
    this.ctrl.on('burst', () => {
      this.world.confettiFromChest(200);
      this.audio.sfx('pop');
      this.audio.sfx('chime');
      haptic([20, 30, 20]);
    });
    this.ctrl.on('closeTap', () => this.audio.sfx('tap'));
    this.ctrl.on('mode', (mode, prev) => this.onModeChange(mode, prev));

    // Pausa real de loop WebGL y audio en segundo plano
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopLoop();
        this.audio.pause();
      } else {
        this.startLoop();
        if (this.started && !this.audio.muted) this.audio.resume();
      }
    });

    this.onModeChange('closed', null);
    if (new URLSearchParams(location.search).has('debug')) window.__app = this;
  }

  async start() {
    const btn = $('btn-open');
    btn.disabled = true; haptic(25);
    this.started = true;
    try { await this.audio.unlock(this.audioData); } catch (e) { console.warn('audio', e); }
    $('loader').classList.add('hide');
    setTimeout(() => { const l = $('loader'); if (l) l.remove(); }, 700);
    this.ctrl.revealRaw = 0;
    this.audio.playMusic(0);
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  toggleSound() {
    this.audio.setMuted(!this.audio.muted);
    $('c-sound').textContent = this.audio.muted ? '🔇' : '🔊';
    $('c-sound').setAttribute('aria-pressed', String(this.audio.muted));
    haptic(8);
  }

  bindCanvas() {
    const cv = $('gl');
    let st = null;
    cv.addEventListener('pointerdown', (e) => {
      st = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
      cv.setPointerCapture(e.pointerId);
      this.world.stage.orbit.dragging = true;
    });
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
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  }

  tapScene(x, y) {
    if (this.ctrl.mode === 'closed') {
      const hitBox = this.world.stage.pick(x, y, this.world.boxTargets);
      if (hitBox === 'box') {
        haptic(18);
        this.ctrl.openBox();
      }
      return;
    }
    if (this.ctrl.mode !== 'open' || this.ctrl.pose.chestScale < 0.85 || !this.world.treasures.root.visible) return;
    const act = this.world.stage.pick(x, y, this.world.treasureTargets);
    if (!act) return;
    haptic(18);
    this.audio.sfx(act === 'wishes' ? 'chime' : 'tap');
    this.world.treasures.tap(act);
    setTimeout(() => {
      if (act === 'cake') this.ctrl.openCake();
      else if (act === 'letter') this.ctrl.openLetter();
      else if (act === 'wishes') {
        this.ctrl.openWishes();
        this.world.confettiFromChest(75);
      }
    }, 220);
  }

  /* ---------- pastel ---------- */
  blow() {
    const cake = this.world.cake;
    if (cake.lit) {
      cake.blowOut(); this.audio.sfx('blow'); haptic([30, 40, 60]);
      setTimeout(() => {
        this.world.confettiFromCake(150);
        this.audio.sfx('cheer');
        haptic([20, 20, 20]);
        this.toast('¡Pide un deseo, Lechuguita! 💜✨', 3200);
      }, 700);
    } else {
      cake.relight();
      this.audio.sfx('chime');
    }
    this.refreshBlowBtn();
  }
  refreshBlowBtn() { $('btn-blow').textContent = this.world.cake.lit ? 'Soplar Velas' : 'Encender Velas'; }
  async toggleMic() {
    if (this.micOn) {
      this.audio.stopMic(); this.micOn = false;
      $('btn-mic').classList.remove('active');
      this.toast('Micrófono apagado');
      return;
    }
    if (!this.audio.ctx) { await this.audio.unlock(this.audioData).catch(() => {}); }
    try {
      await this.audio.startMic(() => {
        if (this.world.cake.lit) {
          this.blow();
          this.audio.stopMic();
          this.micOn = false;
          $('btn-mic').classList.remove('active');
        }
      });
      this.micOn = true; $('btn-mic').classList.add('active');
      this.toast('Escuchando… sopla fuerte hacia el micrófono 🎤', 3500);
    } catch {
      this.toast('No pude usar el micrófono. Toca "Soplar Velas" 🕯️', 3500);
    }
  }

  /* ---------- actualización de UI solo en cambios de modo (cero escrituras DOM por frame) ---------- */
  onModeChange(mode, prev) {
    const boxBtn = $('btn-toggle-box');
    const isOpen = this.ctrl.isBoxOpen;
    boxBtn.textContent = isOpen ? 'Cerrar Caja' : 'Abrir Caja';
    boxBtn.classList.toggle('is-open', isOpen);

    $('btn-show-cake').classList.toggle('active', mode === 'cake');
    $('btn-show-letter').classList.toggle('active', mode === 'letter');
    $('btn-show-wishes').classList.toggle('active', mode === 'wishes');

    $('cake-actions').hidden = mode !== 'cake';
    if (mode !== 'cake' && this.micOn) {
      this.audio.stopMic(); this.micOn = false;
      $('btn-mic').classList.remove('active');
    }
    if (mode === 'cake' && prev !== 'cake') {
      this.world.cake.relight();
      this.refreshBlowBtn();
    }

    const hintText = HINTS[mode] || '';
    $('hint').textContent = hintText;
    $('hint').classList.toggle('show', !!hintText);

    this.setModal(mode === 'letter' ? 'modal-letter' : mode === 'wishes' ? 'modal-wishes' : null);
    this.world.stage.orbit.enabled = mode === 'closed' || mode === 'open' || mode === 'cake';
  }

  setModal(id) {
    ['modal-letter', 'modal-wishes'].forEach((m) => {
      const el = $(m);
      const show = m === id;
      if (!show && !el.hidden) { el.classList.remove('in'); el.hidden = true; }
      if (show && el.hidden) { el.hidden = false; requestAnimationFrame(() => el.classList.add('in')); }
    });
  }

  startLoop() {
    if (this.loopActive) return;
    this.loopActive = true;
    this.prev = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }
  stopLoop() {
    this.loopActive = false;
    cancelAnimationFrame(this.raf);
  }

  loop(now) {
    if (!this.loopActive) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (now - this.prev) / 1000);
    this.prev = now;
    this.ctrl.update(dt);
    this.world.update(this.ctrl, dt);
  }
}
