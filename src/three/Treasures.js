import * as THREE from 'three';
import { heartShape } from './Chest.js';
import { mulberry32 } from '../utils/math.js';

/**
 * 3 tesoros 3D tocables dentro del cofre:
 * 1) Mini pastel 3D (cake)
 * 2) Sobre sellado 3D (letter)
 * 3) Frasco de Deseos Luminoso 3D con tapón de corcho y luciérnagas doradas (wishes)
 */
export class Treasures {
  constructor(mats, textures) {
    this.root = new THREE.Group();
    this.root.scale.setScalar(1.26);
    this.geos = [];
    this.own = [];
    const g = (x) => { this.geos.push(x); return x; };
    const mat = (p) => { const m = new THREE.MeshPhysicalMaterial(p); this.own.push(m); return m; };
    const add = (parent, geo, material, x = 0, y = 0, z = 0, shadow = false) => {
      const m = new THREE.Mesh(g(geo), material);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      parent.add(m);
      return m;
    };

    // ---------- 1. mini pastel 3D ----------
    const cake = new THREE.Group();
    add(cake, new THREE.CylinderGeometry(0.36, 0.36, 0.03, 32), mats.porcelain, 0, 0.015, 0);
    add(cake, new THREE.CylinderGeometry(0.28, 0.28, 0.2, 32), mats.cream, 0, 0.13, 0);
    add(cake, new THREE.CylinderGeometry(0.285, 0.285, 0.06, 32), mats.chocolate, 0, 0.1, 0);
    add(cake, new THREE.CylinderGeometry(0.2, 0.2, 0.16, 32), mats.lavender, 0, 0.32, 0);
    add(cake, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 32), mats.cream, 0, 0.41, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(cake, new THREE.SphereGeometry(0.03, 10, 8), i % 2 ? mats.pearl : mats.goldBright, Math.cos(a) * 0.15, 0.44, Math.sin(a) * 0.15);
    }
    add(cake, new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), mats.candle, 0, 0.5, 0);
    this.flame = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: textures.flame_glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.flame.scale.set(0.2, 0.3, 1);
    this.flame.position.set(0, 0.64, 0);
    cake.add(this.flame);
    cake.position.set(-0.62, 0.16, -0.16);
    cake.userData.action = 'cake';
    this.cake = cake;

    // ---------- 2. sobre sellado 3D ----------
    const env = new THREE.Group();
    const paper = mat({ color: '#f8f2ff', roughness: 0.58 });
    add(env, new THREE.BoxGeometry(0.74, 0.49, 0.04), paper, 0, 0, 0);
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.37, 0.245); flapShape.lineTo(0.37, 0.245); flapShape.lineTo(0, -0.075); flapShape.lineTo(-0.37, 0.245);
    add(env, new THREE.ExtrudeGeometry(flapShape, { depth: 0.012, bevelEnabled: false }), mat({ color: '#e6d0ff', roughness: 0.52 }), 0, 0, 0.02);
    const V = new THREE.Shape();
    V.moveTo(-0.37, -0.245); V.lineTo(0, 0.055); V.lineTo(0.37, -0.245); V.lineTo(0.35, -0.245); V.lineTo(0, 0.028); V.lineTo(-0.35, -0.245);
    add(env, new THREE.ExtrudeGeometry(V, { depth: 0.006, bevelEnabled: false }), mat({ color: '#caa6f7', roughness: 0.58 }), 0, 0, 0.021);
    const seal = add(env, new THREE.CylinderGeometry(0.088, 0.098, 0.035, 28), mat({ color: '#6a1b9a', roughness: 0.28, clearcoat: 0.85 }), 0, -0.065, 0.04);
    seal.rotation.x = Math.PI / 2;
    add(env, new THREE.ExtrudeGeometry(heartShape(0.044), { depth: 0.01, bevelEnabled: false }), mats.goldBright, 0, -0.056, 0.06);
    env.position.set(0.0, 0.56, -0.12);
    env.rotation.set(-0.42, 0.05, 0.03);
    env.userData.action = 'letter';
    this.envelope = env;

    // ---------- 3. Frasco de Deseos Luminoso 3D ----------
    const jar = new THREE.Group();
    // Base dorada delicada del frasco
    add(jar, new THREE.CylinderGeometry(0.21, 0.23, 0.035, 32), mats.goldBright, 0, 0.018, 0);

    // Brillo interior violáceo y dorado (renderizado antes del vidrio)
    const violetGlowMat = new THREE.SpriteMaterial({
      map: textures.smoke, color: '#b565f2', transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const goldGlowMat = new THREE.SpriteMaterial({
      map: textures.smoke, color: '#ffd54f', transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.own.push(violetGlowMat, goldGlowMat);
    this.jarGlowV = new THREE.Sprite(violetGlowMat);
    this.jarGlowV.scale.set(0.54, 0.62, 1);
    this.jarGlowV.position.set(0, 0.29, 0);
    this.jarGlowG = new THREE.Sprite(goldGlowMat);
    this.jarGlowG.scale.set(0.36, 0.42, 1);
    this.jarGlowG.position.set(0, 0.27, 0);
    jar.add(this.jarGlowV, this.jarGlowG);

    // Estrellitas / luciérnagas doradas flotando dentro (1 solo Points draw call)
    const rnd = mulberry32(77);
    const FN = 14;
    this.fireflyBase = Array.from({ length: FN }, () => ({
      r: 0.04 + rnd() * 0.13,
      y: 0.10 + rnd() * 0.34,
      a: rnd() * Math.PI * 2,
      sp: 0.9 + rnd() * 1.3,
      ph: rnd() * Math.PI * 2,
    }));
    const fPos = new Float32Array(FN * 3);
    this.fireflyGeo = g(new THREE.BufferGeometry());
    this.fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      map: textures.star_spark,
      color: '#ffe57f',
      size: 0.16,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.own.push(this.fireflyMat);
    const fireflies = new THREE.Points(this.fireflyGeo, this.fireflyMat);
    fireflies.frustumCulled = false;
    fireflies.renderOrder = 2;
    jar.add(fireflies);

    // Cuerpo de vidrio transparente optimizado para GPU móvil (PROHIBIDO transmission > 0)
    const jarProfile = [
      [0.001, 0.035], [0.19, 0.035], [0.24, 0.09], [0.25, 0.25],
      [0.24, 0.40], [0.18, 0.48], [0.145, 0.53], [0.175, 0.565], [0.155, 0.575],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: '#f2e6ff',
      transparent: true,
      opacity: 0.34,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.own.push(this.glassMat);
    const glassBody = add(jar, new THREE.LatheGeometry(jarProfile, 36), this.glassMat, 0, 0, 0, false);
    glassBody.renderOrder = 3;

    // Anillo y dije dorado en el cuello del frasco
    const neckRing = add(jar, new THREE.TorusGeometry(0.154, 0.016, 10, 32), mats.goldBright, 0, 0.525, 0, false);
    neckRing.rotation.x = Math.PI / 2;
    const charm = add(jar, new THREE.ExtrudeGeometry(heartShape(0.042), { depth: 0.012, bevelEnabled: false }), mats.goldBright, 0, 0.46, 0.165, false);
    charm.rotation.x = -0.15;

    // Tapón de corcho 3D
    const corkMat = new THREE.MeshStandardMaterial({
      color: '#bd8752',
      bumpMap: textures.cream_bump,
      bumpScale: 0.015,
      roughness: 0.86,
      metalness: 0.02,
    });
    this.own.push(corkMat);
    add(jar, new THREE.CylinderGeometry(0.148, 0.125, 0.14, 28), corkMat, 0, 0.59, 0);

    jar.position.set(0.62, 0.15, -0.14);
    jar.rotation.y = -0.25;
    jar.userData.action = 'wishes';
    this.jar = jar;

    this.items = [cake, env, jar];
    this.base = this.items.map((o) => ({ pos: o.position.clone(), rot: o.rotation.clone(), s: o.scale.x }));
    this.items.forEach((o) => this.root.add(o));

    // Zonas de toque ampliadas (invisibles) para dedos en móvil
    this.hit = [];
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.own.push(hitMat);
    const hitGeo = g(new THREE.SphereGeometry(0.46, 8, 6));
    this.items.forEach((o) => {
      const h = new THREE.Mesh(hitGeo, hitMat);
      h.position.y = o === env ? 0.05 : 0.30;
      h.userData.action = o.userData.action;
      o.add(h);
      this.hit.push(h);
    });
    this.pulse = [0, 0, 0];
  }

  tap(action) {
    const i = this.items.findIndex((o) => o.userData.action === action);
    if (i >= 0) this.pulse[i] = 1;
  }

  update(time, dt, appear) {
    this.root.visible = appear > 0.001;
    if (!this.root.visible) return;
    for (let i = 0; i < this.items.length; i++) {
      const o = this.items[i];
      const b = this.base[i];
      const bob = Math.sin(time * 1.8 + i * 2.1) * 0.028;
      this.pulse[i] = Math.max(0, this.pulse[i] - dt * 2.6);
      const p = this.pulse[i];
      const sc = appear * (1 + Math.sin(p * Math.PI) * 0.28);
      o.scale.setScalar(Math.max(0.0001, b.s * sc));
      o.position.set(b.pos.x, b.pos.y + (1 - appear) * -0.3 + bob + appear * 0.05, b.pos.z);
      o.rotation.set(b.rot.x, b.rot.y + Math.sin(time * 1.1 + i) * 0.10, b.rot.z);
    }
    const f = 0.9 + Math.sin(time * 17) * 0.08 + Math.sin(time * 29) * 0.05;
    this.flame.scale.set(0.2 * f, 0.3 * (1.1 - (f - 0.9)), 1);

    // Movimiento suave de luciérnagas doradas dentro del frasco (cero allocs)
    const pos = this.fireflyGeo.attributes.position;
    for (let i = 0; i < this.fireflyBase.length; i++) {
      const fb = this.fireflyBase[i];
      const ang = fb.a + time * fb.sp * 0.7;
      const rad = fb.r * (0.8 + 0.2 * Math.sin(time * 1.7 + fb.ph));
      const yy = fb.y + Math.sin(time * fb.sp + fb.ph) * 0.045;
      pos.setXYZ(i, Math.cos(ang) * rad, yy, Math.sin(ang) * rad);
    }
    pos.needsUpdate = true;
    const pulseGlow = 0.85 + 0.15 * Math.sin(time * 3.2);
    this.jarGlowG.material.opacity = 0.58 * pulseGlow;
    this.jarGlowV.material.opacity = 0.68 * (1.85 - pulseGlow) * 0.65;
  }

  dispose() {
    this.geos.forEach((x) => x.dispose());
    this.own.forEach((m) => m.dispose());
    this.flame.material.dispose();
  }
}
