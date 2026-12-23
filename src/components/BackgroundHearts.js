/** Corazones luminosos animados del fondo exterior (canvas 2D ligero). */
export class BackgroundHearts {
  constructor(canvas) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.items = [];
    this.running = true;
    this.last = performance.now();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { this.running = !document.hidden; if (this.running) { this.last = performance.now(); requestAnimationFrame((t) => this.loop(t)); } });
    requestAnimationFrame((t) => this.loop(t));
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.c.width = this.w * dpr; this.c.height = this.h * dpr;
    this.c.style.width = this.w + 'px'; this.c.style.height = this.h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(34, (this.w * this.h) / 24000));
    this.items = Array.from({ length: n }, () => this.make(true));
  }
  make(anywhere) {
    const kind = Math.random() < 0.45 ? 'ring' : Math.random() < 0.5 ? 'orb' : 'glow';
    return { kind, x: Math.random() * this.w, y: anywhere ? Math.random() * this.h : this.h + 40, s: 10 + Math.random() * 38, v: 8 + Math.random() * 22, ph: Math.random() * 6, a: 0.25 + Math.random() * 0.5 };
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
      if (it.kind === 'orb' || it.kind === 'glow') {
        const r = it.kind === 'orb' ? it.s * 0.6 : it.s;
        const g = ctx.createRadialGradient(it.x, it.y, 0, it.x, it.y, r);
        g.addColorStop(0, `rgba(255,70,170,${it.a * tw})`); g.addColorStop(1, 'rgba(255,70,170,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(it.x, it.y, r, 0, 6.3); ctx.fill();
      } else {
        ctx.strokeStyle = `rgba(255,120,200,${it.a * tw})`; ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(255,60,170,.9)'; ctx.shadowBlur = 8;
        this.heart(ctx, it.x, it.y, it.s); ctx.stroke(); ctx.shadowBlur = 0;
      }
    }
    requestAnimationFrame((t) => this.loop(t));
  }
}
