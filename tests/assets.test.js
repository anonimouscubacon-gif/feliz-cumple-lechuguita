import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { ASSETS, assetUrls } from '../src/core/Loader.js';

const pub = (...p) => path.join(process.cwd(), 'public', ...p);

describe('assets reales', () => {
  it('todas las texturas declaradas existen y son PNG válidos', () => {
    for (const n of ASSETS.textures) {
      const f = pub('textures', `${n}.png`);
      expect(fs.existsSync(f), n).toBe(true);
      const png = PNG.sync.read(fs.readFileSync(f));
      expect(png.width).toBeGreaterThanOrEqual(32);
      expect(png.height).toBeGreaterThanOrEqual(32);
    }
  });
  it('las texturas de panel y tapa no son planas (contienen detalle)', () => {
    for (const n of ['front_panel', 'lid_interior', 'velvet_color', 'gold_color']) {
      const png = PNG.sync.read(fs.readFileSync(pub('textures', `${n}.png`)));
      const set = new Set();
      for (let i = 0; i < png.data.length; i += 4 * 97) set.add(png.data[i] * 65536 + png.data[i + 1] * 256 + png.data[i + 2]);
      expect(set.size, n).toBeGreaterThan(50);
    }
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
  it('la lista de carga coincide con los archivos', () => {
    expect(assetUrls().length).toBe(ASSETS.textures.length + ASSETS.audio.length);
  });
  it('el vídeo de referencia no está en public/ (no se despliega)', () => {
    const files = fs.readdirSync(pub(), { recursive: true }).map(String);
    expect(files.some((f) => f.toLowerCase().endsWith('.mp4'))).toBe(false);
  });
});

describe('PWA y metadatos', () => {
  it('manifest válido con iconos', () => {
    const m = JSON.parse(fs.readFileSync(pub('manifest.webmanifest'), 'utf8'));
    expect(m.icons.map((i) => i.sizes)).toEqual(['192x192', '512x512']);
    expect(m.display).toBe('standalone');
  });
  it('index.html contiene Open Graph y viewport móvil', () => {
    const h = fs.readFileSync('index.html', 'utf8');
    for (const k of ['og:title', 'og:description', 'og:image', 'viewport-fit=cover']) expect(h).toContain(k);
  });
  it('vite usa base relativa', () => {
    expect(fs.readFileSync('vite.config.js', 'utf8')).toContain("base: './'");
  });
});
