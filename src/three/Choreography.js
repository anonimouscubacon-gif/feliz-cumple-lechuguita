import { lerp, range, smooth, easeInOut, easeOutBack, easeOutCubic } from '../utils/math.js';

/**
 * Coreografía determinista (6 escenas fluidas: Cofre → Apertura → Tesoros → Pastel → Carta → Cierre).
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
  [11.0, 0.0, 4.0, 9.4, 0, 1.3, 0],
  [13.8, 0.0, 4.0, 9.4, 0, 1.3, 0],
  [16.133, -3.4, 3.3, 7.6, 0, 0.8, 0],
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
  const unlock = easeOutCubic(range(t, 2.6, 3.2)) - easeInOut(range(t, 15.3, 15.9));
  const lid = Math.max(0, Math.min(1.06, easeOutBack(range(t, 3.2, 4.4), 1.1) * (1 - easeInOut(range(t, 13.8, 15.2)))));
  const settle = range(t, 14.95, 15.2) > 0 && t < 15.4 ? Math.sin(range(t, 14.95, 15.4) * Math.PI) * 0.025 : 0;
  const glow = smooth(range(t, 3.3, 4.2)) * (1 - smooth(range(t, 14.0, 15.0)));
  const reveal = smooth(range(t, 0.2, 1.2));
  const swap = smooth(range(t, 6.4, 7.0)) - smooth(range(t, 10.0, 10.4));
  return { lock: Math.max(0, Math.min(1, unlock)), lid: lid + settle, glow, reveal, cake: swap, chestScale: 1 - swap };
}

export function balloonsPose(t) {
  return { launch: easeOutCubic(range(t, 3.4, 5.6)), fade: smooth(range(t, 13.9, 15.1)) };
}

export function treasuresPose(t) {
  return smooth(range(t, 4.2, 5.4)) * (1 - smooth(range(t, 13.6, 14.2)));
}
