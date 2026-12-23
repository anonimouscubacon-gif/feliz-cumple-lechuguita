import { describe, it, expect } from 'vitest';
import { Timeline, SCENE_DEFS } from '../src/core/Timeline.js';
import { Configuration } from '../src/core/Configuration.js';
import { cameraPose, chestPose, balloonsPose } from '../src/three/Choreography.js';
import { loadLetter, saveLetter, resetLetter } from '../src/core/Storage.js';

const mk = () => new Timeline(Configuration.timing.scenes, Configuration.timing.total);
const fakeStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

describe('Timeline (delta-time, 6 escenas sin galería)', () => {
  it('detecta las 6 escenas continuas del guion', () => {
    const t = mk();
    const at = (s) => t.sceneAt(s);
    expect(SCENE_DEFS.map((s) => s.key)).toEqual(['cofre', 'apertura', 'tesoros', 'pastel', 'carta', 'cierre']);
    expect([0, 2.59, 2.6, 5.4, 6.7, 10.2, 13.8, 16.1].map(at)).toEqual([0, 0, 1, 2, 3, 4, 5, 5]);
  });
  it('avanza con dt, hace bucle y emite eventos', () => {
    const t = mk(); const scenes = []; let loops = 0;
    t.on('scene', (s) => scenes.push(s)).on('loop', () => loops++);
    for (let i = 0; i < 800; i++) t.update(1 / 30);
    expect(scenes).toEqual(expect.arrayContaining([1, 2, 3, 4, 5, 0]));
    expect(loops).toBeGreaterThanOrEqual(1);
  });
  it('hold congela el avance una vez alcanzada la pose estable y release lo reanuda', () => {
    const t = mk(); t.update(0.1); t.hold('x'); const a = t.t; t.update(0.1);
    expect(t.t).toBe(a); t.release('x'); t.update(0.05); expect(t.t).toBeCloseTo(a + 0.05);
    t.jump(3); t.hold('cake');
    for (let i = 0; i < 20; i++) t.update(0.1);
    expect(t.t).toBeCloseTo(7.5, 2);
  });
  it('limita dt para evitar saltos en segundo plano', () => {
    const t = mk(); t.update(5); expect(t.t).toBeLessThanOrEqual(0.1 + 1e-9);
  });
  it('jump limpia holds y salta al inicio de la escena', () => {
    const t = mk(); t.hold('a'); t.jump(3);
    expect(t.holds.size).toBe(0); expect(t.scene).toBe(3); expect(t.t).toBeCloseTo(6.7, 2);
  });
  it('pausa detiene la línea de tiempo', () => {
    const t = mk(); t.toggle(); t.update(1); expect(t.t).toBe(0);
  });
});

describe('Coreografía determinista', () => {
  it('tapa cerrada al inicio y al final, abierta en medio', () => {
    expect(chestPose(0).lid).toBe(0);
    expect(chestPose(5).lid).toBeGreaterThan(0.95);
    expect(chestPose(12).lid).toBeGreaterThan(0.95);
    expect(chestPose(16.1).lid).toBeLessThan(0.05);
  });
  it('el candado se destraba al abrir y vuelve al cerrar', () => {
    expect(chestPose(2).lock).toBe(0);
    expect(chestPose(4).lock).toBe(1);
    expect(chestPose(16.1).lock).toBeLessThan(0.05);
  });
  it('el pastel sustituye al cofre en la escena 4 y pasa directo a la carta', () => {
    expect(chestPose(8).cake).toBeCloseTo(1);
    expect(chestPose(5).cake).toBe(0);
    expect(chestPose(11).cake).toBe(0);
  });
  it('globos suben tras abrir y se desvanecen al cierre', () => {
    expect(balloonsPose(3).launch).toBe(0);
    expect(balloonsPose(8).launch).toBeCloseTo(1);
    expect(balloonsPose(15.6).fade).toBeCloseTo(1);
  });
  it('la cámara es continua en el bucle (inicio ≈ final)', () => {
    const a = cameraPose(0), b = cameraPose(16.133);
    a.pos.forEach((v, i) => expect(v).toBeCloseTo(b.pos[i], 1));
  });
});

describe('Carta editable', () => {
  it('usa Configuration por defecto, guarda y restaura', () => {
    const s = fakeStorage();
    expect(loadLetter(s).body).toBe(Configuration.letter.body);
    expect(saveLetter({ ...Configuration.letter, body: 'Texto temporal' }, s)).toBe(true);
    expect(loadLetter(s).body).toBe('Texto temporal');
    expect(resetLetter(s).body).toBe(Configuration.letter.body);
    expect(loadLetter(s).body).toBe(Configuration.letter.body);
  });
  it('el nombre Lechuguita y el texto íntegro de la carta están configurados', () => {
    expect(Configuration.name).toContain('Lechuguita');
    expect(Configuration.letter.title).toBe('¡Feliz cumpleaños, Lechuguita! 💜💫');
    expect(Configuration.letter.body).toContain('te cague una paloma 💫');
    expect(Configuration.letter.body).toContain('¡Que tengas un cumpleaños inolvidable! 💜💫');
  });
});
