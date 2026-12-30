import * as THREE from 'three';

export interface AsteroidTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface TextureBundle {
  asteroid: AsteroidTextureSet;
  bossRock: AsteroidTextureSet;
  metalHullBump: THREE.CanvasTexture;
  shipHullMap: THREE.CanvasTexture;
  dragonScaleMap: THREE.CanvasTexture;
  dragonWingMap: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  starFlareSprite: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  planetMap: THREE.CanvasTexture;
  planetRing: THREE.CanvasTexture;
  dispose: () => void;
}

// Simple deterministic pseudo-random generator for clean rock textures
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildVolcanicTextureSet(
  seed: number,
  maxAnisotropy: number,
  lavaIntensity: number
): AsteroidTextureSet {
  const size = 256;
  const rng = createRng(seed);

  const albedoCanvas = document.createElement('canvas');
  const emissiveCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = emissiveCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = emissiveCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base charred volcanic basalt
  aCtx.fillStyle = '#241e1d';
  aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  // Layered rocky noise blotches & craters
  for (let i = 0; i < 220; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 6 + rng() * 28;
    const shade = 24 + Math.floor(rng() * 44);
    const warm = Math.floor(rng() * 14);
    aCtx.fillStyle = `rgba(${shade + warm}, ${shade}, ${shade - 2}, 0.35)`;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    const bv = 60 + Math.floor(rng() * 140);
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.25)`;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Deep craters
  for (let i = 0; i < 18; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 8 + rng() * 18;
    const grad = bCtx.createRadialGradient(x, y, rad * 0.2, x, y, rad);
    grad.addColorStop(0, '#181818');
    grad.addColorStop(0.8, '#505050');
    grad.addColorStop(1, '#c8c8c8');
    bCtx.fillStyle = grad;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();

    aCtx.fillStyle = 'rgba(14, 10, 10, 0.45)';
    aCtx.beginPath();
    aCtx.arc(x, y, rad * 0.85, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Glowing molten magma veins
  const crackCount = lavaIntensity > 0.7 ? 16 : 10;
  for (let i = 0; i < crackCount; i++) {
    let x = rng() * size;
    let y = rng() * size;
    const segs = 7 + Math.floor(rng() * 8);
    const width = (1.6 + rng() * 3.8) * lavaIntensity;

    const pts: Array<[number, number]> = [[x, y]];
    let angle = rng() * Math.PI * 2;
    for (let s = 0; s < segs; s++) {
      angle += (rng() - 0.5) * 1.15;
      x += Math.cos(angle) * (12 + rng() * 18);
      y += Math.sin(angle) * (12 + rng() * 18);
      pts.push([x, y]);
    }

    const strokePath = (ctx: CanvasRenderingContext2D, color: string, w: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.stroke();
    };

    // Deep scorched crack in bump & roughness (lava is smoother & recessed)
    strokePath(bCtx, '#0c0c0c', width * 2.1);
    strokePath(rCtx, '#404040', width * 1.8);

    // Subtle orange rim on albedo
    strokePath(aCtx, 'rgba(180, 56, 12, 0.85)', width * 1.8);
    strokePath(aCtx, 'rgba(255, 168, 48, 0.95)', width * 0.8);

    // Bright incandescent glow in emissive map
    strokePath(eCtx, 'rgba(180, 32, 0, 0.65)', width * 3.2);
    strokePath(eCtx, 'rgba(255, 106, 0, 0.95)', width * 1.7);
    strokePath(eCtx, 'rgba(255, 232, 130, 1)', width * 0.72);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap, bumpMap, roughnessMap };
}

function buildMetalHullBump(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(777);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed metal grain
  for (let y = 0; y < size; y += 1) {
    const shade = 120 + Math.floor(rng() * 18);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  // Clean aerospace panel seams
  ctx.strokeStyle = '#3c3c3c';
  ctx.lineWidth = 2;
  for (let i = 64; i < size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildShipHullMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(512);

  // Neutral matte-light base so material color multiplies cleanly with crisp seam shading
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, size, size);

  // Alternating aerospace armor plate value shifts
  for (let y = 0; y < size; y += 64) {
    for (let x = 0; x < size; x += 64) {
      const tone = 198 + Math.floor(rng() * 44);
      ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
      ctx.fillRect(x, y, 64, 64);

      // Soft inner edge AO bevel shading around each panel
      const gTop = ctx.createLinearGradient(0, y, 0, y + 12);
      gTop.addColorStop(0, 'rgba(30,36,48,0.22)');
      gTop.addColorStop(1, 'rgba(30,36,48,0)');
      ctx.fillStyle = gTop;
      ctx.fillRect(x, y, 64, 12);

      const gBot = ctx.createLinearGradient(0, y + 52, 0, y + 64);
      gBot.addColorStop(0, 'rgba(30,36,48,0)');
      gBot.addColorStop(1, 'rgba(30,36,48,0.24)');
      ctx.fillStyle = gBot;
      ctx.fillRect(x, y + 52, 64, 12);
    }
  }

  // Fine brushed grain streaks
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(20,24,32,0.06)';
    ctx.fillRect(0, y, size, 1);
  }

  // Deep recessed panel seam lines
  ctx.strokeStyle = 'rgba(24, 30, 42, 0.72)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  // Corner rivets for aerospace craftsmanship
  ctx.fillStyle = 'rgba(30, 36, 48, 0.55)';
  for (let y = 0; y < size; y += 64) {
    for (let x = 0; x < size; x += 64) {
      for (const [ox, oy] of [
        [7, 7],
        [57, 7],
        [7, 57],
        [57, 57],
      ]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle dark maintenance stripe
  ctx.fillStyle = 'rgba(28, 34, 44, 0.16)';
  ctx.fillRect(0, 122, size, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildDragonScaleMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(666);

  ctx.fillStyle = '#240f0c';
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 8;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const cx = c * cw + (r % 2 === 0 ? 0 : cw * 0.5);
      const cy = r * ch;
      const g = ctx.createRadialGradient(cx, cy - ch * 0.15, 2, cx, cy, cw * 0.72);
      const red = 78 + Math.floor(rng() * 34);
      const grn = 20 + Math.floor(rng() * 14);
      const blu = 18 + Math.floor(rng() * 10);
      g.addColorStop(0, `rgb(${red + 26},${grn + 12},${blu + 6})`);
      g.addColorStop(0.7, `rgb(${red},${grn},${blu})`);
      g.addColorStop(1, '#140605');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, cw * 0.58, 0, Math.PI, false);
      ctx.lineTo(cx, cy - ch * 0.45);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 110, 40, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildDragonWingMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(991);

  // Dark smoky crimson leather base fading hotter toward the center
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#2a0908');
  base.addColorStop(0.5, '#59160e');
  base.addColorStop(1, '#330b09');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Soft leathery creases & mottled hide blotches
  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 10 + rng() * 26;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rng() > 0.45 ? 'rgba(135, 34, 14, 0.24)' : 'rgba(18, 4, 4, 0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle branching ember veins radiating across the wing membrane
  for (let i = 0; i < 14; i++) {
    let x = rng() * size * 0.25;
    let y = rng() * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 130, 40, 0.36)' : 'rgba(180, 48, 16, 0.42)';
    ctx.lineWidth = 1.2 + rng() * 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += 28 + rng() * 24;
      y += (rng() - 0.5) * 32;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildGlowSprite(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(255, 240, 200, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 130, 40, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStarFlareSprite(): THREE.CanvasTexture {
  const size = 128;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft compact core radial halo
  const halo = ctx.createRadialGradient(c, c, 1, c, c, c * 0.62);
  halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
  halo.addColorStop(0.14, 'rgba(255, 252, 240, 0.92)');
  halo.addColorStop(0.35, 'rgba(255, 244, 214, 0.28)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Delicate 4-point diffraction spikes (crisp telescope sparkle)
  const drawSpike = (angle: number, length: number, thickness: number, alpha: number) => {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-length, 0, length, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.32, `rgba(255,250,235,${(alpha * 0.35).toFixed(3)})`);
    g.addColorStop(0.5, `rgba(255,255,255,${alpha.toFixed(3)})`);
    g.addColorStop(0.68, `rgba(255,250,235,${(alpha * 0.35).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(0, -thickness, length, 0);
    ctx.quadraticCurveTo(0, thickness, -length, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSpike(0, c * 0.96, 3.4, 0.95);
  drawSpike(Math.PI / 2, c * 0.96, 3.4, 0.95);
  // Subtle secondary diagonal glints
  drawSpike(Math.PI / 4, c * 0.44, 1.8, 0.45);
  drawSpike(-Math.PI / 4, c * 0.44, 1.8, 0.45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSkyDomeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(404);

  // Authentic calm deep-space obsidian to midnight navy gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#010308');
  grad.addColorStop(0.35, '#030712');
  grad.addColorStop(0.55, '#071124');
  grad.addColorStop(0.75, '#040914');
  grad.addColorStop(1, '#010207');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Whisper-subtle desaturated Milky Way dust clouds
  for (let i = 0; i < 16; i++) {
    const x = rng() * w;
    const y = h * (0.22 + rng() * 0.45);
    const r = 80 + rng() * 140;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(110, 145, 200, 0.055)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Fine crisp distant pinpoint stars
  for (let i = 0; i < 820; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const s = 0.4 + rng() * 1.05;
    const alpha = 0.22 + rng() * 0.62;
    const pick = rng();
    ctx.fillStyle =
      pick < 0.35
        ? `rgba(196, 220, 255, ${alpha})`
        : pick < 0.48
          ? `rgba(226, 232, 240, ${alpha})`
          : `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildPlanetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(314);

  // Serene deep-space slate-indigo & muted ice-blue gas giant bands
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0.0, '#070b18');
  base.addColorStop(0.2, '#131d36');
  base.addColorStop(0.35, '#223559');
  base.addColorStop(0.48, '#3b5882');
  base.addColorStop(0.6, '#1f3052');
  base.addColorStop(0.76, '#15203a');
  base.addColorStop(0.9, '#0b1122');
  base.addColorStop(1.0, '#050812');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Subtle calm atmospheric bands
  for (let i = 0; i < 48; i++) {
    const y = rng() * h;
    const bandH = 2 + rng() * 9;
    const alpha = 0.05 + rng() * 0.1;
    ctx.fillStyle =
      rng() < 0.55
        ? `rgba(186, 212, 248, ${alpha})`
        : `rgba(10, 18, 36, ${alpha})`;
    ctx.fillRect(0, y, w, bandH);
  }

  // Soft pale storm oval
  const storm = ctx.createRadialGradient(w * 0.62, h * 0.44, 4, w * 0.62, h * 0.44, 28);
  storm.addColorStop(0, 'rgba(196, 220, 248, 0.25)');
  storm.addColorStop(0.55, 'rgba(72, 108, 158, 0.16)');
  storm.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = storm;
  ctx.save();
  ctx.translate(w * 0.62, h * 0.44);
  ctx.scale(1.8, 0.72);
  ctx.translate(-w * 0.62, -h * 0.44);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildPlanetRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(808);

  for (let x = 0; x < size; x++) {
    const t = x / size;
    const edgeFade = Math.sin(t * Math.PI);
    const cassiniGap = t > 0.58 && t < 0.66 ? 0.08 : 1.0;
    const bands = 0.5 + Math.sin(t * 52) * 0.25 + Math.cos(t * 19) * 0.18;
    const alpha = Math.max(0, Math.min(0.62, edgeFade * bands * cassiniGap * (0.58 + rng() * 0.18)));
    const r = Math.round(145 + 32 * Math.sin(t * 12));
    const g = Math.round(168 + 34 * Math.sin(t * 10 + 0.4));
    const b = Math.round(202 + 30 * Math.cos(t * 14));
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): TextureBundle {
  const asteroid = buildVolcanicTextureSet(101, maxAnisotropy, 0.92);
  const bossRock = buildVolcanicTextureSet(909, maxAnisotropy, 1.38);
  const metalHullBump = buildMetalHullBump(maxAnisotropy);
  const shipHullMap = buildShipHullMap(maxAnisotropy);
  const dragonScaleMap = buildDragonScaleMap(maxAnisotropy);
  const dragonWingMap = buildDragonWingMap(maxAnisotropy);
  const glowSprite = buildGlowSprite();
  const starFlareSprite = buildStarFlareSprite();
  const skyDome = buildSkyDomeTexture(maxAnisotropy);
  const planetMap = buildPlanetTexture(maxAnisotropy);
  const planetRing = buildPlanetRingTexture();

  return {
    asteroid,
    bossRock,
    metalHullBump,
    shipHullMap,
    dragonScaleMap,
    dragonWingMap,
    glowSprite,
    starFlareSprite,
    skyDome,
    planetMap,
    planetRing,
    dispose() {
      asteroid.map.dispose();
      asteroid.emissiveMap.dispose();
      asteroid.bumpMap.dispose();
      asteroid.roughnessMap.dispose();
      bossRock.map.dispose();
      bossRock.emissiveMap.dispose();
      bossRock.bumpMap.dispose();
      bossRock.roughnessMap.dispose();
      metalHullBump.dispose();
      shipHullMap.dispose();
      dragonScaleMap.dispose();
      dragonWingMap.dispose();
      glowSprite.dispose();
      starFlareSprite.dispose();
      skyDome.dispose();
      planetMap.dispose();
      planetRing.dispose();
    },
  };
}
