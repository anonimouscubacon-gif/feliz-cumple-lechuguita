import * as THREE from 'three';

function repeated(tex, x, y) {
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  t.needsUpdate = true;
  return t;
}

/** Materiales PBR compartidos (se liberan con dispose()). */
export function createMaterials(tx) {
  const velC = repeated(tx.velvet_color, 3, 2);
  const velN = repeated(tx.velvet_normal, 3, 2);
  const goldC = repeated(tx.gold_color, 2, 1);
  const goldR = repeated(tx.gold_roughness, 2, 1);
  const goldN = repeated(tx.gold_normal, 2, 1);

  const velvet = new THREE.MeshPhysicalMaterial({
    map: velC, normalMap: velN, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.88,
    sheen: 0.5, sheenColor: new THREE.Color('#ff2a7a'), sheenRoughness: 0.5,
  });
  const velvetInner = velvet.clone();
  velvetInner.color = new THREE.Color('#a0455f');
  const gold = new THREE.MeshStandardMaterial({
    map: goldC, roughnessMap: goldR, normalMap: goldN, metalness: 0.8, roughness: 0.9, envMapIntensity: 2.4, emissive: '#5a4200', emissiveIntensity: 0.7,
  });
  const goldBright = new THREE.MeshStandardMaterial({ color: '#f9dd41', metalness: 1, roughness: 0.28, envMapIntensity: 2.2 });
  const goldRing = new THREE.MeshStandardMaterial({ color: '#f9dd41', metalness: 0.8, roughness: 0.3, emissive: '#ffb300', emissiveIntensity: 0.9 });
  const frontPanel = new THREE.MeshPhysicalMaterial({
    map: tx.front_panel, roughness: 0.8, sheen: 0.5, sheenColor: new THREE.Color('#ff2a7a'), sheenRoughness: 0.5,
  });
  const lidInterior = new THREE.MeshPhysicalMaterial({
    map: tx.lid_interior, roughness: 0.75, emissive: '#3a0818', emissiveMap: tx.lid_interior, emissiveIntensity: 0.35,
  });
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff0a0', emissive: '#ffd54a', emissiveIntensity: 2.2, roughness: 0.3 });
  const cream = new THREE.MeshPhysicalMaterial({ color: '#fff8f2', roughness: 0.42, sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), clearcoat: 0.15 });
  const chocolate = new THREE.MeshPhysicalMaterial({ color: '#371829', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 });
  const sponge = new THREE.MeshStandardMaterial({ color: '#4a2331', roughness: 0.8 });
  const strawberry = new THREE.MeshPhysicalMaterial({ color: '#f27485', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 });
  const porcelain = new THREE.MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const pearl = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, clearcoat: 1, metalness: 0.1 });
  const stripeTex = repeated(tx.candle_stripes, 1, 1);
  const candle = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.5 });
  const string = new THREE.MeshStandardMaterial({ color: '#ffe9f2', roughness: 0.6 });

  const all = { velvet, velvetInner, gold, goldBright, goldRing, frontPanel, lidInterior, bulb, cream, chocolate, sponge, strawberry, porcelain, pearl, candle, string };
  const owned = [velC, velN, goldC, goldR, goldN, stripeTex];
  return {
    ...all,
    dispose() {
      Object.values(all).forEach((m) => m.dispose());
      owned.forEach((t) => t.dispose());
    },
  };
}

