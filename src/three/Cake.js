import * as THREE from 'three';
import { mulberry32 } from '../utils/math.js';

const CANDLE_COLORS = ['#ff5c8a', '#35c7e0', '#ffd23f', '#9b6bff', '#47d98a'];

/** Pastel 3D de 2 pisos con plato, crema con relieve, goteo chocolate y lavanda, perlas y 5 velas intactas. */
export class Cake {
  constructor(mats, textures) {
    this.mats = mats;
    this.root = new THREE.Group();
    this.geos = [];
    this.own = [];
    const g = (x) => { this.geos.push(x); return x; };
    const rnd = mulberry32(42);
    const add = (geo, m, x, y, z, parent = this.root) => {
      const o = new THREE.Mesh(g(geo), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
    };

    // sombra de contacto suave bajo el plato
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.smoke, color: '#06000e', transparent: true, opacity: 0.5, depthWrite: false,
    });
    this.own.push(shadowMat);
    const contact = new THREE.Mesh(g(new THREE.CircleGeometry(2.05, 48)), shadowMat);
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = -0.01;
    this.root.add(contact);

    // plato de porcelana con borde dorado
    const prof = [[0, 0], [1.1, 0], [1.45, 0.04], [1.72, 0.11], [1.8, 0.16], [1.82, 0.18], [1.74, 0.17], [1.5, 0.1], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y));
    add(new THREE.LatheGeometry(prof, 72), mats.porcelain, 0, 0, 0);
    const rim = add(new THREE.TorusGeometry(1.8, 0.028, 12, 96), mats.goldBright, 0, 0.18, 0);
    rim.rotation.x = Math.PI / 2;
    const inner = add(new THREE.TorusGeometry(1.45, 0.012, 8, 96), mats.goldBright, 0, 0.1, 0);
    inner.rotation.x = Math.PI / 2;

    const tiers = [
      { r: 1.15, y0: 0.1, h: 0.78, drip: mats.chocolate, n: 30, minL: 0.12, maxL: 0.5 },
      { r: 0.78, y0: 0.88, h: 0.62, drip: mats.lavender, n: 22, minL: 0.1, maxL: 0.38 },
    ];
    this.tierTop = [];
    tiers.forEach((t, ti) => {
      add(new THREE.CylinderGeometry(t.r, t.r, t.h, 64), mats.cream, 0, t.y0 + t.h / 2, 0);
      if (ti === 0) add(new THREE.CylinderGeometry(t.r + 0.012, t.r + 0.012, 0.2, 64), mats.sponge, 0, t.y0 + 0.1, 0);
      const top = t.y0 + t.h;
      this.tierTop.push(top);
      // tapa de goteo brillante
      add(new THREE.CylinderGeometry(t.r + 0.02, t.r + 0.02, 0.05, 64), t.drip, 0, top - 0.015, 0);
      add(new THREE.CylinderGeometry(t.r - 0.12, t.r - 0.12, 0.04, 64), mats.cream, 0, top + 0.02, 0);
      // gotas agrupadas en 1 solo InstancedMesh por piso (2 draw calls en lugar de 104)
      const dripGeo = g(new THREE.CapsuleGeometry(0.062, 0.24, 6, 10));
      const drips = new THREE.InstancedMesh(dripGeo, t.drip, t.n);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < t.n; i++) {
        const a = (i / t.n) * Math.PI * 2 + (rnd() - 0.5) * 0.08;
        const L = t.minL + rnd() * (t.maxL - t.minL);
        const radScale = (0.055 + rnd() * 0.02) / 0.062;
        const lenScale = L / 0.24;
        dummy.position.set(Math.cos(a) * (t.r + 0.02), top - 0.04 - L * 0.5 - 0.02, Math.sin(a) * (t.r + 0.02));
        dummy.rotation.set(0, -a + Math.PI / 2, 0);
        dummy.scale.set(radScale, lenScale, 0.5 * radScale);
        dummy.updateMatrix();
        drips.setMatrixAt(i, dummy.matrix);
      }
      this.root.add(drips);
      // rosetones (1 InstancedMesh por piso)
      const ros = new THREE.InstancedMesh(g(this.rosetteGeo()), mats.cream, 14 - ti * 4);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < ros.count; i++) {
        const a = (i / ros.count) * Math.PI * 2;
        m4.makeTranslation(Math.cos(a) * (t.r - 0.2), top + 0.04, Math.sin(a) * (t.r - 0.2));
        ros.setMatrixAt(i, m4);
      }
      this.root.add(ros);
    });

    // perlas decorativas moradas, blancas y doradas (1 InstancedMesh para ambos pisos)
    const n1 = 40, n2 = 28;
    const pearls = new THREE.InstancedMesh(g(new THREE.SphereGeometry(0.052, 12, 10)), mats.pearl, n1 + n2);
    const m4 = new THREE.Matrix4(); const col = new THREE.Color();
    const pc = ['#9c4dcc', '#ffffff', '#f9dd41'];
    for (let i = 0; i < n1; i++) {
      const a = (i / n1) * Math.PI * 2;
      m4.makeTranslation(Math.cos(a) * 1.2, 0.3, Math.sin(a) * 1.2);
      pearls.setMatrixAt(i, m4); pearls.setColorAt(i, col.set(pc[i % 3]));
    }
    for (let i = 0; i < n2; i++) {
      const a = (i / n2) * Math.PI * 2;
      m4.makeTranslation(Math.cos(a) * 0.82, 0.92, Math.sin(a) * 0.82);
      pearls.setMatrixAt(n1 + i, m4); pearls.setColorAt(n1 + i, col.set(pc[(i + 1) % 3]));
    }
    this.root.add(pearls);
    this.pearls = pearls;

    // velas y llamas (conservadas intactas)
    this.candles = [];
    const topY = this.tierTop[1] + 0.04;
    const cgeo = g(new THREE.CylinderGeometry(0.05, 0.05, 0.52, 20));
    const wickGeo = g(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6));
    const wickMat = new THREE.MeshStandardMaterial({ color: '#1a1014' }); this.own.push(wickMat);
    const flameMats = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const x = Math.cos(a) * 0.36, z = Math.sin(a) * 0.36;
      const c = new THREE.Group(); c.position.set(x, topY, z);
      const cm = mats.candle.clone(); cm.color = new THREE.Color(CANDLE_COLORS[i]).lerp(new THREE.Color('#ffffff'), 0.55); this.own.push(cm);
      const body = new THREE.Mesh(cgeo, cm); body.position.y = 0.26; body.castShadow = true; c.add(body);
      const w = new THREE.Mesh(wickGeo, wickMat); w.position.y = 0.555; c.add(w);
      const fm = new THREE.SpriteMaterial({ map: textures.flame_glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      flameMats.push(fm);
      const flame = new THREE.Sprite(fm); flame.scale.set(0.32, 0.46, 1); flame.position.y = 0.8; c.add(flame);
      const core = new THREE.Mesh(g(new THREE.SphereGeometry(0.03, 10, 8)), new THREE.MeshBasicMaterial({ color: '#fff3b0' }));
      this.own.push(core.material);
      core.scale.set(1, 2.2, 1); core.position.y = 0.66; c.add(core);
      this.root.add(c);
      this.candles.push({ group: c, flame, core, lit: 1, target: 1, phase: i * 1.7, x, z, topY, delay: 0, pending: false });
    }
    this.flameMats = flameMats;
    this.light = new THREE.PointLight('#ffb347', 1.6, 5, 1.8);
    this.light.position.set(0, topY + 0.7, 0);
    this.root.add(this.light);

    // humo
    this.smoke = [];
    const smokeTex = textures.smoke;
    for (let i = 0; i < 60; i++) {
      const sm = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false, color: '#e9e0ee' });
      const s = new THREE.Sprite(sm); s.visible = false; this.root.add(s);
      this.smoke.push({ s, life: 0, max: 1, vx: 0, vz: 0, vy: 0 });
    }
    this.root.position.y = -0.05;
    this.blown = false;
  }

  rosetteGeo() {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const r = (0.1 * (1 - u) + 0.015) * (1 + 0.22 * Math.sin(u * 14));
      pts.push(new THREE.Vector2(Math.max(0.002, r), u * 0.14));
    }
    return new THREE.LatheGeometry(pts, 20);
  }

  get lit() { return this.candles.some((c) => c.target > 0); }

  blowOut() {
    if (!this.lit) return false;
    this.candles.forEach((c, i) => { c.target = 0; c.delay = i * 0.12; c.pending = true; });
    this.blown = true;
    return true;
  }
  relight() { this.candles.forEach((c, i) => { c.target = 1; c.delay = i * 0.1; c.pending = true; }); this.blown = false; }

  emitSmoke(x, y, z) {
    for (let k = 0; k < 4; k++) {
      const p = this.smoke.find((q) => q.life <= 0);
      if (!p) return;
      p.life = p.max = 1.8 + Math.random() * 1.2;
      p.s.visible = true; p.s.position.set(x + (Math.random() - 0.5) * 0.04, y, z + (Math.random() - 0.5) * 0.04);
      p.vy = 0.22 + Math.random() * 0.18; p.vx = (Math.random() - 0.5) * 0.12; p.vz = (Math.random() - 0.5) * 0.12;
      p.s.scale.setScalar(0.12);
    }
  }

  update(time, dt, visible) {
    this.root.visible = visible > 0.001;
    if (!this.root.visible) return;
    let lit = 0;
    for (let i = 0; i < 5; i++) {
      const c = this.candles[i];
      if (c.pending) {
        c.delay -= dt;
        if (c.delay <= 0) {
          c.pending = false;
          if (c.target === 0) this.emitSmoke(c.x, c.topY + 0.75, c.z);
        }
      }
      if (!c.pending) c.lit += (c.target - c.lit) * Math.min(1, dt * (c.target ? 6 : 9));
      const f = 0.92 + Math.sin(time * 14 + c.phase) * 0.07 + Math.sin(time * 23 + c.phase * 2) * 0.05;
      const s = Math.max(0.0001, c.lit);
      c.flame.scale.set(0.32 * f * s, 0.46 * (2 - f) * s, 1);
      c.flame.position.x = Math.sin(time * 9 + c.phase) * 0.012;
      c.core.scale.set(s, 2.2 * s * (2 - f), s);
      c.flame.visible = c.core.visible = c.lit > 0.02;
      lit += c.lit;
    }
    this.light.intensity = (lit / 5) * (1.4 + Math.sin(time * 20) * 0.2);
    for (let i = 0; i < this.smoke.length; i++) {
      const p = this.smoke[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      const k = 1 - p.life / p.max;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      p.vx += Math.sin(time * 3 + p.max * 7) * 0.02 * dt;
      p.s.scale.setScalar(0.12 + k * 0.5);
      p.s.material.opacity = Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.45;
    }
  }

  dispose() {
    this.geos.forEach((x) => x.dispose());
    this.own.forEach((m) => m.dispose());
    this.flameMats.forEach((m) => m.dispose());
    this.smoke.forEach((p) => p.s.material.dispose());
  }
}
