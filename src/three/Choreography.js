import { lerp, range, smooth, easeInOut, easeOutBack, easeOutCubic, easeOutElastic } from '../utils/math.js';

/**
 * Coreografía determinista: dado el tiempo `t` de la línea de tiempo devuelve la pose
 * de toda la escena. Así el scrubbing, el salto entre escenas y el bucle son exactos.
 */

// [t, posX, posY, posZ, tgtX, tgtY, tgtZ]
export const CAMERA_KEYS = [
  [0.0, -3.4, 3.3, 7.6, 0, 0.8, 0],
  [2.6, 1.7, 3.2, 7.8, 0, 0.9, 0],
  [5.4, 0.9, 4.6, 9.4, 0, 1.45, 0],
  [6.0, 0.3, 6.4, 5.0, 0, 0.6, 0.15],
  [6.7, 0.3, 6.4, 5.0, 0, 0.6, 0.15],
  [7.4, 0.4, 3.0, 7.0, 0, 1.2, 0],
  [10.2, 0.9, 3.1, 7.2, 0, 1.2, 0],
  [11.2, 0.0, 4.0, 9.4, 0, 1.3, 0],
  [17.2, 0.0, 4.0, 9.4, 0, 1.3, 0],
  [19.533, -3.4, 3.3, 7.6, 0, 0.8, 0],
];

export function cameraPose(t, out = { pos: [0, 0, 0], tgt: [0, 0, 0] }) {
  let i = 0;
  while (i < CAMERA_KEYS.length - 2 && t >= CAMERA_KEYS[i + 1][0]) i++;
  const a = CAMERA_KEYS[i], b = CAMERA_KEYS[i + 1];
  const k = smooth(range(t, a[0], b[0]));
  for (let j = 0; j < 3; j++) {
    out.pos[j] = lerp(a[1 + j], b[1 + j], k);
    out.tgt[j] = lerp(a[4 + j], b[4 + j], k);
  }
  return out;
}

export const OPEN_ANGLE = (Math.PI / 180) * 104;

export function chestPose(t) {
  const unlock = easeOutCubic(range(t, 2.6, 3.2)) - easeInOut(range(t, 18.7, 19.3));
  const lid = Math.max(0, Math.min(1.06, easeOutBack(range(t, 3.2, 4.4), 1.1) * (1 - easeInOut(range(t, 17.2, 18.6)))));
  const settle = range(t, 18.35, 18.6) > 0 && t < 18.8 ? Math.sin(range(t, 18.35, 18.8) * Math.PI) * 0.025 : 0;
  const glow = smooth(range(t, 3.3, 4.2)) * (1 - smooth(range(t, 17.4, 18.4)));
  const reveal = smooth(range(t, 0.2, 1.2));
  const swap = smooth(range(t, 6.4, 7.0)) - smooth(range(t, 10.0, 10.4));
  return { lock: Math.max(0, Math.min(1, unlock)), lid: lid + settle, glow, reveal, cake: swap, chestScale: 1 - swap };
}

export function balloonsPose(t) {
  return { launch: easeOutCubic(range(t, 3.4, 5.6)), fade: smooth(range(t, 17.3, 18.5)) };
}

export function treasuresPose(t) {
  return smooth(range(t, 4.2, 5.4)) * (1 - smooth(range(t, 17.0, 17.6)));
}

/** Líneas de código del panel Style.css reveladas con el tiempo */
export const CODE_LINES = [
  { k: '.Happy_Birthday', rest: ' {', type: 'sel' },
  { p: 'position', v: 'absolute' },
  { p: 'width', v: '90%' },
  { p: 'font-size', v: '2rem' },
  { p: 'font-family', v: '"Te Amo"' },
  { p: 'height', v: 'var(--letter-love)' },
  { p: 'transform', v: 'translateX(-50%)' },
  { p: 'background', v: 'var(--letter)' },
  { k: '}', type: 'end' },
];

export function codeProgress(t) {
  // 9 líneas escritas entre 0.5 s y 4.4 s, carácter a carácter
  return range(t, 0.5, 4.4) * 9;
}


