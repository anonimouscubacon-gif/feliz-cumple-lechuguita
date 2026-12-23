import * as THREE from 'three';
import { mulberry32 } from '../utils/math.js';

const CONFETTI_COLORS = ['#ff4d8d', '#ffd23f', '#35e0d0', '#a45cf0', '#ffffff', '#ff8a3d', '#4da3ff'];

/** Destellos dorados, corazones luminosos y confeti 3D con física. */
export class Particles {
  constructor(textures, { sparkles = 90, hearts = 24, confetti = 320, stars = 320 } = {}) {
    this.root = new THREE.Group();
    this.geos = []; this.mats = [];
    const rnd = mulberry32(3);

    // estrellas del cielo
    const sp = new Float32Array(stars * 3);
    for (let i = 0; i < stars; i++) {
      const th = rnd() * Math.PI * 2, ph = Math.acos(rnd() * 1.6 - 0.8), r = 30 + rnd() * 10;
      sp.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.8 + 4, -Math.abs(r * Math.sin(ph) * Math.sin(th)) - 8], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ map: textures.star_spark, size: 0.9, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, color: '#cfc4ff' });
    this.root.add(new THREE.Points(sg, this.starMat));
    this.geos.push(sg); this.mats.push(this.starMat);

    // destellos dorados ambientales
    this.sparkN = sparkles;
    this.sparkData = Array.from({ length: sparkles }, () => ({ x: (rnd() - 0.5) * 7, y: rnd() * 5, z: (rnd() - 0.5) * 5, v: 0.05 + rnd() * 0.12, ph: rnd() * 6 }));
    const spPos = new Float32Array(sparkles * 3);
    this.sparkGeo = new THREE.BufferGeometry(); this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    this.sparkMat = new THREE.PointsMaterial({ map: textures.star_spark, size: 0.34, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe48a' });
    this.sparks = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparks.frustumCulled = false;
    this.root.add(this.sparks);
    this.geos.push(this.sparkGeo); this.mats.push(this.sparkMat);

    // corazones luminosos flotantes
    this.heartData = Array.from({ length: hearts }, () => ({ x: (rnd() - 0.5) * 8, y: rnd() * 6, z: -1 - rnd() * 3.5, v: 0.2 + rnd() * 0.25, s: 0.35 + rnd() * 0.5, ph: rnd() * 6 }));
    this.hearts = this.heartData.map((d) => {
      const m = new THREE.SpriteMaterial({ map: textures.heart_glow, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
      this.mats.push(m);
      const s = new THREE.Sprite(m); s.scale.setScalar(d.s); this.root.add(s); return s;
    });

    // confeti 3D
    this.cN = confetti;
    const cg = new THREE.PlaneGeometry(0.09, 0.05);
    this.geos.push(cg);
    const cm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.mats.push(cm);
    this.confetti = new THREE.InstancedMesh(cg, cm, confetti);
    this.confetti.frustumCulled = false;
    const col = new THREE.Color();
    for (let i = 0; i < confetti; i++) this.confetti.setColorAt(i, col.set(CONFETTI_COLORS[i % CONFETTI_COLORS.length]));
    this.cd = Array.from({ length: confetti }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), ang: 0, spin: 0, w: 0 }));
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    this.root.add(this.confetti);
    this.rand = rnd;
    this.zero();
  }

  zero() {
    this.dummy.scale.setScalar(0); this.dummy.updateMatrix();
    for (let i = 0; i < this.cN; i++) this.confetti.setMatrixAt(i, this.dummy.matrix);
    this.confetti.instanceMatrix.needsUpdate = true;
  }

  /** Explosión de confeti desde `origin` */
  burst(origin, count = 160, power = 5) {
    for (let k = 0; k < count; k++) {
      const c = this.cd[this.cursor]; this.cursor = (this.cursor + 1) % this.cN;
      const a = this.rand() * Math.PI * 2, up = 0.55 + this.rand() * 0.45, sp = power * (0.4 + this.rand() * 0.8);
      c.p.copy(origin);
      c.v.set(Math.cos(a) * sp * (1 - up * 0.5), up * sp * 1.1, Math.sin(a) * sp * (1 - up * 0.5));
      c.axis.set(this.rand() - 0.5, this.rand() - 0.5, this.rand() - 0.5).normalize();
      c.ang = this.rand() * 6; c.spin = (this.rand() - 0.5) * 16; c.life = c.max = 2.6 + this.rand() * 1.6;
    }
  }

  get activeConfetti() { return this.cd.filter((c) => c.life > 0).length; }

  update(time, dt) {
    // chispas
    const pos = this.sparkGeo.attributes.position;
    this.sparkData.forEach((d, i) => {
      d.y += d.v * dt; if (d.y > 5) d.y = 0;
      pos.setXYZ(i, d.x + Math.sin(time * 0.8 + d.ph) * 0.15, d.y, d.z);
    });
    pos.needsUpdate = true;
    this.sparkMat.opacity = 0.65 + Math.sin(time * 3) * 0.25;
    this.starMat.opacity = 0.6 + Math.sin(time * 1.3) * 0.25;
    // corazones
    this.heartData.forEach((d, i) => {
      d.y += d.v * dt; if (d.y > 6.5) d.y = -0.5;
      this.hearts[i].position.set(d.x + Math.sin(time * 0.6 + d.ph) * 0.3, d.y, d.z);
      this.hearts[i].material.opacity = 0.35 + 0.4 * Math.sin(time * 1.5 + d.ph) ** 2;
    });
    // confeti con gravedad
    let any = false;
    for (let i = 0; i < this.cN; i++) {
      const c = this.cd[i];
      if (c.life <= 0) continue;
      any = true;
      c.life -= dt;
      c.v.y -= 7.5 * dt;
      c.v.multiplyScalar(1 - Math.min(1, dt * 1.1));
      c.p.addScaledVector(c.v, dt);
      c.ang += c.spin * dt;
      const fade = Math.min(1, c.life / 0.7);
      this.dummy.position.copy(c.p);
      this.dummy.quaternion.setFromAxisAngle(c.axis, c.ang);
      this.dummy.scale.setScalar(c.life > 0 ? Math.max(0.0001, fade) : 0.0001);
      this.dummy.updateMatrix();
      this.confetti.setMatrixAt(i, this.dummy.matrix);
      if (c.life <= 0) { this.dummy.scale.setScalar(0.0001); this.dummy.updateMatrix(); this.confetti.setMatrixAt(i, this.dummy.matrix); }
    }
    if (any) this.confetti.instanceMatrix.needsUpdate = true;
  }

  dispose() { this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); this.confetti.dispose(); }
}
