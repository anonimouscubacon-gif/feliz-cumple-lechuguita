import * as THREE from 'three';
import { heartShape } from './Chest.js';

/** 2 tesoros 3D tocables dentro del cofre: mini pastel y sobre sellado. */
export class Treasures {
  constructor(mats, textures) {
    this.root = new THREE.Group();
    this.root.scale.setScalar(1.3);
    this.geos = [];
    this.own = [];
    const g = (x) => { this.geos.push(x); return x; };
    const mat = (p) => { const m = new THREE.MeshPhysicalMaterial(p); this.own.push(m); return m; };
    const add = (parent, geo, material, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(g(geo), material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
    };

    // ---------- mini pastel ----------
    const cake = new THREE.Group();
    add(cake, new THREE.CylinderGeometry(0.36, 0.36, 0.03, 32), mats.porcelain, 0, 0.015, 0);
    add(cake, new THREE.CylinderGeometry(0.28, 0.28, 0.2, 32), mats.cream, 0, 0.13, 0);
    add(cake, new THREE.CylinderGeometry(0.285, 0.285, 0.06, 32), mats.chocolate, 0, 0.1, 0);
    add(cake, new THREE.CylinderGeometry(0.2, 0.2, 0.16, 32), mats.strawberry, 0, 0.32, 0);
    add(cake, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 32), mats.cream, 0, 0.41, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(cake, new THREE.SphereGeometry(0.03, 10, 8), mats.pearl, Math.cos(a) * 0.15, 0.44, Math.sin(a) * 0.15);
    }
    add(cake, new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), mats.candle, 0, 0.5, 0);
    this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.flame_glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.flame.scale.set(0.2, 0.3, 1); this.flame.position.set(0, 0.64, 0);
    cake.add(this.flame);
    cake.position.set(-0.55, 0.16, -0.3);
    cake.userData.action = 'cake';
    this.cake = cake;

    // ---------- sobre sellado ----------
    const env = new THREE.Group();
    const paper = mat({ color: '#fff0f5', roughness: 0.6 });
    add(env, new THREE.BoxGeometry(0.78, 0.52, 0.04), paper, 0, 0, 0);
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.39, 0.26); flapShape.lineTo(0.39, 0.26); flapShape.lineTo(0, -0.08); flapShape.lineTo(-0.39, 0.26);
    add(env, new THREE.ExtrudeGeometry(flapShape, { depth: 0.012, bevelEnabled: false }), mat({ color: '#ffd9e6', roughness: 0.55 }), 0, 0, 0.02);
    const V = new THREE.Shape();
    V.moveTo(-0.39, -0.26); V.lineTo(0, 0.06); V.lineTo(0.39, -0.26); V.lineTo(0.37, -0.26); V.lineTo(0, 0.03); V.lineTo(-0.37, -0.26);
    add(env, new THREE.ExtrudeGeometry(V, { depth: 0.006, bevelEnabled: false }), mat({ color: '#f3b9cc', roughness: 0.6 }), 0, 0, 0.021);
    const seal = add(env, new THREE.CylinderGeometry(0.09, 0.1, 0.035, 28), mat({ color: '#c8143c', roughness: 0.3, clearcoat: 0.8 }), 0, -0.07, 0.04);
    seal.rotation.x = Math.PI / 2;
    const sh = add(env, new THREE.ExtrudeGeometry(heartShape(0.045), { depth: 0.01, bevelEnabled: false }), mat({ color: '#ffd1de', roughness: 0.3, metalness: 0.2 }), 0, -0.06, 0.06);
    void sh;
    env.position.set(0.0, 0.44, 0.22);
    env.rotation.set(-0.85, 0.12, 0);
    env.userData.action = 'letter';
    this.envelope = env;

    this.items = [cake, env];
    this.base = this.items.map((o) => ({ pos: o.position.clone(), rot: o.rotation.clone(), s: o.scale.x }));
    this.items.forEach((o) => this.root.add(o));
    // zonas de toque ampliadas (invisibles), pensadas para dedos
    this.hit = [];
    this.items.forEach((o) => {
      const h = new THREE.Mesh(g(new THREE.SphereGeometry(0.5, 8, 6)), new THREE.MeshBasicMaterial({ visible: false }));
      h.position.y = 0.3; h.userData.action = o.userData.action; o.add(h); this.hit.push(h);
    });
    this.hover = -1;
    this.pulse = [0, 0];
  }

  tap(action) {
    const i = this.items.findIndex((o) => o.userData.action === action);
    if (i >= 0) this.pulse[i] = 1;
  }

  update(time, dt, appear) {
    this.root.visible = appear > 0.001;
    this.items.forEach((o, i) => {
      const b = this.base[i];
      const bob = Math.sin(time * 1.8 + i * 2) * 0.03;
      this.pulse[i] = Math.max(0, this.pulse[i] - dt * 2.5);
      const p = this.pulse[i];
      const sc = appear * (1 + Math.sin(p * Math.PI) * 0.28);
      o.scale.setScalar(Math.max(0.0001, b.s * sc));
      o.position.set(b.pos.x, b.pos.y + (1 - appear) * -0.3 + bob + appear * 0.05, b.pos.z);
      o.rotation.set(b.rot.x, b.rot.y + Math.sin(time * 1.1 + i) * 0.12, b.rot.z);
    });
    const f = 0.9 + Math.sin(time * 17) * 0.08 + Math.sin(time * 29) * 0.05;
    this.flame.scale.set(0.2 * f, 0.3 * (1.1 - (f - 0.9)), 1);
  }

  dispose() { this.geos.forEach((x) => x.dispose()); this.own.forEach((m) => m.dispose()); this.flame.material.dispose(); }
}
