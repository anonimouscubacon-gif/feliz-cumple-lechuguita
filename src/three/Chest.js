import * as THREE from 'three';
import { OPEN_ANGLE } from './Choreography.js';

export const DIM = { W: 2.6, D: 1.7, H: 1.22, T: 0.1 };

function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** Caja delgada con material distinto en la cara externa/interna */
function wall(w, h, d, outer, inner, outerFace) {
  const mats = Array(6).fill(outer);
  mats[outerFace ^ 1] = inner;
  return mesh(new THREE.BoxGeometry(w, h, d), mats);
}

export function heartShape(s = 1) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.9 * s);
  sh.bezierCurveTo(-0.2 * s, -0.7 * s, -1.0 * s, -0.2 * s, -1.0 * s, 0.35 * s);
  sh.bezierCurveTo(-1.0 * s, 0.85 * s, -0.35 * s, 1.0 * s, 0, 0.55 * s);
  sh.bezierCurveTo(0.35 * s, 1.0 * s, 1.0 * s, 0.85 * s, 1.0 * s, 0.35 * s);
  sh.bezierCurveTo(1.0 * s, -0.2 * s, 0.2 * s, -0.7 * s, 0, -0.9 * s);
  return sh;
}

export class Chest {
  constructor(mats, textures) {
    this.mats = mats;
    this.root = new THREE.Group();
    this.geos = [];
    const { W, D, H, T } = DIM;
    const g = (geo) => { this.geos.push(geo); return geo; };

    // ---- pedestal circular con anillo dorado luminoso ----
    const ped = mesh(g(new THREE.CylinderGeometry(2.15, 2.25, 0.2, 64)), mats.velvet, 0, -0.1, 0);
    ped.material = new THREE.MeshPhysicalMaterial({ color: '#9c0a3a', roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.3 });
    this.pedMat = ped.material;
    this.root.add(ped);
    const ring = mesh(g(new THREE.TorusGeometry(2.17, 0.065, 16, 96)), mats.goldRing, 0, 0.0, 0, false);
    ring.rotation.x = Math.PI / 2;
    this.root.add(ring);
    const ring2 = mesh(g(new THREE.TorusGeometry(2.27, 0.04, 12, 96)), mats.goldBright, 0, -0.18, 0, false);
    ring2.rotation.x = Math.PI / 2;
    this.root.add(ring2);

    // ---- cuerpo hueco ----
    const body = new THREE.Group();
    body.position.y = 0.04;
    this.root.add(body);
    const cy = H / 2;
    // frontal (panel grabado)
    const frontMats = Array(6).fill(mats.velvet);
    frontMats[4] = mats.frontPanel;
    frontMats[5] = mats.velvetInner;
    body.add(mesh(g(new THREE.BoxGeometry(W, H, T)), frontMats, 0, cy, D / 2 - T / 2));
    body.add(mesh(g(new THREE.BoxGeometry(W, H, T)), [mats.velvet, mats.velvet, mats.velvet, mats.velvet, mats.velvetInner, mats.velvet], 0, cy, -D / 2 + T / 2));
    body.add(wall(T, H, D - 2 * T + 0.02, mats.velvet, mats.velvetInner, 1).translateX(-W / 2 + T / 2).translateY(cy));
    body.add(wall(T, H, D - 2 * T + 0.02, mats.velvet, mats.velvetInner, 0).translateX(W / 2 - T / 2).translateY(cy));
    body.add(mesh(g(new THREE.BoxGeometry(W - 2 * T, 0.12, D - 2 * T)), mats.velvetInner, 0, 0.06, 0));

    // esquineras y molduras doradas
    const post = g(new THREE.BoxGeometry(0.16, H + 0.06, 0.16));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => body.add(mesh(post, mats.gold, sx * (W / 2 - 0.02), cy, sz * (D / 2 - 0.02))));
    const railX = g(new THREE.BoxGeometry(W + 0.1, 0.1, 0.1));
    const railZ = g(new THREE.BoxGeometry(0.1, 0.1, D + 0.1));
    [0.03, H].forEach((y) => {
      body.add(mesh(railX, mats.gold, 0, y, D / 2 + 0.01), mesh(railX, mats.gold, 0, y, -D / 2 - 0.01));
      body.add(mesh(railZ, mats.gold, W / 2 + 0.01, y, 0), mesh(railZ, mats.gold, -W / 2 - 0.01, y, 0));
    });
    // cinta dorada lateral (continúa la del panel frontal)
    const band = g(new THREE.BoxGeometry(0.01, H, 0.01));
    void band;

    // bombillas interiores (fila trasera + laterales)
    const bulbGeo = g(new THREE.SphereGeometry(0.035, 10, 8));
    const bulbPos = [];
    for (let x = -W / 2 + 0.2; x <= W / 2 - 0.2; x += 0.17) bulbPos.push([x, H - 0.08, -D / 2 + T + 0.02]);
    for (let z = -D / 2 + 0.3; z <= D / 2 - 0.3; z += 0.17) { bulbPos.push([-W / 2 + T + 0.02, H - 0.08, z]); bulbPos.push([W / 2 - T - 0.02, H - 0.08, z]); }
    const bulbs = new THREE.InstancedMesh(bulbGeo, mats.bulb, bulbPos.length);
    const m4 = new THREE.Matrix4();
    bulbPos.forEach((p, i) => { m4.makeTranslation(...p); bulbs.setMatrixAt(i, m4); });
    body.add(bulbs);
    this.body = body;

    // ---- tapa con bisagras ----
    const hinge = new THREE.Group();
    hinge.position.set(0, H + 0.13, -D / 2 - 0.02);
    body.add(hinge);
    this.hinge = hinge;
    const lidMats = [mats.velvet, mats.velvet, mats.velvet, mats.lidInterior, mats.velvet, mats.velvet];
    // BoxGeometry: 0 +x,1 -x,2 +y(top),3 -y(inner),4 +z,5 -z
    const lidGeo = g(new THREE.BoxGeometry(W + 0.08, 0.16, D + 0.06));
    const lid = mesh(lidGeo, lidMats, 0, 0.0, D / 2 + 0.03);
    hinge.add(lid);
    this.lid = lid;
    // marco dorado exterior de la tapa y cinta
    const lt = (w, h, d, x, y, z) => lid.add(mesh(g(new THREE.BoxGeometry(w, h, d)), mats.gold, x, y, z));
    lt(W + 0.14, 0.06, 0.1, 0, 0.1, (D + 0.06) / 2 - 0.02);
    lt(W + 0.14, 0.06, 0.1, 0, 0.1, -(D + 0.06) / 2 + 0.02);
    lt(0.1, 0.06, D + 0.1, (W + 0.08) / 2 - 0.02, 0.1, 0);
    lt(0.1, 0.06, D + 0.1, -(W + 0.08) / 2 + 0.02, 0.1, 0);
    lt(0.3, 0.05, D + 0.12, -W * 0.24, 0.1, 0);
    lt(0.3, 0.16, 0.05, -W * 0.24, 0, (D + 0.06) / 2 + 0.01);
    lt(W + 0.14, 0.05, 0.04, 0, -0.095, (D + 0.06) / 2 - 0.03);
    // bombillas del borde interior de la tapa
    const lb = [];
    const iw = W / 2 - 0.2, id = D / 2 - 0.16;
    for (let x = -iw; x <= iw + 0.01; x += 0.17) { lb.push([x, id]); lb.push([x, -id]); }
    for (let z = -id + 0.17; z < id - 0.1; z += 0.17) { lb.push([-iw, z]); lb.push([iw, z]); }
    const lbulbs = new THREE.InstancedMesh(bulbGeo, mats.bulb, lb.length);
    lb.forEach(([x, z], i) => { m4.makeTranslation(x, -0.1, z); lbulbs.setMatrixAt(i, m4); });
    lid.add(lbulbs);
    // 3 bisagras traseras
    const hingeGeo = g(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 14));
    [-0.8, 0, 0.8].forEach((x) => {
      const h = mesh(hingeGeo, mats.goldBright, x, 0.0, 0.0);
      h.rotation.z = Math.PI / 2;
      hinge.add(h);
      body.add(mesh(g(new THREE.BoxGeometry(0.3, 0.12, 0.05)), mats.goldBright, x, H + 0.02, -D / 2 - 0.08));
    });

    // ---- candado de corazón 3D ----
    const lock = new THREE.Group();
    lock.position.set(0, H - 0.02, D / 2 + 0.07);
    body.add(lock);
    const heartGeo = g(new THREE.ExtrudeGeometry(heartShape(0.16), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 20 }));
    const heart = mesh(heartGeo, mats.goldBright, 0, -0.1, -0.03);
    lock.add(heart);
    const key = mesh(g(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 12)), new THREE.MeshStandardMaterial({ color: '#2a0a14', roughness: 0.6 }), 0, -0.1, 0.07);
    key.rotation.x = Math.PI / 2;
    lock.add(key);
    const shackle = new THREE.Group();
    shackle.position.set(0, 0.05, 0.0);
    const arc = mesh(g(new THREE.TorusGeometry(0.09, 0.025, 10, 24, Math.PI)), mats.goldBright, 0, 0, 0);
    shackle.add(arc);
    lock.add(shackle);
    this.lock = lock; this.shackle = shackle;
    this.lockBase = lock.position.clone();

    // ---- luz interior dorada ----
    this.innerLight = new THREE.PointLight('#ffc85a', 0, 5, 1.6);
    this.innerLight.position.set(0, 0.9, 0.1);
    body.add(this.innerLight);
    const glowMat = new THREE.SpriteMaterial({ map: textures.smoke, color: '#ffc94d', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.glow = new THREE.Sprite(glowMat);
    this.glow.scale.set(3.4, 2.6, 1);
    this.glow.position.set(0, 1.0, 0.1);
    body.add(this.glow);
    this.glowMat = glowMat;
  }

  /** Aplica la pose calculada por Choreography.chestPose */
  apply(pose) {
    this.hinge.rotation.x = -pose.lid * OPEN_ANGLE;
    const L = pose.lock;
    const rise = Math.min(1, L * 1.4);
    this.shackle.position.y = 0.05 + 0.07 * Math.min(1, L * 3);
    this.shackle.rotation.y = Math.min(1, L * 3) * 0.9;
    this.lock.position.y = this.lockBase.y + rise * 0.5;
    this.lock.rotation.z = rise * 0.5;
    this.lock.rotation.y = rise * 2.2;
    const s = L > 0.7 ? 1 - (L - 0.7) / 0.3 : 1;
    this.lock.scale.setScalar(Math.max(0.0001, s));
    this.lock.visible = s > 0.01;
    this.innerLight.intensity = pose.glow * 5;
    this.glowMat.opacity = pose.glow * 0.5;
  }

  dispose() { this.geos.forEach((g) => g.dispose()); this.pedMat.dispose(); }
}
