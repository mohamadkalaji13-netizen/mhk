import * as THREE from 'three';
import { TextureBundle } from './textures';
import { ShipId } from './types';

export interface ShipAssembly {
  root: THREE.Group;
  flameMeshes: THREE.Mesh[];
  shieldMesh: THREE.Mesh;
  magnetRing: THREE.Mesh;
  muzzleLeft: THREE.Vector3;
  muzzleRight: THREE.Vector3;
}

export interface BossAssembly {
  root: THREE.Group;
  headGroup: THREE.Group;
  jawPivot: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  tailGroup: THREE.Group;
  tailSegments: THREE.Mesh[];
  bodyMeshes: THREE.Mesh[];
  mouthGlow: THREE.Mesh;
  fireBreathGroup: THREE.Group;
  fireOuter: THREE.Mesh;
  fireInner: THREE.Mesh;
  ringLight: THREE.PointLight;
  mouthWorldOffset: THREE.Vector3;
}

export function createRockGeometry(seed: number, radius: number, detail = 2): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    // Deterministic multi-frequency harmonic rock displacement
    const n1 = Math.sin(dir.x * 3.1 + seed * 1.7) * Math.cos(dir.y * 2.9 - seed * 1.3);
    const n2 = Math.sin(dir.z * 4.3 + seed * 2.1) * Math.cos(dir.x * 4.1 + seed * 0.9);
    const n3 = Math.cos(dir.y * 5.7 - dir.z * 3.7 + seed * 3.1);
    const disp = 1 + n1 * 0.16 + n2 * 0.1 + n3 * 0.05;
    v.copy(dir).multiplyScalar(radius * disp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createExtrudedShapeGeometry(
  points: Array<[number, number]>,
  depth: number,
  bevel = 0.035
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, depth / 2, 0);
  return geo;
}

interface ShipPalette {
  hull: number;
  accent: number;
  secondary: number;
  trim: number;
  canopy: number;
  canopyGlow: number;
  flameOuter: number;
  flameCore: number;
}

const SHIP_PALETTES: Record<ShipId, ShipPalette> = {
  explorer: {
    hull: 0xaab4c2, // muted titanium slate
    accent: 0xb56d16, // rich matte ochre-amber
    secondary: 0x475569,
    trim: 0x1b212c,
    canopy: 0x163854,
    canopyGlow: 0x0b2538,
    flameOuter: 0x38bdf8,
    flameCore: 0xdbeafe,
  },
  falcon: {
    hull: 0x2c3a4f, // deep steel navy
    accent: 0x1f6e9c, // calm cerulean alloy
    secondary: 0x64748b,
    trim: 0x111722,
    canopy: 0x1d4e6e,
    canopyGlow: 0x0b324a,
    flameOuter: 0x38bdf8,
    flameCore: 0xe0f2fe,
  },
  comet: {
    hull: 0xc2a878, // brushed desert brass
    accent: 0x992b43, // deep burgundy crimson
    secondary: 0x5c4b37,
    trim: 0x221b18,
    canopy: 0x23244a,
    canopyGlow: 0x151530,
    flameOuter: 0xf43f5e,
    flameCore: 0xffe4e6,
  },
  vanguard: {
    hull: 0x8e9ca8, // cool brushed pewter
    accent: 0x1c7559, // matte emerald jade
    secondary: 0x334155,
    trim: 0x131d1c,
    canopy: 0x12473b,
    canopyGlow: 0x092c24,
    flameOuter: 0x10b981,
    flameCore: 0xd1fae5,
  },
  titan: {
    hull: 0x4b4440, // heavy gunmetal bronze
    accent: 0x8f2f24, // matte oxide crimson
    secondary: 0x7a6550,
    trim: 0x191615,
    canopy: 0x4a2a12,
    canopyGlow: 0x2b1708,
    flameOuter: 0xf97316,
    flameCore: 0xffedd5,
  },
  phoenix: {
    hull: 0x382a2a, // smoked charcoal iron
    accent: 0xb04f18, // burnished copper-orange
    secondary: 0xa68432, // antique gold trim
    trim: 0x1a1312,
    canopy: 0x52310f,
    canopyGlow: 0x331d07,
    flameOuter: 0xf59e0b,
    flameCore: 0xfef3c7,
  },
  phantom: {
    hull: 0x202733, // stealth obsidian matte
    accent: 0x36527a, // muted tactical cobalt
    secondary: 0x566882,
    trim: 0x0d1118,
    canopy: 0x1b3a57,
    canopyGlow: 0x0c2136,
    flameOuter: 0x60a5fa,
    flameCore: 0xeff6ff,
  },
  nova: {
    hull: 0x352a48, // deep anodized plum
    accent: 0x8f6b28, // satin antique gold
    secondary: 0x64468a, // royal matte violet
    trim: 0x151120,
    canopy: 0x3d2159,
    canopyGlow: 0x221133,
    flameOuter: 0xa855f7,
    flameCore: 0xf3e8ff,
  },
};

export function buildShipModel(shipId: ShipId, textures: TextureBundle): ShipAssembly {
  const root = new THREE.Group();
  const flameMeshes: THREE.Mesh[] = [];
  const pal = SHIP_PALETTES[shipId];

  const isFalcon = shipId === 'falcon';
  const isComet = shipId === 'comet';
  const isVanguard = shipId === 'vanguard';
  const isTitan = shipId === 'titan';
  const isPhoenix = shipId === 'phoenix';
  const isPhantom = shipId === 'phantom';
  const isNova = shipId === 'nova';

  // Crisp, low-glow matte-satin PBR finishes with panel seam map & AO shading
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: pal.hull,
    map: textures.shipHullMap,
    bumpMap: textures.metalHullBump,
    bumpScale: 0.05,
    metalness: 0.42,
    roughness: 0.5,
    clearcoat: 0.2,
    clearcoatRoughness: 0.42,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  // Painted alloy wings/armor — ZERO emissive so colors stay rich and readable
  const accentMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    map: textures.shipHullMap,
    bumpMap: textures.metalHullBump,
    bumpScale: 0.04,
    metalness: 0.3,
    roughness: 0.58,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: pal.secondary,
    metalness: 0.36,
    roughness: 0.54,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  // Deep shadow-contrast trim for frame arches, intakes, vents, underside keel
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: pal.trim,
    metalness: 0.28,
    roughness: 0.8,
  });

  // Dark tinted smoked glass cockpit canopy (very low glow)
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: pal.canopy,
    metalness: 0.22,
    roughness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    emissive: pal.canopyGlow,
    emissiveIntensity: 0.2,
  });

  const muzzleGlowMat = new THREE.MeshBasicMaterial({
    color: pal.flameOuter,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: pal.flameOuter,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: pal.flameCore,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 1. Primary sculpted fuselage (LatheGeometry pointing toward -Z forward)
  const hullProfile = isTitan
    ? [
        new THREE.Vector2(0.01, -1.8),
        new THREE.Vector2(0.45, -1.25),
        new THREE.Vector2(0.76, -0.35),
        new THREE.Vector2(0.84, 0.72),
        new THREE.Vector2(0.72, 1.38),
        new THREE.Vector2(0.42, 1.54),
        new THREE.Vector2(0.01, 1.54),
      ]
    : isPhantom
      ? [
          new THREE.Vector2(0.01, -2.28),
          new THREE.Vector2(0.18, -1.45),
          new THREE.Vector2(0.44, -0.35),
          new THREE.Vector2(0.58, 0.7),
          new THREE.Vector2(0.44, 1.35),
          new THREE.Vector2(0.18, 1.52),
          new THREE.Vector2(0.01, 1.52),
        ]
      : isFalcon || isPhoenix
        ? [
            new THREE.Vector2(0.01, -2.0),
            new THREE.Vector2(0.22, -1.25),
            new THREE.Vector2(0.48, -0.35),
            new THREE.Vector2(0.56, 0.58),
            new THREE.Vector2(0.48, 1.35),
            new THREE.Vector2(0.24, 1.5),
            new THREE.Vector2(0.01, 1.5),
          ]
        : isComet
          ? [
              new THREE.Vector2(0.01, -2.12),
              new THREE.Vector2(0.2, -1.35),
              new THREE.Vector2(0.44, -0.3),
              new THREE.Vector2(0.52, 0.6),
              new THREE.Vector2(0.44, 1.35),
              new THREE.Vector2(0.22, 1.52),
              new THREE.Vector2(0.01, 1.52),
            ]
          : [
              new THREE.Vector2(0.01, -1.88),
              new THREE.Vector2(0.28, -1.15),
              new THREE.Vector2(0.54, -0.25),
              new THREE.Vector2(0.58, 0.72),
              new THREE.Vector2(0.46, 1.35),
              new THREE.Vector2(0.26, 1.48),
              new THREE.Vector2(0.01, 1.48),
            ];

  const hullGeo = new THREE.LatheGeometry(hullProfile, 16);
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.scale(1.0, isTitan ? 0.78 : 0.64, 1.0);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  root.add(hull);

  // Dark underside shadow keel plate for grounded 3D volume contrast
  const keelGeo = new THREE.BoxGeometry(isTitan ? 1.1 : 0.72, 0.14, 2.35);
  const keel = new THREE.Mesh(keelGeo, darkTrimMat);
  keel.position.set(0, -0.24, 0.12);
  keel.castShadow = true;
  keel.receiveShadow = true;
  root.add(keel);

  // 2. Sculpted nose cone cap + dark tip bumper
  const noseZ = isPhantom ? -1.96 : isComet ? -1.8 : isPhoenix || isFalcon ? -1.68 : -1.56;
  const noseGeo = new THREE.ConeGeometry(isTitan ? 0.46 : isPhantom ? 0.22 : 0.3, 0.72, 14);
  noseGeo.rotateX(-Math.PI / 2);
  noseGeo.scale(1.0, 0.64, 1.0);
  const nose = new THREE.Mesh(noseGeo, accentMat);
  nose.position.set(0, 0, noseZ);
  nose.castShadow = true;
  nose.receiveShadow = true;
  root.add(nose);

  const probeGeo = new THREE.CylinderGeometry(0.02, 0.04, 0.42, 6);
  probeGeo.rotateX(Math.PI / 2);
  const probe = new THREE.Mesh(probeGeo, darkTrimMat);
  probe.position.set(0, 0, noseZ - 0.45);
  root.add(probe);

  // 3. Smoked glass cockpit dome + dark metallic canopy frame arches
  const canopyGeo = new THREE.SphereGeometry(isTitan ? 0.36 : 0.32, 16, 12);
  canopyGeo.scale(0.92, 0.62, 1.85);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, isTitan ? 0.34 : 0.25, -0.26);
  canopy.castShadow = true;
  root.add(canopy);

  const archGeo = new THREE.TorusGeometry(0.32, 0.032, 6, 16, Math.PI);
  for (const az of [-0.52, 0.02]) {
    const arch = new THREE.Mesh(archGeo, darkTrimMat);
    arch.position.set(0, isTitan ? 0.31 : 0.22, az);
    arch.scale.set(0.94, 0.66, 1.0);
    root.add(arch);
  }

  // 4. Dorsal armored spine ridge & recessed cooling vents
  const spineGeo = new THREE.BoxGeometry(isTitan ? 0.34 : 0.16, 0.24, 1.55);
  const spine = new THREE.Mesh(spineGeo, darkTrimMat);
  spine.position.set(0, isTitan ? 0.36 : 0.26, 0.66);
  spine.castShadow = true;
  spine.receiveShadow = true;
  root.add(spine);

  const ventGeo = new THREE.BoxGeometry(0.28, 0.06, 0.18);
  for (const vz of [0.35, 0.62, 0.89]) {
    const vent = new THREE.Mesh(ventGeo, secondaryMat);
    vent.position.set(0, isTitan ? 0.49 : 0.38, vz);
    root.add(vent);
  }

  // 5. Side air intakes flanking fuselage
  const intakeGeo = new THREE.BoxGeometry(0.24, 0.28, 1.15);
  const intakeFaceGeo = new THREE.BoxGeometry(0.2, 0.2, 0.06);
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(intakeGeo, secondaryMat);
    intake.position.set(side * (isTitan ? 0.78 : 0.56), -0.02, 0.35);
    intake.castShadow = true;
    intake.receiveShadow = true;
    root.add(intake);

    const inlet = new THREE.Mesh(intakeFaceGeo, darkTrimMat);
    inlet.position.set(side * (isTitan ? 0.78 : 0.56), -0.02, -0.23);
    root.add(inlet);
  }

  // 6. Distinct Swept Wings (Extruded with bevels + layered armor plates + dark edge trim)
  const wingPoints: Array<[number, number]> = isTitan
    ? [
        [0.52, -0.58],
        [2.12, -0.05],
        [2.18, 0.86],
        [1.42, 1.38],
        [0.56, 1.25],
      ]
    : isPhoenix
      ? [
          [0.32, -0.62],
          [1.68, -0.18],
          [2.28, 0.72],
          [1.76, 1.48],
          [1.18, 0.86],
          [0.38, 1.18],
        ]
      : isPhantom
        ? [
            [0.3, -0.95],
            [2.02, 0.62],
            [1.62, 1.35],
            [0.95, 1.05],
            [0.36, 1.28],
          ]
        : isFalcon
          ? [
              [0.32, -0.5],
              [1.96, 0.88],
              [1.74, 1.38],
              [0.38, 1.05],
            ]
          : isComet
            ? [
                [0.28, -0.35],
                [1.7, 0.92],
                [1.56, 1.52],
                [0.85, 1.18],
                [0.32, 1.25],
              ]
            : isVanguard
              ? [
                  [0.34, -0.15],
                  [1.98, -0.6],
                  [1.82, 0.42],
                  [1.15, 0.98],
                  [0.38, 1.12],
                ]
              : isNova
                ? [
                    [0.34, -0.68],
                    [2.04, 0.35],
                    [2.1, 1.15],
                    [1.24, 1.52],
                    [0.36, 1.22],
                  ]
                : [
                    [0.35, -0.22],
                    [1.68, 0.78],
                    [1.52, 1.25],
                    [0.38, 1.12],
                  ];

  const rightWingGeo = createExtrudedShapeGeometry(wingPoints, isTitan ? 0.14 : 0.1);
  const rightWing = new THREE.Mesh(rightWingGeo, accentMat);
  rightWing.position.y = -0.04;
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  root.add(rightWing);

  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing);

  // Raised secondary armor stripe plates over each wing for visual crispness
  const plateGeo = new THREE.BoxGeometry(isTitan ? 0.95 : 0.72, 0.055, isTitan ? 0.65 : 0.46);
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(plateGeo, secondaryMat);
    plate.position.set(side * (isTitan ? 1.16 : 0.95), 0.06, isVanguard ? 0.25 : 0.56);
    plate.rotation.y = side * (isVanguard ? 0.25 : -0.32);
    plate.castShadow = true;
    plate.receiveShadow = true;
    root.add(plate);

    // Dark recessed panel strip
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(isTitan ? 1.05 : 0.85, 0.06, 0.12),
      darkTrimMat
    );
    stripe.position.set(side * (isTitan ? 1.22 : 1.05), 0.055, isVanguard ? 0.45 : 0.82);
    stripe.rotation.y = side * (isVanguard ? 0.25 : -0.32);
    root.add(stripe);
  }

  // Heavy shoulder armor pods specifically for Titan gunship
  if (isTitan) {
    const podGeo = new THREE.BoxGeometry(0.46, 0.34, 1.38);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, hullMat);
      pod.position.set(side * 1.48, 0.12, 0.42);
      pod.castShadow = true;
      pod.receiveShadow = true;
      root.add(pod);
    }
  }

  // 7. Vertical stabilizer fins (canted twin tails on stealth/advanced ships)
  const finGeo = new THREE.BoxGeometry(0.085, isNova || isPhantom ? 0.64 : 0.56, 0.84);
  const finX = isTitan ? 1.18 : 0.96;
  const finAngle = isPhantom ? 0.52 : 0.28;
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(side * finX, 0.28, 1.0);
    fin.rotation.z = -side * finAngle;
    fin.castShadow = true;
    fin.receiveShadow = true;
    root.add(fin);

    // Fin leading-edge dark cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.1, 0.78), darkTrimMat);
    cap.position.set(side * (finX + Math.sin(finAngle) * 0.28), 0.54, 1.02);
    cap.rotation.z = -side * finAngle;
    root.add(cap);
  }

  // 8. Plasma laser cannon pods under wing roots (heavier double barrels on Titan & Nova)
  const cannonRadius = isTitan ? 0.095 : 0.062;
  const cannonGeo = new THREE.CylinderGeometry(cannonRadius, cannonRadius * 1.25, isTitan ? 1.35 : 1.08, 10);
  cannonGeo.rotateX(Math.PI / 2);
  const tipGeo = new THREE.CylinderGeometry(cannonRadius * 0.7, cannonRadius * 0.7, 0.14, 8);
  tipGeo.rotateX(Math.PI / 2);

  const cannonX = isTitan ? 1.24 : 0.94;
  for (const side of [-1, 1]) {
    const cannon = new THREE.Mesh(cannonGeo, darkTrimMat);
    cannon.position.set(side * cannonX, -0.15, 0.1);
    cannon.castShadow = true;
    root.add(cannon);

    const tip = new THREE.Mesh(tipGeo, muzzleGlowMat);
    tip.position.set(side * cannonX, -0.15, isTitan ? -0.6 : -0.46);
    root.add(tip);
  }

  // 9. Thruster nacelles with recessed cowling rings & crisp exhaust flames
  const nozzleGeo = new THREE.CylinderGeometry(0.2, 0.27, 0.46, 12);
  nozzleGeo.rotateX(Math.PI / 2);
  const cowlingGeo = new THREE.TorusGeometry(0.22, 0.045, 6, 12);
  const boreGeo = new THREE.CircleGeometry(0.18, 10);

  const flameOuterGeo = new THREE.ConeGeometry(0.19, 1.2, 10);
  flameOuterGeo.rotateX(Math.PI / 2);
  flameOuterGeo.translate(0, 0, 0.6);
  const flameCoreGeo = new THREE.ConeGeometry(0.095, 0.78, 8);
  flameCoreGeo.rotateX(Math.PI / 2);
  flameCoreGeo.translate(0, 0, 0.39);

  const thrusterXOffsets = isNova
    ? [-0.5, 0, 0.5]
    : isTitan
      ? [-0.62, -0.22, 0.22, 0.62]
      : isComet
        ? [-0.42, 0.42]
        : [-0.36, 0.36];

  for (const tx of thrusterXOffsets) {
    const nozzle = new THREE.Mesh(nozzleGeo, darkTrimMat);
    nozzle.position.set(tx, -0.02, 1.38);
    nozzle.castShadow = true;
    root.add(nozzle);

    const cowling = new THREE.Mesh(cowlingGeo, secondaryMat);
    cowling.position.set(tx, -0.02, 1.56);
    root.add(cowling);

    const bore = new THREE.Mesh(boreGeo, darkTrimMat);
    bore.position.set(tx, -0.02, 1.61);
    root.add(bore);

    const flame = new THREE.Mesh(flameOuterGeo, flameMat);
    flame.position.set(tx, -0.02, 1.6);
    root.add(flame);
    flameMeshes.push(flame);

    const core = new THREE.Mesh(flameCoreGeo, flameCoreMat);
    core.position.set(tx, -0.02, 1.58);
    root.add(core);
    flameMeshes.push(core);
  }

  // 10. Energy Shield Dome (hidden until shield active)
  const shieldGeo = new THREE.SphereGeometry(2.2, 22, 16);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.18,
    wireframe: false,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.renderOrder = 5;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // 11. Magnet pulse torus ring
  const magnetGeo = new THREE.TorusGeometry(2.45, 0.055, 8, 40);
  magnetGeo.rotateX(Math.PI / 2);
  const magnetMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const magnetRing = new THREE.Mesh(magnetGeo, magnetMat);
  magnetRing.visible = false;
  root.add(magnetRing);

  return {
    root,
    flameMeshes,
    shieldMesh,
    magnetRing,
    muzzleLeft: new THREE.Vector3(-cannonX, -0.15, -0.62),
    muzzleRight: new THREE.Vector3(cannonX, -0.15, -0.62),
  };
}

export function buildBossModel(textures: TextureBundle, wave: number): BossAssembly {
  const root = new THREE.Group();
  const bodyMeshes: THREE.Mesh[] = [];
  const isGrand = wave >= 5;

  // Color shift per dragon tier — deep crimson basalt, bronze-gold horns, glowing magma veins
  const scaleColor = isGrand ? 0x560e18 : wave % 2 === 0 ? 0x451a10 : 0x5d1914;
  const wingColor = isGrand ? 0x881f1f : 0x732316;

  const scaleMat = new THREE.MeshStandardMaterial({
    color: scaleColor,
    map: textures.dragonScaleMap,
    bumpMap: textures.bossRock.bumpMap,
    bumpScale: 0.16,
    roughness: 0.56,
    metalness: 0.3,
    emissive: 0x3b0804,
    emissiveIntensity: 0.28,
  });

  const darkArmorMat = new THREE.MeshStandardMaterial({
    color: 0x20100e,
    bumpMap: textures.bossRock.bumpMap,
    bumpScale: 0.12,
    roughness: 0.62,
    metalness: 0.42,
  });

  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x8f3a14,
    roughness: 0.44,
    metalness: 0.24,
    emissive: 0xc2410c,
    emissiveIntensity: 0.58,
  });

  const hornMat = new THREE.MeshStandardMaterial({
    color: isGrand ? 0xdfad4e : 0xa68968,
    roughness: 0.34,
    metalness: 0.56,
  });

  const boneMat = new THREE.MeshStandardMaterial({
    color: 0x2a1412,
    roughness: 0.66,
    metalness: 0.2,
  });

  const membraneMat = new THREE.MeshStandardMaterial({
    color: wingColor,
    map: textures.dragonWingMap,
    roughness: 0.68,
    metalness: 0.08,
    side: THREE.DoubleSide,
    emissive: 0x8a1f06,
    emissiveIntensity: 0.34,
  });

  const eyeIrisMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x1a0404 });
  const furnaceCoreMat = new THREE.MeshBasicMaterial({ color: 0xffaa22 });

  const registerBody = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    bodyMeshes.push(m);
    return m;
  };

  // 1. Muscular Armored Dragon Torso & Ribcage facing +Z
  const torsoGeo = new THREE.SphereGeometry(2.1, 20, 16);
  torsoGeo.scale(1.08, 0.9, 1.42);
  const torso = registerBody(new THREE.Mesh(torsoGeo, scaleMat));
  torso.position.set(0, 0.2, -0.45);
  root.add(torso);

  // Glowing internal magma heart shining beneath chest plates
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), furnaceCoreMat);
  chestCore.position.set(0, 0.05, 1.28);
  root.add(chestCore);

  // Overlapping armored chest scutes (4 segmented plates)
  const plateGeo = new THREE.BoxGeometry(1.85, 0.36, 0.65);
  for (let i = 0; i < 4; i++) {
    const chest = new THREE.Mesh(plateGeo, i % 2 === 0 ? bellyMat : darkArmorMat);
    chest.position.set(0, -0.62 + i * 0.38, 1.48 - i * 0.16);
    chest.scale.set(1 - i * 0.09, 1, 1);
    chest.rotation.x = 0.26;
    chest.castShadow = true;
    root.add(chest);
  }

  // Side armored rib plates flanking the chest
  const ribGeo = new THREE.BoxGeometry(0.45, 0.22, 1.25);
  for (const side of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      const rib = registerBody(new THREE.Mesh(ribGeo, darkArmorMat));
      rib.position.set(side * (1.85 - r * 0.12), -0.1 + r * 0.34, 0.15 - r * 0.32);
      rib.rotation.z = side * 0.35;
      rib.rotation.y = side * 0.28;
      root.add(rib);
    }
  }

  // Dorsal spine spikes along back
  const spikeGeo = new THREE.ConeGeometry(0.24, 1.2, 6);
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(spikeGeo, hornMat);
    spike.position.set(0, 1.72 - i * 0.12, -2.05 + i * 0.68);
    spike.scale.setScalar(i === 2 || i === 3 ? 1.15 : 0.88);
    spike.rotation.x = -0.38;
    spike.castShadow = true;
    root.add(spike);
  }

  // 2. Fierce Armored Forelimbs & Curved Triple Talon Claws!
  for (const side of [-1, 1]) {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 1.92, -0.25, 0.85);
    root.add(armGroup);

    // Shoulder armor pauldron
    const pauldron = registerBody(new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), darkArmorMat));
    pauldron.scale.set(1.1, 0.85, 1.25);
    armGroup.add(pauldron);

    // Bent forearm reaching forward menacingly
    const forearmGeo = new THREE.CylinderGeometry(0.28, 0.38, 1.65, 8);
    forearmGeo.rotateX(Math.PI * 0.42);
    const forearm = registerBody(new THREE.Mesh(forearmGeo, scaleMat));
    forearm.position.set(side * 0.28, -0.35, 0.88);
    forearm.rotation.z = side * 0.22;
    armGroup.add(forearm);

    // Three curved razor talons per claw
    for (let c = -1; c <= 1; c++) {
      const talonGeo = new THREE.ConeGeometry(0.11, 0.78, 6);
      talonGeo.rotateX(Math.PI * 0.78);
      const talon = new THREE.Mesh(talonGeo, hornMat);
      talon.position.set(side * 0.36 + c * 0.22, -0.68, 1.68);
      talon.rotation.z = c * 0.22;
      armGroup.add(talon);
    }
  }

  // 3. Segmented Curved Armored Neck (4 overlapping collar rings + crest spines)
  for (let n = 0; n < 4; n++) {
    const t = n / 3;
    const rad = 1.22 - t * 0.26;
    const ringGeo = new THREE.CylinderGeometry(rad * 0.92, rad, 0.82, 12);
    ringGeo.rotateX(Math.PI * 0.36);
    const seg = registerBody(new THREE.Mesh(ringGeo, n % 2 === 0 ? scaleMat : darkArmorMat));
    seg.position.set(0, 0.58 + t * 0.62, 1.15 + t * 1.15);
    root.add(seg);

    const nSpike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75, 5), hornMat);
    nSpike.position.set(0, 1.48 + t * 0.48, 0.85 + t * 1.1);
    nSpike.rotation.x = -0.45;
    root.add(nSpike);
  }

  // 4. Sculpted Fierce Dragon Head + Crown Frill + Slit Eyes + Opening Lower Jaw!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.32, 2.95);
  root.add(headGroup);

  // Upper cranium & tapered armored snout
  const skullGeo = new THREE.BoxGeometry(1.88, 1.04, 1.65);
  const skull = registerBody(new THREE.Mesh(skullGeo, scaleMat));
  skull.position.set(0, 0.22, -0.08);
  headGroup.add(skull);

  const snoutGeo = new THREE.BoxGeometry(1.24, 0.62, 2.02);
  const snout = registerBody(new THREE.Mesh(snoutGeo, scaleMat));
  snout.position.set(0, 0.08, 1.28);
  headGroup.add(snout);

  // Armored nasal ridge plate down the center of the snout
  const nasalRidge = registerBody(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 1.85), darkArmorMat));
  nasalRidge.position.set(0, 0.44, 1.25);
  headGroup.add(nasalRidge);

  // Swept 5-horn royal crown frill framing the back of the head!
  const frillAngles = [-0.85, -0.42, 0, 0.42, 0.85];
  for (const fa of frillAngles) {
    const fLen = fa === 0 ? 1.5 : Math.abs(fa) < 0.5 ? 2.15 : 1.35;
    const fGeo = new THREE.ConeGeometry(0.18, fLen, 6);
    fGeo.rotateX(-Math.PI * 0.34);
    const fHorn = new THREE.Mesh(fGeo, hornMat);
    fHorn.position.set(Math.sin(fa) * 1.15, 0.92 + Math.cos(fa) * 0.32, -0.82);
    fHorn.rotation.z = -fa * 0.62;
    fHorn.castShadow = true;
    headGroup.add(fHorn);
  }

  for (const side of [-1, 1]) {
    // Sculpted cheekbone armor crest
    const cheek = registerBody(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 1.22), darkArmorMat));
    cheek.position.set(side * 0.95, 0.02, 0.25);
    cheek.rotation.y = side * 0.22;
    headGroup.add(cheek);

    // Raised nostril mound with dark inner cavity
    const nostril = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.38), darkArmorMat);
    nostril.position.set(side * 0.36, 0.36, 2.02);
    headGroup.add(nostril);
    const emberDot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), furnaceCoreMat);
    emberDot.position.set(side * 0.36, 0.35, 2.22);
    headGroup.add(emberDot);

    // Heavy furrowed brow plate
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.98), boneMat);
    brow.position.set(side * 0.62, 0.58, 0.45);
    brow.rotation.z = -side * 0.3;
    headGroup.add(brow);

    // Glowing fierce dragon eye + sharp vertical reptilian slit pupil!
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), eyeIrisMat);
    eye.scale.set(0.88, 0.58, 1.15);
    eye.position.set(side * 0.72, 0.36, 0.64);
    headGroup.add(eye);

    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), eyePupilMat);
    pupil.position.set(side * 0.84, 0.36, 0.74);
    headGroup.add(pupil);

    // Primary majestic curved battle horns
    const hornGeo = new THREE.ConeGeometry(0.26, 2.75, 8);
    hornGeo.rotateX(-Math.PI * 0.35);
    const horn = new THREE.Mesh(hornGeo, hornMat);
    horn.position.set(side * 0.78, 1.24, -0.82);
    horn.rotation.z = -side * 0.28;
    horn.castShadow = true;
    headGroup.add(horn);

    // Full row of upper razor fangs along jawline
    for (let f = 0; f < 4; f++) {
      const fSize = f === 0 || f === 3 ? 0.36 : 0.24;
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.075, fSize, 6), hornMat);
      fang.rotation.x = Math.PI;
      fang.position.set(side * 0.52, -0.26, 0.65 + f * 0.42);
      headGroup.add(fang);
    }
  }

  // Hinged Lower Jaw with bearded chin spikes & teeth!
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.18, 0.25);
  headGroup.add(jawPivot);

  const jawGeo = new THREE.BoxGeometry(1.18, 0.36, 1.88);
  const jaw = registerBody(new THREE.Mesh(jawGeo, bellyMat));
  jaw.position.set(0, -0.12, 0.96);
  jawPivot.add(jaw);

  // Chin spike beard
  for (const cx of [-0.28, 0, 0.28]) {
    const chinSpike = new THREE.Mesh(new THREE.ConeGeometry(0.09, cx === 0 ? 0.65 : 0.46, 5), hornMat);
    chinSpike.rotation.x = Math.PI * 0.85;
    chinSpike.position.set(cx, -0.34, 1.68);
    jawPivot.add(chinSpike);
  }

  // Lower jaw teeth
  for (const side of [-1, 1]) {
    for (let f = 0; f < 3; f++) {
      const lFang = new THREE.Mesh(new THREE.ConeGeometry(0.065, f === 2 ? 0.3 : 0.22, 6), hornMat);
      lFang.position.set(side * 0.44, 0.14, 0.85 + f * 0.42);
      jawPivot.add(lFang);
    }
  }

  // Inner throat glowing magma furnace core
  const mouthGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xffaa22,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  mouthGlow.position.set(0, -0.18, 1.48);
  headGroup.add(mouthGlow);

  // 5. Blazing Multi-Layer Fire Breath Cone shooting forward (+Z)
  const fireBreathGroup = new THREE.Group();
  fireBreathGroup.position.set(0, -0.22, 1.95);
  fireBreathGroup.visible = false;
  headGroup.add(fireBreathGroup);

  const outerFireGeo = new THREE.ConeGeometry(3.1, 23, 18, 1, true);
  outerFireGeo.rotateX(-Math.PI / 2);
  outerFireGeo.translate(0, 0, 11.5);
  const fireOuter = new THREE.Mesh(
    outerFireGeo,
    new THREE.MeshBasicMaterial({
      color: 0xff3b00,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  fireBreathGroup.add(fireOuter);

  const innerFireGeo = new THREE.ConeGeometry(1.42, 19.5, 14, 1, true);
  innerFireGeo.rotateX(-Math.PI / 2);
  innerFireGeo.translate(0, 0, 9.75);
  const fireInner = new THREE.Mesh(
    innerFireGeo,
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  fireBreathGroup.add(fireInner);

  // 6. Huge Articulated Bat-Like Dragon Wings with 4 spreading finger ribs & veined membranes!
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(2.4, 2.35);
  wingShape.lineTo(5.8, 3.0);
  wingShape.lineTo(7.5, 1.0);
  wingShape.lineTo(5.5, -0.25);
  wingShape.lineTo(4.4, -1.85);
  wingShape.lineTo(2.7, -0.72);
  wingShape.lineTo(1.3, -2.05);
  wingShape.lineTo(0, -0.85);
  wingShape.closePath();

  const wingMembraneGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.08,
    bevelEnabled: false,
  });
  wingMembraneGeo.rotateX(Math.PI * 0.42);

  const buildWingSide = (sign: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 1.48, 0.88, -0.1);

    const membrane = new THREE.Mesh(wingMembraneGeo, membraneMat);
    membrane.scale.x = sign;
    membrane.castShadow = true;
    pivot.add(membrane);

    // Double-jointed wing arm bone struts
    const upperArmGeo = new THREE.CylinderGeometry(0.18, 0.3, 3.6, 8);
    upperArmGeo.rotateZ(Math.PI / 2);
    const upperArm = new THREE.Mesh(upperArmGeo, boneMat);
    upperArm.position.set(sign * 1.72, 0.25, -0.95);
    upperArm.rotation.y = sign * 0.42;
    upperArm.rotation.z = sign * 0.16;
    pivot.add(upperArm);

    const outerArmGeo = new THREE.CylinderGeometry(0.11, 0.19, 4.7, 8);
    outerArmGeo.rotateZ(Math.PI / 2);
    const outerArm = new THREE.Mesh(outerArmGeo, boneMat);
    outerArm.position.set(sign * 5.05, 0.42, -1.4);
    outerArm.rotation.y = -sign * 0.25;
    pivot.add(outerArm);

    // Spreading wing finger ribs from wrist joint to scalloped tips
    const fingers: Array<{ x: number; z: number; len: number; ry: number }> = [
      { x: 4.9, z: -0.2, len: 3.8, ry: 0.42 },
      { x: 4.1, z: 0.25, len: 3.9, ry: 0.88 },
      { x: 3.1, z: 0.45, len: 3.4, ry: 1.28 },
    ];
    for (const fg of fingers) {
      const fGeo = new THREE.CylinderGeometry(0.05, 0.11, fg.len, 6);
      fGeo.rotateZ(Math.PI / 2);
      const rib = new THREE.Mesh(fGeo, boneMat);
      rib.position.set(sign * fg.x, 0.28, fg.z);
      rib.rotation.y = sign * fg.ry;
      pivot.add(rib);
    }

    // Wing-joint golden thumb claw
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.05, 6), hornMat);
    claw.position.set(sign * 3.15, 0.78, -1.85);
    claw.rotation.x = Math.PI * 0.36;
    pivot.add(claw);

    return pivot;
  };

  const leftWingPivot = buildWingSide(-1);
  const rightWingPivot = buildWingSide(1);
  root.add(leftWingPivot, rightWingPivot);

  // 7. 8-Segment Tapering Sinuous Tail with dorsal fin ridges & twin-bladed scythe tip!
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.15, -2.55);
  root.add(tailGroup);

  const tailSegments: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const segR = 0.82 - i * 0.082;
    const segGeo = new THREE.SphereGeometry(segR, 10, 8);
    segGeo.scale(1, 0.84, 1.38);
    const seg = new THREE.Mesh(segGeo, i % 2 === 0 ? scaleMat : darkArmorMat);
    seg.position.set(0, -i * 0.075, -i * 0.88);
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(segR * 0.28, segR * 1.15, 5), hornMat);
    ridge.position.set(0, segR * 0.85, 0);
    ridge.rotation.x = -0.3;
    seg.add(ridge);
    tailGroup.add(seg);
    tailSegments.push(seg);
  }

  // Twin-bladed obsidian-gold spade scythe tail tip
  const tailTipGroup = new THREE.Group();
  tailTipGroup.position.set(0, -0.58, -7.25);
  const centerBlade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 4), hornMat);
  centerBlade.rotation.x = -Math.PI / 2;
  tailTipGroup.add(centerBlade);
  for (const side of [-1, 1]) {
    const wingBlade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 4), darkArmorMat);
    wingBlade.rotation.x = -Math.PI / 2;
    wingBlade.rotation.z = side * 0.65;
    wingBlade.position.set(side * 0.42, 0, 0.35);
    tailTipGroup.add(wingBlade);
  }
  tailGroup.add(tailTipGroup);

  // Warm point light radiating from the dragon's fiery mouth
  const ringLight = new THREE.PointLight(0xff5a1f, 34, 34, 1.6);
  ringLight.position.set(0, 1.0, 4.5);
  root.add(ringLight);

  if (isGrand) {
    root.scale.setScalar(1.16);
  }

  return {
    root,
    headGroup,
    jawPivot,
    leftWingPivot,
    rightWingPivot,
    tailGroup,
    tailSegments,
    bodyMeshes,
    mouthGlow,
    fireBreathGroup,
    fireOuter,
    fireInner,
    ringLight,
    mouthWorldOffset: new THREE.Vector3(0, 1.0, 4.5),
  };
}

/**
 * Generates 6 distinct procedural volcanic lava/magma geometries
 * so falling fireballs & chunks vary dramatically in silhouette.
 */
export function createLavaGeometries(): THREE.BufferGeometry[] {
  // 1. Classic lumpy molten boulder
  const boulder = createRockGeometry(21, 0.72, 2);

  // 2. Jagged spiky lava shard / crystal bomb
  const shard = createRockGeometry(37, 0.7, 1);
  shard.scale(0.72, 0.78, 1.65);

  // 3. Flattened tumbling volcanic slag slab
  const slab = createRockGeometry(53, 0.74, 1);
  slab.scale(1.38, 0.48, 0.92);

  // 4. Teardrop comet meteor
  const comet = new THREE.ConeGeometry(0.62, 1.75, 9, 2);
  comet.rotateX(-Math.PI / 2);
  {
    const pos = comet.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const jitter = Math.sin(v.x * 7 + v.z * 5) * 0.08 + Math.cos(v.y * 8) * 0.06;
      v.x += jitter;
      v.y += jitter;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    comet.computeVertexNormals();
  }

  // 5. Sharp faceted magma octa-crystal
  const crystal = new THREE.OctahedronGeometry(0.72, 0);
  crystal.scale(0.92, 1.18, 1.15);

  // 6. Elongated twin-lobed molten rock
  const twin = createRockGeometry(79, 0.68, 2);
  twin.scale(1.22, 0.85, 0.78);

  return [boulder, shard, slab, comet, crystal, twin];
}

export function buildLavaHazardMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  radius: number,
  glowColor: number,
  textures: TextureBundle
): THREE.Group {
  const group = new THREE.Group();
  const core = new THREE.Mesh(geo, mat);
  core.scale.setScalar(radius / 0.72);
  core.castShadow = true;
  group.add(core);

  // Additive incandescent fire halo so every lava chunk blazes cleanly
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: glowColor,
      transparent: true,
      opacity: radius > 1.05 ? 0.78 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.scale.setScalar(radius * 3.15);
  group.add(halo);

  return group;
}

export function buildLaserBoltMesh(
  coreGeo: THREE.BufferGeometry,
  sheathGeo: THREE.BufferGeometry,
  coreMat: THREE.Material,
  sheathMat: THREE.Material,
  tipColor: number,
  textures: TextureBundle,
  isHeavy: boolean
): THREE.Group {
  const group = new THREE.Group();

  // Crisp white-hot inner plasma needle
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  // Colored translucent outer energy sheath
  const sheath = new THREE.Mesh(sheathGeo, sheathMat);
  group.add(sheath);

  // Leading soft glow flare at the tip
  const tip = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: tipColor,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  tip.position.set(0, 0, isHeavy ? -1.4 : -1.15);
  tip.scale.setScalar(isHeavy ? 1.5 : 1.0);
  group.add(tip);

  return group;
}

/**
 * Builds a true 3D diamond-faceted star geometry with raised front/back apex pyramids
 * so every face catches specular highlights crisply as the star spins in space.
 */
function createFacetedStarGeometry(
  spikes: number,
  outerR: number,
  innerR: number,
  halfDepth: number
): THREE.BufferGeometry {
  const ringCount = spikes * 2;
  const positions: number[] = [];

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };

  for (let i = 0; i < ringCount; i++) {
    const a1 = (i * Math.PI) / spikes + Math.PI / 2;
    const a2 = ((i + 1) * Math.PI) / spikes + Math.PI / 2;
    const r1 = i % 2 === 0 ? outerR : innerR;
    const r2 = (i + 1) % 2 === 0 ? outerR : innerR;

    const x1 = Math.cos(a1) * r1;
    const y1 = Math.sin(a1) * r1;
    const x2 = Math.cos(a2) * r2;
    const y2 = Math.sin(a2) * r2;

    // Front jewel facet triangle
    pushTri(0, 0, halfDepth, x1, y1, 0, x2, y2, 0);
    // Back jewel facet triangle (reversed winding)
    pushTri(0, 0, -halfDepth, x2, y2, 0, x1, y1, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildCollectibleStar(isSuper: boolean, textures: TextureBundle): THREE.Group {
  const group = new THREE.Group();

  // Primary sculpted 3D faceted crystal star
  const spikes = isSuper ? 8 : 5;
  const outerR = isSuper ? 1.12 : 0.94;
  const innerR = isSuper ? 0.4 : 0.36;
  const halfDepth = isSuper ? 0.36 : 0.32;

  const starGeo = createFacetedStarGeometry(spikes, outerR, innerR, halfDepth);
  const starMat = new THREE.MeshStandardMaterial({
    color: isSuper ? 0xfffbeb : 0xfcd34d,
    metalness: 0.92,
    roughness: 0.14,
    emissive: isSuper ? 0xfbbf24 : 0xd97706,
    emissiveIntensity: isSuper ? 1.15 : 0.72,
    flatShading: true,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  group.add(starMesh);

  // Inner bright crystal core highlight so the center gleams cleanly
  const coreGeo = new THREE.OctahedronGeometry(isSuper ? 0.3 : 0.23, 0);
  const coreMat = new THREE.MeshBasicMaterial({
    color: isSuper ? 0xffffff : 0xfef3c7,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  group.add(coreMesh);

  // Delicate metallic orbital halo ring framing the star silhouette
  const ringMat = new THREE.MeshStandardMaterial({
    color: isSuper ? 0xfef08a : 0xfde68a,
    metalness: 0.95,
    roughness: 0.12,
    emissive: isSuper ? 0xfef08a : 0xf59e0b,
    emissiveIntensity: isSuper ? 1.05 : 0.55,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(isSuper ? 1.24 : 1.02, 0.036, 8, 36), ringMat);
  ring1.rotation.x = Math.PI * 0.38;
  ring1.rotation.y = 0.22;
  group.add(ring1);

  if (isSuper) {
    // Super nova star carries a second counter-tilted gleaming halo ring + cross starburst
    const crossGeo = createFacetedStarGeometry(4, 0.86, 0.24, 0.44);
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      metalness: 0.9,
      roughness: 0.12,
      emissive: 0xfef08a,
      emissiveIntensity: 0.9,
      flatShading: true,
    });
    const crossStar = new THREE.Mesh(crossGeo, crossMat);
    crossStar.rotation.z = Math.PI / 8;
    group.add(crossStar);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.032, 8, 32), ringMat);
    ring2.rotation.x = -Math.PI * 0.32;
    ring2.rotation.y = Math.PI * 0.36;
    group.add(ring2);
  }

  // Crisp 4-point diffraction star-flare sprite instead of a muddy round blob
  const spriteMat = new THREE.SpriteMaterial({
    map: textures.starFlareSprite,
    color: isSuper ? 0xfff8dc : 0xfde68a,
    transparent: true,
    opacity: isSuper ? 0.92 : 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.setScalar(isSuper ? 3.85 : 2.95);
  group.add(sprite);

  return group;
}

export function buildPowerUpMesh(
  kind: 'shield' | 'heart' | 'magnet' | 'slow' | 'weapon',
  textures: TextureBundle
): THREE.Group {
  const group = new THREE.Group();

  let glowColor = 0x38bdf8;

  if (kind === 'shield') {
    glowColor = 0x38bdf8;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 1.4,
        metalness: 0.3,
        roughness: 0.1,
        clearcoat: 1,
      })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.07, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    group.add(gem, ring);
  } else if (kind === 'heart') {
    glowColor = 0xfb7185;
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.55);
    shape.bezierCurveTo(-0.85, -0.05, -0.78, 0.65, 0, 0.25);
    shape.bezierCurveTo(0.78, 0.65, 0.85, -0.05, 0, -0.55);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    geo.center();
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 1.15,
        metalness: 0.3,
        roughness: 0.22,
      })
    );
    group.add(mesh);
  } else if (kind === 'magnet') {
    glowColor = 0xfbbf24;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.16, 10, 20, Math.PI),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 1.1,
        metalness: 0.8,
        roughness: 0.25,
      })
    );
    arc.rotation.z = Math.PI;
    group.add(arc);
    const tipGeo = new THREE.BoxGeometry(0.32, 0.36, 0.32);
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.8,
      metalness: 0.9,
      roughness: 0.2,
    });
    const tL = new THREE.Mesh(tipGeo, tipMat);
    tL.position.set(-0.55, 0.18, 0);
    const tR = tL.clone();
    tR.position.x = 0.55;
    group.add(tL, tR);
  } else if (kind === 'slow') {
    glowColor = 0xa78bfa;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.1, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xc4b5fd,
        emissive: 0x7c3aed,
        emissiveIntensity: 1.4,
        metalness: 0.7,
        roughness: 0.2,
      })
    );
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshBasicMaterial({ color: 0xede9fe })
    );
    group.add(ring, core);
  } else {
    // Triple laser weapon core
    glowColor = 0x38bdf8;
    const barGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.35, 8);
    const barMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    for (const bx of [-0.36, 0, 0.36]) {
      const b = new THREE.Mesh(barGeo, barMat);
      b.position.x = bx;
      b.position.y = bx === 0 ? 0.12 : 0;
      group.add(b);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.06, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    group.add(ring);
  }

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: glowColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sprite.scale.setScalar(2.8);
  group.add(sprite);

  return group;
}

export function buildCollectibleCoin(textures: TextureBundle): THREE.Group {
  const group = new THREE.Group();

  // Beveled metallic emerald-cyan hexagonal credit coin
  const outerGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.22, 6);
  outerGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    metalness: 0.9,
    roughness: 0.16,
    emissive: 0x059669,
    emissiveIntensity: 0.95,
  });
  const coin = new THREE.Mesh(outerGeo, rimMat);
  group.add(coin);

  // Inner bright cyan-white crystal diamond emblem
  const innerGeo = new THREE.OctahedronGeometry(0.36, 0);
  innerGeo.scale(1.0, 1.0, 0.55);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xa7f3d0 });
  const gem = new THREE.Mesh(innerGeo, innerMat);
  group.add(gem);

  // Outer rotating ring highlight
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.055, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x6ee7b7 })
  );
  group.add(ring);

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0x10b981,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sprite.scale.setScalar(2.6);
  group.add(sprite);

  return group;
}
