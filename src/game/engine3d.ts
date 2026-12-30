import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  BossAssembly,
  buildBossModel,
  buildCollectibleCoin,
  buildCollectibleStar,
  buildLaserBoltMesh,
  buildLavaHazardMesh,
  buildPowerUpMesh,
  buildShipModel,
  createLavaGeometries,
  createRockGeometry,
  ShipAssembly,
} from './models';
import { SoundEngine } from './sound';
import { createProceduralTextures, TextureBundle } from './textures';
import {
  BannerNotice,
  CameraMode,
  DIFFICULTIES,
  Difficulty,
  GamePhase,
  HudSnapshot,
  MissionKind,
  ShipConfig,
  ShipId,
  SHIPS,
  WaveMission,
} from './types';
import spaceBackdropUrl from '@/src/assets/images/deep_space_backdrop_1798576349035.jpg';

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

const LANE_HALF_WIDTH = 9.2;
const SPAWN_Z = -60;
const CULL_Z = 10;
const PLAYER_Z = 0;
const COMBO_DURATION = 3.2;
const MAGNET_DURATION = 7.0;
const SLOW_DURATION = 5.5;
const TRIPLE_LASER_DURATION = 10.0;
const INVULN_DURATION = 1.45;
const WAVE_DURATION = 24.0;
const GOAL_WAVE = 5;

function createWaveMission(wave: number): WaveMission {
  const cycle = ((wave - 1) % 5) + 1;
  if (cycle === 1) {
    return {
      kind: 'stars',
      label: 'اجمع 8 نجوم',
      target: 8,
      progress: 0,
      completed: false,
      rewardCoins: 35,
    };
  }
  if (cycle === 2) {
    return {
      kind: 'asteroids',
      label: 'حطّم 8 نيازك',
      target: 8,
      progress: 0,
      completed: false,
      rewardCoins: 45,
    };
  }
  if (cycle === 3) {
    return {
      kind: 'coins',
      label: 'اجمع 7 عملات',
      target: 7,
      progress: 0,
      completed: false,
      rewardCoins: 55,
    };
  }
  if (cycle === 4) {
    return {
      kind: 'asteroids',
      label: 'حطّم 12 نيزكًا',
      target: 12,
      progress: 0,
      completed: false,
      rewardCoins: 65,
    };
  }
  return {
    kind: 'stars',
    label: wave === GOAL_WAVE ? 'اجمع 12 نجمة للزعيم الأعظم' : `اجمع ${10 + wave} نجمة`,
    target: wave === GOAL_WAVE ? 12 : 10 + wave,
    progress: 0,
    completed: false,
    rewardCoins: 80,
  };
}

type EntityKind =
  | 'asteroid_small'
  | 'asteroid_med'
  | 'asteroid_heavy'
  | 'boss_shot'
  | 'star'
  | 'super_star'
  | 'coin'
  | 'shield'
  | 'heart'
  | 'magnet'
  | 'slow'
  | 'weapon';

interface WorldEntity {
  kind: EntityKind;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  hp: number;
  maxHp: number;
  rx: number;
  ry: number;
  rz: number;
  hitFlash: number;
  nearMissAwarded: boolean;
}

interface LaserBolt {
  mesh: THREE.Object3D;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface FlashLight {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  baseIntensity: number;
}

interface SparkParticle {
  sprite: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

const BOSS_NAMES = [
  'تنين الجحيم الأول',
  'تنين الصهارة المجنّح',
  'حارس الحزام الناري',
  'سيد النيران الكوني',
];

function detectSoftwareGl(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

export class StarHunter3DEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  public sound: SoundEngine;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private textures!: TextureBundle;
  private resizeObserver: ResizeObserver | null = null;

  private frameId = 0;
  private isTimeoutId = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private destroyed = false;
  private webglError = false;
  private reducedMotion = false;

  // Game state
  private phase: GamePhase = 'TITLE_MENU';
  private difficulty: Difficulty;
  private selectedShip: ShipId;
  private cameraMode: CameraMode;
  private autoFire: boolean;
  private score = 0;
  private best = 0;
  private isNewBest = false;
  private lives = 3;
  private maxLives = 3;
  private wave = 1;
  private waveTimer = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private starsCaught = 0;
  private nearMissCount = 0;
  private asteroidsDestroyed = 0;
  private bossesDefeated = 0;
  private totalStars = 0;
  private coins = 0;
  private runCoins = 0;
  private unlockedShips: ShipId[] = ['explorer'];
  private campaignCleared = false;
  private endlessActive = false;
  private mission: WaveMission = createWaveMission(1);

  // Dragon Boss state
  private boss: BossAssembly | null = null;
  private bossActive = false;
  private bossHp = 0;
  private bossMaxHp = 100;
  private bossX = 0;
  private bossZ = -26;
  private bossTargetZ = -23;
  private bossDir = 1;
  private bossAttackTimer = 1.6;
  private bossAttackPattern = 0;
  private bossBreathPhase: 'idle' | 'charge' | 'firing' = 'idle';
  private bossBreathTimer = 0;
  private bossBreathTick = 0;
  private bossBreathAngle = 0;
  private bossBreathSweepDir = 1;
  private bossHitFlash = 0;
  private bossDeathTimer = 0;
  private bossName = BOSS_NAMES[0];

  // Player state
  private ship!: ShipAssembly;
  private playerX = 0;
  private playerTargetX: number | null = null;
  private playerVx = 0;
  private playerRoll = 0;
  private invulnTimer = 0;
  private hasShield = false;
  private magnetTimer = 0;
  private slowTimer = 0;
  private tripleLaserTimer = 0;
  private fireCooldown = 0;
  private manualFiring = false;
  private muzzleLight!: THREE.PointLight;
  private muzzleFlashLife = 0;

  // Effects
  private hitStopTimer = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private slowMoOverlayTimer = 0;
  private banner: BannerNotice | null = null;
  private bannerTimer = 0;
  private nextBannerId = 1;

  // Spawners
  private spawnTimer = 0;
  private powerUpCooldown = 9;
  private lastAsteroidX: number | null = null;

  // Shared geometries & materials
  private rockGeos: THREE.BufferGeometry[] = [];
  private debrisGeo!: THREE.BufferGeometry;
  private laserCoreGeo!: THREE.BufferGeometry;
  private laserSheathGeo!: THREE.BufferGeometry;
  private laserCoreMat!: THREE.MeshBasicMaterial;
  private laserSheathCyan!: THREE.MeshBasicMaterial;
  private laserSheathGold!: THREE.MeshBasicMaterial;
  private laserSheathHeavy!: THREE.MeshBasicMaterial;
  private laserSheathEmerald!: THREE.MeshBasicMaterial;
  private laserSheathViolet!: THREE.MeshBasicMaterial;
  private asteroidMatSmall!: THREE.MeshStandardMaterial;
  private asteroidMatHeavy!: THREE.MeshStandardMaterial;
  private lavaGeos: THREE.BufferGeometry[] = [];
  private lavaMats: THREE.MeshStandardMaterial[] = [];
  private readonly lavaGlowColors = [0xff8c24, 0xff4500, 0xfbbf24];
  private shockwaveGeo!: THREE.BufferGeometry;

  // Ambient instanced scenery & deep-space backdrop
  private bgPhotoTex: THREE.Texture | null = null;
  private bgBaseOffsetX = 0;
  private bgBaseOffsetY = 0;
  private bgMaxShiftX = 0;
  private planetGroup: THREE.Group | null = null;
  private planetMesh: THREE.Mesh | null = null;
  private moonMesh: THREE.Mesh | null = null;
  private starfield: THREE.Points | null = null;
  private starPhases: Float32Array | null = null;
  private starBaseColors: Float32Array | null = null;
  private accentStarfield: THREE.Points | null = null;
  private accentStarPhases: Float32Array | null = null;
  private accentStarBaseColors: Float32Array | null = null;
  private sideBelt!: THREE.InstancedMesh;
  private sideBeltData: Array<{
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    sx: number;
    sy: number;
    sz: number;
    spd: number;
  }> = [];
  private embers!: THREE.InstancedMesh;
  private emberData: Array<{ x: number; y: number; z: number; spd: number; s: number; drift: number }> = [];
  private ambientFog!: THREE.FogExp2;

  // Active object pools
  private entities: WorldEntity[] = [];
  private lasers: LaserBolt[] = [];
  private debris: DebrisChunk[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private flashes: FlashLight[] = [];
  private sparks: SparkParticle[] = [];

  // Input
  private keys = new Set<string>();
  private activePointerId: number | null = null;
  private pointerStartX = 0;
  private shipStartX = 0;

  // Camera tracking state (smoothly damped)
  private camPosCurrent = new THREE.Vector3(0, 7.2, 13.8);
  private camLookCurrent = new THREE.Vector3(0, 0.5, -12);

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    options: {
      best: number;
      difficulty: Difficulty;
      ship: ShipId;
      unlockedShips: ShipId[];
      coins: number;
      campaignCleared: boolean;
      totalStars: number;
      cameraMode: CameraMode;
      autoFire: boolean;
      sound: SoundEngine;
    }
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.best = options.best;
    this.difficulty = options.difficulty;
    this.unlockedShips = options.unlockedShips.length ? [...options.unlockedShips] : ['explorer'];
    this.selectedShip = this.unlockedShips.includes(options.ship) ? options.ship : 'explorer';
    this.coins = options.coins;
    this.campaignCleared = options.campaignCleared;
    this.totalStars = options.totalStars;
    this.cameraMode = options.cameraMode;
    this.autoFire = options.autoFire;
    this.sound = options.sound;
    const shipCfg = this.getActiveShipConfig();
    this.maxLives = DIFFICULTIES[options.difficulty].startingLives + (shipCfg.bonusLives ?? 0);
    this.lives = this.maxLives;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.isSoftwareGl = detectSoftwareGl();

    try {
      this.initThree();
      this.initSharedAssets();
      this.initScenery();
      this.spawnShip(this.selectedShip);
      this.bindEvents();
      this.emitHud(true);

      this.lastTime = performance.now();
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
      this.scheduleNextFrame();
    } catch {
      this.webglError = true;
      this.emitHud(true);
    }
  }

  private initThree(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.scene = new THREE.Scene();
    this.ambientFog = new THREE.FogExp2(0x030612, 0.011);
    this.scene.fog = this.ambientFog;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    // Procedural cosmic sky dome acts as instant fallback while the photorealistic nebula loads
    this.scene.background = this.textures.skyDome;

    const loader = new THREE.TextureLoader();
    loader.load(spaceBackdropUrl, (tex) => {
      if (this.destroyed) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = maxAniso;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      this.bgPhotoTex = tex;
      this.updateBackgroundCover();
      this.scene.background = tex;
    });

    // Mandatory studio environment map for crisp metallic ship & star reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.5, 160);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);

    // Crisp directional lighting rig so ship shadows & panel seams stand out clearly
    const keyLight = new THREE.DirectionalLight(0xffe0b2, 2.35);
    keyLight.position.set(16, 26, 12);
    keyLight.castShadow = !this.isSoftwareGl;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 90;
      const d = 20;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.03;
    }
    this.scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x7aa5e8, 0x0e131e, 0.72);
    this.scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
    rimLight.position.set(-14, 10, -28);
    this.scene.add(rimLight);

    // Dedicated muzzle flash light attached near ship
    this.muzzleLight = new THREE.PointLight(0x38bdf8, 0, 14, 2);
    this.scene.add(this.muzzleLight);

    // Pre-allocate small pool of dynamic explosion point lights
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xff7722, 0, 26, 1.6);
      this.scene.add(l);
      this.flashes.push({ light: l, life: 0, maxLife: 0.35, baseIntensity: 32 });
    }

    // Selective GPU Bloom (higher threshold so matte ships never wash out!)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, width / 2), Math.max(1, height / 2)),
        0.42,
        0.4,
        0.92
      );
      this.composer.addPass(this.bloomPass);
    }
  }

  private initSharedAssets(): void {
    this.rockGeos = [
      createRockGeometry(1, 1.0, 2),
      createRockGeometry(2, 1.0, 2),
      createRockGeometry(3, 1.0, 2),
      createRockGeometry(4, 1.0, 1),
    ];
    this.debrisGeo = createRockGeometry(7, 0.34, 0);

    // Multi-layer plasma laser bolts: crisp white-hot inner needle + translucent glowing outer sheath
    this.laserCoreGeo = new THREE.CylinderGeometry(0.055, 0.065, 2.3, 8);
    this.laserCoreGeo.rotateX(Math.PI / 2);
    this.laserSheathGeo = new THREE.CylinderGeometry(0.16, 0.2, 2.7, 8);
    this.laserSheathGeo.rotateX(Math.PI / 2);

    this.laserCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const makeSheath = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    this.laserSheathCyan = makeSheath(0x38bdf8, 0.58);
    this.laserSheathGold = makeSheath(0xfbbf24, 0.62);
    this.laserSheathHeavy = makeSheath(0xf97316, 0.66);
    this.laserSheathEmerald = makeSheath(0x10b981, 0.6);
    this.laserSheathViolet = makeSheath(0xc084fc, 0.62);

    this.asteroidMatSmall = new THREE.MeshStandardMaterial({
      map: this.textures.asteroid.map,
      emissiveMap: this.textures.asteroid.emissiveMap,
      emissive: new THREE.Color(0xff5200),
      emissiveIntensity: 1.15,
      bumpMap: this.textures.asteroid.bumpMap,
      bumpScale: 0.18,
      roughnessMap: this.textures.asteroid.roughnessMap,
      roughness: 0.9,
      metalness: 0.1,
    });

    this.asteroidMatHeavy = new THREE.MeshStandardMaterial({
      map: this.textures.bossRock.map,
      emissiveMap: this.textures.bossRock.emissiveMap,
      emissive: new THREE.Color(0xff3c00),
      emissiveIntensity: 1.55,
      bumpMap: this.textures.bossRock.bumpMap,
      bumpScale: 0.24,
      roughnessMap: this.textures.bossRock.roughnessMap,
      roughness: 0.86,
      metalness: 0.16,
    });

    // 6 distinct volcanic lava/magma shapes & 3 incandescent crust palettes
    this.lavaGeos = createLavaGeometries();
    this.lavaMats = [
      // Bright yellow-orange molten crust
      new THREE.MeshStandardMaterial({
        map: this.textures.bossRock.map,
        emissiveMap: this.textures.bossRock.emissiveMap,
        color: 0xffa042,
        emissive: new THREE.Color(0xff6b00),
        emissiveIntensity: 1.85,
        bumpMap: this.textures.bossRock.bumpMap,
        bumpScale: 0.26,
        roughness: 0.48,
        metalness: 0.12,
      }),
      // Deep crimson-red volcanic slag
      new THREE.MeshStandardMaterial({
        map: this.textures.asteroid.map,
        emissiveMap: this.textures.asteroid.emissiveMap,
        color: 0x7a1c10,
        emissive: new THREE.Color(0xe63200),
        emissiveIntensity: 1.65,
        bumpMap: this.textures.asteroid.bumpMap,
        bumpScale: 0.28,
        roughness: 0.62,
        metalness: 0.18,
      }),
      // Superheated amber-gold ember rock
      new THREE.MeshStandardMaterial({
        map: this.textures.bossRock.map,
        emissiveMap: this.textures.bossRock.emissiveMap,
        color: 0xffc864,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 2.05,
        bumpMap: this.textures.bossRock.bumpMap,
        bumpScale: 0.2,
        roughness: 0.36,
        metalness: 0.1,
      }),
    ];

    this.shockwaveGeo = new THREE.RingGeometry(0.65, 1.0, 28);
    this.shockwaveGeo.rotateX(-Math.PI / 2);
  }

  private initScenery(): void {
    // 1. Calm flanking distant asteroid belt (spacious corridor so deep space breathes)
    const beltCount = 34;
    this.sideBelt = new THREE.InstancedMesh(this.rockGeos[3], this.asteroidMatSmall, beltCount);
    this.sideBelt.frustumCulled = false;
    const rockTint = new THREE.Color();

    for (let i = 0; i < beltCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const dist = 16.5 + Math.random() * 19;
      const baseScale = 0.75 + Math.random() * 2.1;
      const item = {
        x: side * dist,
        y: (Math.random() - 0.5) * 16,
        z: -80 + Math.random() * 98,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        sx: baseScale * (0.76 + Math.random() * 0.48),
        sy: baseScale * (0.72 + Math.random() * 0.46),
        sz: baseScale * (0.76 + Math.random() * 0.52),
        spd: 12 + Math.random() * 10,
      };
      this.sideBeltData.push(item);

      const shade = 0.42 + Math.random() * 0.3;
      rockTint.setRGB(shade * 0.78, shade * 0.84, shade * 0.96);
      this.sideBelt.setColorAt(i, rockTint);
    }
    this.sideBelt.instanceColor!.needsUpdate = true;
    this.scene.add(this.sideBelt);

    // 2. Subtle cosmic dust streaks for clean sense of motion without visual noise
    const emberCount = 72;
    const emberGeo = new THREE.BoxGeometry(0.05, 0.05, 0.48);
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.embers = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
    this.embers.frustumCulled = false;
    const eColor = new THREE.Color();

    for (let i = 0; i < emberCount; i++) {
      this.emberData.push({
        x: (Math.random() - 0.5) * 44,
        y: (Math.random() - 0.5) * 20,
        z: -78 + Math.random() * 96,
        spd: 22 + Math.random() * 28,
        s: 0.65 + Math.random() * 1.1,
        drift: (Math.random() - 0.5) * 1.2,
      });
      const r = Math.random();
      if (r < 0.55) eColor.setHex(0xe2e8f0);
      else if (r < 0.88) eColor.setHex(0x93c5fd);
      else eColor.setHex(0xfef3c7);
      this.embers.setColorAt(i, eColor);
    }
    this.embers.instanceColor!.needsUpdate = true;
    this.scene.add(this.embers);

    // 3. Quiet distant slate-blue ringed planet & pale moon in the upper-left sky
    this.planetGroup = new THREE.Group();
    this.planetGroup.position.set(-28, 13.5, -88);
    this.planetGroup.scale.setScalar(0.76);

    const planetGeo = new THREE.SphereGeometry(9.5, 40, 30);
    const planetMat = new THREE.MeshStandardMaterial({
      map: this.textures.planetMap,
      emissiveMap: this.textures.planetMap,
      emissive: new THREE.Color(0x0c1930),
      emissiveIntensity: 0.25,
      roughness: 0.9,
      metalness: 0.04,
      fog: false,
    });
    this.planetMesh = new THREE.Mesh(planetGeo, planetMat);
    this.planetMesh.rotation.z = 0.22;
    this.planetGroup.add(this.planetMesh);

    const haloMat = new THREE.SpriteMaterial({
      map: this.textures.glowSprite,
      color: 0x6ea8e0,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(25, 25, 1);
    halo.position.set(1.0, 0.7, -1.5);
    this.planetGroup.add(halo);

    // Delicate translucent ice-silver dust rings with Cassini gap
    const innerR = 12.2;
    const outerR = 20.6;
    const ringGeo = new THREE.RingGeometry(innerR, outerR, 72);
    const posAttr = ringGeo.attributes.position as THREE.BufferAttribute;
    const uvAttr = ringGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const rx = posAttr.getX(i);
      const ry = posAttr.getY(i);
      const radius = Math.hypot(rx, ry);
      const u = THREE.MathUtils.clamp((radius - innerR) / (outerR - innerR), 0, 1);
      uvAttr.setXY(i, u, 0.5);
    }
    uvAttr.needsUpdate = true;

    const ringMat = new THREE.MeshBasicMaterial({
      map: this.textures.planetRing,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      fog: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI * 0.42;
    ringMesh.rotation.y = 0.28;
    this.planetGroup.add(ringMesh);

    // Small muted silver-grey moon
    const moonGeo = new THREE.SphereGeometry(1.4, 22, 18);
    const moonMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.94,
      metalness: 0.04,
      emissive: new THREE.Color(0x0f172a),
      emissiveIntensity: 0.22,
      fog: false,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.position.set(16.5, 6.2, -5.0);
    this.planetGroup.add(this.moonMesh);

    this.scene.add(this.planetGroup);

    // 4. Delicate crisp pinpoint 3D starfield (calm cool-white & ice-blue)
    const starCount = 210;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    this.starBaseColors = new Float32Array(starCount * 3);
    this.starPhases = new Float32Array(starCount);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 165;
      positions[i * 3 + 1] = (Math.random() - 0.4) * 82;
      positions[i * 3 + 2] = -112 + Math.random() * 88;
      this.starPhases[i] = Math.random() * Math.PI * 2;

      const pick = Math.random();
      if (pick < 0.36) tmpColor.setHex(0xc7ddff);
      else if (pick < 0.5) tmpColor.setHex(0xe2e8f0);
      else tmpColor.setHex(0xffffff);

      const brightness = 0.42 + Math.random() * 0.45;
      this.starBaseColors[i * 3] = tmpColor.r * brightness;
      this.starBaseColors[i * 3 + 1] = tmpColor.g * brightness;
      this.starBaseColors[i * 3 + 2] = tmpColor.b * brightness;
      colors[i * 3] = this.starBaseColors[i * 3];
      colors[i * 3 + 1] = this.starBaseColors[i * 3 + 1];
      colors[i * 3 + 2] = this.starBaseColors[i * 3 + 2];
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.56,
      map: this.textures.glowSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      sizeAttenuation: true,
    });
    this.starfield = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starfield);

    // 5. Quiet sparse layer of crisp 4-point diffraction telescope twinkle stars
    const accentCount = 28;
    const accPos = new Float32Array(accentCount * 3);
    const accColors = new Float32Array(accentCount * 3);
    this.accentStarBaseColors = new Float32Array(accentCount * 3);
    this.accentStarPhases = new Float32Array(accentCount);

    for (let i = 0; i < accentCount; i++) {
      accPos[i * 3] = (Math.random() - 0.5) * 155;
      accPos[i * 3 + 1] = (Math.random() - 0.35) * 74;
      accPos[i * 3 + 2] = -108 + Math.random() * 68;
      this.accentStarPhases[i] = Math.random() * Math.PI * 2;

      const pick = Math.random();
      if (pick < 0.42) tmpColor.setHex(0xdbeafe); // crisp ice-white
      else if (pick < 0.72) tmpColor.setHex(0xffffff); // pure starlight
      else tmpColor.setHex(0xfef3c7); // rare warm champagne glint

      const b = 0.62 + Math.random() * 0.35;
      this.accentStarBaseColors[i * 3] = tmpColor.r * b;
      this.accentStarBaseColors[i * 3 + 1] = tmpColor.g * b;
      this.accentStarBaseColors[i * 3 + 2] = tmpColor.b * b;
      accColors[i * 3] = this.accentStarBaseColors[i * 3];
      accColors[i * 3 + 1] = this.accentStarBaseColors[i * 3 + 1];
      accColors[i * 3 + 2] = this.accentStarBaseColors[i * 3 + 2];
    }

    const accentGeo = new THREE.BufferGeometry();
    accentGeo.setAttribute('position', new THREE.BufferAttribute(accPos, 3));
    accentGeo.setAttribute('color', new THREE.BufferAttribute(accColors, 3));
    const accentMat = new THREE.PointsMaterial({
      size: 2.35,
      map: this.textures.starFlareSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      sizeAttenuation: true,
    });
    this.accentStarfield = new THREE.Points(accentGeo, accentMat);
    this.scene.add(this.accentStarfield);
  }

  private updateBackgroundCover(): void {
    if (!this.bgPhotoTex || !this.bgPhotoTex.image) return;
    const img = this.bgPhotoTex.image as HTMLImageElement;
    if (!img.width || !img.height) return;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const cAspect = width / height;
    const iAspect = img.width / img.height;
    const parallaxZoom = 0.9; // Leaves safe margin for gentle player parallax without edge clipping

    let repeatX = parallaxZoom;
    let repeatY = parallaxZoom;
    if (cAspect > iAspect) {
      repeatY = (iAspect / cAspect) * parallaxZoom;
    } else {
      repeatX = (cAspect / iAspect) * parallaxZoom;
    }

    this.bgPhotoTex.repeat.set(repeatX, repeatY);
    this.bgBaseOffsetX = (1 - repeatX) * 0.5;
    this.bgBaseOffsetY = (1 - repeatY) * 0.5;
    this.bgMaxShiftX = Math.max(0, (1 - repeatX) * 0.45);
    this.bgPhotoTex.offset.set(this.bgBaseOffsetX, this.bgBaseOffsetY);
    this.bgPhotoTex.updateMatrix();
  }

  private spawnShip(shipId: ShipId): void {
    if (this.ship) {
      this.scene.remove(this.ship.root);
    }
    this.ship = buildShipModel(shipId, this.textures);
    this.ship.root.position.set(this.playerX, 0, PLAYER_Z);
    this.scene.add(this.ship.root);
  }

  private getActiveShipConfig(): ShipConfig {
    return SHIPS.find((s) => s.id === this.selectedShip) || SHIPS[0];
  }

  private awardCoins(baseAmount: number): number {
    const mult = this.getActiveShipConfig().coinMult ?? 1;
    const total = Math.max(1, Math.round(baseAmount * mult));
    this.coins += total;
    this.runCoins += total;
    return total;
  }

  private advanceMission(kind: MissionKind, amount = 1): void {
    if (this.phase !== 'PLAYING' || this.bossActive || this.bossDeathTimer > 0) return;
    if (this.mission.completed || this.mission.kind !== kind) return;

    this.mission.progress = Math.min(this.mission.target, this.mission.progress + amount);
    if (this.mission.progress >= this.mission.target) {
      this.mission.completed = true;
      const earned = this.awardCoins(this.mission.rewardCoins);
      this.sound.playMissionComplete();
      this.showBanner(`أنجزت المهمة! +${earned} عملة`, 'gold', 2.0);
      // Completing the mission early immediately summons the dragon boss!
      this.waveTimer = WAVE_DURATION;
      this.spawnBoss();
    }
  }

  private spawnCoin(x: number, z: number, vz = 14.5): void {
    const coinMesh = buildCollectibleCoin(this.textures);
    const cx = THREE.MathUtils.clamp(x, -LANE_HALF_WIDTH + 0.8, LANE_HALF_WIDTH - 0.8);
    coinMesh.position.set(cx, 0, z);
    this.scene.add(coinMesh);
    this.entities.push({
      kind: 'coin',
      mesh: coinMesh,
      x: cx,
      y: 0,
      z,
      vx: 0,
      vy: 0,
      vz,
      radius: 1.05,
      hp: 1,
      maxHp: 1,
      rx: 0,
      ry: 3.1,
      rz: 0,
      hitFlash: 0,
      nearMissAwarded: false,
    });
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    if (this.phase === 'TITLE_MENU') {
      const shipCfg = this.getActiveShipConfig();
      this.maxLives = DIFFICULTIES[diff].startingLives + (shipCfg.bonusLives ?? 0);
      this.lives = this.maxLives;
    }
    this.emitHud(true);
  }

  public setShip(shipId: ShipId): void {
    if (!this.unlockedShips.includes(shipId)) return;
    if (this.selectedShip === shipId) return;
    this.selectedShip = shipId;
    const shipCfg = this.getActiveShipConfig();
    if (this.phase === 'TITLE_MENU') {
      this.maxLives = DIFFICULTIES[this.difficulty].startingLives + (shipCfg.bonusLives ?? 0);
      this.lives = this.maxLives;
    }
    this.spawnShip(shipId);
    this.emitHud(true);
  }

  public purchaseShip(shipId: ShipId): boolean {
    if (this.unlockedShips.includes(shipId)) {
      this.setShip(shipId);
      return true;
    }
    const cfg = SHIPS.find((s) => s.id === shipId);
    if (!cfg || this.coins < cfg.price) return false;

    this.coins -= cfg.price;
    this.unlockedShips = [...this.unlockedShips, shipId];
    this.selectedShip = shipId;
    const shipCfg = this.getActiveShipConfig();
    if (this.phase === 'TITLE_MENU') {
      this.maxLives = DIFFICULTIES[this.difficulty].startingLives + (shipCfg.bonusLives ?? 0);
      this.lives = this.maxLives;
    }
    this.spawnShip(shipId);
    this.sound.unlock();
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public continueEndless(): void {
    if (this.phase !== 'VICTORY') return;
    this.sound.unlock();
    this.sound.playWaveUp();
    this.sound.setMusicMood('playing');
    this.endlessActive = true;
    this.phase = 'PLAYING';
    this.wave += 1;
    this.waveTimer = 0;
    this.mission = createWaveMission(this.wave);
    this.bossDeathTimer = 0;
    this.lastTime = performance.now();
    this.showBanner(`التحدي اللانهائي — الموجة ${this.wave}`, 'gold', 2.2);
    this.emitHud(true);
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'chase' ? 'tactical' : 'chase';
    this.sound.playCameraSwitch();
    this.emitHud(true);
  }

  public setAutoFire(enabled: boolean): void {
    this.autoFire = enabled;
    this.emitHud(true);
  }

  public setManualFiring(active: boolean): void {
    this.manualFiring = active;
    if (active) this.sound.unlock();
  }

  private showBanner(text: string, tone: 'gold' | 'danger' | 'info', duration = 2.0): void {
    this.banner = { id: this.nextBannerId++, text, tone };
    this.bannerTimer = duration;
    this.emitHud(true);
  }

  public startGame(): void {
    if (this.webglError) return;
    this.sound.unlock();
    this.sound.playStart();
    this.sound.setMusicMood('playing');

    const cfg = DIFFICULTIES[this.difficulty];
    const shipCfg = this.getActiveShipConfig();
    this.clearDynamicEntities();

    this.phase = 'PLAYING';
    this.score = 0;
    this.isNewBest = false;
    this.maxLives = cfg.startingLives + (shipCfg.bonusLives ?? 0);
    this.lives = this.maxLives;
    this.wave = 1;
    this.waveTimer = 0;
    this.endlessActive = false;
    this.runCoins = 0;
    this.mission = createWaveMission(1);
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.starsCaught = 0;
    this.nearMissCount = 0;
    this.asteroidsDestroyed = 0;
    this.bossesDefeated = 0;

    this.bossActive = false;
    this.bossHp = 0;
    this.bossDeathTimer = 0;

    this.playerX = 0;
    this.playerTargetX = null;
    this.playerVx = 0;
    this.playerRoll = 0;
    this.invulnTimer = 0;
    this.hasShield = Boolean(shipCfg.startsWithShield);
    this.magnetTimer = 0;
    this.slowTimer = 0;
    this.tripleLaserTimer = shipCfg.startsWithTripleLaser ? TRIPLE_LASER_DURATION + 2 : 0;
    this.fireCooldown = 0.1;
    this.hitStopTimer = 0;
    this.shakeTime = 0;
    this.slowMoOverlayTimer = 0;

    this.ship.root.visible = true;
    this.ship.root.position.set(0, 0, PLAYER_Z);
    this.ship.root.rotation.set(0, 0, 0);

    this.spawnTimer = 0.35;
    this.powerUpCooldown = 8.5 + Math.random() * 4;
    this.lastAsteroidX = null;

    this.showBanner(`الموجة 1 · ${this.mission.label}`, 'gold', 2.1);
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.sound.setMusicMood('paused');
      this.keys.clear();
      this.activePointerId = null;
      this.manualFiring = false;
      this.playerTargetX = null;
      this.emitHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.sound.setMusicMood(this.bossActive ? 'boss' : 'playing');
      this.lastTime = performance.now();
      this.emitHud(true);
    }
  }

  public returnToMenu(): void {
    this.clearDynamicEntities();
    this.phase = 'TITLE_MENU';
    this.sound.setMusicMood('menu');
    this.bossActive = false;
    this.playerX = 0;
    this.playerTargetX = null;
    this.playerRoll = 0;
    this.hasShield = false;
    this.magnetTimer = 0;
    this.slowTimer = 0;
    this.tripleLaserTimer = 0;
    this.banner = null;
    this.ship.root.visible = true;
    this.ship.root.position.set(0, 0, PLAYER_Z);
    this.ship.root.rotation.set(0, 0, 0);
    this.emitHud(true);
  }

  private disposeGroupSprites(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if (child instanceof THREE.Sprite) {
        child.material.dispose();
      }
    });
  }

  private clearDynamicEntities(): void {
    for (const e of this.entities) {
      this.disposeGroupSprites(e.mesh);
      this.scene.remove(e.mesh);
    }
    this.entities = [];
    for (const l of this.lasers) {
      this.disposeGroupSprites(l.mesh);
      this.scene.remove(l.mesh);
    }
    this.lasers = [];
    for (const d of this.debris) this.scene.remove(d.mesh);
    this.debris = [];
    for (const s of this.shockwaves) this.scene.remove(s.mesh);
    this.shockwaves = [];
    for (const sp of this.sparks) {
      sp.sprite.material.dispose();
      this.scene.remove(sp.sprite);
    }
    this.sparks = [];
    if (this.boss) {
      this.scene.remove(this.boss.root);
      this.boss = null;
    }
    for (const f of this.flashes) {
      f.light.intensity = 0;
      f.life = 0;
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointercancel', this.handlePointerUp);
    el.addEventListener('webglcontextlost', this.handleContextLost);
    el.addEventListener('webglcontextrestored', this.handleContextRestored);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.webglError = true;
    this.emitHud(true);
  };

  private handleContextRestored = (): void => {
    this.webglError = false;
    this.emitHud(true);
  };

  public handleResize = (): void => {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, width / 2), Math.max(1, height / 2));
    }
    this.updateBackgroundCover();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
    }
    const lower = e.key.toLowerCase();

    if (e.key === 'Escape' || lower === 'p') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    if (lower === 'c') {
      this.toggleCameraMode();
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      if (this.phase === 'TITLE_MENU' || this.phase === 'GAME_OVER') {
        this.startGame();
        return;
      }
    }

    if (this.phase === 'PLAYING') {
      this.keys.add(e.key);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || lower === 'a' || lower === 'd') {
        this.playerTargetX = null;
      }
      if (e.key === ' ') {
        this.manualFiring = true;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key);
    if (e.key === ' ') {
      this.manualFiring = false;
    }
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.manualFiring = false;
    this.activePointerId = null;
    this.playerTargetX = null;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING') return;
    this.sound.unlock();
    this.activePointerId = e.pointerId;
    this.pointerStartX = e.clientX;
    this.shipStartX = this.playerX;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING' || this.activePointerId !== e.pointerId) return;
    const width = Math.max(1, this.container.clientWidth);
    const dx = e.clientX - this.pointerStartX;
    const worldSensitivity = LANE_HALF_WIDTH * 2.25;
    this.playerTargetX = THREE.MathUtils.clamp(
      this.shipStartX + (dx / width) * worldSensitivity,
      -LANE_HALF_WIDTH,
      LANE_HALF_WIDTH
    );
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId === e.pointerId) {
      this.activePointerId = null;
      this.playerTargetX = null;
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.isTimeoutId = true;
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.isTimeoutId = true;
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.isTimeoutId = true;
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.isTimeoutId = true;
    this.frameId = window.setTimeout(poll, 6);
  }

  private scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.isTimeoutId = false;
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.elapsed += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.banner = null;
        this.emitHud(true);
      }
    }

    const slowScale = this.slowMoOverlayTimer > 0 ? 0.38 : 1;
    if (this.slowMoOverlayTimer > 0) this.slowMoOverlayTimer = Math.max(0, this.slowMoOverlayTimer - dt);

    if (this.phase === 'PLAYING') {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= dt;
      } else {
        this.updateGame(dt * slowScale);
      }
    } else if (this.phase === 'TITLE_MENU') {
      this.updateScenery(dt * 0.55);
      this.playerX = Math.sin(this.elapsed * 0.72) * 2.2;
      this.ship.root.position.set(this.playerX, Math.sin(this.elapsed * 1.6) * 0.25, PLAYER_Z);
      this.ship.root.rotation.set(0.04, Math.cos(this.elapsed * 0.72) * 0.08, -Math.cos(this.elapsed * 0.72) * 0.16);
      this.updateShipVisuals(dt);
      this.updateEffects(dt);
    } else if (this.phase === 'GAME_OVER' || this.phase === 'VICTORY') {
      this.updateScenery(dt * 0.4);
      this.updateEffects(dt);
    }

    this.updateCamera(dt);

    if (this.isSoftwareGl || !this.composer) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

    this.scheduleNextFrame();
  };

  private updateScenery(dt: number): void {
    const slowMult = this.slowTimer > 0 ? 0.45 : 1;
    const boostMult = this.phase === 'PLAYING' ? 1 + (this.wave - 1) * 0.14 + (this.combo >= 5 ? 0.35 : 0) : 0.7;

    for (let i = 0; i < this.sideBeltData.length; i++) {
      const b = this.sideBeltData[i];
      b.z += b.spd * boostMult * slowMult * dt;
      b.rx += 0.35 * dt;
      b.ry += 0.45 * dt;
      if (b.z > 18) {
        b.z = -80 - Math.random() * 14;
      }
      _pos.set(b.x, b.y, b.z);
      _euler.set(b.rx, b.ry, 0);
      _quat.setFromEuler(_euler);
      _scale.set(b.sx, b.sy, b.sz);
      _mat4.compose(_pos, _quat, _scale);
      this.sideBelt.setMatrixAt(i, _mat4);
    }
    this.sideBelt.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.emberData.length; i++) {
      const e = this.emberData[i];
      e.z += e.spd * boostMult * slowMult * dt;
      e.x += e.drift * dt;
      if (e.z > 18) {
        e.z = -78 - Math.random() * 12;
        e.x = (Math.random() - 0.5) * 44;
      }
      _pos.set(e.x, e.y, e.z);
      _quat.identity();
      const streak = this.phase === 'PLAYING' && this.combo >= 4 ? 2.4 : 1;
      _scale.set(e.s, e.s, e.s * streak);
      _mat4.compose(_pos, _quat, _scale);
      this.embers.setMatrixAt(i, _mat4);
    }
    this.embers.instanceMatrix.needsUpdate = true;

    // Slow celestial rotation for ringed planet & orbiting moon
    if (this.planetMesh) {
      this.planetMesh.rotation.y += dt * 0.032;
    }
    if (this.moonMesh) {
      const orbitAngle = this.elapsed * 0.06 + 0.55;
      this.moonMesh.position.set(
        Math.cos(orbitAngle) * 19.5,
        Math.sin(orbitAngle) * 5.2 + 2.0,
        Math.sin(orbitAngle) * 8.0 - 4.0
      );
      this.moonMesh.rotation.y += dt * 0.14;
    }

    // Subtle twinkling animation on distant 3D stars
    if (this.starfield && this.starPhases && this.starBaseColors) {
      this.starfield.rotation.z += dt * 0.004;
      const colorAttr = this.starfield.geometry.attributes.color as THREE.BufferAttribute;
      const arr = colorAttr.array as Float32Array;
      const count = this.starPhases.length;
      const t = this.elapsed;
      for (let i = 0; i < count; i++) {
        const twinkle = 0.58 + 0.42 * Math.sin(t * (1.2 + (i % 7) * 0.28) + this.starPhases[i]);
        const idx = i * 3;
        arr[idx] = this.starBaseColors[idx] * twinkle;
        arr[idx + 1] = this.starBaseColors[idx + 1] * twinkle;
        arr[idx + 2] = this.starBaseColors[idx + 2] * twinkle;
      }
      colorAttr.needsUpdate = true;
    }

    if (this.accentStarfield && this.accentStarPhases && this.accentStarBaseColors) {
      this.accentStarfield.rotation.z += dt * 0.004;
      const colorAttr = this.accentStarfield.geometry.attributes.color as THREE.BufferAttribute;
      const arr = colorAttr.array as Float32Array;
      const count = this.accentStarPhases.length;
      const t = this.elapsed;
      for (let i = 0; i < count; i++) {
        const pulse = 0.48 + 0.52 * Math.sin(t * (0.9 + (i % 5) * 0.34) + this.accentStarPhases[i]);
        const idx = i * 3;
        arr[idx] = this.accentStarBaseColors[idx] * pulse;
        arr[idx + 1] = this.accentStarBaseColors[idx + 1] * pulse;
        arr[idx + 2] = this.accentStarBaseColors[idx + 2] * pulse;
      }
      colorAttr.needsUpdate = true;
    }
  }

  private updateShipVisuals(dt: number): void {
    const speedFactor = Math.min(1, Math.abs(this.playerVx) / 18);
    const flicker = 0.85 + Math.sin(this.elapsed * 46) * 0.16;
    for (let i = 0; i < this.ship.flameMeshes.length; i++) {
      const f = this.ship.flameMeshes[i];
      const base = i % 2 === 0 ? 1.05 : 0.9;
      f.scale.set(1, 1, base * (1 + speedFactor * 0.55) * flicker);
    }
    this.ship.shieldMesh.visible = this.hasShield;
    if (this.hasShield) {
      this.ship.shieldMesh.rotation.y += dt * 1.4;
      const pulse = 1 + Math.sin(this.elapsed * 5) * 0.03;
      this.ship.shieldMesh.scale.setScalar(pulse);
    }
    this.ship.magnetRing.visible = this.magnetTimer > 0;
    if (this.magnetTimer > 0) {
      this.ship.magnetRing.rotation.z += dt * 3.5;
      const pulse = 1 + Math.sin(this.elapsed * 7) * 0.05;
      this.ship.magnetRing.scale.setScalar(pulse);
    }
  }

  private updateCamera(dt: number): void {
    const isTactical = this.cameraMode === 'tactical';
    const targetPosX = isTactical ? this.playerX * 0.25 : this.playerX * 0.52;
    const targetPosY = isTactical ? 24.5 : 5.4;
    const targetPosZ = isTactical ? 12.0 : 12.2;
    const targetLookX = isTactical ? this.playerX * 0.12 : this.playerX * 0.32;
    const targetLookY = isTactical ? 0 : 0.6;
    const targetLookZ = isTactical ? -11.0 : -18.0;

    const lambda = 6.2;
    this.camPosCurrent.x = THREE.MathUtils.damp(this.camPosCurrent.x, targetPosX, lambda, dt);
    this.camPosCurrent.y = THREE.MathUtils.damp(this.camPosCurrent.y, targetPosY, lambda, dt);
    this.camPosCurrent.z = THREE.MathUtils.damp(this.camPosCurrent.z, targetPosZ, lambda, dt);
    this.camLookCurrent.x = THREE.MathUtils.damp(this.camLookCurrent.x, targetLookX, lambda, dt);
    this.camLookCurrent.y = THREE.MathUtils.damp(this.camLookCurrent.y, targetLookY, lambda, dt);
    this.camLookCurrent.z = THREE.MathUtils.damp(this.camLookCurrent.z, targetLookZ, lambda, dt);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0 && !this.reducedMotion) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const amp = this.shakeIntensity * (this.shakeTime / 0.35);
      sx = (Math.random() - 0.5) * amp;
      sy = (Math.random() - 0.5) * amp;
    }

    const targetFov = isTactical ? 52 : this.combo >= 5 ? 64 : 58;
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(this.camPosCurrent.x + sx, this.camPosCurrent.y + sy, this.camPosCurrent.z);
    this.camera.lookAt(this.camLookCurrent.x, this.camLookCurrent.y, this.camLookCurrent.z);
    if (!isTactical) {
      this.camera.rotation.z += -this.playerRoll * 0.14;
    }

    // Gentle horizontal parallax across the photorealistic space backdrop
    if (this.bgPhotoTex && this.bgMaxShiftX > 0) {
      const shiftX = THREE.MathUtils.clamp(
        (this.playerX / LANE_HALF_WIDTH) * this.bgMaxShiftX * 0.52,
        -this.bgMaxShiftX,
        this.bgMaxShiftX
      );
      this.bgPhotoTex.offset.set(this.bgBaseOffsetX + shiftX, this.bgBaseOffsetY);
      this.bgPhotoTex.updateMatrix();
    }
  }

  private fireLasers(): void {
    const shipCfg = this.getActiveShipConfig();
    const isTriple = this.tripleLaserTimer > 0;
    const damage = shipCfg.laserDamage ?? 1;
    const isHeavy = damage >= 2;

    let sheathMat = this.laserSheathCyan;
    let tipColor = 0x38bdf8;
    if (isTriple) {
      sheathMat = this.laserSheathGold;
      tipColor = 0xfde047;
    } else if (isHeavy) {
      sheathMat = this.laserSheathHeavy;
      tipColor = 0xfb923c;
    } else if (shipCfg.id === 'vanguard') {
      sheathMat = this.laserSheathEmerald;
      tipColor = 0x34d399;
    } else if (shipCfg.id === 'nova') {
      sheathMat = this.laserSheathViolet;
      tipColor = 0xc084fc;
    }

    const speed = isHeavy ? -70 : -64;

    const offsets = isTriple
      ? [
          { x: -1.04, vx: -4.2 },
          { x: 0, vx: 0 },
          { x: 1.04, vx: 4.2 },
        ]
      : [
          { x: -0.94, vx: 0 },
          { x: 0.94, vx: 0 },
        ];

    for (const o of offsets) {
      const bolt = buildLaserBoltMesh(
        this.laserCoreGeo,
        this.laserSheathGeo,
        this.laserCoreMat,
        sheathMat,
        tipColor,
        this.textures,
        isHeavy
      );
      bolt.position.set(this.playerX + o.x, -0.05, PLAYER_Z - 1.15);
      if (isHeavy) bolt.scale.set(1.26, 1.26, 1.18);
      if (o.vx !== 0) bolt.rotation.y = Math.atan2(o.vx, speed);
      this.scene.add(bolt);
      this.lasers.push({
        mesh: bolt,
        x: this.playerX + o.x,
        z: PLAYER_Z - 1.15,
        vx: o.vx,
        vz: speed,
        damage,
        life: 1.35,
      });
    }

    this.muzzleLight.position.set(this.playerX, 0.3, PLAYER_Z - 1.4);
    this.muzzleLight.color.setHex(tipColor);
    this.muzzleLight.intensity = 10;
    this.muzzleFlashLife = 0.05;
    this.sound.playLaser(isTriple || isHeavy);
  }

  private spawnExplosion(
    x: number,
    y: number,
    z: number,
    scale: number,
    colorHex: number,
    withDebris = true
  ): void {
    // Dynamic point-light flash
    const flash = this.flashes.find((f) => f.life <= 0) || this.flashes[0];
    flash.light.position.set(x, y + 1.1, z);
    flash.light.color.setHex(colorHex);
    flash.maxLife = scale > 2 ? 0.52 : 0.32;
    flash.life = flash.maxLife;
    flash.baseIntensity = Math.min(80, 26 * scale);
    flash.light.intensity = flash.baseIntensity;

    // Expanding shockwave ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.shockwaveGeo, ringMat);
    ring.position.set(x, y, z);
    this.scene.add(ring);
    this.shockwaves.push({
      mesh: ring,
      life: 0.42,
      maxLife: 0.42,
      maxScale: 2.2 * scale,
    });

    // Additive incandescent sparks
    const sparkCount = Math.min(18, Math.round(7 * scale));
    for (let i = 0; i < sparkCount; i++) {
      const spMat = new THREE.SpriteMaterial({
        map: this.textures.glowSprite,
        color: i % 3 === 0 ? 0xfef08a : colorHex,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spMat);
      sprite.position.set(x, y, z);
      const baseScale = (0.75 + Math.random() * 0.95) * Math.min(1.8, scale);
      sprite.scale.setScalar(baseScale);
      const spd = (5 + Math.random() * 14) * Math.sqrt(scale);
      const ang = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.5) * 1.4;
      this.scene.add(sprite);
      this.sparks.push({
        sprite,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(elev) * spd * 0.65,
        vz: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        baseScale,
      });
    }

    // Tumbling 3D rock debris chunks
    if (withDebris) {
      const count = Math.min(10, Math.round(4 * scale));
      for (let i = 0; i < count; i++) {
        const chunk = new THREE.Mesh(this.debrisGeo, this.asteroidMatSmall);
        chunk.position.set(x, y, z);
        const s = (0.55 + Math.random() * 0.85) * Math.min(1.6, scale * 0.75);
        chunk.scale.setScalar(s);
        const ang = Math.random() * Math.PI * 2;
        const spd = 4 + Math.random() * 10;
        this.scene.add(chunk);
        this.debris.push({
          mesh: chunk,
          vx: Math.cos(ang) * spd,
          vy: (Math.random() - 0.3) * 8,
          vz: Math.sin(ang) * spd + 4,
          rx: (Math.random() - 0.5) * 9,
          ry: (Math.random() - 0.5) * 9,
          life: 0.65 + Math.random() * 0.45,
          maxLife: 1.1,
        });
      }
    }
  }

  private spawnBoss(): void {
    if (this.boss) {
      this.scene.remove(this.boss.root);
    }
    const cfg = DIFFICULTIES[this.difficulty];
    this.boss = buildBossModel(this.textures, this.wave);
    this.bossX = 0;
    this.bossZ = -58;
    this.bossTargetZ = -23;
    const isFinalBoss = this.wave === GOAL_WAVE && !this.endlessActive;
    // Significantly tougher dragon boss HP scaling
    this.bossMaxHp = Math.round((44 + this.wave * 24) * cfg.bossHpScale * (isFinalBoss ? 1.35 : 1));
    this.bossHp = this.bossMaxHp;
    this.bossActive = true;
    this.sound.setMusicMood('boss');
    this.bossDir = 1;
    this.bossAttackTimer = 1.6;
    this.bossAttackPattern = 0;
    this.bossBreathPhase = 'idle';
    this.bossBreathTimer = 0;
    this.bossBreathTick = 0;
    this.bossBreathAngle = 0;
    this.bossHitFlash = 0;
    this.bossName = isFinalBoss
      ? 'التنين الإمبراطور: لهب الأبدية'
      : BOSS_NAMES[(this.wave - 1) % BOSS_NAMES.length];
    this.boss.root.position.set(this.bossX, 0.35, this.bossZ);
    this.scene.add(this.boss.root);

    this.sound.playDragonRoar();
    this.showBanner(`تحذير! ${this.bossName}`, 'danger', 2.8);
    this.emitHud(true);
  }

  private spawnEntity(): void {
    const cfg = DIFFICULTIES[this.difficulty];
    const progress = Math.min((this.wave - 1) * 0.22 + this.score / 2800, 1);
    const meteorChance = cfg.meteorChanceBase + (cfg.meteorChanceMax - cfg.meteorChanceBase) * progress;

    let kind: EntityKind;

    if (this.powerUpCooldown <= 0) {
      const r = Math.random();
      if (this.lives < this.maxLives && r < 0.24) kind = 'heart';
      else if (!this.hasShield && r < 0.46) kind = 'shield';
      else if (this.tripleLaserTimer <= 0 && r < 0.68) kind = 'weapon';
      else if (this.slowTimer <= 0 && r < 0.84) kind = 'slow';
      else kind = 'magnet';
      this.powerUpCooldown = 10 + Math.random() * 5;
    } else if (!this.bossActive && Math.random() < meteorChance) {
      const r = Math.random();
      if (r < 0.45) kind = 'asteroid_small';
      else if (r < 0.8) kind = 'asteroid_med';
      else kind = 'asteroid_heavy';
    } else if (this.bossActive && Math.random() < 0.35) {
      kind = 'asteroid_small';
    } else {
      const pick = Math.random();
      if (pick < (this.mission.kind === 'coins' ? 0.56 : 0.34)) kind = 'coin';
      else if (pick < (this.mission.kind === 'coins' ? 0.66 : 0.48)) kind = 'super_star';
      else kind = 'star';
    }

    let x = (Math.random() - 0.5) * LANE_HALF_WIDTH * 1.9;
    const isAst = kind.startsWith('asteroid_');
    if (isAst && this.lastAsteroidX !== null && Math.abs(x - this.lastAsteroidX) < 3.4) {
      x = x > 0 ? Math.max(-LANE_HALF_WIDTH + 1.5, x - 5.2) : Math.min(LANE_HALF_WIDTH - 1.5, x + 5.2);
    }
    if (isAst) this.lastAsteroidX = x;

    let mesh: THREE.Object3D;
    let radius = 1.0;
    let hp = 1;
    let vz = (18 + Math.random() * 6 + (this.wave - 1) * 1.8) * cfg.speedMultiplier;
    let vx = 0;

    if (kind === 'asteroid_small' || kind === 'asteroid_med' || kind === 'asteroid_heavy') {
      const geo = this.rockGeos[Math.floor(Math.random() * this.rockGeos.length)];
      radius = kind === 'asteroid_heavy' ? 1.85 : kind === 'asteroid_med' ? 1.32 : 0.95;
      hp = kind === 'asteroid_heavy' ? 4 : kind === 'asteroid_med' ? 2 : 1;
      const mat = (kind === 'asteroid_heavy' ? this.asteroidMatHeavy : this.asteroidMatSmall).clone();
      mesh = new THREE.Mesh(geo, mat);
      mesh.scale.set(
        radius * (0.78 + Math.random() * 0.44),
        radius * (0.78 + Math.random() * 0.44),
        radius * (0.78 + Math.random() * 0.44)
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (kind === 'asteroid_heavy') vz *= 0.8;
      if (kind === 'asteroid_small' && this.wave >= 2) vx = (Math.random() - 0.5) * 3.5;
    } else if (kind === 'star' || kind === 'super_star') {
      const isSuper = kind === 'super_star';
      mesh = buildCollectibleStar(isSuper, this.textures);
      radius = isSuper ? 1.25 : 1.05;
      vz *= isSuper ? 1.12 : 0.96;
    } else if (kind === 'coin') {
      mesh = buildCollectibleCoin(this.textures);
      radius = 1.05;
      vz *= 0.92;
    } else {
      mesh = buildPowerUpMesh(
        kind as 'shield' | 'heart' | 'magnet' | 'slow' | 'weapon',
        this.textures
      );
      radius = 1.15;
      vz *= 0.9;
    }

    mesh.position.set(x, 0, SPAWN_Z);
    this.scene.add(mesh);

    this.entities.push({
      kind,
      mesh,
      x,
      y: 0,
      z: SPAWN_Z,
      vx,
      vy: 0,
      vz,
      radius,
      hp,
      maxHp: hp,
      rx: (Math.random() - 0.5) * 2.2,
      ry: (Math.random() - 0.5) * 2.6,
      rz: (Math.random() - 0.5) * 1.4,
      hitFlash: 0,
      nearMissAwarded: false,
    });
  }

  private getMultiplier(): number {
    if (this.combo >= 12) return 5;
    if (this.combo >= 8) return 4;
    if (this.combo >= 5) return 3;
    if (this.combo >= 2) return 2;
    return 1;
  }

  private addScore(points: number): void {
    const mult = this.getActiveShipConfig().scoreMult ?? 1;
    this.score += Math.round(points * mult);
    if (this.score > this.best) {
      this.best = this.score;
      this.isNewBest = true;
    }
  }

  private updateGame(dt: number): void {
    this.updateScenery(dt);

    // Player movement scaled by ship agility perk
    const shipMoveCfg = this.getActiveShipConfig();
    const prevX = this.playerX;
    const keySpeed = 16.5 * shipMoveCfg.speedMult;
    const left = this.keys.has('ArrowLeft') || this.keys.has('a') || this.keys.has('A');
    const right = this.keys.has('ArrowRight') || this.keys.has('d') || this.keys.has('D');

    if (left && !right) {
      this.playerX -= keySpeed * dt;
    } else if (right && !left) {
      this.playerX += keySpeed * dt;
    } else if (this.playerTargetX !== null) {
      this.playerX = THREE.MathUtils.damp(this.playerX, this.playerTargetX, 18 * shipMoveCfg.speedMult, dt);
    }

    this.playerX = THREE.MathUtils.clamp(this.playerX, -LANE_HALF_WIDTH, LANE_HALF_WIDTH);
    this.playerVx = dt > 0 ? (this.playerX - prevX) / dt : 0;
    const targetRoll = THREE.MathUtils.clamp(-this.playerVx * 0.045, -0.58, 0.58);
    this.playerRoll = THREE.MathUtils.damp(this.playerRoll, targetRoll, 12, dt);

    this.ship.root.position.set(this.playerX, Math.sin(this.elapsed * 3.5) * 0.09, PLAYER_Z);
    this.ship.root.rotation.set(0, this.playerRoll * 0.14, this.playerRoll);

    // Invulnerability blink
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.ship.root.visible = Math.floor(this.elapsed * 18) % 2 === 0;
    } else {
      this.ship.root.visible = true;
    }

    this.updateShipVisuals(dt);

    // Power-up timers
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.tripleLaserTimer > 0) this.tripleLaserTimer = Math.max(0, this.tripleLaserTimer - dt);

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    // Muzzle flash fade
    if (this.muzzleFlashLife > 0) {
      this.muzzleFlashLife -= dt;
      this.muzzleLight.intensity = Math.max(0, (this.muzzleFlashLife / 0.06) * 14);
    }

    // Laser firing (auto-fire OR manual Spacebar / button) scaled by ship perk
    const shipCfg = this.getActiveShipConfig();
    this.fireCooldown -= dt;
    if ((this.autoFire || this.manualFiring) && this.fireCooldown <= 0) {
      this.fireLasers();
      this.fireCooldown = (this.tripleLaserTimer > 0 ? 0.19 : 0.23) * shipCfg.fireRateMult;
    }

    // Wave progression & boss trigger
    if (!this.bossActive && this.bossDeathTimer <= 0) {
      this.waveTimer += dt;
      if (this.waveTimer >= WAVE_DURATION) {
        this.waveTimer = WAVE_DURATION;
        this.spawnBoss();
      }
    } else if (this.bossDeathTimer > 0) {
      this.bossDeathTimer -= dt;
      if (this.bossDeathTimer <= 0) {
        this.wave += 1;
        this.waveTimer = 0;
        this.mission = createWaveMission(this.wave);
        // Regenerate energy shield every new wave for ships with shieldRegenPerWave perk
        if (shipCfg.shieldRegenPerWave && !this.hasShield) {
          this.hasShield = true;
          this.showBanner(`الموجة ${this.wave} · تم تجديد الدرع!`, 'info', 2.1);
        } else {
          this.showBanner(`الموجة ${this.wave} · ${this.mission.label}`, 'gold', 2.0);
        }
        this.sound.playWaveUp();
      }
    }

    // Spawner
    const cfg = DIFFICULTIES[this.difficulty];
    this.powerUpCooldown -= dt;
    this.spawnTimer -= dt * (this.slowTimer > 0 ? 0.65 : 1);
    if (this.spawnTimer <= 0) {
      this.spawnEntity();
      const progress = Math.min((this.wave - 1) * 0.2 + this.score / 2500, 1);
      const jitter = 0.85 + Math.random() * 0.3;
      this.spawnTimer =
        (cfg.spawnIntervalBase - (cfg.spawnIntervalBase - cfg.spawnIntervalMin) * progress) *
        jitter *
        (this.bossActive ? 1.45 : 1);
    }

    this.updateBoss(dt);
    this.updateLasers(dt);
    this.updateEntities(dt);
    this.updateEffects(dt);

    // Emit HUD smoothly
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.065;
      this.emitHud(false);
    }
  }

  private spawnBossFireball(x: number, z: number, vx: number, vz: number, radius?: number): void {
    let r = radius;
    if (r === undefined) {
      const roll = Math.random();
      if (roll < 0.36) r = 0.52 + Math.random() * 0.13; // small fast cinder
      else if (roll < 0.78) r = 0.76 + Math.random() * 0.22; // medium lava bomb
      else r = 1.18 + Math.random() * 0.3; // giant heavy molten boulder
    }
    const geo = this.lavaGeos[Math.floor(Math.random() * this.lavaGeos.length)];
    const styleIdx = Math.floor(Math.random() * this.lavaMats.length);
    const mat = this.lavaMats[styleIdx];
    const glowColor = this.lavaGlowColors[styleIdx];
    const shotMesh = buildLavaHazardMesh(geo, mat, r, glowColor, this.textures);
    shotMesh.position.set(x, 0, z);
    shotMesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    this.scene.add(shotMesh);
    const hp = r >= 1.15 ? 2 : 1;
    this.entities.push({
      kind: 'boss_shot',
      mesh: shotMesh,
      x,
      y: 0,
      z,
      vx,
      vy: 0,
      vz,
      radius: r,
      hp,
      maxHp: hp,
      rx: (Math.random() - 0.5) * 5.2,
      ry: (Math.random() - 0.5) * 5.6,
      rz: (Math.random() - 0.5) * 3.6,
      hitFlash: 0,
      nearMissAwarded: false,
    });
  }

  private updateBoss(dt: number): void {
    if (!this.boss || !this.bossActive) return;

    const hpRatio = this.bossHp / this.bossMaxHp;
    const isRage = hpRatio < 0.5;
    const slowScale = this.slowTimer > 0 ? 0.52 : 1;

    this.bossZ = THREE.MathUtils.damp(this.bossZ, this.bossTargetZ, 1.8, dt);

    // Faster lateral stalking movement; slows slightly while breathing a sweeping fire beam
    const moveFactor = this.bossBreathPhase === 'firing' ? 0.45 : this.bossBreathPhase === 'charge' ? 0.35 : 1;
    const speedX = (5.4 + this.wave * 0.8 + (isRage ? 2.1 : 0)) * moveFactor;
    this.bossX += this.bossDir * speedX * dt * slowScale;
    if (this.bossX > LANE_HALF_WIDTH - 2.6) this.bossDir = -1;
    if (this.bossX < -(LANE_HALF_WIDTH - 2.6)) this.bossDir = 1;

    // Gentle menacing bias toward tracking the player's lane in Rage phase
    if (this.bossBreathPhase === 'idle' && Math.abs(this.playerX - this.bossX) > 4.2) {
      this.bossDir = this.playerX > this.bossX ? 1 : -1;
    }

    const bob = Math.sin(this.elapsed * (isRage ? 3.2 : 2.2)) * 0.48;
    this.boss.root.position.set(this.bossX, 0.35 + bob, this.bossZ);
    // Subtle menacing bank while flying side to side
    this.boss.root.rotation.z = THREE.MathUtils.damp(this.boss.root.rotation.z, -this.bossDir * 0.08, 4, dt);

    // Powerful wing flapping animation (faster when enraged!)
    const flapSpeed = isRage ? 7.8 : 5.1;
    const flapAngle = Math.sin(this.elapsed * flapSpeed) * 0.46;
    this.boss.leftWingPivot.rotation.z = flapAngle;
    this.boss.rightWingPivot.rotation.z = -flapAngle;

    // Sinuous waving tail behind the dragon
    for (let i = 0; i < this.boss.tailSegments.length; i++) {
      this.boss.tailSegments[i].position.x = Math.sin(this.elapsed * 4.2 - i * 0.65) * (0.28 + i * 0.14);
    }

    // Track head slightly toward player or sweep fire breath
    let targetHeadYaw = THREE.MathUtils.clamp((this.playerX - this.bossX) * 0.045, -0.45, 0.45);
    if (this.bossBreathPhase === 'firing') {
      targetHeadYaw = this.bossBreathAngle;
    }
    this.boss.headGroup.rotation.y = THREE.MathUtils.damp(this.boss.headGroup.rotation.y, targetHeadYaw, 7, dt);

    // Hit flash on dragon scales
    if (this.bossHitFlash > 0) {
      this.bossHitFlash -= dt;
      for (const m of this.boss.bodyMeshes) {
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 1.65;
        mat.emissive.setHex(0xffffff);
      }
    } else {
      for (const m of this.boss.bodyMeshes) {
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat.color.getHex() === 0x8f3a14) {
          mat.emissiveIntensity = isRage ? 0.95 : 0.55;
          mat.emissive.setHex(0xc2410c);
        } else {
          mat.emissiveIntensity = isRage ? 0.6 : 0.28;
          mat.emissive.setHex(isRage ? 0x991b1b : 0x3b0804);
        }
      }
    }

    // === DRAGON FIRE BREATH STATE MACHINE ===
    if (this.bossBreathPhase === 'charge') {
      this.bossBreathTimer -= dt * slowScale;
      // Jaw opens wide and mouth furnace charges bright yellow-orange
      this.boss.jawPivot.rotation.x = THREE.MathUtils.damp(this.boss.jawPivot.rotation.x, 0.68, 10, dt);
      const chargeScale = 1.2 + Math.sin(this.elapsed * 28) * 0.28;
      this.boss.mouthGlow.scale.setScalar(chargeScale);
      this.boss.ringLight.intensity = 58;
      this.boss.fireBreathGroup.visible = false;

      if (this.bossBreathTimer <= 0) {
        this.bossBreathPhase = 'firing';
        this.bossBreathTimer = isRage ? 1.55 : 1.28;
        this.bossBreathTick = 0;
        this.bossBreathSweepDir = this.playerX >= this.bossX ? 1 : -1;
        this.bossBreathAngle = -this.bossBreathSweepDir * 0.28;
        this.sound.playFireBreath();
      }
      return;
    }

    if (this.bossBreathPhase === 'firing') {
      this.bossBreathTimer -= dt * slowScale;
      this.boss.jawPivot.rotation.x = THREE.MathUtils.damp(this.boss.jawPivot.rotation.x, 0.78, 12, dt);
      this.boss.mouthGlow.scale.setScalar(1.55 + Math.sin(this.elapsed * 42) * 0.22);
      this.boss.ringLight.intensity = 78;

      // Sweep blazing fire cone smoothly left <-> right across the arena!
      const sweepSpeed = isRage ? 0.72 : 0.56;
      this.bossBreathAngle += this.bossBreathSweepDir * sweepSpeed * dt * slowScale;
      if (this.bossBreathAngle > 0.42) this.bossBreathSweepDir = -1;
      if (this.bossBreathAngle < -0.42) this.bossBreathSweepDir = 1;

      this.boss.fireBreathGroup.visible = true;
      const flicker = 0.9 + Math.sin(this.elapsed * 52) * 0.16;
      this.boss.fireOuter.scale.set(flicker, flicker, 0.95 + Math.random() * 0.14);
      this.boss.fireInner.scale.set(flicker * 0.95, flicker * 0.95, 1.0);
      this.boss.fireOuter.rotation.z += dt * 8;

      // Emit fiery breath stream projectiles along the cone direction!
      this.bossBreathTick -= dt * slowScale;
      if (this.bossBreathTick <= 0) {
        this.bossBreathTick = isRage ? 0.13 : 0.17;
        const speed = 25 + this.wave * 1.4;
        const vx = Math.sin(this.bossBreathAngle) * speed;
        const vz = Math.cos(this.bossBreathAngle) * speed;
        const streamRadius = 0.54 + Math.random() * 0.24;
        this.spawnBossFireball(
          this.bossX + Math.sin(this.bossBreathAngle) * 2.2,
          this.bossZ + 4.4,
          vx,
          vz,
          streamRadius
        );
      }

      if (this.bossBreathTimer <= 0) {
        this.bossBreathPhase = 'idle';
        this.boss.fireBreathGroup.visible = false;
        this.bossAttackTimer = Math.max(0.95, 1.75 - this.wave * 0.12) * (isRage ? 0.78 : 1);
      }
      return;
    }

    // Idle mouth posture
    this.boss.jawPivot.rotation.x = THREE.MathUtils.damp(this.boss.jawPivot.rotation.x, 0.12 + Math.sin(this.elapsed * 3) * 0.05, 8, dt);
    this.boss.mouthGlow.scale.setScalar(0.85 + Math.sin(this.elapsed * 8) * 0.12);
    this.boss.ringLight.intensity = isRage ? 42 : 30;
    this.boss.fireBreathGroup.visible = false;

    // Periodic attack cycle: Fan Fireballs -> Direct Fire Breath Beam -> Ember Barrage Sweep
    this.bossAttackTimer -= dt * slowScale;
    if (this.bossAttackTimer <= 0 && this.bossZ > -32) {
      const pattern = this.bossAttackPattern % 3;
      this.bossAttackPattern += 1;

      if (pattern === 1) {
        // Telegraph and unleash blazing dragon fire breath!
        this.bossBreathPhase = 'charge';
        this.bossBreathTimer = isRage ? 0.68 : 0.85;
        this.sound.playDragonRoar();
        this.showBanner('انتبه! التنين ينفث النار!', 'danger', 1.4);
      } else if (pattern === 2 && this.wave >= 2) {
        // Wide ember wall barrage with varied magma boulder & shard sizes leaving a dodge gap
        const gapIndex = Math.floor(Math.random() * 5);
        for (let i = 0; i < 6; i++) {
          if (i === gapIndex || i === gapIndex + 1) continue;
          const x = -LANE_HALF_WIDTH + 2 + i * 3.1;
          this.spawnBossFireball(x, this.bossZ + 3.2, 0, 19.5 + this.wave * 1.4);
        }
        this.spawnExplosion(this.bossX, 0.6, this.bossZ + 4.0, 1.0, 0xff5a1f, false);
        this.bossAttackTimer = Math.max(1.05, 1.9 - this.wave * 0.12) * (isRage ? 0.8 : 1);
      } else {
        // Aimed fan volley of varied magma chunks, crystals & giant molten boulders
        const aimX = THREE.MathUtils.clamp(this.playerX - this.bossX, -9.5, 9.5);
        const count = isRage ? 5 : this.wave >= 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * 2.8;
          this.spawnBossFireball(
            this.bossX + spread * 0.45,
            this.bossZ + 4.2,
            aimX * 0.32 + spread * 0.85,
            19 + this.wave * 1.6
          );
        }
        this.spawnExplosion(this.bossX, 0.6, this.bossZ + 4.2, 0.85, 0xff5a1f, false);
        this.bossAttackTimer = Math.max(0.95, 1.85 - this.wave * 0.12) * (isRage ? 0.76 : 1);
      }
    }
  }

  private damageBoss(amount: number, hitX: number, hitZ: number): void {
    if (!this.boss || !this.bossActive) return;
    this.bossHp -= amount;
    this.bossHitFlash = 0.08;
    this.sound.playRockCrack();
    this.spawnExplosion(hitX, 0.3, hitZ, 0.6, 0xffaa33, false);

    if (this.bossHp <= 0) {
      // Dragon Boss defeated! Chained fiery supernova
      const bx = this.bossX;
      const bz = this.bossZ;
      this.scene.remove(this.boss.root);
      this.boss = null;
      this.bossActive = false;
      this.bossBreathPhase = 'idle';
      this.bossHp = 0;
      this.bossesDefeated += 1;
      const bossCoins = this.awardCoins(40 + this.wave * 12);

      this.addScore(450 + this.wave * 150);
      this.sound.playExplosion('boss');
      this.shakeTime = 0.55;
      this.shakeIntensity = 0.95;
      this.slowMoOverlayTimer = 0.48;

      this.spawnExplosion(bx, 0, bz, 3.2, 0xff6b2b, true);
      this.spawnExplosion(bx - 2.2, 0.6, bz + 1.2, 2.1, 0xfef08a, true);
      this.spawnExplosion(bx + 2.2, -0.4, bz - 1.0, 2.1, 0xef4444, true);

      // Wave 5 Grand Dragon victory milestone!
      if (this.wave === GOAL_WAVE && !this.endlessActive) {
        this.awardCoins(240);
        this.campaignCleared = true;
        this.phase = 'VICTORY';
        this.keys.clear();
        this.manualFiring = false;
        this.activePointerId = null;
        this.playerTargetX = null;
        this.bossDeathTimer = 0;
        this.sound.playVictory();
        this.sound.setMusicMood('menu');
        this.emitHud(true);
        return;
      }

      this.sound.setMusicMood('playing');
      this.bossDeathTimer = 2.6;

      // Guaranteed Triple Laser reward drop!
      const drop = buildPowerUpMesh('weapon', this.textures);
      drop.position.set(bx, 0, bz);
      this.scene.add(drop);
      this.entities.push({
        kind: 'weapon',
        mesh: drop,
        x: bx,
        y: 0,
        z: bz,
        vx: 0,
        vy: 0,
        vz: 14,
        radius: 1.25,
        hp: 1,
        maxHp: 1,
        rx: 0,
        ry: 2.2,
        rz: 0,
        hitFlash: 0,
        nearMissAwarded: false,
      });

      // Bonus star & cosmic coin shower
      for (let i = -2; i <= 2; i++) {
        const sx = THREE.MathUtils.clamp(bx + i * 2.2, -LANE_HALF_WIDTH + 1, LANE_HALF_WIDTH - 1);
        if (Math.abs(i) === 1) {
          this.spawnCoin(sx, bz - 1.4, 15);
          continue;
        }
        const starMesh = buildCollectibleStar(i === 0, this.textures);
        starMesh.position.set(sx, 0, bz - Math.abs(i) * 1.6);
        this.scene.add(starMesh);
        this.entities.push({
          kind: i === 0 ? 'super_star' : 'star',
          mesh: starMesh,
          x: sx,
          y: 0,
          z: bz - Math.abs(i) * 1.6,
          vx: 0,
          vy: 0,
          vz: 15,
          radius: i === 0 ? 1.25 : 1.05,
          hp: 1,
          maxHp: 1,
          rx: 0,
          ry: 2.8,
          rz: 0,
          hitFlash: 0,
          nearMissAwarded: false,
        });
      }

      this.showBanner(`دُمّر الزعيم! +${bossCoins} عملة`, 'gold', 2.4);
      this.emitHud(true);
    }
  }

  private updateLasers(dt: number): void {
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const bolt = this.lasers[i];
      bolt.x += bolt.vx * dt;
      bolt.z += bolt.vz * dt;
      bolt.life -= dt;
      bolt.mesh.position.set(bolt.x, -0.05, bolt.z);

      let hit = false;

      // Check dragon boss hit (wider wingspan/head collision box)
      if (this.bossActive && this.boss) {
        const distBoss = Math.hypot(bolt.x - this.bossX, bolt.z - this.bossZ);
        if (distBoss < 4.15) {
          this.damageBoss(bolt.damage, bolt.x, bolt.z);
          hit = true;
        }
      }

      // Check asteroid / boss shot hits
      if (!hit) {
        for (let j = this.entities.length - 1; j >= 0; j--) {
          const e = this.entities[j];
          const shootable =
            e.kind === 'asteroid_small' ||
            e.kind === 'asteroid_med' ||
            e.kind === 'asteroid_heavy' ||
            e.kind === 'boss_shot';
          if (!shootable) continue;

          const dist = Math.hypot(bolt.x - e.x, bolt.z - e.z);
          if (dist < e.radius + 0.65) {
            e.hp -= bolt.damage;
            e.hitFlash = 0.08;
            hit = true;

            if (e.hp <= 0) {
              this.disposeGroupSprites(e.mesh);
              this.scene.remove(e.mesh);
              this.entities.splice(j, 1);

              const isHeavy = e.kind === 'asteroid_heavy';
              const isShot = e.kind === 'boss_shot';
              const pts = isHeavy ? 45 : e.kind === 'asteroid_med' ? 25 : 15;
              this.asteroidsDestroyed += isShot ? 0 : 1;
              if (!isShot) this.advanceMission('asteroids', 1);
              this.addScore(pts * this.getMultiplier());
              this.sound.playExplosion(isHeavy ? 'large' : 'small');
              this.spawnExplosion(
                e.x,
                e.y,
                e.z,
                isHeavy ? 1.85 : isShot ? 0.9 : 1.15,
                isHeavy ? 0xff4500 : 0xff8c24,
                !isShot
              );
              if (isHeavy) {
                this.spawnCoin(e.x, e.z, 15.5);
                this.shakeTime = Math.max(this.shakeTime, 0.2);
                this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
              }
            } else {
              this.sound.playRockCrack();
              this.spawnExplosion(bolt.x, 0, bolt.z, 0.45, 0xfbbf24, false);
            }
            break;
          }
        }
      }

      if (hit || bolt.life <= 0 || bolt.z < -68) {
        this.disposeGroupSprites(bolt.mesh);
        this.scene.remove(bolt.mesh);
        this.lasers.splice(i, 1);
      }
    }
  }

  private updateEntities(dt: number): void {
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      const isHazard =
        e.kind === 'asteroid_small' ||
        e.kind === 'asteroid_med' ||
        e.kind === 'asteroid_heavy' ||
        e.kind === 'boss_shot';
      const timeScale = isHazard && this.slowTimer > 0 ? 0.48 : 1;

      const shipCfg = this.getActiveShipConfig();
      const baseMagnetRange = this.magnetTimer > 0 ? 16 : shipCfg.magnetBonus ? 4.8 * shipCfg.magnetBonus : 0;
      if (baseMagnetRange > 0 && (e.kind === 'star' || e.kind === 'super_star' || e.kind === 'coin')) {
        const dx = this.playerX - e.x;
        const dz = PLAYER_Z - e.z;
        const d = Math.hypot(dx, dz);
        if (d < baseMagnetRange && d > 0.2) {
          const pull = (1 - d / baseMagnetRange) * (this.magnetTimer > 0 ? 28 : 16);
          e.x += (dx / d) * pull * dt;
          e.z += (dz / d) * pull * dt;
        }
      }

      e.x += e.vx * dt * timeScale;
      e.z += e.vz * dt * timeScale;
      if (e.x < -LANE_HALF_WIDTH + 0.8 || e.x > LANE_HALF_WIDTH - 0.8) {
        e.vx *= -1;
        e.x = THREE.MathUtils.clamp(e.x, -LANE_HALF_WIDTH + 0.8, LANE_HALF_WIDTH - 0.8);
      }

      e.mesh.position.set(e.x, e.y, e.z);
      e.mesh.rotation.x += e.rx * dt * timeScale;
      e.mesh.rotation.y += e.ry * dt * timeScale;
      e.mesh.rotation.z += e.rz * dt * timeScale;

      if (e.hitFlash > 0 && isHazard && e.kind !== 'boss_shot') {
        e.hitFlash -= dt;
        const mat = (e.mesh as THREE.Mesh).material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = e.hitFlash > 0 ? 3.5 : e.kind === 'asteroid_heavy' ? 1.55 : 1.15;
      }

      // Collision with player ship (nimble ships use smaller hitboxScale)
      const dist = Math.hypot(e.x - this.playerX, e.z - PLAYER_Z);
      const hitboxScale = shipCfg.hitboxScale ?? 1;
      const hitDist = isHazard ? e.radius + 0.95 * hitboxScale : e.radius + 1.55;

      if (dist < hitDist) {
        this.handlePlayerPickupOrHit(e);
        this.disposeGroupSprites(e.mesh);
        this.scene.remove(e.mesh);
        this.entities.splice(i, 1);
        if (this.phase === 'GAME_OVER') return;
        continue;
      }

      // Near-miss reward
      if (isHazard && !e.nearMissAwarded && this.invulnTimer <= 0 && e.z > PLAYER_Z + 1.2 && dist < hitDist + 2.35) {
        e.nearMissAwarded = true;
        this.nearMissCount += 1;
        this.addScore(10);
        this.sound.playNearMiss();
        this.spawnExplosion(this.playerX, 0, PLAYER_Z, 0.55, 0x38bdf8, false);
      }

      if (e.z > CULL_Z) {
        this.disposeGroupSprites(e.mesh);
        this.scene.remove(e.mesh);
        this.entities.splice(i, 1);
      }
    }
  }

  private handlePlayerPickupOrHit(e: WorldEntity): void {
    switch (e.kind) {
      case 'star': {
        this.combo += 1;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboTimer = COMBO_DURATION;
        this.starsCaught += 1;
        this.totalStars += 1;
        this.advanceMission('stars', 1);
        this.addScore(10 * this.getMultiplier());
        this.sound.playStar(this.combo);
        this.spawnExplosion(e.x, 0, e.z, 0.72, 0xfbbf24, false);
        this.emitHud(true);
        break;
      }
      case 'super_star': {
        this.combo += 1;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboTimer = COMBO_DURATION;
        this.starsCaught += 1;
        this.totalStars += 3;
        this.awardCoins(2);
        this.advanceMission('stars', 2);
        this.addScore(30 * this.getMultiplier());
        this.sound.playSuperStar();
        this.spawnExplosion(e.x, 0, e.z, 1.15, 0xfef08a, false);
        this.emitHud(true);
        break;
      }
      case 'coin': {
        this.awardCoins(5);
        this.advanceMission('coins', 1);
        this.addScore(15);
        this.sound.playCoin();
        this.spawnExplosion(e.x, 0, e.z, 0.8, 0x34d399, false);
        this.emitHud(true);
        break;
      }
      case 'shield': {
        this.hasShield = true;
        this.sound.playPowerUp();
        this.showBanner('درع طاقة نشط', 'info', 1.3);
        this.spawnExplosion(e.x, 0, e.z, 1.0, 0x38bdf8, false);
        break;
      }
      case 'heart': {
        this.lives = Math.min(this.maxLives, this.lives + 1);
        this.sound.playPowerUp();
        this.showBanner('حياة إضافية +1', 'gold', 1.3);
        this.spawnExplosion(e.x, 0, e.z, 1.0, 0xfb7185, false);
        break;
      }
      case 'magnet': {
        this.magnetTimer = MAGNET_DURATION;
        this.sound.playPowerUp();
        this.showBanner('مغناطيس النجوم نشط', 'gold', 1.3);
        this.spawnExplosion(e.x, 0, e.z, 1.0, 0xfbbf24, false);
        break;
      }
      case 'slow': {
        this.slowTimer = SLOW_DURATION;
        this.sound.playSlowMo();
        this.showBanner('تباطؤ الزمن', 'info', 1.3);
        this.spawnExplosion(e.x, 0, e.z, 1.1, 0xa78bfa, false);
        break;
      }
      case 'weapon': {
        this.tripleLaserTimer = TRIPLE_LASER_DURATION;
        this.sound.playPowerUp();
        this.showBanner('ليزر ثلاثي خارق!', 'info', 1.6);
        this.spawnExplosion(e.x, 0, e.z, 1.25, 0x38bdf8, false);
        break;
      }
      case 'asteroid_small':
      case 'asteroid_med':
      case 'asteroid_heavy':
      case 'boss_shot': {
        if (this.invulnTimer > 0) {
          this.spawnExplosion(e.x, 0, e.z, 0.8, 0xff8c24, false);
          return;
        }
        if (this.hasShield) {
          this.hasShield = false;
          this.invulnTimer = 0.7;
          this.sound.playShieldBlock();
          this.shakeTime = 0.22;
          this.shakeIntensity = 0.42;
          this.spawnExplosion(e.x, 0, e.z, 1.55, 0x38bdf8, true);
          this.showBanner('صدّه الدرع!', 'info', 1.1);
          this.emitHud(true);
          return;
        }

        this.lives -= 1;
        this.combo = 0;
        this.comboTimer = 0;
        this.invulnTimer = INVULN_DURATION;
        this.sound.playHit();
        this.hitStopTimer = this.reducedMotion ? 0 : 0.055;
        this.shakeTime = 0.36;
        this.shakeIntensity = 0.78;
        this.spawnExplosion(e.x, 0, e.z, 1.85, 0xef4444, true);

        if (this.lives <= 0) {
          this.lives = 0;
          this.phase = 'GAME_OVER';
          this.ship.root.visible = false;
          this.keys.clear();
          this.manualFiring = false;
          this.activePointerId = null;
          this.playerTargetX = null;
          this.sound.playExplosion('boss');
          this.sound.playGameOver();
          this.sound.setMusicMood('menu');
          this.spawnExplosion(this.playerX, 0, PLAYER_Z, 2.7, 0xff7722, true);
        }
        this.emitHud(true);
        break;
      }
    }
  }

  private updateEffects(dt: number): void {
    // Dynamic point-light explosion flashes
    for (const f of this.flashes) {
      if (f.life > 0) {
        f.life -= dt;
        f.light.intensity = Math.max(0, (f.life / f.maxLife) * f.baseIntensity);
      }
    }

    // Shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      const eased = 1 - Math.pow(1 - prog, 2.2);
      s.mesh.scale.setScalar(0.5 + eased * s.maxScale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9;
    }

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.scene.remove(sp.sprite);
        sp.sprite.material.dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      sp.sprite.position.x += sp.vx * dt;
      sp.sprite.position.y += sp.vy * dt;
      sp.sprite.position.z += sp.vz * dt;
      sp.vx *= Math.pow(0.94, dt * 60);
      sp.vy *= Math.pow(0.94, dt * 60);
      sp.vz *= Math.pow(0.94, dt * 60);
      const r = sp.life / sp.maxLife;
      sp.sprite.material.opacity = Math.min(1, r * 1.4);
      sp.sprite.scale.setScalar(sp.baseScale * (0.4 + r * 0.6));
    }

    // Tumbling 3D rock debris
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
        continue;
      }
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.rx * dt;
      d.mesh.rotation.y += d.ry * dt;
      const ratio = d.life / d.maxLife;
      if (ratio < 0.3) d.mesh.scale.multiplyScalar(0.94);
    }
  }

  private emitHud(force: boolean): void {
    if (!force && this.phase !== 'PLAYING') return;
    this.onHudUpdate({
      phase: this.phase,
      score: this.score,
      best: this.best,
      isNewBest: this.isNewBest,
      lives: this.lives,
      maxLives: this.maxLives,
      wave: this.wave,
      waveProgress: this.bossActive ? 1 : Math.min(1, this.waveTimer / WAVE_DURATION),
      goalWave: GOAL_WAVE,
      mission: { ...this.mission },
      coins: this.coins,
      runCoins: this.runCoins,
      bossActive: this.bossActive,
      bossName: this.bossName,
      bossHp: Math.max(0, Math.round(this.bossHp)),
      bossMaxHp: Math.max(1, this.bossMaxHp),
      bossesDefeated: this.bossesDefeated,
      asteroidsDestroyed: this.asteroidsDestroyed,
      combo: this.combo,
      maxCombo: this.maxCombo,
      comboProgress: this.combo > 0 ? Math.max(0, Math.min(1, this.comboTimer / COMBO_DURATION)) : 0,
      starsCaught: this.starsCaught,
      nearMissCount: this.nearMissCount,
      totalStars: this.totalStars,
      hasShield: this.hasShield,
      magnetRemaining: Math.max(0, Math.min(1, this.magnetTimer / MAGNET_DURATION)),
      slowRemaining: Math.max(0, Math.min(1, this.slowTimer / SLOW_DURATION)),
      tripleLaserRemaining: Math.max(0, Math.min(1, this.tripleLaserTimer / TRIPLE_LASER_DURATION)),
      autoFire: this.autoFire,
      cameraMode: this.cameraMode,
      difficulty: this.difficulty,
      selectedShip: this.selectedShip,
      unlockedShips: [...this.unlockedShips],
      campaignCleared: this.campaignCleared,
      banner: this.banner,
      webglError: this.webglError,
    });
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.isTimeoutId) window.clearTimeout(this.frameId);
    else cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);

    if (this.renderer) {
      const el = this.renderer.domElement;
      el.removeEventListener('pointerdown', this.handlePointerDown);
      el.removeEventListener('pointermove', this.handlePointerMove);
      el.removeEventListener('pointerup', this.handlePointerUp);
      el.removeEventListener('pointercancel', this.handlePointerUp);
      el.removeEventListener('webglcontextlost', this.handleContextLost);
      el.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }

    this.clearDynamicEntities();
    this.rockGeos.forEach((g) => g.dispose());
    this.debrisGeo?.dispose();
    this.laserCoreGeo?.dispose();
    this.laserSheathGeo?.dispose();
    this.laserCoreMat?.dispose();
    this.laserSheathCyan?.dispose();
    this.laserSheathGold?.dispose();
    this.laserSheathHeavy?.dispose();
    this.laserSheathEmerald?.dispose();
    this.laserSheathViolet?.dispose();
    this.asteroidMatSmall?.dispose();
    this.asteroidMatHeavy?.dispose();
    this.lavaGeos.forEach((g) => g.dispose());
    this.lavaMats.forEach((m) => m.dispose());
    this.shockwaveGeo?.dispose();
    if (this.bgPhotoTex) {
      this.bgPhotoTex.dispose();
      this.bgPhotoTex = null;
    }
    if (this.planetGroup) {
      this.planetGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        } else if (obj instanceof THREE.Sprite) {
          obj.material.dispose();
        }
      });
      this.planetGroup = null;
    }
    if (this.starfield) {
      this.starfield.geometry.dispose();
      (this.starfield.material as THREE.Material).dispose();
      this.starfield = null;
    }
    if (this.accentStarfield) {
      this.accentStarfield.geometry.dispose();
      (this.accentStarfield.material as THREE.Material).dispose();
      this.accentStarfield = null;
    }
    this.sound.setMusicMood('off');
    this.sideBelt?.geometry.dispose();
    this.embers?.geometry.dispose();
    if (this.embers?.material instanceof THREE.Material) this.embers.material.dispose();
    this.textures?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
