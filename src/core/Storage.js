import { Configuration } from './Configuration.js';

const { letter: LETTER_KEY } = Configuration.storageKeys;

/* ---------- Carta (localStorage) ---------- */
export function loadLetter(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(LETTER_KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o.body === 'string') return { ...Configuration.letter, ...o };
    }
  } catch { /* storage bloqueado */ }
  return { ...Configuration.letter };
}
export function saveLetter(letter, storage = globalThis.localStorage) {
  try { storage.setItem(LETTER_KEY, JSON.stringify(letter)); return true; } catch { return false; }
}
export function resetLetter(storage = globalThis.localStorage) {
  try { storage.removeItem(LETTER_KEY); } catch { /* noop */ }
  return { ...Configuration.letter };
}
