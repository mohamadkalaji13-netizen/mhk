export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type CameraMode = 'chase' | 'tactical';

export type ShipId =
  | 'explorer'
  | 'falcon'
  | 'comet'
  | 'vanguard'
  | 'titan'
  | 'phoenix'
  | 'phantom'
  | 'nova';

export interface ShipConfig {
  id: ShipId;
  name: string;
  perk: string;
  tags: string[];
  price: number;
  legacyUnlockBest: number; // preserves previously unlocked ships
  accent: string;
  fireRateMult: number; // <1 is faster
  speedMult: number; // >1 is more agile
  laserDamage?: number; // default 1
  startsWithShield?: boolean;
  shieldRegenPerWave?: boolean;
  startsWithTripleLaser?: boolean;
  bonusLives?: number;
  magnetBonus?: number;
  coinMult?: number;
  scoreMult?: number;
  hitboxScale?: number; // <1 smaller collision box for dodging
}

export const SHIPS: ShipConfig[] = [
  {
    id: 'explorer',
    name: 'المستكشف',
    perk: 'هيكل فولاذي متوازن للانطلاق',
    tags: ['متوازنة'],
    price: 0,
    legacyUnlockBest: 0,
    accent: '#c27a1a',
    fireRateMult: 1.0,
    speedMult: 1.0,
  },
  {
    id: 'falcon',
    name: 'الصقر',
    perk: 'سرعة مناورة أعلى + ليزر أسرع',
    tags: ['مناورة +18%', 'ليزر أسرع'],
    price: 180,
    legacyUnlockBest: 250,
    accent: '#2579a8',
    fireRateMult: 0.88,
    speedMult: 1.18,
  },
  {
    id: 'comet',
    name: 'الشهاب',
    perk: 'مغناطيس دائم + 25% عملات إضافية',
    tags: ['مغناطيس دائم', 'عملات +25%'],
    price: 360,
    legacyUnlockBest: 600,
    accent: '#a8364e',
    fireRateMult: 0.92,
    speedMult: 1.06,
    magnetBonus: 1.45,
    coinMult: 1.25,
  },
  {
    id: 'vanguard',
    name: 'الطليعة',
    perk: 'درع طاقة يتجدد مع كل موجة جديدة',
    tags: ['درع متجدد', 'ليزر سريع'],
    price: 650,
    legacyUnlockBest: Infinity,
    accent: '#247f63',
    fireRateMult: 0.84,
    speedMult: 1.06,
    startsWithShield: true,
    shieldRegenPerWave: true,
  },
  {
    id: 'titan',
    name: 'الجبار',
    perk: 'مدفع ثقيل بضرر مضاعف + حياة إضافية',
    tags: ['ضرر ×2', 'حياة +1'],
    price: 950,
    legacyUnlockBest: Infinity,
    accent: '#9b3a2e',
    fireRateMult: 0.96,
    speedMult: 0.96,
    bonusLives: 1,
    laserDamage: 2,
  },
  {
    id: 'phoenix',
    name: 'العنقاء',
    perk: 'ليزر ثلاثي مبدئي + درع + 50% عملات',
    tags: ['ليزر ثلاثي', 'عملات +50%', 'درع بداية'],
    price: 1300,
    legacyUnlockBest: Infinity,
    accent: '#b85a1c',
    fireRateMult: 0.86,
    speedMult: 1.2,
    startsWithShield: true,
    startsWithTripleLaser: true,
    coinMult: 1.5,
  },
  {
    id: 'phantom',
    name: 'الشبح',
    perk: 'تفادي أسهل + نقاط +25% + درع متجدد',
    tags: ['تفادي +22%', 'نقاط +25%', 'مناورة +28%'],
    price: 1750,
    legacyUnlockBest: Infinity,
    accent: '#3e5e8a',
    fireRateMult: 0.78,
    speedMult: 1.28,
    hitboxScale: 0.78,
    scoreMult: 1.25,
    startsWithShield: true,
    shieldRegenPerWave: true,
  },
  {
    id: 'nova',
    name: 'نوفا',
    perk: 'أسطورة الفضاء: ضرر ×2 وحياة +2 وكل المزايا',
    tags: ['ضرر ×2', 'حياة +2', 'درع متجدد', 'عملات +50%'],
    price: 2400,
    legacyUnlockBest: Infinity,
    accent: '#6f429c',
    fireRateMult: 0.74,
    speedMult: 1.18,
    startsWithShield: true,
    shieldRegenPerWave: true,
    bonusLives: 2,
    magnetBonus: 1.45,
    laserDamage: 2,
    coinMult: 1.5,
    scoreMult: 1.25,
  },
];

export type MissionKind = 'stars' | 'asteroids' | 'coins';

export interface WaveMission {
  kind: MissionKind;
  label: string;
  target: number;
  progress: number;
  completed: boolean;
  rewardCoins: number;
}

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  speedMultiplier: number;
  spawnIntervalBase: number;
  spawnIntervalMin: number;
  meteorChanceBase: number;
  meteorChanceMax: number;
  startingLives: number;
  bossHpScale: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'سهل',
    speedMultiplier: 0.85,
    spawnIntervalBase: 0.96,
    spawnIntervalMin: 0.42,
    meteorChanceBase: 0.42,
    meteorChanceMax: 0.58,
    startingLives: 4,
    bossHpScale: 0.95,
  },
  normal: {
    id: 'normal',
    label: 'متوسط',
    speedMultiplier: 1.0,
    spawnIntervalBase: 0.78,
    spawnIntervalMin: 0.3,
    meteorChanceBase: 0.5,
    meteorChanceMax: 0.66,
    startingLives: 3,
    bossHpScale: 1.25,
  },
  hard: {
    id: 'hard',
    label: 'صعب',
    speedMultiplier: 1.22,
    spawnIntervalBase: 0.64,
    spawnIntervalMin: 0.24,
    meteorChanceBase: 0.56,
    meteorChanceMax: 0.74,
    startingLives: 3,
    bossHpScale: 1.6,
  },
};

export interface BannerNotice {
  id: number;
  text: string;
  tone: 'gold' | 'danger' | 'info';
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  best: number;
  isNewBest: boolean;
  lives: number;
  maxLives: number;
  wave: number;
  waveProgress: number; // 0..1 toward boss encounter
  goalWave: number; // campaign victory target wave (5)
  mission: WaveMission;
  coins: number; // persistent total currency balance
  runCoins: number; // earned in current run
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossesDefeated: number;
  asteroidsDestroyed: number;
  combo: number;
  maxCombo: number;
  comboProgress: number; // 0..1
  starsCaught: number;
  nearMissCount: number;
  totalStars: number;
  hasShield: boolean;
  magnetRemaining: number; // 0..1
  slowRemaining: number; // 0..1
  tripleLaserRemaining: number; // 0..1
  autoFire: boolean;
  cameraMode: CameraMode;
  difficulty: Difficulty;
  selectedShip: ShipId;
  unlockedShips: ShipId[];
  campaignCleared: boolean;
  banner: BannerNotice | null;
  webglError: boolean;
}

export const STORAGE_KEYS = {
  best: 'starBest',
  muted: 'starSoundMuted',
  musicMuted: 'starMusicMuted',
  difficulty: 'starDifficulty',
  ship: 'starSelectedShip',
  totalStars: 'starTotalCaught',
  camera: 'starCameraMode',
  autoFire: 'starAutoFire',
  coins: 'starCoins',
  unlockedShips: 'starUnlockedShips',
  campaignCleared: 'starCampaignCleared',
} as const;
