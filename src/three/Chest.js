import * as THREE from 'three';

export const DIM = { W: 2.6, D: 1.7, H: 1.22, T: 0.1 };
export const OPEN_ANGLE = (Math.PI / 180) * 104;

function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** Moldura biselada real para que el oro capture reflejos especulares en los cantos */
function beveledBarGeo(len, thick = 0.09, depth = 0.09) {
  const s = new THREE.Shape();
  const hw = thick * 0.5, hd = depth * 0.5;
  s.moveTo(-hw, -hd);
  s.lineTo(hw, -hd);
  s.lineTo(hw, hd);
  s.lineTo(-hw, hd);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: len,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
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
    this.extraMats = [];
    const { W, D, H, T } = DIM;
    const g = (geo) => { this.geos.push(geo); return geo; };

    // ---- sombra de contacto suave bajo el pedestal ----
    const contact = new THREE.Mesh(
      g(new THREE.CircleGeometry(2.55, 48)),
      new THREE.MeshBasicMaterial({ map: textures.smoke, color: '#05000c', transparent: true, opacity: 0.55, depthWrite: false })
    );
    this.extraMats.push(contact.material);
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = -0.205;
    this.root.add(contact);

    // ---- pedestal circular morado oscuro metálico con anillo dorado luminoso ----
    this.pedMat = new THREE.MeshPhysicalMaterial({
      color: '#340b59',
      metalness: 0.52,
      roughness: 0.30,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.9,
    });
    const ped = mesh(g(new THREE.CylinderGeometry(2.15, 2.25, 0.2, 64)), this.pedMat, 0, -0.1, 0);
    this.root.add(ped);
    const ring = mesh(g(new THREE.TorusGeometry(2.17, 0.065, 16, 96)), mats.goldRing, 0, 0.0, 0, false);
    ring.rotation.x = Math.PI / 2;
    this.root.add(ring);
    const ring2 = mesh(g(new THREE.TorusGeometry(2.27, 0.042, 12, 96)), mats.goldBright, 0, -0.18, 0, false);
    ring2.rotation.x = Math.PI / 2;
    this.root.add(ring2);

    // ---- cuerpo hueco (sin multi-material arrays para reducir 48 draw calls a 6) ----
    const body = new THREE.Group();
    body.position.y = 0.04;
    body.userData.action = 'box';
    this.root.add(body);
    const cy = H / 2;
    body.add(mesh(g(new THREE.BoxGeometry(W, H, T)), mats.velvet, 0, cy, D / 2 - T / 2));
    body.add(mesh(g(new THREE.BoxGeometry(W, H, T)), mats.velvet, 0, cy, -D / 2 + T / 2));
    body.add(mesh(g(new THREE.BoxGeometry(T, H, D - 2 * T + 0.02)), mats.velvet, -W / 2 + T / 2, cy, 0));
    body.add(mesh(g(new THREE.BoxGeometry(T, H, D - 2 * T + 0.02)), mats.velvet, W / 2 - T / 2, cy, 0));
    body.add(mesh(g(new THREE.BoxGeometry(W - 2 * T, 0.12, D - 2 * T)), mats.velvetInner, 0, 0.06, 0, false));
    // forro interior aterciopelado + placa frontal grabada (1 draw call cada uno)
    const linerMat = mats.velvetInner.clone();
    linerMat.side = THREE.BackSide;
    this.extraMats.push(linerMat);
    const liner = mesh(g(new THREE.BoxGeometry(W - 2 * T - 0.004, H - 0.1, D - 2 * T - 0.004)), linerMat, 0, cy + 0.05, 0, false);
    body.add(liner);
    const frontFace = mesh(g(new THREE.PlaneGeometry(W - 0.02, H - 0.02)), mats.frontPanel, 0, cy, D / 2 + 0.002, false);
    body.add(frontFace);

    // esquineras y molduras doradas biseladas agrupadas en InstancedMesh (4 draw calls en vez de 40)
    const m4 = new THREE.Matrix4();
    const post = g(beveledBarGeo(H + 0.05, 0.14, 0.14));
    post.rotateX(Math.PI / 2);
    const capGeo = g(beveledBarGeo(0.18, 0.18, 0.07));
    capGeo.rotateX(Math.PI / 2);
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const postInst = new THREE.InstancedMesh(post, mats.gold, 4);
    const capInst = new THREE.InstancedMesh(capGeo, mats.goldBright, 8);
    corners.forEach(([sx, sz], idx) => {
      const px = sx * (W / 2 - 0.02), pz = sz * (D / 2 - 0.02);
      m4.makeTranslation(px, cy, pz); postInst.setMatrixAt(idx, m4);
      m4.makeTranslation(px, 0.04, pz); capInst.setMatrixAt(idx * 2, m4);
      m4.makeTranslation(px, H - 0.01, pz); capInst.setMatrixAt(idx * 2 + 1, m4);
    });
    body.add(postInst, capInst);

    const railX = g(beveledBarGeo(W + 0.08, 0.085, 0.085));
    railX.rotateY(Math.PI / 2);
    const railZ = g(beveledBarGeo(D + 0.08, 0.085, 0.085));
    const rxInst = new THREE.InstancedMesh(railX, mats.gold, 4);
    const rzInst = new THREE.InstancedMesh(railZ, mats.gold, 4);
    [0.03, H].forEach((y, yi) => {
      m4.makeTranslation(0, y, D / 2 + 0.01); rxInst.setMatrixAt(yi * 2, m4);
      m4.makeTranslation(0, y, -D / 2 - 0.01); rxInst.setMatrixAt(yi * 2 + 1, m4);
      m4.makeTranslation(W / 2 + 0.01, y, 0); rzInst.setMatrixAt(yi * 2, m4);
      m4.makeTranslation(-W / 2 - 0.01, y, 0); rzInst.setMatrixAt(yi * 2 + 1, m4);
    });
    body.add(rxInst, rzInst);

    // bombillas interiores (1 InstancedMesh)
    const bulbGeo = g(new THREE.SphereGeometry(0.035, 10, 8));
    const bulbPos = [];
    for (let x = -W / 2 + 0.2; x <= W / 2 - 0.2; x += 0.17) bulbPos.push([x, H - 0.08, -D / 2 + T + 0.02]);
    for (let z = -D / 2 + 0.3; z <= D / 2 - 0.3; z += 0.17) { bulbPos.push([-W / 2 + T + 0.02, H - 0.08, z]); bulbPos.push([W / 2 - T - 0.02, H - 0.08, z]); }
    const bulbs = new THREE.InstancedMesh(bulbGeo, mats.bulb, bulbPos.length);
    bulbPos.forEach((p, i) => { m4.makeTranslation(...p); bulbs.setMatrixAt(i, m4); });
    body.add(bulbs);
    this.body = body;

    // ---- tapa con bisagras y molduras biseladas ----
    const hinge = new THREE.Group();
    hinge.position.set(0, H + 0.13, -D / 2 - 0.02);
    body.add(hinge);
    this.hinge = hinge;
    const lidGeo = g(new THREE.BoxGeometry(W + 0.08, 0.16, D + 0.06));
    const lid = mesh(lidGeo, mats.velvet, 0, 0.0, D / 2 + 0.03);
    lid.userData.action = 'box';
    const lidInnerPlane = mesh(g(new THREE.PlaneGeometry(W + 0.04, D + 0.02)), mats.lidInterior, 0, -0.082, 0, false);
    lidInnerPlane.rotation.x = Math.PI / 2;
    lid.add(lidInnerPlane);
    hinge.add(lid);
    this.lid = lid;

    const lidRailX = g(beveledBarGeo(W + 0.12, 0.085, 0.055));
    lidRailX.rotateY(Math.PI / 2);
    const lidRailZ = g(beveledBarGeo(D + 0.08, 0.085, 0.055));
    lid.add(mesh(lidRailX, mats.gold, 0, 0.1, (D + 0.06) / 2 - 0.02, false));
    lid.add(mesh(lidRailX, mats.gold, 0, 0.1, -(D + 0.06) / 2 + 0.02, false));
    lid.add(mesh(lidRailZ, mats.gold, (W + 0.08) / 2 - 0.02, 0.1, 0, false));
    lid.add(mesh(lidRailZ, mats.gold, -(W + 0.08) / 2 + 0.02, 0.1, 0, false));
    const lt = (w, h, d, x, y, z, m = mats.gold) => lid.add(mesh(g(new THREE.BoxGeometry(w, h, d)), m, x, y, z, false));
    lt(0.3, 0.05, D + 0.12, -W * 0.24, 0.1, 0, mats.goldBright);
    lt(0.3, 0.16, 0.05, -W * 0.24, 0, (D + 0.06) / 2 + 0.01, mats.goldBright);
    lt(W + 0.14, 0.05, 0.04, 0, -0.095, (D + 0.06) / 2 - 0.03);

    const lb = [];
    const iw = W / 2 - 0.2, id = D / 2 - 0.16;
    for (let x = -iw; x <= iw + 0.01; x += 0.17) { lb.push([x, id]); lb.push([x, -id]); }
    for (let z = -id + 0.17; z < id - 0.1; z += 0.17) { lb.push([-iw, z]); lb.push([iw, z]); }
    const lbulbs = new THREE.InstancedMesh(bulbGeo, mats.bulb, lb.length);
    lb.forEach(([x, z], i) => { m4.makeTranslation(x, -0.1, z); lbulbs.setMatrixAt(i, m4); });
    lid.add(lbulbs);

    const hingeGeo = g(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 14));
    [-0.8, 0, 0.8].forEach((x) => {
      const h = mesh(hingeGeo, mats.goldBright, x, 0.0, 0.0, false);
      h.rotation.z = Math.PI / 2;
      hinge.add(h);
      body.add(mesh(g(new THREE.BoxGeometry(0.3, 0.12, 0.05)), mats.goldBright, x, H + 0.02, -D / 2 - 0.08, false));
    });

    // ---- candado de corazón 3D ----
    const lock = new THREE.Group();
    lock.position.set(0, H - 0.02, D / 2 + 0.07);
    body.add(lock);
    const heartGeo = g(new THREE.ExtrudeGeometry(heartShape(0.16), {
      depth: 0.07, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 3, curveSegments: 20,
    }));
    lock.add(mesh(heartGeo, mats.goldBright, 0, -0.1, -0.03, false));
    const keyMat = new THREE.MeshStandardMaterial({ color: '#1c0530', roughness: 0.6 });
    this.extraMats.push(keyMat);
    const key = mesh(g(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 12)), keyMat, 0, -0.1, 0.07, false);
    key.rotation.x = Math.PI / 2;
    lock.add(key);
    const shackle = new THREE.Group();
    shackle.position.set(0, 0.05, 0.0);
    shackle.add(mesh(g(new THREE.TorusGeometry(0.09, 0.025, 10, 24, Math.PI)), mats.goldBright, 0, 0, 0, false));
    lock.add(shackle);
    this.lock = lock; this.shackle = shackle;
    this.lockBase = lock.position.clone();

    // ---- luz interior dorada/violeta ----
    this.innerLight = new THREE.PointLight('#ffd166', 0, 5.2, 1.6);
    this.innerLight.position.set(0, 0.92, 0.1);
    body.add(this.innerLight);
    const glowMat = new THREE.SpriteMaterial({
      map: textures.smoke, color: '#e6b8ff', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.glow = new THREE.Sprite(glowMat);
    this.glow.scale.set(3.3, 2.5, 1);
    this.glow.position.set(0, 1.0, 0.1);
    body.add(this.glow);
    this.glowMat = glowMat;
    this.extraMats.push(glowMat);
  }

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
    this.innerLight.intensity = pose.glow * 5.0;
    this.glowMat.opacity = pose.glow * 0.42;
  }

  dispose() {
    this.geos.forEach((g) => g.dispose());
    this.pedMat.dispose();
    this.extraMats.forEach((m) => m.dispose());
  }
}
