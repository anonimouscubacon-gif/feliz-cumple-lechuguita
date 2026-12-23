import * as THREE from 'three';
import { heartShape } from './Chest.js';

function rounded(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** 3 tesoros 3D tocables dentro del cofre: mini pastel, cámara Polaroid y sobre sellado. */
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

    // ---------- cámara Polaroid ----------
    const cam = new THREE.Group();
    const bodyMat = mat({ color: '#f4efe6', roughness: 0.35, clearcoat: 0.6 });
    const dark = mat({ color: '#1b1b24', roughness: 0.3, metalness: 0.4, clearcoat: 1 });
    const body = add(cam, new THREE.ExtrudeGeometry(rounded(0.78, 0.5, 0.08), { depth: 0.32, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }), bodyMat, 0, 0.3, -0.16);
    void body;
    ['#ff4f81', '#ffb02e', '#35d6a0', '#3da5ff'].forEach((c, i) => {
      add(cam, new THREE.BoxGeometry(0.78, 0.024, 0.01), mat({ color: c, roughness: 0.4 }), 0, 0.12 + i * 0.026, 0.205);
    });
    add(cam, new THREE.CylinderGeometry(0.17, 0.2, 0.12, 32), dark, 0.0, 0.34, 0.24).rotation.x = Math.PI / 2;
    add(cam, new THREE.CylinderGeometry(0.12, 0.12, 0.05, 32), mat({ color: '#274a8c', roughness: 0.05, metalness: 0.2, clearcoat: 1 }), 0, 0.34, 0.31).rotation.x = Math.PI / 2;
    add(cam, new THREE.SphereGeometry(0.05, 16, 12), mat({ color: '#ffffff', emissive: '#99c7ff', emissiveIntensity: 0.6, roughness: 0.1 }), -0.03, 0.37, 0.34);
    add(cam, new THREE.BoxGeometry(0.16, 0.1, 0.06), mat({ color: '#fff7c2', emissive: '#ffe680', emissiveIntensity: 0.5 }), -0.26, 0.5, 0.2);
    add(cam, new THREE.BoxGeometry(0.14, 0.07, 0.06), dark, 0.27, 0.5, 0.2);
    add(cam, new THREE.BoxGeometry(0.4, 0.02, 0.01), dark, 0.0, 0.18, 0.205);
    add(cam, new THREE.BoxGeometry(0.34, 0.22, 0.012), mat({ color: '#fffdf8', roughness: 0.7 }), 0, 0.62, 0.0).rotation.x = -0.1;
    cam.position.set(0.6, 0.2, 0.1);
    cam.rotation.y = -0.35;
    cam.scale.setScalar(0.9);
    cam.userData.action = 'photos';
    this.camera = cam;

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

    this.items = [cake, cam, env];
    this.base = this.items.map((o) => ({ pos: o.position.clone(), rot: o.rotation.clone(), s: o.scale.x }));
    this.items.forEach((o) => this.root.add(o));
    // zonas de toque ampliadas (invisibles), pensadas para dedos
    this.hit = [];
    this.items.forEach((o) => {
      const h = new THREE.Mesh(g(new THREE.SphereGeometry(0.5, 8, 6)), new THREE.MeshBasicMaterial({ visible: false }));
      h.position.y = 0.3; h.userData.action = o.userData.action; o.add(h); this.hit.push(h);
    });
    this.hover = -1;
    this.pulse = [0, 0, 0];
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

