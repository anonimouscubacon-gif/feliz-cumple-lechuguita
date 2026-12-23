import * as THREE from 'three';
import { Stage } from './Stage.js';
import { Chest } from './Chest.js';
import { Treasures } from './Treasures.js';
import { Cake } from './Cake.js';
import { Balloons } from './Balloons.js';
import { Particles } from './Particles.js';
import { createMaterials } from './Materials.js';

const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

/** Compone todos los modelos 3D, ejecuta warm-up completo de GPU y actualiza sin allocs por frame. */
export class World {
  constructor(canvas, container, textures) {
    this.textures = textures;
    this.stage = new Stage(canvas, container);
    this.mats = createMaterials(textures);
    this.chest = new Chest(this.mats, textures);
    this.treasures = new Treasures(this.mats, textures);
    this.chest.body.add(this.treasures.root);
    this.cake = new Cake(this.mats, textures);
    this.balloons = new Balloons();
    this.particles = new Particles(textures);
    this.chestGroup = new THREE.Group();
    this.chestGroup.add(this.chest.root);
    this.stage.scene.add(this.chestGroup, this.cake.root, this.balloons.root, this.particles.root);
    this.time = 0;
    this.treasureTargets = [this.treasures.cake, this.treasures.envelope, this.treasures.jar];
    this.boxTargets = [this.chest.body];
  }

  /**
   * Warm-up completo detrás del loader:
   * 1) Sube todas las texturas a GPU (initTexture)
   * 2) Compila todos los shaders con cofre, tesoros, frasco, pastel y globos activos
   * 3) Renderiza 2 frames completos de calentamiento antes de habilitar el botón de inicio
   */
  async warmup(ctrl) {
    const renderer = this.stage.renderer;
    const allTex = Object.values(this.textures);
    for (let i = 0; i < allTex.length; i++) renderer.initTexture(allTex[i]);
    if (this.stage.envTex) renderer.initTexture(this.stage.envTex);

    // Preparar todos los objetos dentro del frustum para forzar upload de geometrías y shaders
    this.chestGroup.visible = true;
    this.chestGroup.scale.setScalar(1);
    this.chest.apply({ lock: 0.5, lid: 1, glow: 1, reveal: 1, cake: 0.5, chestScale: 1 });
    this.treasures.update(0.1, 0.016, 1);
    this.cake.root.visible = true;
    this.cake.root.scale.setScalar(1);
    this.cake.update(0.1, 0.016, 1);
    this.balloons.update(0.1, { launch: 1, fade: 0 });
    this.particles.update(0.1, 0.016);

    renderer.compile(this.stage.scene, this.stage.camera);
    this.stage.render(0.016, ctrl.cam, 0.1);
    await nextFrame();
    this.stage.render(0.016, ctrl.cam, 0.2);
    await nextFrame();

    // Restaurar pose inicial limpia (cofre cerrado)
    this.update(ctrl, 0.016);
  }

  confettiFromChest(count = 190) {
    this.particles.burstXYZ(0, 1.5, 0.3, count, 6.2);
  }
  confettiFromCake(count = 160) {
    this.particles.burstXYZ(0, 2.4, 0.3, count, 5.2);
  }

  update(ctrl, dt) {
    this.time += dt;
    const p = ctrl.pose;
    this.chest.apply(p);
    this.chestGroup.visible = p.chestScale > 0.001;
    this.chestGroup.scale.setScalar(Math.max(0.0001, p.chestScale));
    this.chestGroup.position.y = (1 - p.reveal) * -0.55;
    this.treasures.update(this.time, dt, ctrl.treasures * (p.chestScale > 0.4 ? 1 : 0));
    this.cake.root.scale.setScalar(Math.max(0.0001, p.cake));
    this.cake.update(this.time, dt, p.cake);
    this.balloons.update(this.time, ctrl.balloons);
    this.particles.update(this.time, dt);
    this.stage.render(dt, ctrl.cam, this.time);
  }

  dispose() {
    this.chest.dispose(); this.treasures.dispose(); this.cake.dispose();
    this.balloons.dispose(); this.particles.dispose();
    this.mats.dispose(); this.stage.dispose();
  }
}
