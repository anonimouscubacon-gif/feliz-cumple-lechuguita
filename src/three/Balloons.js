import * as THREE from 'three';
import { mulberry32 } from '../utils/math.js';

const COLORS = ['#f5c21b', '#e0213a', '#f7a2d6', '#ffffff', '#d84cf0', '#ff4d6d', '#f5c21b', '#9b6bff', '#35c7e0'];
const TARGETS = [
  [-2.4, 3.2, -0.4], [-1.5, 4.0, -1.2], [-2.8, 2.2, -0.9], [0.2, 4.2, -1.4], [1.6, 3.7, -0.6],
  [2.6, 2.9, -0.5], [2.0, 4.2, -1.3], [-0.9, 3.5, -1.4], [1.0, 2.8, -1.6],
];

/** Globos 3D: LatheGeometry de lágrima + clearcoat + cuerda TubeGeometry + oscilación natural. */
export class Balloons {
  constructor() {
    this.root = new THREE.Group();
    this.geos = []; this.mats = [];
    const rnd = mulberry32(9);
    const prof = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const r = 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.3)), 0.85);
      prof.push(new THREE.Vector2(Math.max(0.001, r), (u - 0.5) * 1.3));
    }
    const geo = new THREE.LatheGeometry(prof, 32);
    const knot = new THREE.ConeGeometry(0.05, 0.09, 12);
    this.geos.push(geo, knot);
    const stringMat = new THREE.MeshStandardMaterial({ color: '#ffe9f2', roughness: 0.6 });
    this.mats.push(stringMat);
    this.items = COLORS.map((c, i) => {
      const grp = new THREE.Group();
      const mat = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.3, transmission: 0 });
      this.mats.push(mat);
      const b = new THREE.Mesh(geo, mat); b.castShadow = true; grp.add(b);
      const k = new THREE.Mesh(knot, mat); k.position.y = -0.7; k.rotation.x = Math.PI; grp.add(k);
      const pts = [];
      for (let j = 0; j <= 6; j++) pts.push(new THREE.Vector3(Math.sin(j * 1.3 + i) * 0.08 * j * 0.4, -0.72 - j * 0.34, Math.cos(j * 1.1 + i * 2) * 0.05 * j * 0.4));
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.008, 5, false);
      this.geos.push(tube);
      grp.add(new THREE.Mesh(tube, stringMat));
      const s0 = 0.62 + rnd() * 0.15; grp.userData.s0 = s0; grp.scale.setScalar(s0);
      this.root.add(grp);
      return { grp, target: new THREE.Vector3(...TARGETS[i]), phase: rnd() * 6, spd: 0.7 + rnd() * 0.5, delay: i * 0.07 };
    });
    this.start = new THREE.Vector3(0, 1.1, 0);
  }

  update(time, pose) {
    this.root.visible = pose.launch > 0.001 && pose.fade < 0.999;
    if (!this.root.visible) return;
    this.items.forEach((it) => {
      const k = Math.min(1, Math.max(0, (pose.launch - it.delay) / (1 - it.delay)));
      const e = 1 - Math.pow(1 - k, 3);
      const g = it.grp;
      g.position.lerpVectors(this.start, it.target, e);
      g.position.y += Math.sin(time * it.spd + it.phase) * 0.12 * e;
      g.position.x += Math.sin(time * it.spd * 0.7 + it.phase * 2) * 0.07 * e;
      g.rotation.z = Math.sin(time * it.spd * 0.8 + it.phase) * 0.12;
      g.rotation.x = Math.cos(time * it.spd * 0.6 + it.phase) * 0.06;
      g.scale.setScalar(Math.max(0.0001, (0.3 + e * 0.7) * (1 - pose.fade) * it.grp.userData.s0 ));
    });
  }

  dispose() { this.geos.forEach((x) => x.dispose()); this.mats.forEach((m) => m.dispose()); }
}

