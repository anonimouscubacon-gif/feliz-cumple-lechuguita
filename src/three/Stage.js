import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp } from '../utils/math.js';
import { Configuration } from '../core/Configuration.js';

/**
 * Renderer, entorno PBR (PMREM + RoomEnvironment), luces morado/dorado,
 * órbita táctil con retorno elástico y loop sin asignaciones por frame.
 */
export class Stage {
  constructor(canvas, container) {
    this.canvas = canvas; this.container = container;
    this.q = Configuration.quality;
    const dpr = window.devicePixelRatio || 1;
    this.pixelRatio = Math.min(dpr, this.q.maxPixelRatio);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    // Generar entorno de reflejos PBR UNA sola vez y liberar PMREMGenerator + escena temporal
    const pm = new THREE.PMREMGenerator(this.renderer);
    const roomScene = new RoomEnvironment();
    this.envTex = pm.fromScene(roomScene, 0.04).texture;
    roomScene.dispose();
    pm.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.52;

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
    this.tgt = new THREE.Vector3();
    // Objetos reutilizables (cero allocs dentro de requestAnimationFrame)
    this._off = new THREE.Vector3();
    this._sph = new THREE.Spherical();
    this._ndc = new THREE.Vector2();
    this._raycaster = new THREE.Raycaster();

    const hemi = new THREE.HemisphereLight('#f2dcff', '#1b0630', 0.48);
    const key = new THREE.DirectionalLight('#fff2df', 2.08);
    key.position.set(3, 7, 5);
    key.castShadow = true;
    // Sombras ligeras 512x512 para no castigar la GPU móvil
    key.shadow.mapSize.set(512, 512);
    Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 18 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    const rim = new THREE.PointLight('#b565f2', 58, 16, 2); rim.position.set(-4.5, 3.5, -3);
    const fill = new THREE.PointLight('#7c4dff', 42, 16, 2); fill.position.set(4.5, 2.5, -3.5);
    const front = new THREE.PointLight('#ecd4ff', 22, 14, 2); front.position.set(0, 2.2, 6);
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
      const k = 26, c = 5.2;
      o.vy += (-k * o.yaw - c * o.vy) * dt; o.yaw += o.vy * dt;
      o.vp += (-k * o.pitch - c * o.vp) * dt; o.pitch += o.vp * dt;
    }
    const a = this.camera.aspect;
    const f = a < 1 ? Math.pow(1 / a, 0.85) : 1;
    this.tgt.set(pose.tgt[0], pose.tgt[1], pose.tgt[2]);
    this._off.set(
      (pose.pos[0] - pose.tgt[0]) * f,
      (pose.pos[1] - pose.tgt[1]) * f,
      (pose.pos[2] - pose.tgt[2]) * f
    );
    this._sph.setFromVector3(this._off);
    this._sph.theta += o.yaw + Math.sin(time * 0.35) * 0.015;
    this._sph.phi = clamp(this._sph.phi + o.pitch + Math.sin(time * 0.27) * 0.008, 0.25, 2.2);
    this._off.setFromSpherical(this._sph);
    this.camera.position.copy(this.tgt).add(this._off);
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

  /** Ajuste adaptativo suave solo si los FPS bajan de 35 sostenidos */
  adapt(dt) {
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc < 1.5) return;
    this.fps = this.fpsN / this.fpsAcc;
    this.fpsAcc = 0; this.fpsN = 0;
    const max = Math.min(window.devicePixelRatio || 1, this.q.maxPixelRatio);
    if (this.fps < this.q.lowFps && this.pixelRatio > this.q.minPixelRatio) {
      this.lowFor++;
      this.highFor = 0;
      if (this.lowFor >= 2) {
        this.lowFor = 0;
        this.pixelRatio = Math.max(this.q.minPixelRatio, this.pixelRatio - 0.2);
        if (this.pixelRatio <= 1.0 && this.renderer.shadowMap.enabled) {
          this.renderer.shadowMap.enabled = false;
          this.key.castShadow = false;
          this.scene.traverse((o) => {
            if (!o.material) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m) m.needsUpdate = true; });
          });
        }
        this.resize();
      }
    } else if (this.fps > this.q.highFps && this.pixelRatio < max) {
      this.lowFor = 0;
      this.highFor++;
      if (this.highFor >= 3) {
        this.pixelRatio = Math.min(max, this.pixelRatio + 0.2);
        this.highFor = 0;
        this.resize();
      }
    } else {
      this.lowFor = 0;
      this.highFor = 0;
    }
  }

  pick(clientX, clientY, objects) {
    const r = this.canvas.getBoundingClientRect();
    this._ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObjects(objects, true);
    for (let i = 0; i < hits.length; i++) {
      let o = hits[i].object;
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
