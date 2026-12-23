/**
 * Audio: música (WAV con Web Audio API, bucle sincronizado con la línea de tiempo),
 * efectos sintetizados en vivo y detección de soplido con micrófono opcional.
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.buffer = null;
    this.src = null;
    this.master = null;
    this.muted = false;
    this.rawData = null;
    this.mic = null;
    this.musicStartedAt = 0;
  }

  /** Debe llamarse dentro del gesto táctil (desbloqueo iOS/Android). */
  async unlock(arrayBuffer) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      // sonido silencioso síncrono: desbloquea Safari
      const b = this.ctx.createBuffer(1, 1, 22050);
      const s = this.ctx.createBufferSource();
      s.buffer = b; s.connect(this.ctx.destination); s.start(0);
    }
    try { await this.ctx.resume(); } catch { /* noop */ }
    if (!this.buffer && arrayBuffer) {
      this.buffer = await new Promise((res, rej) => {
        const p = this.ctx.decodeAudioData(arrayBuffer.slice(0), res, rej);
        if (p && p.catch) p.catch(rej);
      });
    }
    return true;
  }

  get duration() { return this.buffer ? this.buffer.duration : 0; }

  playMusic(offset = 0) {
    if (!this.ctx || !this.buffer) return;
    this.stopMusic();
    const s = this.ctx.createBufferSource();
    s.buffer = this.buffer;
    s.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0.9;
    s.connect(g).connect(this.master);
    s.start(0, offset % this.buffer.duration);
    this.src = s;
  }
  stopMusic() {
    if (this.src) { try { this.src.stop(); } catch { /* noop */ } this.src.disconnect(); this.src = null; }
  }
  pause() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03);
  }

  /* ---- efectos sintetizados ---- */
  _env(g, t0, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }
  tone(freq, dur = 0.3, type = 'sine', vol = 0.2, delay = 0, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    this._env(g, t0, 0.01, dur, vol);
    o.connect(g).connect(this.master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  noise(dur = 0.4, vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = this.ctx.createBufferSource(); s.buffer = b;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); this._env(g, t0, 0.02, dur, vol);
    s.connect(f).connect(g).connect(this.master); s.start(t0);
  }
  sfx(name) {
    switch (name) {
      case 'unlock': this.tone(900, 0.08, 'square', 0.08); this.tone(1400, 0.12, 'square', 0.06, 0.09); break;
      case 'creak': this.tone(140, 0.9, 'sawtooth', 0.05, 0, 260); break;
      case 'pop': this.noise(0.12, 0.35, 900, 0.7); this.tone(300, 0.08, 'sine', 0.18, 0, 80); break;
      case 'chime': [988, 1319, 1760].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.1, i * 0.07)); break;
      case 'tap': this.tone(660, 0.07, 'triangle', 0.12); break;
      case 'blow': this.noise(0.9, 0.35, 700, 0.5, 'lowpass'); break;
      case 'cheer': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, i * 0.09)); break;
      case 'swipe': this.noise(0.15, 0.08, 2500, 1); break;
      default: break;
    }
  }

  /* ---- micrófono: detecta soplido (ruido grave sostenido) ---- */
  async startMic(onBlow) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
    if (!this.ctx) throw new Error('no-audio');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = this.ctx.createMediaStreamSource(stream);
    const an = this.ctx.createAnalyser(); an.fftSize = 512;
    src.connect(an);
    const data = new Uint8Array(an.frequencyBinCount);
    let acc = 0, last = performance.now();
    const timer = setInterval(() => {
      an.getByteFrequencyData(data);
      // energía en bajas frecuencias (soplido ≈ ruido de banda ancha grave)
      let e = 0; const n = 24;
      for (let i = 1; i < n; i++) e += data[i];
      e /= n * 255;
      const now = performance.now(), dt = (now - last) / 1000; last = now;
      acc = e > 0.38 ? acc + dt : Math.max(0, acc - dt * 2);
      if (acc > 0.35) { acc = 0; onBlow(); }
    }, 50);
    this.mic = { stream, timer, src };
  }
  stopMic() {
    if (!this.mic) return;
    clearInterval(this.mic.timer);
    this.mic.stream.getTracks().forEach((t) => t.stop());
    this.mic.src.disconnect();
    this.mic = null;
  }
}
