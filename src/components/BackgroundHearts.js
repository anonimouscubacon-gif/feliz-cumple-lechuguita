/** Corazones luminosos animados del fondo exterior en tonos Morado Real, Lila y Dorado (canvas 2D ligero). */
export class BackgroundHearts {
  constructor(canvas) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.items = [];
    this.running = !document.hidden;
    this.raf = 0;
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.running = false;
        cancelAnimationFrame(this.raf);
      } else if (!this.running) {
        this.running = true;
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.loop);
      }
    });
    if (this.running) this.raf = requestAnimationFrame(this.loop);
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.c.width = this.w * dpr; this.c.height = this.h * dpr;
    this.c.style.width = this.w + 'px'; this.c.style.height = this.h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(32, (this.w * this.h) / 25000));
    this.items = Array.from({ length: n }, () => this.make(true));
  }
  make(anywhere) {
    const kind = Math.random() < 0.45 ? 'ring' : Math.random() < 0.72 ? 'orb' : 'gold';
    return {
      kind,
      x: Math.random() * this.w,
      y: anywhere ? Math.random() * this.h : this.h + 40,
      s: 10 + Math.random() * 36,
      v: 8 + Math.random() * 20,
      ph: Math.random() * 6,
      a: 0.24 + Math.random() * 0.46,
    };
  }
  heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.55, y - s, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.55, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
    ctx.closePath();
  }
  loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const ctx = this.ctx; ctx.clearRect(0, 0, this.w, this.h);
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      it.y -= it.v * dt; it.x += Math.sin(now / 1800 + it.ph) * 6 * dt;
      if (it.y < -60) this.items[i] = this.make(false);
      const tw = 0.7 + 0.3 * Math.sin(now / 900 + it.ph);
      if (it.kind === 'orb' || it.kind === 'gold') {
        const r = it.kind === 'gold' ? it.s * 0.48 : it.s * 0.85;
        const g = ctx.createRadialGradient(it.x, it.y, 0, it.x, it.y, r);
        const col = it.kind === 'gold' ? '255,216,110' : '188,104,255';
        g.addColorStop(0, `rgba(${col},${it.a * tw})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(it.x, it.y, r, 0, 6.3); ctx.fill();
      } else {
        ctx.strokeStyle = `rgba(216,156,255,${it.a * tw})`; ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(170,70,255,.88)'; ctx.shadowBlur = 8;
        this.heart(ctx, it.x, it.y, it.s); ctx.stroke(); ctx.shadowBlur = 0;
      }
    }
    this.raf = requestAnimationFrame(this.loop);
  }
}
