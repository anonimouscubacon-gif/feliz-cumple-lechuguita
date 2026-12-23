import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ManualController } from '../src/core/ManualController.js';
import { Configuration } from '../src/core/Configuration.js';
import { createMaterials } from '../src/three/Materials.js';
import { Treasures } from '../src/three/Treasures.js';
import { Particles } from '../src/three/Particles.js';

const EXACT_LETTER_TITLE = '¡Feliz cumpleaños, Lechuguita! 💜💫';
const EXACT_LETTER_BODY =
  'Hoy es un día muy especial y no quería dejarlo pasar sin recordarte lo valiosa que eres. Agradezco de verdad los buenos momentos compartidos y me da muchísimo gusto poder seguir celebrando tu vida, viéndote crecer, brillar y avanzar hacia todo lo bonito que viene para ti.\n\n' +
  'En este nuevo año de vida te deseo todo lo mejor de corazón. Que nunca te falten motivos para sonreír, que cada meta que te propongas se cumpla paso a paso y que la vida te rodee siempre de paz, alegría y personas que sepan valorar la luz tan especial que tienes. Nunca pierdas esa esencia tuya que te hace única.\n\n' +
  'Ojalá este nuevo capítulo te traiga sorpresas increíbles, tranquilidad en los días difíciles y momentos de esos que se quedan guardados para siempre. Te mereces lo mejor en cada paso que des, porque tienes un corazón enorme y una forma de ser que deja huella en quienes tenemos la suerte de conocerte.\n\n' +
  'Disfruta muchísimo tu día, celébralo a lo grande como te mereces y recuerda que aquí siempre vas a contar con un amigo que se alegra sinceramente por tus logros y que te desea toda la felicidad del mundo.......\n' +
  'ahhhhhh, por si pensabas que todo iba ser una carta bonia, espero que cuando salgas a la calle, te cague una paloma 💫\n' +
  '¡Que tengas un cumpleaños inolvidable! 💜💫';

function dummyTextures() {
  const mk = () => new THREE.Texture();
  return {
    velvet_color: mk(), velvet_normal: mk(), velvet_roughness: mk(),
    gold_color: mk(), gold_roughness: mk(), gold_normal: mk(),
    cream_bump: mk(), front_panel: mk(), lid_interior: mk(),
    heart_glow: mk(), star_spark: mk(), smoke: mk(), flame_glow: mk(), candle_stripes: mk(),
  };
}

describe('Control 100 % manual (sin cierres ni avances automáticos)', () => {
  it('inicia cerrado y permanece cerrado indefinidamente si el usuario no actúa', () => {
    const c = new ManualController();
    for (let i = 0; i < 600; i++) c.update(0.1);
    expect(c.mode).toBe('closed');
    expect(c.isBoxOpen).toBe(false);
    expect(c.pose.lid).toBe(0);
    expect(c.pose.cake).toBe(0);
  });

  it('al abrir la caja destraba candado, abre tapa, lanza globos y permanece abierta sin cerrarse sola', () => {
    const c = new ManualController();
    const events = [];
    c.on('unlock', () => events.push('unlock'))
      .on('creak', () => events.push('creak'))
      .on('burst', () => events.push('burst'));
    c.toggleBox();
    expect(c.mode).toBe('open');
    for (let i = 0; i < 600; i++) c.update(0.05);
    expect(c.mode).toBe('open');
    expect(c.pose.lock).toBeCloseTo(1, 2);
    expect(c.pose.lid).toBeGreaterThan(0.98);
    expect(c.balloons.launch).toBeCloseTo(1, 2);
    expect(c.treasures).toBeCloseTo(1, 2);
    expect(events).toEqual(['unlock', 'creak', 'burst']);
  });

  it('al sacar el pastel permanece en pantalla indefinidamente hasta volver a la caja o cerrarla', () => {
    const c = new ManualController();
    c.openCake();
    for (let i = 0; i < 1000; i++) c.update(0.05);
    expect(c.mode).toBe('cake');
    expect(c.pose.cake).toBeCloseTo(1, 2);
    expect(c.pose.chestScale).toBeCloseTo(0, 2);

    c.openBox();
    for (let i = 0; i < 40; i++) c.update(0.05);
    expect(c.mode).toBe('open');
    expect(c.pose.cake).toBeCloseTo(0, 2);
    expect(c.pose.chestScale).toBeCloseTo(1, 2);
  });

  it('la carta y el frasco de deseos permanecen abiertos indefinidamente hasta cerrarlos', () => {
    const c = new ManualController();
    c.openLetter();
    for (let i = 0; i < 600; i++) c.update(0.05);
    expect(c.mode).toBe('letter');

    c.openWishes();
    for (let i = 0; i < 600; i++) c.update(0.05);
    expect(c.mode).toBe('wishes');

    c.closeBox();
    for (let i = 0; i < 100; i++) c.update(0.05);
    expect(c.mode).toBe('closed');
    expect(c.pose.lid).toBeCloseTo(0, 2);
    expect(c.pose.lock).toBeCloseTo(0, 2);
  });
});

describe('Frasco de Deseos 3D, Confeti InstancedMesh y Carta Intacta', () => {
  it('incluye 3 tesoros 3D (cake, letter, wishes) y vidrio móvil sin transmission > 0', () => {
    const tx = dummyTextures();
    const mats = createMaterials(tx);
    const tr = new Treasures(mats, tx);
    expect(tr.items.map((o) => o.userData.action)).toEqual(['cake', 'letter', 'wishes']);
    expect(tr.glassMat.transparent).toBe(true);
    expect(tr.glassMat.opacity).toBeCloseTo(0.34, 2);
    expect(tr.glassMat.roughness).toBeCloseTo(0.05, 2);
    expect(tr.glassMat.metalness).toBeCloseTo(0.1, 2);
    expect(tr.glassMat.clearcoat).toBeCloseTo(1.0, 2);
    expect(tr.glassMat.depthWrite).toBe(false);
    expect(tr.glassMat.transmission).toBe(0);
    tr.dispose();
    mats.dispose();
  });

  it('el confeti 3D usa un único THREE.InstancedMesh (1 draw call)', () => {
    const tx = dummyTextures();
    const p = new Particles(tx);
    expect(p.confetti).toBeInstanceOf(THREE.InstancedMesh);
    p.burstXYZ(0, 1.5, 0, 120, 5);
    p.update(0.1, 0.016);
    expect(p.activeConfetti).toBe(120);
    p.dispose();
  });

  it('tiene 6 deseos para Lechuguita y conserva el texto de la carta 100 % intacto palabra por palabra', () => {
    expect(Configuration.wishes).toHaveLength(6);
    expect(Configuration.letter.title).toBe(EXACT_LETTER_TITLE);
    expect(Configuration.letter.body).toBe(EXACT_LETTER_BODY);
  });
});
