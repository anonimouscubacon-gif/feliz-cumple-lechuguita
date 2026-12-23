import * as THREE from 'three';
import { mulberry32 } from '../utils/math.js';

const CONFETTI_COLORS = ['#7b1fa2', '#b565f2', '#e1bee7', '#f9dd41', '#fffdf5', '#9c27b0', '#ffd54f'];

/** Destellos dorados, corazones morados luminosos y confeti 3D en un único InstancedMesh (1 draw call). */
export class Particles {
  constructor(textures, { sparkles = 90, hearts = 22, confetti = 320, stars = 300 } = {}) {
    this.root = new THREE.Group();
    this.geos = []; this.mats = [];
    const rnd = mulberry32(3);

    // estrellas del cielo nocturno (#110626)
    const sp = new Float32Array(stars * 3);
    for (let i = 0; i < stars; i++) {
      const th = rnd() * Math.PI * 2, ph = Math.acos(rnd() * 1.6 - 0.8), r = 30 + rnd() * 10;
      sp.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.8 + 4, -Math.abs(r * Math.sin(ph) * Math.sin(th)) - 8], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({
      map: textures.star_spark, size: 0.9, transparent: true, opacity: 0.85,
      depthWrite: false, blending: THREE.AdditiveBlending, color: '#dac8ff',
    });
    this.root.add(new THREE.Points(sg, this.starMat));
    this.geos.push(sg); this.mats.push(this.starMat);

    // destellos dorados ambientales (1 Points draw call)
    this.sparkN = sparkles;
    this.sparkData = Array.from({ length: sparkles }, () => ({
      x: (rnd() - 0.5) * 7, y: rnd() * 5, z: (rnd() - 0.5) * 5, v: 0.05 + rnd() * 0.12, ph: rnd() * 6,
    }));
    const spPos = new Float32Array(sparkles * 3);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    this.sparkMat = new THREE.PointsMaterial({
      map: textures.star_spark, size: 0.34, transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe48a',
    });
    this.sparks = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparks.frustumCulled = false;
    this.root.add(this.sparks);
    this.geos.push(this.sparkGeo); this.mats.push(this.sparkMat);

    // corazones luminosos flotantes (1 solo Points draw call en lugar de 22 Sprites)
    this.heartData = Array.from({ length: hearts }, () => ({
      x: (rnd() - 0.5) * 8, y: rnd() * 6, z: -1 - rnd() * 3.5, v: 0.2 + rnd() * 0.25, ph: rnd() * 6,
    }));
    const hpPos = new Float32Array(hearts * 3);
    this.heartGeo = new THREE.BufferGeometry();
    this.heartGeo.setAttribute('position', new THREE.BufferAttribute(hpPos, 3));
    this.heartMat = new THREE.PointsMaterial({
      map: textures.heart_glow, size: 0.62, transparent: true, opacity: 0.72,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const heartPts = new THREE.Points(this.heartGeo, this.heartMat);
    heartPts.frustumCulled = false;
    this.root.add(heartPts);
    this.geos.push(this.heartGeo); this.mats.push(this.heartMat);

    // confeti 3D en un único THREE.InstancedMesh (1 solo draw call)
    this.cN = confetti;
    const cg = new THREE.PlaneGeometry(0.095, 0.052);
    this.geos.push(cg);
    const cm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.mats.push(cm);
    this.confetti = new THREE.InstancedMesh(cg, cm, confetti);
    this.confetti.frustumCulled = false;
    const col = new THREE.Color();
    for (let i = 0; i < confetti; i++) this.confetti.setColorAt(i, col.set(CONFETTI_COLORS[i % CONFETTI_COLORS.length]));
    this.cd = Array.from({ length: confetti }, () => ({
      life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(),
      axis: new THREE.Vector3(0, 1, 0), ang: 0, spin: 0,
    }));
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

  /** Explosión de confeti desde (ox, oy, oz) sin crear Vector3 nuevos */
  burstXYZ(ox, oy, oz, count = 160, power = 5) {
    for (let k = 0; k < count; k++) {
      const c = this.cd[this.cursor]; this.cursor = (this.cursor + 1) % this.cN;
      const a = this.rand() * Math.PI * 2, up = 0.55 + this.rand() * 0.45, sp = power * (0.4 + this.rand() * 0.8);
      c.p.set(ox, oy, oz);
      c.v.set(Math.cos(a) * sp * (1 - up * 0.5), up * sp * 1.1, Math.sin(a) * sp * (1 - up * 0.5));
      c.axis.set(this.rand() - 0.5, this.rand() - 0.5, this.rand() - 0.5).normalize();
      c.ang = this.rand() * 6; c.spin = (this.rand() - 0.5) * 16; c.life = c.max = 2.6 + this.rand() * 1.6;
    }
  }

  get activeConfetti() {
    let n = 0;
    for (let i = 0; i < this.cN; i++) if (this.cd[i].life > 0) n++;
    return n;
  }

  update(time, dt) {
    const pos = this.sparkGeo.attributes.position;
    for (let i = 0; i < this.sparkN; i++) {
      const d = this.sparkData[i];
      d.y += d.v * dt; if (d.y > 5) d.y = 0;
      pos.setXYZ(i, d.x + Math.sin(time * 0.8 + d.ph) * 0.15, d.y, d.z);
    }
    pos.needsUpdate = true;
    this.sparkMat.opacity = 0.65 + Math.sin(time * 3) * 0.25;
    this.starMat.opacity = 0.6 + Math.sin(time * 1.3) * 0.25;

    const hpos = this.heartGeo.attributes.position;
    for (let i = 0; i < this.heartData.length; i++) {
      const d = this.heartData[i];
      d.y += d.v * dt; if (d.y > 6.5) d.y = -0.5;
      hpos.setXYZ(i, d.x + Math.sin(time * 0.6 + d.ph) * 0.3, d.y, d.z);
    }
    hpos.needsUpdate = true;
    this.heartMat.opacity = 0.58 + 0.18 * Math.sin(time * 1.6);

    let any = false;
    const damp = 1 - Math.min(1, dt * 1.1);
    for (let i = 0; i < this.cN; i++) {
      const c = this.cd[i];
      if (c.life <= 0) continue;
      any = true;
      c.life -= dt;
      c.v.y -= 7.5 * dt;
      c.v.multiplyScalar(damp);
      c.p.addScaledVector(c.v, dt);
      c.ang += c.spin * dt;
      const fade = Math.min(1, c.life / 0.7);
      this.dummy.position.copy(c.p);
      this.dummy.quaternion.setFromAxisAngle(c.axis, c.ang);
      this.dummy.scale.setScalar(c.life > 0 ? Math.max(0.0001, fade) : 0.0001);
      this.dummy.updateMatrix();
      this.confetti.setMatrixAt(i, this.dummy.matrix);
    }
    if (any) this.confetti.instanceMatrix.needsUpdate = true;
  }

  dispose() { this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); this.confetti.dispose(); }
}
