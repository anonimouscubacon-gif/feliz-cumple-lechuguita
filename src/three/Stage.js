import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp } from '../utils/math.js';
import { Configuration } from '../core/Configuration.js';

/** Renderer, cámara, luces, órbita táctil con retorno elástico y calidad adaptativa. */
export class Stage {
  constructor(canvas, container) {
    this.canvas = canvas; this.container = container;
    this.q = Configuration.quality;
    const dpr = window.devicePixelRatio || 1;
    this.pixelRatio = Math.min(dpr, this.q.maxPixelRatio);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.4;

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
    this.tgt = new THREE.Vector3();
    this.basePos = new THREE.Vector3();

    const hemi = new THREE.HemisphereLight('#ffd1e8', '#2a0a40', 0.4);
    const key = new THREE.DirectionalLight('#fff0dd', 2.0);
    key.position.set(3, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    const rim = new THREE.PointLight('#ff3d9a', 60, 16, 2); rim.position.set(-4.5, 3.5, -3);
    const fill = new THREE.PointLight('#8c5cff', 40, 16, 2); fill.position.set(4.5, 2.5, -3.5);
    const front = new THREE.PointLight('#ffb0d0', 22, 14, 2); front.position.set(0, 2.2, 6);
    this.key = key;
    this.scene.add(hemi, key, rim, fill, front);

    // órbita táctil (arrastrar) con muelle elástico de retorno
    this.orbit = { yaw: 0, pitch: 0, vy: 0, vp: 0, dragging: false, enabled: true };
    this.fpsAcc = 0; this.fpsN = 0; this.lowFor = 0; this.highFor = 0; this.fps = 60;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.size = { w, h };
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** @param pose {pos:[x,y,z], tgt:[x,y,z]} */
  render(dt, pose, time) {
    const o = this.orbit;
    if (!o.dragging) {
      // muelle subamortiguado => retorno elástico
      const k = 26, c = 5.2;
      o.vy += (-k * o.yaw - c * o.vy) * dt; o.yaw += o.vy * dt;
      o.vp += (-k * o.pitch - c * o.vp) * dt; o.pitch += o.vp * dt;
    }
    const a = this.camera.aspect;
    const f = a < 1 ? Math.pow(1 / a, 0.85) : 1;
    this.tgt.set(pose.tgt[0], pose.tgt[1], pose.tgt[2]);
    const off = new THREE.Vector3(pose.pos[0] - pose.tgt[0], pose.pos[1] - pose.tgt[1], pose.pos[2] - pose.tgt[2]).multiplyScalar(f);
    const sph = new THREE.Spherical().setFromVector3(off);
    sph.theta += o.yaw + Math.sin(time * 0.35) * 0.015;
    sph.phi = clamp(sph.phi + o.pitch + Math.sin(time * 0.27) * 0.008, 0.25, 2.2);
    off.setFromSpherical(sph);
    this.camera.position.copy(this.tgt).add(off);
    this.camera.lookAt(this.tgt);
    this.adapt(dt);
    this.renderer.render(this.scene, this.camera);
  }

  dragBy(dx, dy) {
    const o = this.orbit; if (!o.enabled) return;
    o.yaw = clamp(o.yaw - dx * 0.006, -1.1, 1.1);
    o.pitch = clamp(o.pitch - dy * 0.004, -0.4, 0.4);
    o.vy = o.vp = 0;
  }

  /** Reduce el pixel ratio si bajan los FPS; lo sube de nuevo si sobran. */
  adapt(dt) {
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc < 1.5) return;
    this.fps = this.fpsN / this.fpsAcc;
    this.fpsAcc = 0; this.fpsN = 0;
    const max = Math.min(window.devicePixelRatio || 1, this.q.maxPixelRatio);
    if (this.fps < this.q.lowFps && this.pixelRatio > this.q.minPixelRatio) {
      this.pixelRatio = Math.max(this.q.minPixelRatio, this.pixelRatio - 0.25);
      if (this.pixelRatio <= 1 && this.renderer.shadowMap.enabled) {
        this.renderer.shadowMap.enabled = false;
        this.key.castShadow = false;
        this.scene.traverse((o) => {
          if (!o.material) return;
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m) m.needsUpdate = true; });
        });
      }
      this.resize();
    } else if (this.fps > this.q.highFps && this.pixelRatio < max) {
      this.highFor++;
      if (this.highFor >= 3) { this.pixelRatio = Math.min(max, this.pixelRatio + 0.25); this.highFor = 0; this.resize(); }
    } else this.highFor = 0;
  }

  pick(clientX, clientY, objects) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const hits = rc.intersectObjects(objects, true);
    for (const h of hits) {
      let o = h.object;
      while (o) { if (o.userData && o.userData.action) return o.userData.action; o = o.parent; }
    }
    return null;
  }

  dispose() {
    this.ro.disconnect();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.envTex.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}


