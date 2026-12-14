import * as THREE from 'three';
import { BACKPACK_MAP, ORE_MAP, PICKAXE_MAP } from '../game/mineData';
import {
  BackpackId,
  GraphicsQuality,
  MineBlock,
  MineLayer,
  PetTemplate,
  PetTier,
  PickaxeId,
  StandType,
} from '../game/types';

export const STAND_LOCATIONS: { type: StandType; x: number; z: number }[] = [
  { type: 'sell_pad', x: -7.8, z: 4.0 },
  { type: 'pickaxe_stand', x: -7.8, z: -2.0 },
  { type: 'backpack_stand', x: 7.8, z: -2.0 },
  { type: 'upgrade_stand', x: 7.8, z: 4.0 },
  { type: 'world_portal', x: 6.4, z: -7.6 },
];

function createStandSignTexture(title: string, sub: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0b101b';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 44);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(sub, 128, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface WorldVisualCache {
  stoneTex: THREE.CanvasTexture;
  rockGeo: THREE.BoxGeometry;
  gemGeo: THREE.OctahedronGeometry;
  chestBaseGeo: THREE.BoxGeometry;
  chestTrimGeo: THREE.BoxGeometry;
  chestLockGeo: THREE.BoxGeometry;
  rockMat: THREE.MeshStandardMaterial;
  richRockMat: THREE.MeshStandardMaterial;
  vaultRockMat: THREE.MeshStandardMaterial;
  chestWoodMat: THREE.MeshStandardMaterial;
  chestGoldMat: THREE.MeshStandardMaterial;
  gemMats: Map<string, THREE.MeshPhysicalMaterial>;
  dispose: () => void;
}

export function createSkyTexture(topHex: string, bottomHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.7, bottomHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStoneTexture(
  baseColor: string,
  secondaryColor = '#1e293b',
  accentColor = '#38bdf8',
  style: MineLayer['textureStyle'] = 'stone',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle mineral speckles & strata
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(255,255,255,0.08)'
        : i % 3 === 1
          ? 'rgba(0,0,0,0.16)'
          : secondaryColor;
    const x = (i * 53) % 120;
    const y = (i * 89) % 120;
    const w = style === 'coal' || style === 'lava' ? 12 + (i % 14) : 4 + (i % 10);
    const h = style === 'coal' ? 4 + (i % 5) : 4 + (i % 10);
    ctx.globalAlpha = i % 3 === 2 ? 0.35 : 1;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;

  // World-specific vein lines / facets
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = style === 'lava' || style === 'crystal' ? 2.5 : 1.5;
  ctx.globalAlpha = style === 'lava' || style === 'crystal' || style === 'space' ? 0.45 : 0.22;
  if (style === 'ice' || style === 'crystal') {
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 29) % 128, 0);
      ctx.lineTo(((i * 47) + 40) % 128, 128);
      ctx.stroke();
    }
  } else if (style === 'lava' || style === 'gold' || style === 'space') {
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(8 + i * 24, 10);
      ctx.lineTo(22 + i * 20, 64);
      ctx.lineTo(10 + i * 22, 118);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Block border bevel
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWorldVisualCache(layer: MineLayer): WorldVisualCache {
  const stoneTex = createStoneTexture(
    layer.stoneColor,
    layer.secondaryColor,
    layer.accentColor,
    layer.textureStyle,
  );
  const rockGeo = new THREE.BoxGeometry(1.54, 1.25, 1.54);
  const gemGeo = new THREE.OctahedronGeometry(0.24, 0);
  const chestBaseGeo = new THREE.BoxGeometry(1.26, 0.86, 0.96);
  const chestTrimGeo = new THREE.BoxGeometry(1.32, 0.14, 1.02);
  const chestLockGeo = new THREE.BoxGeometry(0.24, 0.28, 0.12);

  const rockMat = new THREE.MeshStandardMaterial({
    color: layer.stoneColor,
    map: stoneTex,
    roughness: layer.textureStyle === 'ice' ? 0.35 : 0.82,
    metalness: layer.textureStyle === 'gold' ? 0.28 : 0.1,
  });

  const richRockMat = new THREE.MeshStandardMaterial({
    color: layer.accentColor,
    map: stoneTex,
    emissive: layer.accentColor,
    emissiveIntensity: 0.28,
    roughness: 0.45,
    metalness: 0.35,
  });

  const vaultRockMat = new THREE.MeshStandardMaterial({
    color: '#0f766e',
    map: stoneTex,
    emissive: '#14b8a6',
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.4,
  });

  const chestWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const chestGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.55,
    metalness: 0.88,
    roughness: 0.2,
  });

  const gemMats = new Map<string, THREE.MeshPhysicalMaterial>();

  return {
    stoneTex,
    rockGeo,
    gemGeo,
    chestBaseGeo,
    chestTrimGeo,
    chestLockGeo,
    rockMat,
    richRockMat,
    vaultRockMat,
    chestWoodMat,
    chestGoldMat,
    gemMats,
    dispose: () => {
      stoneTex.dispose();
      rockGeo.dispose();
      gemGeo.dispose();
      chestBaseGeo.dispose();
      chestTrimGeo.dispose();
      chestLockGeo.dispose();
      rockMat.dispose();
      richRockMat.dispose();
      vaultRockMat.dispose();
      chestWoodMat.dispose();
      chestGoldMat.dispose();
      gemMats.forEach((m) => m.dispose());
      gemMats.clear();
    },
  };
}

export function buildPickaxeMesh(pickaxeId: PickaxeId): THREE.Group {
  const def = PICKAXE_MAP[pickaxeId] || PICKAXE_MAP['wood'];
  const group = new THREE.Group();

  const handleMat = new THREE.MeshStandardMaterial({
    color: def.handleColor,
    roughness: 0.7,
    metalness: 0.15,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: def.headColor,
    roughness: pickaxeId === 'wood' || pickaxeId === 'stone' ? 0.75 : 0.22,
    metalness: pickaxeId === 'wood' || pickaxeId === 'stone' ? 0.1 : 0.85,
    emissive: def.glowColor,
    emissiveIntensity: def.glowColor === '#000000' ? 0 : 0.55,
  });

  // Shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.98, 0.09), handleMat);
  shaft.position.y = 0.44;
  shaft.castShadow = true;
  group.add(shaft);

  // Pickaxe Head Center
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.2), headMat);
  hub.position.y = 0.9;
  hub.castShadow = true;
  group.add(hub);

  if (def.headStyle === 'hammer') {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.24), headMat);
    block.position.y = 0.9;
    block.castShadow = true;
    group.add(block);
  } else if (def.headStyle === 'explosive') {
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.34, 10),
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#f97316',
        emissiveIntensity: 0.85,
        roughness: 0.3,
      }),
    );
    core.rotation.z = Math.PI / 2;
    core.position.y = 0.9;
    group.add(core);
    const tipL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), headMat);
    tipL.rotation.z = Math.PI / 2.1;
    tipL.position.set(-0.28, 0.87, 0);
    const tipR = tipL.clone();
    tipR.rotation.z = -Math.PI / 2.1;
    tipR.position.x = 0.28;
    group.add(tipL, tipR);
  } else if (def.headStyle === 'plasma') {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.09, 0.09),
      new THREE.MeshStandardMaterial({
        color: def.glowColor,
        emissive: def.glowColor,
        emissiveIntensity: 1.4,
        roughness: 0.1,
      }),
    );
    beam.position.y = 0.9;
    group.add(beam);
  } else if (def.headStyle === 'crystal') {
    const shardL = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), headMat);
    shardL.scale.set(1.6, 0.7, 0.7);
    shardL.rotation.z = 0.25;
    shardL.position.set(-0.24, 0.88, 0);
    const shardR = shardL.clone();
    shardR.rotation.z = -0.25;
    shardR.position.x = 0.24;
    group.add(shardL, shardR);
  } else {
    const bladeL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 4), headMat);
    bladeL.rotation.z = Math.PI / 2.2;
    bladeL.position.set(-0.25, 0.86, 0);
    bladeL.castShadow = true;
    const bladeR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 4), headMat);
    bladeR.rotation.z = -Math.PI / 2.2;
    bladeR.position.set(0.25, 0.86, 0);
    bladeR.castShadow = true;
    group.add(bladeL, bladeR);

    if (def.headStyle === 'double' || def.headStyle === 'crown') {
      const topSpike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), headMat);
      topSpike.position.y = 1.08;
      group.add(topSpike);
    }
    if (def.headStyle === 'crown') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 16), headMat);
      halo.position.y = 0.92;
      group.add(halo);
    }
  }

  return group;
}

export function buildBackpackMesh(backpackId: BackpackId = 'starter_bag'): THREE.Group {
  const def = BACKPACK_MAP[backpackId] || BACKPACK_MAP['starter_bag'];
  const group = new THREE.Group();
  const isMetallic = def.tier >= 3;
  const isGlowing = def.tier >= 5;

  const packMat = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: isMetallic ? 0.26 : 0.78,
    metalness: isMetallic ? 0.72 : 0.08,
    emissive: isGlowing ? def.color : '#000000',
    emissiveIntensity: isGlowing ? 0.28 : 0,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: def.tier >= 4 ? 0xfacc15 : 0x334155,
    roughness: 0.24,
    metalness: 0.82,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.86,
    metalness: 0.08,
  });

  // Main contoured pack body
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.24), packMat);
  mainBody.castShadow = true;
  group.add(mainBody);

  // Top flap / lid
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.14, 0.27), trimMat);
  lid.position.set(0, 0.26, 0.01);
  lid.castShadow = true;
  group.add(lid);

  // Front utility pouch + clasp
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.1), packMat);
  pouch.position.set(0, -0.1, 0.15);
  group.add(pouch);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), trimMat);
  clasp.position.set(0, 0.04, 0.18);
  group.add(clasp);

  // Rolled sleeping/supply cylinder on top
  const roll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.44, 10),
    strapMat,
  );
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 0.36, 0);
  group.add(roll);

  // Side crystal/ore canister accent for higher tiers
  if (def.tier >= 2) {
    const gemMat = new THREE.MeshStandardMaterial({
      color: isGlowing ? def.color : 0x38bdf8,
      emissive: isGlowing ? def.color : 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.15,
      metalness: 0.3,
    });
    const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 8), gemMat);
    podL.position.set(-0.27, 0.02, 0.02);
    const podR = podL.clone();
    podR.position.x = 0.27;
    group.add(podL, podR);
  }

  // Shoulder strap connectors
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.06), strapMat);
  strapL.position.set(-0.16, 0.05, -0.14);
  const strapR = strapL.clone();
  strapR.position.x = 0.16;
  group.add(strapL, strapR);

  return group;
}

export function buildMinerModel(
  pickaxeId: PickaxeId,
  backpackId: BackpackId = 'starter_bag',
): {
  group: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  pickaxeHolder: THREE.Group;
  backpackHolder: THREE.Group;
} {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  // Rotate PI so +Z on outer group is the character's forward facing direction
  bodyPivot.rotation.y = Math.PI;
  group.add(bodyPivot);

  // Calibrated PBR palette with strong material contrast
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.84, metalness: 0.05 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.72, metalness: 0.15 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92, metalness: 0.05 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.62, metalness: 0.08 });
  const underShirtMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.05 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.75, metalness: 0.1 });
  const metalTrimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.86 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.64, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85, metalness: 0.02 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.45 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.12 });
  const goggleLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.1,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.65,
    roughness: 0.15,
  });

  // Helper to build a hip-pivoted articulated leg (hip pivot at y = 0.62, boot bottom at y = 0)
  const makeLeg = (xPos: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.62, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.34, 10), pantsMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), metalTrimMat);
    kneePad.position.set(0, -0.28, -0.09);
    legPivot.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.11, 0.16, 10), pantsMat);
    shin.position.y = -0.39;
    shin.castShadow = true;
    legPivot.add(shin);

    // Boot upper + sole + steel toe cap
    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.28), bootMat);
    bootUpper.position.set(0, -0.51, -0.02);
    bootUpper.castShadow = true;
    legPivot.add(bootUpper);

    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.32), soleMat);
    bootSole.position.set(0, -0.59, -0.03);
    bootSole.castShadow = true;
    legPivot.add(bootSole);

    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.09), metalTrimMat);
    toeCap.position.set(0, -0.54, -0.15);
    legPivot.add(toeCap);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  bodyPivot.add(leftLeg, rightLeg);

  // Upper Body / Torso Group (pivoted at waist y = 0.62 for breathing & swing lean)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.62, 0);
  bodyPivot.add(torsoGroup);

  // Pelvis & Utility Belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.34), pantsMat);
  pelvis.position.y = 0.06;
  pelvis.castShadow = true;
  torsoGroup.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.38), beltMat);
  belt.position.y = 0.13;
  belt.castShadow = true;
  torsoGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.06), goldTrimMat);
  buckle.position.set(0, 0.13, -0.19);
  torsoGroup.add(buckle);

  const sidePouchL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.16), beltMat);
  sidePouchL.position.set(-0.31, 0.11, 0);
  const sidePouchR = sidePouchL.clone();
  sidePouchR.position.x = 0.31;
  torsoGroup.add(sidePouchL, sidePouchR);

  // Layered Miner Jacket + Thermal Inner Shirt + High-Vis Straps
  const innerChest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.33), underShirtMat);
  innerChest.position.y = 0.43;
  innerChest.castShadow = true;
  torsoGroup.add(innerChest);

  const vestL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.54, 0.38), jacketMat);
  vestL.position.set(-0.18, 0.43, 0);
  vestL.castShadow = true;
  const vestR = vestL.clone();
  vestR.position.x = 0.18;
  const vestBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.16), jacketMat);
  vestBack.position.set(0, 0.43, 0.11);
  torsoGroup.add(vestL, vestR, vestBack);

  // Reflective chest stripes & glowing core communicator badge
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.03), stripeMat);
  stripeL.position.set(-0.16, 0.44, -0.19);
  const stripeR = stripeL.clone();
  stripeR.position.x = 0.16;
  torsoGroup.add(stripeL, stripeR);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 12), underShirtMat);
  collar.position.set(0, 0.72, 0);
  torsoGroup.add(collar);

  // Dynamic Backpack Holder on back (+Z in bodyPivot)
  const backpackHolder = new THREE.Group();
  backpackHolder.position.set(0, 0.44, 0.29);
  backpackHolder.add(buildBackpackMesh(backpackId));
  torsoGroup.add(backpackHolder);

  // Articulated Head Group (neck pivot at y = 0.76 inside torsoGroup -> world y = 1.38)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.76, 0);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 10), skinMat);
  neck.position.y = 0.03;
  headGroup.add(neck);

  // Rounded-feel stylized head + ears + face details
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.42), skinMat);
  cranium.position.y = 0.26;
  cranium.castShadow = true;
  headGroup.add(cranium);

  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.09), skinMat);
  earL.position.set(-0.24, 0.25, 0.02);
  const earR = earL.clone();
  earR.position.x = 0.24;
  headGroup.add(earL, earR);

  // Nose & Chin beard
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), skinMat);
  nose.position.set(0, 0.24, -0.23);
  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.12), hairMat);
  beard.position.set(0, 0.11, -0.18);
  const sideHairBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.16), hairMat);
  sideHairBack.position.set(0, 0.24, 0.16);
  headGroup.add(nose, beard, sideHairBack);

  // Expressive Eyes & Eyebrows facing -Z (forward)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
  const makeEye = (x: number) => {
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.03), scleraMat);
    sclera.position.set(x, 0.29, -0.215);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.02), pupilMat);
    pupil.position.set(x, 0.285, -0.226);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.04), hairMat);
    brow.position.set(x, 0.355, -0.22);
    headGroup.add(sclera, pupil, brow);
  };
  makeEye(-0.105);
  makeEye(0.105);

  // Sculpted Miner Safety Helmet (curved dome + visor brim + goggles + headlamp)
  const helmetDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat,
  );
  helmetDome.position.set(0, 0.37, 0);
  helmetDome.scale.set(1.04, 0.92, 1.08);
  helmetDome.castShadow = true;
  headGroup.add(helmetDome);

  const helmetBand = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.295, 0.06, 16), helmetMat);
  helmetBand.position.set(0, 0.39, 0);
  helmetBand.scale.set(1.04, 1, 1.08);
  headGroup.add(helmetBand);

  const helmetRidge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.44), goldTrimMat);
  helmetRidge.position.set(0, 0.58, 0.02);
  headGroup.add(helmetRidge);

  const helmetBrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.16), helmetMat);
  helmetBrim.position.set(0, 0.38, -0.28);
  helmetBrim.rotation.x = 0.12;
  headGroup.add(helmetBrim);

  // Safety Goggles resting on helmet front
  const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.08), underShirtMat);
  goggleFrame.position.set(0, 0.44, -0.27);
  const goggleL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.04), goggleLensMat);
  goggleL.position.set(-0.095, 0.44, -0.3);
  const goggleR = goggleL.clone();
  goggleR.position.x = 0.095;
  headGroup.add(goggleFrame, goggleL, goggleR);

  // Headlamp Housing + Glowing Lens on top of brim
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.1, 12), underShirtMat);
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 0.54, -0.26);
  const lampRim = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 6, 14), metalTrimMat);
  lampRim.position.set(0, 0.54, -0.31);
  const lampLens = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.03, 12), lampMat);
  lampLens.rotation.x = Math.PI / 2;
  lampLens.position.set(0, 0.54, -0.315);
  headGroup.add(lampHousing, lampRim, lampLens);

  // Left Articulated Arm (shoulder pivot at x = -0.38, y = 0.62 inside torsoGroup)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.38, 0.62, 0);

  const lShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), jacketMat);
  lShoulder.castShadow = true;
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.34, 10), jacketMat);
  lSleeve.position.y = -0.18;
  lSleeve.castShadow = true;
  const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.18, 10), skinMat);
  lForearm.position.y = -0.38;
  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.15, 0.18), gloveMat);
  lGlove.position.set(0, -0.5, -0.02);
  lGlove.castShadow = true;
  leftArm.add(lShoulder, lSleeve, lForearm, lGlove);
  torsoGroup.add(leftArm);

  // Right Articulated Arm + Pickaxe Holder
  const rightArm = new THREE.Group();
  rightArm.position.set(0.38, 0.62, 0);

  const rShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), jacketMat);
  rShoulder.castShadow = true;
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.34, 10), jacketMat);
  rSleeve.position.set(0, -0.17, -0.03);
  rSleeve.rotation.x = -0.14;
  rSleeve.castShadow = true;
  const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.18, 10), skinMat);
  rForearm.position.set(0, -0.36, -0.08);
  rForearm.rotation.x = -0.2;
  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.15, 0.18), gloveMat);
  rGlove.position.set(0, -0.47, -0.12);
  rGlove.castShadow = true;
  rightArm.add(rShoulder, rSleeve, rForearm, rGlove);

  const pickaxeHolder = new THREE.Group();
  pickaxeHolder.position.set(0, -0.47, -0.2);
  pickaxeHolder.rotation.x = -Math.PI / 2.55;
  pickaxeHolder.add(buildPickaxeMesh(pickaxeId));
  rightArm.add(pickaxeHolder);

  torsoGroup.add(rightArm);

  return {
    group,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    pickaxeHolder,
    backpackHolder,
  };
}

export function buildMineBlockModel(
  block: MineBlock,
  cache: WorldVisualCache,
): THREE.Group {
  const group = new THREE.Group();
  const ore = ORE_MAP[block.oreId];

  if (block.isChest) {
    const base = new THREE.Mesh(cache.chestBaseGeo, cache.chestWoodMat);
    base.position.y = 0.43;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const trim = new THREE.Mesh(cache.chestTrimGeo, cache.chestGoldMat);
    trim.position.y = 0.86;
    group.add(trim);

    const lock = new THREE.Mesh(cache.chestLockGeo, cache.chestGoldMat);
    lock.position.set(0, 0.68, 0.5);
    group.add(lock);
    group.userData.usesSharedCache = true;
    return group;
  }

  const rockMat = block.isSecretVault
    ? cache.vaultRockMat
    : block.isRichVein
      ? cache.richRockMat
      : cache.rockMat;

  const cube = new THREE.Mesh(cache.rockGeo, rockMat);
  cube.position.y = 0.625;
  cube.castShadow = true;
  cube.receiveShadow = true;
  group.add(cube);

  if (ore && ore.id !== 'dirt') {
    const matKey = block.isSecretVault ? 'vault' : ore.id;
    let gemMat = cache.gemMats.get(matKey);
    if (!gemMat) {
      const isHigh =
        ore.rarity === 'Epic' ||
        ore.rarity === 'Legendary' ||
        ore.rarity === 'Mythical' ||
        ore.rarity === 'Secret' ||
        block.isSecretVault;

      gemMat = new THREE.MeshPhysicalMaterial({
        color: block.isSecretVault ? '#2dd4bf' : ore.color,
        emissive: block.isSecretVault ? '#14b8a6' : ore.emissive,
        emissiveIntensity: isHigh ? 0.9 : 0.35,
        roughness: isHigh ? 0.14 : 0.45,
        metalness: isHigh ? 0.4 : 0.25,
        clearcoat: isHigh ? 0.9 : 0.2,
      });
      cache.gemMats.set(matKey, gemMat);
    }

    const scaleBase = block.isRichVein ? 1.28 : 0.95;
    const offsets: [number, number, number, number][] = [
      [0.25, 1.24, 0.18, 0.2],
      [-0.32, 1.22, -0.2, -0.3],
      [0.74, 0.72, 0.12, 0.6],
      [-0.74, 0.65, -0.15, -0.5],
      [0.12, 0.74, 0.74, 0.4],
    ];
    offsets.forEach(([ox, oy, oz, rot]) => {
      const shard = new THREE.Mesh(cache.gemGeo, gemMat);
      shard.position.set(ox, oy, oz);
      shard.rotation.set(rot, rot * 1.5, rot);
      shard.scale.set(0.85 * scaleBase, 1.35 * scaleBase, 0.85 * scaleBase);
      group.add(shard);
    });
  }

  group.userData.usesSharedCache = true;
  return group;
}

export function buildBossModel(layer: MineLayer): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: layer.stoneColor,
    roughness: 0.6,
    metalness: 0.35,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: layer.accentColor,
    emissive: layer.accentColor,
    emissiveIntensity: 0.95,
    roughness: 0.15,
    metalness: 0.8,
  });

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.55), bodyMat);
  legL.position.set(-0.55, 0.45, 0);
  legL.castShadow = true;
  group.add(legL);
  const legR = legL.clone();
  legR.position.x = 0.55;
  group.add(legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.65, 1.2), bodyMat);
  torso.position.y = 1.68;
  torso.castShadow = true;
  group.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
  core.position.set(0, 1.72, 0.62);
  group.add(core);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.55), bodyMat);
  armL.position.set(-1.25, 1.55, 0.15);
  armL.castShadow = true;
  group.add(armL);
  const armR = armL.clone();
  armR.position.x = 1.25;
  group.add(armR);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.85, 0.85), bodyMat);
  head.position.y = 2.85;
  head.castShadow = true;
  group.add(head);

  const eyeGeo = new THREE.BoxGeometry(0.2, 0.12, 0.1);
  const eyeL = new THREE.Mesh(eyeGeo, coreMat);
  eyeL.position.set(-0.22, 2.9, 0.42);
  group.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.22;
  group.add(eyeR);

  const hornGeo = new THREE.ConeGeometry(0.18, 0.65, 5);
  const hornL = new THREE.Mesh(hornGeo, coreMat);
  hornL.position.set(-0.36, 3.45, 0);
  hornL.rotation.z = 0.25;
  group.add(hornL);
  const hornR = hornL.clone();
  hornR.position.x = 0.36;
  hornR.rotation.z = -0.25;
  group.add(hornR);

  return group;
}

export function buildMinePetModel(template: PetTemplate, tier: PetTier): THREE.Group {
  const group = new THREE.Group();
  const baseCol =
    tier === 'Golden'
      ? '#fbbf24'
      : tier === 'Divine'
        ? '#38bdf8'
        : template.bodyColor;
  const accCol = tier === 'Divine' ? '#f472b6' : template.accentColor;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: baseCol,
    roughness: tier === 'Normal' ? 0.5 : 0.18,
    metalness: tier === 'Normal' ? 0.12 : 0.8,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: accCol,
    emissive: tier !== 'Normal' || template.shape === 'spirit' || template.shape === 'void' ? accCol : '#000000',
    emissiveIntensity: tier !== 'Normal' ? 0.55 : 0.25,
    roughness: 0.25,
    metalness: 0.4,
  });

  if (template.shape === 'golem') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.56), bodyMat);
    body.position.y = 0.4;
    body.castShadow = true;
    group.add(body);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), accMat);
    core.position.set(0, 0.42, -0.29);
    group.add(core);
  } else if (template.shape === 'bat') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), bodyMat);
    body.position.y = 0.48;
    group.add(body);
    const wingGeo = new THREE.BoxGeometry(0.45, 0.06, 0.24);
    const wingL = new THREE.Mesh(wingGeo, accMat);
    wingL.position.set(-0.36, 0.52, 0);
    wingL.rotation.z = 0.25;
    const wingR = wingL.clone();
    wingR.position.x = 0.36;
    wingR.rotation.z = -0.25;
    group.add(wingL, wingR);
  } else if (template.shape === 'drake') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.68), bodyMat);
    body.position.y = 0.38;
    body.castShadow = true;
    group.add(body);
    const hornGeo = new THREE.ConeGeometry(0.08, 0.28, 4);
    const hL = new THREE.Mesh(hornGeo, accMat);
    hL.position.set(-0.15, 0.7, -0.2);
    const hR = hL.clone();
    hR.position.x = 0.15;
    group.add(hL, hR);
  } else if (template.shape === 'void' || template.shape === 'spirit') {
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), bodyMat);
    body.position.y = 0.48;
    group.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 18), accMat);
    ring.rotation.x = Math.PI / 2.4;
    ring.position.y = 0.48;
    group.add(ring);
  } else {
    // mole
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bodyMat);
    body.position.y = 0.38;
    body.castShadow = true;
    group.add(body);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 8), accMat);
    snout.rotation.x = -Math.PI / 2;
    snout.position.set(0, 0.34, -0.36);
    group.add(snout);
  }

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
  eyeL.position.set(-0.13, 0.46, -0.32);
  group.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.13;
  group.add(eyeR);

  if (tier !== 'Normal') {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 16), accMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.92;
    group.add(crown);
  }

  return group;
}

export function buildLayerEnvironment(
  layer: MineLayer,
  stoneTex: THREE.CanvasTexture,
  quality: GraphicsQuality,
): THREE.Group {
  const env = new THREE.Group();
  const animatedPools: THREE.Mesh[] = [];

  // Main Larger Cavern Floor (radius 28)
  const floorMat = new THREE.MeshStandardMaterial({
    color: layer.stoneColor,
    map: stoneTex,
    roughness: 0.9,
  });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(28, 27, 1.4, 32), floorMat);
  floor.position.y = -0.7;
  floor.receiveShadow = true;
  floor.userData.isWalkableFloor = true;
  env.add(floor);

  // Pit Rim Collar framing the 6x6 central shaft
  const rimMat = new THREE.MeshStandardMaterial({
    color: layer.secondaryColor,
    roughness: 0.85,
  });
  const pitHalf = 5.45;
  const rimBars: [number, number, number, number][] = [
    [0, -pitHalf, 11.4, 0.55],
    [0, pitHalf, 11.4, 0.55],
    [-pitHalf, 0, 0.55, 10.6],
    [pitHalf, 0, 0.55, 10.6],
  ];
  rimBars.forEach(([x, z, w, d]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), rimMat);
    bar.position.set(x, 0.1, z);
    bar.receiveShadow = true;
    env.add(bar);
  });

  // 4 Interactive 3D Stands around the Mine Pit
  const standSpinners: THREE.Object3D[] = [];
  const boothSpecs: {
    type: StandType;
    x: number;
    z: number;
    title: string;
    sub: string;
    accent: string;
    facingAngle: number;
  }[] = [
    {
      type: 'sell_pad',
      x: -7.8,
      z: 4.0,
      title: 'ПРОДАЖА РУД',
      sub: 'НАСТУПИ / КЛИКНИ',
      accent: '#facc15',
      facingAngle: Math.PI / 6,
    },
    {
      type: 'pickaxe_stand',
      x: -7.8,
      z: -2.0,
      title: 'КИРКИ (22)',
      sub: 'КУПИТЬ И ПРОКАЧАТЬ',
      accent: '#38bdf8',
      facingAngle: Math.PI / 4,
    },
    {
      type: 'backpack_stand',
      x: 7.8,
      z: -2.0,
      title: 'РЮКЗАКИ',
      sub: 'ВМЕСТИМОСТЬ',
      accent: '#4ade80',
      facingAngle: -Math.PI / 4,
    },
    {
      type: 'upgrade_stand',
      x: 7.8,
      z: 4.0,
      title: 'ПРОКАЧКА',
      sub: 'УРОН · БУР · УДАЧА',
      accent: '#c084fc',
      facingAngle: -Math.PI / 6,
    },
  ];

  const woodBoothMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 });

  for (const spec of boothSpecs) {
    const stand = new THREE.Group();
    stand.position.set(spec.x, 0.04, spec.z);
    stand.rotation.y = spec.facingAngle;
    stand.userData.interactType = spec.type;

    const accentMat = new THREE.MeshStandardMaterial({
      color: spec.accent,
      emissive: spec.accent,
      emissiveIntensity: 0.55,
      metalness: 0.75,
      roughness: 0.25,
    });

    // Glowing trigger pad right in front of booth
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.16, 18), accentMat);
    pad.position.set(0, 0.08, 0.85);
    pad.receiveShadow = true;
    stand.add(pad);

    // Booth Counter & Pillars
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.9, 1.05), counterMat);
    counter.position.set(0, 0.45, -0.8);
    counter.castShadow = true;
    counter.receiveShadow = true;
    stand.add(counter);

    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 0.18), woodBoothMat);
    postL.position.set(-1.05, 1.25, -1.15);
    const postR = postL.clone();
    postR.position.x = 1.05;
    stand.add(postL, postR);

    // Signboard Header
    const signTex = createStandSignTexture(spec.title, spec.sub, spec.accent);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 0.9, 0.16),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
    );
    signBoard.position.set(0, 2.55, -1.12);
    stand.add(signBoard);

    // Unique 3D Showcase Prop on Counter
    const showcase = new THREE.Group();
    showcase.position.set(0, 1.32, -0.8);
    if (spec.type === 'sell_pad') {
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.32, 0.35), accentMat);
      bar1.position.set(-0.25, -0.18, 0);
      const bar2 = bar1.clone();
      bar2.position.set(0.28, -0.18, 0.1);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        new THREE.MeshStandardMaterial({ color: '#4ade80', emissive: '#10b981', emissiveIntensity: 0.8 }),
      );
      gem.position.set(0, 0.18, 0);
      showcase.add(bar1, bar2, gem);
    } else if (spec.type === 'pickaxe_stand') {
      const samplePick = buildPickaxeMesh('diamond');
      samplePick.position.y = -0.35;
      samplePick.scale.setScalar(0.95);
      showcase.add(samplePick);
    } else if (spec.type === 'backpack_stand') {
      const bagMain = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.7, 0.42),
        new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.45 }),
      );
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.14), accentMat);
      pocket.position.set(0, -0.08, 0.25);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.46), counterMat);
      flap.position.set(0, 0.34, 0);
      showcase.add(bagMain, pocket, flap);
    } else {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), accentMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 6, 18), accentMat);
      ring.rotation.x = Math.PI / 3;
      showcase.add(crystal, ring);
    }
    stand.add(showcase);
    standSpinners.push(showcase);
    env.add(stand);
  }

  // Glowing 3D Dimensional World Portal Gate
  const portalSpinners: THREE.Object3D[] = [];
  const portalGroup = new THREE.Group();
  portalGroup.position.set(6.4, 0.04, -7.6);
  portalGroup.rotation.y = -Math.PI / 5;
  portalGroup.userData.interactType = 'world_portal';

  const portalAccentMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 1.15,
    metalness: 0.65,
    roughness: 0.2,
  });
  const portalVioletMat = new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: '#9333ea',
    emissiveIntensity: 1.2,
    metalness: 0.6,
    roughness: 0.2,
  });
  const portalStoneMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.65,
    metalness: 0.35,
  });

  // Glowing Teleport Pad in front of Portal
  const portalPad = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.16, 22), portalAccentMat);
  portalPad.position.set(0, 0.08, 0.95);
  portalPad.receiveShadow = true;
  portalGroup.add(portalPad);

  // Portal Stone Arch Pillars & Lintel
  const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.58, 3.6, 0.58), portalStoneMat);
  pLeft.position.set(-1.35, 1.8, -0.55);
  pLeft.castShadow = quality !== 'low';
  const pRight = pLeft.clone();
  pRight.position.x = 1.35;
  const pTop = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.58, 0.68), portalStoneMat);
  pTop.position.set(0, 3.7, -0.55);
  const pStep = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 1.2), portalStoneMat);
  pStep.position.set(0, 0.12, -0.55);
  portalGroup.add(pLeft, pRight, pTop, pStep);

  // Swirling Energy Core + Counter-Rotating Vortex Rings
  const portalCore = new THREE.Mesh(
    new THREE.CircleGeometry(1.12, 24),
    new THREE.MeshBasicMaterial({
      color: layer.accentColor,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    }),
  );
  portalCore.position.set(0, 1.95, -0.55);
  portalGroup.add(portalCore);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.1, 10, 28), portalAccentMat);
  outerRing.position.set(0, 1.95, -0.55);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.08, 8, 22), portalVioletMat);
  innerRing.position.set(0, 1.95, -0.52);
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), portalVioletMat);
  keystone.position.set(0, 4.3, -0.55);
  portalGroup.add(outerRing, innerRing, keystone);
  portalSpinners.push(outerRing, innerRing, keystone);

  const portalSignTex = createStandSignTexture('ПОРТАЛ МИРОВ', '15 МИРОВ · ДОРОЖЕ РУДА', '#38bdf8');
  const portalSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.85, 0.9, 0.16),
    new THREE.MeshStandardMaterial({ map: portalSignTex, roughness: 0.4 }),
  );
  portalSign.position.set(0, 5.05, -0.55);
  portalGroup.add(portalSign);
  env.add(portalGroup);

  // Underground Water or Lava Pools & Channels
  if (layer.waterOrLava !== 'none') {
    const isLava = layer.waterOrLava === 'lava';
    const poolMat = new THREE.MeshStandardMaterial({
      color: isLava ? '#f97316' : '#0ea5e9',
      emissive: isLava ? '#dc2626' : '#0284c7',
      emissiveIntensity: isLava ? 1.15 : 0.4,
      roughness: isLava ? 0.3 : 0.1,
      metalness: isLava ? 0.1 : 0.5,
      transparent: !isLava,
      opacity: isLava ? 1 : 0.82,
    });

    const poolPositions: [number, number, number][] = [
      [12.4, -6.2, 2.8],
      [-12.6, -6.4, 2.6],
      [12.0, 6.8, 2.4],
    ];
    poolPositions.forEach(([px, pz, rad]) => {
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.08, 0.14, 18), poolMat);
      pool.position.set(px, 0.03, pz);
      env.add(pool);
      animatedPools.push(pool);
    });
  }

  // Cavern Pillars, Rock Spires & Glowing Crystal Clusters
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: layer.accentColor,
    emissive: layer.accentColor,
    emissiveIntensity: 1.05,
    roughness: 0.2,
    metalness: 0.35,
  });

  const pillarCount = quality === 'low' ? 8 : 14;
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + 0.35;
    const r = 16.2 + (i % 3) * 2.2;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    const rockSpire = new THREE.Mesh(
      new THREE.ConeGeometry(2.2 + (i % 2) * 0.7, 5.5 + (i % 3) * 1.6, 6),
      new THREE.MeshStandardMaterial({
        color: layer.stoneColor,
        roughness: 0.92,
        flatShading: true,
      }),
    );
    rockSpire.position.set(x, 2.4, z);
    rockSpire.castShadow = quality !== 'low';
    env.add(rockSpire);

    // Glowing Crystals on cavern walls
    if (layer.hasCrystals && (quality !== 'low' || i % 2 === 0)) {
      const cGeo = new THREE.OctahedronGeometry(0.45 + (i % 2) * 0.2, 0);
      const crystal = new THREE.Mesh(cGeo, crystalMat);
      crystal.position.set(x * 0.8, 0.75, z * 0.8);
      crystal.scale.set(0.8, 1.9, 0.8);
      crystal.rotation.set(0.2, angle, 0.15);
      env.add(crystal);
    }

    // Wooden Mine Support Posts + Lanterns closer to the pit
    if (i % 2 === 0) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.2, 0.34), woodMat);
      post.position.set(x * 0.56, 1.6, z * 0.56);
      post.castShadow = quality !== 'low';
      env.add(post);

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), crystalMat);
      lantern.position.set(x * 0.56, 3.35, z * 0.56);
      env.add(lantern);
    }
  }

  // Background Cavern Archway behind Boss Arena
  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), rimMat);
  archLeft.position.set(-4.6, 2.6, -9.2);
  const archRight = archLeft.clone();
  archRight.position.x = 4.6;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.2, 1.2), rimMat);
  archTop.position.set(0, 5.4, -9.2);
  env.add(archLeft, archRight, archTop);

  env.userData.animatedPools = animatedPools;
  env.userData.standSpinners = standSpinners;
  env.userData.portalSpinners = portalSpinners;
  return env;
}
