import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { ASSETS, assetUrls } from '../src/core/Loader.js';

const pub = (...p) => path.join(process.cwd(), 'public', ...p);

/** Extrae dimensiones reales (width, height) de un archivo WebP (VP8 / VP8L / VP8X). */
function webpSize(buf) {
  expect(buf.toString('ascii', 0, 4)).toBe('RIFF');
  expect(buf.toString('ascii', 8, 12)).toBe('WEBP');
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    const w = 1 + buf.readUIntLE(24, 3);
    const h = 1 + buf.readUIntLE(27, 3);
    return [w, h];
  }
  if (chunk === 'VP8 ') {
    const w = buf.readUInt16LE(26) & 0x3fff;
    const h = buf.readUInt16LE(28) & 0x3fff;
    return [w, h];
  }
  if (chunk === 'VP8L') {
    const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
    const w = 1 + (((b1 & 0x3f) << 8) | b0);
    const h = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return [w, h];
  }
  throw new Error(`Chunk WebP desconocido: ${chunk}`);
}

describe('assets PBR en WebP y recursos reales', () => {
  it('todas las texturas declaradas son WebP válidos dentro de los límites móviles (512x512 / 1024x512)', () => {
    const panels = new Set(['front_panel', 'lid_interior']);
    for (const n of ASSETS.textures) {
      const f = pub('textures', `${n}.webp`);
      expect(fs.existsSync(f), n).toBe(true);
      const buf = fs.readFileSync(f);
      expect(buf.length, n).toBeGreaterThan(200);
      const [w, h] = webpSize(buf);
      if (panels.has(n)) {
        expect(w, `${n} width`).toBeLessThanOrEqual(1024);
        expect(h, `${n} height`).toBeLessThanOrEqual(512);
      } else {
        expect(w, `${n} width`).toBeLessThanOrEqual(512);
        expect(h, `${n} height`).toBeLessThanOrEqual(512);
      }
    }
  });

  it('no quedan PNG antiguos en public/textures/ ni MP4 en public/', () => {
    const texFiles = fs.readdirSync(pub('textures')).map(String);
    expect(texFiles.some((f) => f.toLowerCase().endsWith('.png'))).toBe(false);
    const allFiles = fs.readdirSync(pub(), { recursive: true }).map(String);
    expect(allFiles.some((f) => f.toLowerCase().endsWith('.mp4'))).toBe(false);
  });

  it('el WAV dura 19.533 s y es PCM 16 bit', () => {
    const b = fs.readFileSync(pub('audio', 'happy_birthday.wav'));
    expect(b.toString('ascii', 0, 4)).toBe('RIFF');
    const sr = b.readUInt32LE(24), bits = b.readUInt16LE(34), data = b.readUInt32LE(40);
    expect(bits).toBe(16);
    expect(data / 2 / sr).toBeCloseTo(19.533, 1);
  });

  it('iconos PWA 192 y 512 con las medidas correctas', () => {
    for (const s of [192, 512]) {
      const png = PNG.sync.read(fs.readFileSync(pub('images', `icon-${s}.png`)));
      expect([png.width, png.height]).toEqual([s, s]);
    }
  });

  it('imagen Open Graph og.jpg existe y pesa menos de 300 KB para WhatsApp', () => {
    const f = pub('images', 'og.jpg');
    expect(fs.existsSync(f)).toBe(true);
    const b = fs.readFileSync(f);
    expect(b[0]).toBe(0xff);
    expect(b[1]).toBe(0xd8);
    expect(b.length).toBeGreaterThan(15000);
    expect(b.length).toBeLessThan(300 * 1024);
  });

  it('la lista de carga coincide exactamente con los 15 recursos reales', () => {
    expect(assetUrls().length).toBe(ASSETS.textures.length + ASSETS.audio.length);
  });
});

describe('UI manual, PWA y metadatos', () => {
  it('manifest válido con tema morado real e iconos', () => {
    const m = JSON.parse(fs.readFileSync(pub('manifest.webmanifest'), 'utf8'));
    expect(m.icons.map((i) => i.sizes)).toEqual(['192x192', '512x512']);
    expect(m.theme_color).toBe('#26043d');
    expect(m.display).toBe('standalone');
  });

  it('index.html tiene controles 100% manuales, sin reproductor ni números ni edición de carta', () => {
    const h = fs.readFileSync('index.html', 'utf8');
    for (const k of ['og:title', 'og:description', 'og:image', 'viewport-fit=cover', 'Abrir Caja', 'Sacar Pastel', 'Leer Carta', 'Abrir Sorpresa', 'Sacar otro deseo ✨']) {
      expect(h).toContain(k);
    }
    for (const banned of ['id="timeline"', 'id="scene-row"', 'id="c-play"', 'id="c-restart"', 'id="btn-edit-letter"', 'id="letter-edit"', 'id="editor"', 'id="modal-gallery"']) {
      expect(h).not.toContain(banned);
    }
  });

  it('vite usa base relativa', () => {
    expect(fs.readFileSync('vite.config.js', 'utf8')).toContain("base: './'");
  });
});
