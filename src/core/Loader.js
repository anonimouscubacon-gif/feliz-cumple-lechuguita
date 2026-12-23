import * as THREE from 'three';

/** Lista real de recursos: se cuenta cada archivo realmente descargado. */
export const ASSETS = {
  textures: [
    'velvet_color', 'velvet_normal', 'gold_color', 'gold_roughness', 'gold_normal',
    'front_panel', 'lid_interior', 'heart_glow', 'star_spark', 'smoke', 'flame_glow', 'candle_stripes',
  ],
  audio: ['happy_birthday.wav'],
};

export function assetUrls() {
  return [
    ...ASSETS.textures.map((n) => `./textures/${n}.png`),
    ...ASSETS.audio.map((n) => `./audio/${n}`),
  ];
}

const COLOR_MAPS = new Set(['velvet_color', 'gold_color', 'front_panel', 'lid_interior', 'heart_glow', 'star_spark', 'smoke', 'flame_glow', 'candle_stripes']);

export async function loadAssets(onProgress) {
  const total = assetUrls().length;
  let done = 0;
  const tick = () => onProgress && onProgress(++done, total);
  onProgress && onProgress(0, total);
  const textures = {};
  const loader = new THREE.TextureLoader();
  const texJobs = ASSETS.textures.map(
    (name) =>
      new Promise((res, rej) => {
        loader.load(
          `./textures/${name}.png`,
          (tex) => {
            if (COLOR_MAPS.has(name)) tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            textures[name] = tex;
            tick();
            res();
          },
          undefined,
          () => rej(new Error(`No se pudo cargar textures/${name}.png`))
        );
      })
  );
  const audioJob = fetch(`./audio/${ASSETS.audio[0]}`).then((r) => {
    if (!r.ok) throw new Error('No se pudo cargar el audio');
    return r.arrayBuffer();
  }).then((b) => { tick(); return b; });
  const [audioData] = await Promise.all([audioJob, ...texJobs]);
  return { textures, audioData };
}
