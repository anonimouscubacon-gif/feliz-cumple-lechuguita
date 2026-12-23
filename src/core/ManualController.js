import { clamp, lerp, smooth, easeOutCubic, easeOutBack } from '../utils/math.js';

const CAM_TARGETS = {
  closed: { pos: [-1.55, 3.15, 7.55], tgt: [0, 0.78, 0] },
  opening: { pos: [0.55, 4.15, 8.85], tgt: [0, 1.30, 0] },
  open: { pos: [0.22, 5.35, 6.15], tgt: [0, 0.76, 0.08] },
  cake: { pos: [0.35, 3.00, 7.00], tgt: [0, 1.18, 0] },
  modal: { pos: [0.00, 4.00, 9.20], tgt: [0, 1.28, 0] },
};

/**
 * Controlador 100 % manual conducido por delta-time (sin temporizadores ni cierres automáticos).
 * Modos: 'closed' | 'open' | 'cake' | 'letter' | 'wishes'.
 */
export class ManualController {
  constructor() {
    this.mode = 'closed';
    this.revealRaw = 0;
    this.lockRaw = 0;
    this.lidRaw = 0;
    this.cakeRaw = 0;
    this.balloonRaw = 0;
    this.balloonFadeRaw = 1;
    this.treasureRaw = 0;
    this.cam = {
      pos: [...CAM_TARGETS.closed.pos],
      tgt: [...CAM_TARGETS.closed.tgt],
    };
    this.pose = { lock: 0, lid: 0, glow: 0, reveal: 0, cake: 0, chestScale: 1 };
    this.balloons = { launch: 0, fade: 1 };
    this.treasures = 0;
    this.listeners = { mode: [], unlock: [], creak: [], burst: [], closeTap: [] };
    this._unlockFired = false;
    this._creakFired = false;
    this._burstFired = false;
    this._closeTapFired = true;
  }

  on(ev, fn) {
    if (this.listeners[ev]) this.listeners[ev].push(fn);
    return this;
  }
  emit(ev, ...args) {
    const list = this.listeners[ev];
    if (list) for (let i = 0; i < list.length; i++) list[i](...args);
  }

  get isBoxOpen() {
    return this.mode !== 'closed';
  }

  setMode(next) {
    if (next === this.mode) return;
    const prev = this.mode;
    const wasOpen = this.isBoxOpen;
    this.mode = next;
    if (!wasOpen && this.isBoxOpen) {
      this._unlockFired = false;
      this._creakFired = false;
      this._burstFired = false;
      this._closeTapFired = false;
    }
    this.emit('mode', next, prev);
  }

  toggleBox() {
    this.setMode(this.isBoxOpen ? 'closed' : 'open');
  }
  openBox() {
    this.setMode('open');
  }
  closeBox() {
    this.setMode('closed');
  }
  openCake() {
    this.setMode('cake');
  }
  openLetter() {
    this.setMode('letter');
  }
  openWishes() {
    this.setMode('wishes');
  }

  update(dt) {
    dt = clamp(dt, 0, 0.1);
    this.revealRaw = Math.min(1, this.revealRaw + dt / 0.85);
    const open = this.isBoxOpen;

    if (open) {
      const prevLock = this.lockRaw;
      this.lockRaw = Math.min(1, this.lockRaw + dt / 0.5);
      if (!this._unlockFired && prevLock <= 0.04 && this.lockRaw > 0.04) {
        this._unlockFired = true;
        this.emit('unlock');
      }
      if (this.lockRaw > 0.42) {
        const prevLid = this.lidRaw;
        this.lidRaw = Math.min(1, this.lidRaw + dt / 0.95);
        if (!this._creakFired && prevLid <= 0.02 && this.lidRaw > 0.02) {
          this._creakFired = true;
          this.emit('creak');
        }
        if (!this._burstFired && prevLid < 0.52 && this.lidRaw >= 0.52) {
          this._burstFired = true;
          this.emit('burst');
        }
      }
      if (this.lidRaw > 0.3) {
        this.balloonFadeRaw = Math.max(0, this.balloonFadeRaw - dt / 0.35);
        this.balloonRaw = Math.min(1, this.balloonRaw + dt / 1.5);
      }
      if (this.lidRaw > 0.4) {
        this.treasureRaw = Math.min(1, this.treasureRaw + dt / 0.65);
      }
    } else {
      // Cerrar primero pastel/tesoros, luego tapa, luego candado
      this.treasureRaw = Math.max(0, this.treasureRaw - dt / 0.38);
      this.balloonFadeRaw = Math.min(1, this.balloonFadeRaw + dt / 0.75);
      if (this.balloonFadeRaw >= 1) this.balloonRaw = 0;
      if (this.cakeRaw < 0.25) {
        const prevLid = this.lidRaw;
        this.lidRaw = Math.max(0, this.lidRaw - dt / 0.95);
        if (!this._closeTapFired && prevLid > 0.04 && this.lidRaw <= 0.04) {
          this._closeTapFired = true;
          this.emit('closeTap');
        }
      }
      if (this.lidRaw < 0.12) {
        this.lockRaw = Math.max(0, this.lockRaw - dt / 0.45);
      }
    }

    // Transición suave entre cofre y pastel (100 % controlada por el modo actual)
    const cakeTarget = this.mode === 'cake' ? 1 : 0;
    if (this.cakeRaw < cakeTarget) {
      this.cakeRaw = Math.min(1, this.cakeRaw + dt / 0.58);
    } else if (this.cakeRaw > cakeTarget) {
      this.cakeRaw = Math.max(0, this.cakeRaw - dt / 0.52);
    }

    const cake = smooth(this.cakeRaw);
    this.pose.reveal = smooth(this.revealRaw);
    this.pose.lock = easeOutCubic(this.lockRaw);
    this.pose.lid = open ? Math.max(0, Math.min(1.05, easeOutBack(this.lidRaw, 1.05))) : smooth(this.lidRaw);
    this.pose.glow = smooth(this.lidRaw);
    this.pose.cake = cake;
    this.pose.chestScale = 1 - cake;

    this.balloons.launch = easeOutCubic(this.balloonRaw);
    this.balloons.fade = smooth(this.balloonFadeRaw);
    this.treasures = smooth(this.treasureRaw);

    // Cámara suave sin saltos
    let camKey = 'closed';
    if (this.mode === 'cake') camKey = 'cake';
    else if (this.mode === 'letter' || this.mode === 'wishes') camKey = 'modal';
    else if (this.mode === 'open') camKey = this.lidRaw < 0.78 ? 'opening' : 'open';

    const dst = CAM_TARGETS[camKey];
    const k = 1 - Math.exp(-3.8 * dt);
    for (let j = 0; j < 3; j++) {
      this.cam.pos[j] = lerp(this.cam.pos[j], dst.pos[j], k);
      this.cam.tgt[j] = lerp(this.cam.tgt[j], dst.tgt[j], k);
    }
    return this.pose;
  }
}
