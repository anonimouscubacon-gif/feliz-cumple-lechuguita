import * as THREE from 'three';
import { Stage } from './Stage.js';
import { Chest } from './Chest.js';
import { Treasures } from './Treasures.js';
import { Cake } from './Cake.js';
import { Balloons } from './Balloons.js';
import { Particles } from './Particles.js';
import { createMaterials } from './Materials.js';
import { cameraPose, chestPose, balloonsPose, treasuresPose } from './Choreography.js';

/** Compone todos los modelos 3D y aplica la coreografía según el tiempo. */
export class World {
  constructor(canvas, container, textures) {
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
    this.cam = { pos: [0, 0, 0], tgt: [0, 0, 0] };
    this.pose = chestPose(0);
    this.flags = { lockSfx: false };
    // plano de suelo para recibir sombras suaves del cofre sobre el fondo transparente
    this.interactive = [this.treasures.cake, this.treasures.camera, this.treasures.envelope];
    // Precompilar shaders de todos los modelos para evitar tirones al abrir el cofre o mostrar el pastel
    [this.chestGroup, this.treasures.root, this.cake.root, this.balloons.root, this.particles.root].forEach((g) => { g.visible = true; });
    this.stage.renderer.compile(this.stage.scene, this.stage.camera);
  }

  confettiFromChest(count = 190) {
    this.particles.burst(new THREE.Vector3(0, 1.5, 0.3), count, 6.2);
  }
  confettiFromCake(count = 160) {
    this.particles.burst(new THREE.Vector3(0, 2.4, 0.3), count, 5.2);
  }

  update(t, dt, canvasInteractive = true) {
    this.time += dt;
    const p = chestPose(t);
    this.pose = p;
    this.chest.apply(p);
    this.chestGroup.visible = p.chestScale > 0.001;
    this.chestGroup.scale.setScalar(Math.max(0.0001, p.chestScale));
    // revelado inicial del cofre: sube con un leve giro
    const rv = p.reveal;
    this.chestGroup.position.y = (1 - rv) * -0.6;
    this.treasures.update(this.time, dt, treasuresPose(t) * (p.chestScale > 0.5 ? 1 : 0));
    this.cake.root.scale.setScalar(Math.max(0.0001, p.cake));
    this.cake.update(this.time, dt, p.cake);
    this.balloons.update(this.time, balloonsPose(t));
    this.particles.update(this.time, dt);
    cameraPose(t, this.cam);
    this.stage.render(dt, this.cam, this.time);
  }

  dispose() {
    this.chest.dispose(); this.treasures.dispose(); this.cake.dispose(); this.balloons.dispose(); this.particles.dispose();
    this.mats.dispose(); this.stage.dispose();
  }
}
