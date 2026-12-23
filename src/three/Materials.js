import * as THREE from 'three';

function repeated(tex, x, y) {
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  t.needsUpdate = true;
  return t;
}

/** Materiales PBR compartidos en paleta Morado Real + Dorado (se liberan con dispose()). */
export function createMaterials(tx) {
  const velC = repeated(tx.velvet_color, 3, 2);
  const velN = repeated(tx.velvet_normal, 3, 2);
  const velR = repeated(tx.velvet_roughness, 3, 2);
  const panelN = repeated(tx.velvet_normal, 4, 2);
  const goldC = repeated(tx.gold_color, 2, 1);
  const goldR = repeated(tx.gold_roughness, 2, 1);
  const goldN = repeated(tx.gold_normal, 2, 1);
  const creamB = repeated(tx.cream_bump, 4, 2);

  const velvet = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#8f68b0'),
    map: velC,
    normalMap: velN,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: velR,
    roughness: 0.92,
    sheen: 0.48,
    sheenColor: new THREE.Color('#c875ff'),
    sheenRoughness: 0.48,
  });
  const velvetInner = velvet.clone();
  velvetInner.color = new THREE.Color('#6a289e');

  const gold = new THREE.MeshStandardMaterial({
    map: goldC,
    roughnessMap: goldR,
    normalMap: goldN,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.9,
    roughness: 0.72,
    envMapIntensity: 2.3,
    emissive: '#4d3600',
    emissiveIntensity: 0.48,
  });
  const goldBright = new THREE.MeshStandardMaterial({
    map: goldC,
    roughnessMap: goldR,
    color: '#ffe55c',
    metalness: 1.0,
    roughness: 0.26,
    envMapIntensity: 2.5,
  });
  const goldRing = new THREE.MeshStandardMaterial({
    color: '#f9dd41',
    metalness: 0.85,
    roughness: 0.26,
    emissive: '#ffb300',
    emissiveIntensity: 0.95,
  });
  const frontPanel = new THREE.MeshPhysicalMaterial({
    map: tx.front_panel,
    normalMap: panelN,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.82,
    sheen: 0.7,
    sheenColor: new THREE.Color('#d580ff'),
    sheenRoughness: 0.46,
  });
  const lidInterior = new THREE.MeshPhysicalMaterial({
    map: tx.lid_interior,
    roughness: 0.76,
    emissive: '#26063d',
    emissiveMap: tx.lid_interior,
    emissiveIntensity: 0.36,
  });
  const bulb = new THREE.MeshStandardMaterial({
    color: '#fff2a8',
    emissive: '#ffd54a',
    emissiveIntensity: 2.2,
    roughness: 0.3,
  });
  const cream = new THREE.MeshPhysicalMaterial({
    color: '#fff9f4',
    bumpMap: creamB,
    bumpScale: 0.018,
    roughness: 0.38,
    sheen: 0.45,
    sheenColor: new THREE.Color('#ffffff'),
    clearcoat: 0.18,
    clearcoatRoughness: 0.35,
  });
  const chocolate = new THREE.MeshPhysicalMaterial({
    color: '#321525',
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.6,
  });
  const sponge = new THREE.MeshStandardMaterial({ color: '#452038', roughness: 0.82 });
  const lavender = new THREE.MeshPhysicalMaterial({
    color: '#ad58eb',
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
    sheen: 0.25,
    sheenColor: new THREE.Color('#efd4ff'),
  });
  const porcelain = new THREE.MeshPhysicalMaterial({
    color: '#fffdf9',
    roughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.5,
  });
  const pearl = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    metalness: 0.12,
    envMapIntensity: 1.8,
  });
  const stripeTex = repeated(tx.candle_stripes, 1, 1);
  const candle = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.5 });
  const string = new THREE.MeshStandardMaterial({ color: '#f3e5ff', roughness: 0.6 });

  const all = {
    velvet, velvetInner, gold, goldBright, goldRing, frontPanel, lidInterior,
    bulb, cream, chocolate, sponge, lavender, porcelain, pearl, candle, string,
  };
  const owned = [velC, velN, velR, panelN, goldC, goldR, goldN, creamB, stripeTex];
  return {
    ...all,
    dispose() {
      Object.values(all).forEach((m) => m.dispose());
      owned.forEach((t) => t.dispose());
    },
  };
}
