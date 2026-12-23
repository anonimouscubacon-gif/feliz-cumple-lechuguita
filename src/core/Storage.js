import { Configuration } from './Configuration.js';

const { db: DB, store: STORE, letter: LETTER_KEY } = Configuration.storageKeys;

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

/* ---------- Fotos (IndexedDB) ---------- */
function openDb() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
const tx = (db, mode) => db.transaction(STORE, mode).objectStore(STORE);
const wrap = (rq) => new Promise((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });

export async function listPhotos() {
  try {
    const db = await openDb();
    const all = await wrap(tx(db, 'readonly').getAll());
    return all.map((p) => ({ id: p.id, blob: p.blob, name: p.name }));
  } catch { return []; }
}
export async function addPhoto(file) {
  const db = await openDb();
  return wrap(tx(db, 'readwrite').add({ blob: file, name: file.name || 'foto', added: Date.now() }));
}
export async function removePhoto(id) {
  const db = await openDb();
  return wrap(tx(db, 'readwrite').delete(id));
}
