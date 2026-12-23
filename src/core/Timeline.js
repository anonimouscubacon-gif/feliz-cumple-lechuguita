import { clamp } from '../utils/math.js';

export const SCENE_DEFS = [
  { id: 1, key: 'cofre', label: 'Cofre' },
  { id: 2, key: 'apertura', label: 'Apertura' },
  { id: 3, key: 'tesoros', label: 'Tesoros' },
  { id: 4, key: 'pastel', label: 'Pastel' },
  { id: 5, key: 'recuerdos', label: 'Recuerdos' },
  { id: 6, key: 'carta', label: 'Carta' },
  { id: 7, key: 'cierre', label: 'Cierre' },
];

const DEFAULT_SETTLES = [0, 4.6, 6.15, 7.5, 11.2, 15.0, 18.8];

/**
 * Línea de tiempo con delta-time. No depende del DOM.
 * `holds` detiene el avance automático una vez alcanzada la pose estable (`settles`) de la escena actual.
 */
export class Timeline {
  constructor(starts, total, settles = DEFAULT_SETTLES) {
    this.starts = starts;
    this.total = total;
    this.settles = settles;
    this.t = 0;
    this.playing = true;
    this.holds = new Set();
    this.loops = 0;
    this.listeners = { scene: [], loop: [], seek: [] };
    this.scene = 0;
  }
  on(ev, fn) { this.listeners[ev].push(fn); return this; }
  emit(ev, ...a) { this.listeners[ev].forEach((f) => f(...a)); }
  sceneAt(t) {
    let idx = 0;
    for (let i = 0; i < this.starts.length; i++) if (t >= this.starts[i]) idx = i;
    return idx;
  }
  settleAt(i) {
    return this.settles && this.settles[i] != null ? this.settles[i] : this.starts[i];
  }
  sceneBounds(i) {
    return [this.starts[i], i + 1 < this.starts.length ? this.starts[i + 1] : this.total];
  }
  get running() { return this.playing && this.holds.size === 0; }
  get advancing() { return this.playing && (this.holds.size === 0 || this.t < this.settleAt(this.scene)); }
  hold(key) { this.holds.add(key); }
  release(key) { this.holds.delete(key); }
  clearHolds() { this.holds.clear(); }
  update(dt) {
    if (!this.playing) return this.t;
    dt = clamp(dt, 0, 0.1); // evita saltos al volver de segundo plano
    if (this.holds.size > 0) {
      const target = this.settleAt(this.scene);
      if (this.t < target) {
        this.t = Math.min(target, this.t + dt);
        this.syncScene();
      }
      return this.t;
    }
    this.t += dt;
    if (this.t >= this.total) {
      this.t -= this.total;
      this.loops++;
      this.emit('loop');
    }
    this.syncScene();
    return this.t;
  }
  syncScene() {
    const s = this.sceneAt(this.t);
    if (s !== this.scene) {
      const prev = this.scene;
      this.scene = s;
      this.emit('scene', s, prev);
    }
  }
  seek(t, { silent = false } = {}) {
    this.t = clamp(t, 0, this.total - 0.001);
    if (!silent) this.emit('seek', this.t);
    this.syncScene();
  }
  jump(i) {
    const prev = this.scene;
    this.holds.clear();
    this.t = this.starts[clamp(i, 0, this.starts.length - 1)] + 0.0001;
    this.scene = this.sceneAt(this.t);
    this.emit('seek', this.t);
    this.emit('scene', this.scene, prev);
  }
  restart() { this.jump(0); this.t = 0; this.playing = true; }
  toggle() { this.playing = !this.playing; return this.playing; }
}
