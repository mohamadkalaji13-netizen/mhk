import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crosshair,
  Flame,
  Lock,
  Music,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import appIconUrl from '@/src/assets/images/app_icon_emblem_1798574424508.jpg';
import {
  AsteroidEmblemIcon,
  ChronoIcon,
  CoinEmblemIcon,
  DragonBossIcon,
  HeartCrystalIcon,
  LaserBoltIcon,
  MagnetCoilIcon,
  MissionTargetIcon,
  ShieldCrestIcon,
  ShipEmblem,
  StarEmblemIcon,
  TrophyEmblemIcon,
} from './components/GameIcons';
import { StarHunter3DEngine } from './game/engine3d';
import { SoundEngine } from './game/sound';
import { PWAInstallButton } from './components/PWAInstallButton';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  CameraMode,
  DIFFICULTIES,
  Difficulty,
  HudSnapshot,
  SHIPS,
  ShipId,
  STORAGE_KEYS,
} from './game/types';

function readStorageNumber(key: string, fallback: number): number {
  try {
    const val = Number(localStorage.getItem(key));
    return Number.isFinite(val) && val >= 0 ? val : fallback;
  } catch {
    return fallback;
  }
}

function readStorageBool(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
}

function readStorageDifficulty(): Difficulty {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.difficulty);
    if (raw === 'easy' || raw === 'normal' || raw === 'hard') return raw;
  } catch {
    // ignore storage errors
  }
  return 'normal';
}

function readStorageCamera(): CameraMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.camera);
    if (raw === 'chase' || raw === 'tactical') return raw;
  } catch {
    // ignore storage errors
  }
  return 'chase';
}

function readStorageUnlockedShips(best: number): ShipId[] {
  const validIds = new Set<ShipId>(SHIPS.map((s) => s.id));
  const unlocked = new Set<ShipId>(['explorer']);
  // Preserve ships previously earned via legacy high-score threshold
  for (const s of SHIPS) {
    if (best >= s.legacyUnlockBest) unlocked.add(s.id);
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.unlockedShips);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (validIds.has(id as ShipId)) unlocked.add(id as ShipId);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return Array.from(unlocked);
}

function readStorageShip(unlocked: ShipId[]): ShipId {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ship) as ShipId | null;
    if (raw && unlocked.includes(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'explorer';
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE_MENU',
  score: 0,
  best: 0,
  isNewBest: false,
  lives: 3,
  maxLives: 3,
  wave: 1,
  waveProgress: 0,
  goalWave: 5,
  mission: {
    kind: 'stars',
    label: 'اجمع 8 نجوم',
    target: 8,
    progress: 0,
    completed: false,
    rewardCoins: 35,
  },
  coins: 0,
  runCoins: 0,
  bossActive: false,
  bossName: '',
  bossHp: 0,
  bossMaxHp: 1,
  bossesDefeated: 0,
  asteroidsDestroyed: 0,
  combo: 0,
  maxCombo: 0,
  comboProgress: 0,
  starsCaught: 0,
  nearMissCount: 0,
  totalStars: 0,
  hasShield: false,
  magnetRemaining: 0,
  slowRemaining: 0,
  tripleLaserRemaining: 0,
  autoFire: true,
  cameraMode: 'chase',
  difficulty: 'normal',
  selectedShip: 'explorer',
  unlockedShips: ['explorer'],
  campaignCleared: false,
  banner: null,
  webglError: false,
};

function getMultiplier(combo: number): number {
  if (combo >= 12) return 5;
  if (combo >= 8) return 4;
  if (combo >= 5) return 3;
  if (combo >= 2) return 2;
  return 1;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StarHunter3DEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const { isOnline } = usePWAInstall();

  const [muted, setMuted] = useState<boolean>(() =>
    readStorageBool(STORAGE_KEYS.muted, false)
  );
  const [musicMuted, setMusicMuted] = useState<boolean>(() =>
    readStorageBool(STORAGE_KEYS.musicMuted, false)
  );
  const [shopOpen, setShopOpen] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const diff = readStorageDifficulty();
    const best = readStorageNumber(STORAGE_KEYS.best, 0);
    const totalStars = readStorageNumber(STORAGE_KEYS.totalStars, 0);
    const coins = readStorageNumber(STORAGE_KEYS.coins, 0);
    const unlockedShips = readStorageUnlockedShips(best);
    const ship = readStorageShip(unlockedShips);
    const campaignCleared = readStorageBool(STORAGE_KEYS.campaignCleared, false);
    const cameraMode = readStorageCamera();
    const autoFire = readStorageBool(STORAGE_KEYS.autoFire, true);
    const shipCfg = SHIPS.find((s) => s.id === ship) || SHIPS[0];
    const startLives = DIFFICULTIES[diff].startingLives + (shipCfg.bonusLives ?? 0);
    return {
      ...INITIAL_HUD,
      best,
      totalStars,
      coins,
      difficulty: diff,
      selectedShip: ship,
      unlockedShips,
      campaignCleared,
      cameraMode,
      autoFire,
      lives: startLives,
      maxLives: startLives,
    };
  });

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialBest = readStorageNumber(STORAGE_KEYS.best, 0);
    const initialDiff = readStorageDifficulty();
    const initialMuted = readStorageBool(STORAGE_KEYS.muted, false);
    const initialMusicMuted = readStorageBool(STORAGE_KEYS.musicMuted, false);
    const initialTotalStars = readStorageNumber(STORAGE_KEYS.totalStars, 0);
    const initialCoins = readStorageNumber(STORAGE_KEYS.coins, 0);
    const initialUnlockedShips = readStorageUnlockedShips(initialBest);
    const initialShip = readStorageShip(initialUnlockedShips);
    const initialCampaignCleared = readStorageBool(STORAGE_KEYS.campaignCleared, false);
    const initialCamera = readStorageCamera();
    const initialAutoFire = readStorageBool(STORAGE_KEYS.autoFire, true);

    const sound = new SoundEngine(initialMuted, initialMusicMuted);
    soundRef.current = sound;

    let lastSavedBest = initialBest;
    let lastSavedTotalStars = initialTotalStars;
    let lastSavedCoins = initialCoins;
    let lastSavedUnlockedKey = initialUnlockedShips.join(',');
    let lastSavedCleared = initialCampaignCleared;
    let lastSavedCamera = initialCamera;

    const engine = new StarHunter3DEngine(
      mount,
      (snapshot) => {
        setHud(snapshot);
        if (snapshot.best > lastSavedBest) {
          lastSavedBest = snapshot.best;
          try {
            localStorage.setItem(STORAGE_KEYS.best, String(snapshot.best));
          } catch {
            // ignore storage errors
          }
        }
        if (snapshot.totalStars > lastSavedTotalStars) {
          lastSavedTotalStars = snapshot.totalStars;
          try {
            localStorage.setItem(
              STORAGE_KEYS.totalStars,
              String(snapshot.totalStars)
            );
          } catch {
            // ignore storage errors
          }
        }
        if (snapshot.coins !== lastSavedCoins) {
          lastSavedCoins = snapshot.coins;
          try {
            localStorage.setItem(STORAGE_KEYS.coins, String(snapshot.coins));
          } catch {
            // ignore storage errors
          }
        }
        const unlockedKey = snapshot.unlockedShips.join(',');
        if (unlockedKey !== lastSavedUnlockedKey) {
          lastSavedUnlockedKey = unlockedKey;
          try {
            localStorage.setItem(
              STORAGE_KEYS.unlockedShips,
              JSON.stringify(snapshot.unlockedShips)
            );
          } catch {
            // ignore storage errors
          }
        }
        if (snapshot.campaignCleared && !lastSavedCleared) {
          lastSavedCleared = true;
          try {
            localStorage.setItem(STORAGE_KEYS.campaignCleared, 'true');
          } catch {
            // ignore storage errors
          }
        }
        if (snapshot.cameraMode !== lastSavedCamera) {
          lastSavedCamera = snapshot.cameraMode;
          try {
            localStorage.setItem(STORAGE_KEYS.camera, snapshot.cameraMode);
          } catch {
            // ignore storage errors
          }
        }
      },
      {
        best: initialBest,
        difficulty: initialDiff,
        ship: initialShip,
        unlockedShips: initialUnlockedShips,
        coins: initialCoins,
        campaignCleared: initialCampaignCleared,
        totalStars: initialTotalStars,
        cameraMode: initialCamera,
        autoFire: initialAutoFire,
        sound,
      }
    );

    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = () => {
    const sound = soundRef.current;
    if (!sound) return;
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
    try {
      localStorage.setItem(STORAGE_KEYS.muted, String(nextMuted));
    } catch {
      // ignore storage errors
    }
    if (!nextMuted) {
      sound.unlock();
      sound.playStar(1);
    }
  };

  const handleToggleMusic = () => {
    const sound = soundRef.current;
    if (!sound) return;
    const nextMusicMuted = sound.toggleMusicMute();
    setMusicMuted(nextMusicMuted);
    try {
      localStorage.setItem(STORAGE_KEYS.musicMuted, String(nextMusicMuted));
    } catch {
      // ignore storage errors
    }
    if (!nextMusicMuted && !muted) {
      sound.unlock();
    }
  };

  const handleDifficultyChange = (diff: Difficulty) => {
    engineRef.current?.setDifficulty(diff);
    try {
      localStorage.setItem(STORAGE_KEYS.difficulty, diff);
    } catch {
      // ignore storage errors
    }
  };

  const handleShipAction = (shipId: ShipId, unlocked: boolean) => {
    if (unlocked) {
      engineRef.current?.setShip(shipId);
      soundRef.current?.unlock();
      soundRef.current?.playStar(2);
      try {
        localStorage.setItem(STORAGE_KEYS.ship, shipId);
      } catch {
        // ignore storage errors
      }
      return;
    }
    const ok = engineRef.current?.purchaseShip(shipId);
    if (ok) {
      try {
        localStorage.setItem(STORAGE_KEYS.ship, shipId);
      } catch {
        // ignore storage errors
      }
    }
  };

  const handleToggleCamera = () => {
    engineRef.current?.toggleCameraMode();
  };

  const handleToggleAutoFire = () => {
    const next = !hud.autoFire;
    engineRef.current?.setAutoFire(next);
    try {
      localStorage.setItem(STORAGE_KEYS.autoFire, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleStart = () => {
    setShopOpen(false);
    engineRef.current?.startGame();
  };
  const handleContinueEndless = () => engineRef.current?.continueEndless();
  const handlePauseToggle = () => engineRef.current?.togglePause();
  const handleReturnToMenu = () => {
    setShopOpen(false);
    engineRef.current?.returnToMenu();
  };
  const handleOpenShopFromModal = () => {
    engineRef.current?.returnToMenu();
    setShopOpen(true);
  };

  const activeShipCfg = SHIPS.find((s) => s.id === hud.selectedShip) || SHIPS[0];
  const hasAffordableLockedShip = SHIPS.some(
    (s) => !hud.unlockedShips.includes(s.id) && hud.coins >= s.price
  );

  const multiplier = getMultiplier(hud.combo);

  return (
    <div
      dir="rtl"
      className="relative h-dvh w-full overflow-hidden bg-[#07050c] text-slate-100 select-none"
    >
      {/* Dedicated Full-Bleed WebGL Canvas Container (zero React sibling clutter inside) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full cursor-ew-resize"
      />

      {/* Graceful WebGL fallback */}
      {hud.webglError && (
        <div className="relative z-30 flex h-full w-full flex-col items-center justify-center bg-[#09060d] px-6 text-center">
          <Flame className="mb-3 h-10 w-10 text-amber-400" />
          <h2 className="font-display text-2xl font-extrabold text-white">
            تعذر تشغيل العرض ثلاثي الأبعاد
          </h2>
          <p className="mt-2 max-w-sm text-sm text-slate-300">
            يبدو أن متصفحك أو جهازك لا يدعم WebGL حاليًا. جرّب فتح اللعبة في متصفح Chrome أو Safari حديث مع تفعيل التسريع الرسومي.
          </p>
        </div>
      )}

      {/* Semantic Overlay Shell (no backdrop-filter over WebGL!) */}
      {!hud.webglError && (
        <div className="safe-area-shell pointer-events-none relative z-10 flex h-full w-full flex-col justify-between">
          {/* TOP BAR */}
          <header className="pointer-events-auto mx-auto flex w-full max-w-3xl items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0b070e]/82 px-3 py-2 sm:px-4">
            {/* Brand emblem + Title + Wave */}
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={appIconUrl}
                alt="شعار صائد النجوم"
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg border border-amber-300/35 object-cover shrink-0 shadow-[0_0_12px_rgba(251,191,36,0.22)]"
              />
              <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-amber-300 whitespace-nowrap shrink-0">
                صائد النجوم
              </span>
              {hud.phase !== 'TITLE_MENU' && (
                <div className="hidden xs:flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap shrink-0">
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="tabular-nums">
                    موجة {hud.wave}
                    {hud.wave <= hud.goalWave && !hud.campaignCleared ? `/${hud.goalWave}` : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Center Hearts / Score / Coins */}
            {hud.phase !== 'TITLE_MENU' ? (
              <div className="flex items-center gap-2 shrink-0">
                <div
                  className="flex items-center gap-0.5 sm:gap-1"
                  aria-label={`الحياة: ${hud.lives} من ${hud.maxLives}`}
                >
                  {Array.from({ length: hud.maxLives }).map((_, idx) => (
                    <HeartCrystalIcon
                      key={idx}
                      filled={idx < hud.lives}
                      className={`h-4 w-4 sm:h-[18px] sm:w-[18px] transition-transform duration-200 ${
                        idx < hud.lives ? 'scale-100' : 'scale-90 opacity-60'
                      }`}
                    />
                  ))}
                </div>
                <span aria-hidden="true" className="text-slate-600 hidden sm:inline">|</span>
                <span className="flex items-center gap-1 font-display text-base sm:text-lg font-extrabold text-white tabular-nums leading-none">
                  <StarEmblemIcon className="h-3.5 w-3.5 shrink-0" />
                  {hud.score}
                </span>
                <span className="hidden sm:flex items-center gap-1 font-display text-sm font-bold text-emerald-300 tabular-nums leading-none">
                  <CoinEmblemIcon className="h-3.5 w-3.5 shrink-0" />
                  {hud.coins}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-xs tabular-nums whitespace-nowrap shrink-0">
                <span className="inline-flex items-center gap-1 font-display text-sm font-extrabold text-emerald-300">
                  <CoinEmblemIcon className="h-4 w-4" />
                  {hud.coins}
                </span>
                {hud.best > 0 && (
                  <span className="hidden sm:inline text-amber-300/95">
                    الأعلى: {hud.best}
                  </span>
                )}
              </div>
            )}

            {/* Functional Right Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {hud.phase === 'TITLE_MENU' && <PWAInstallButton />}
              <button
                type="button"
                onClick={handleToggleCamera}
                aria-label="تبديل زاوية الكاميرا"
                title="تبديل زاوية الكاميرا (C)"
                className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/6 px-2.5 text-xs font-medium text-slate-200 hover:bg-white/12 hover:text-white active:scale-95 transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Camera className="h-4 w-4 text-amber-300" />
                <span className="hidden sm:inline">
                  {hud.cameraMode === 'chase' ? 'خلفية' : 'علوية'}
                </span>
              </button>
              {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
                <button
                  type="button"
                  onClick={handlePauseToggle}
                  aria-label={hud.phase === 'PAUSED' ? 'متابعة' : 'إيقاف مؤقت'}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-slate-200 hover:bg-white/12 hover:text-white active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  {hud.phase === 'PAUSED' ? (
                    <Play className="h-4 w-4 fill-current" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleMusic}
                aria-label={musicMuted || muted ? 'تشغيل الموسيقى' : 'إيقاف الموسيقى'}
                title={musicMuted || muted ? 'تشغيل الموسيقى الخلفية' : 'إيقاف الموسيقى الخلفية'}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-slate-200 hover:bg-white/12 hover:text-white active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Music
                  className={`h-4 w-4 ${
                    musicMuted || muted ? 'text-slate-500 opacity-60' : 'text-amber-300'
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-slate-200 hover:bg-white/12 hover:text-white active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-slate-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </header>

          {/* CENTER STATUS ZONE (Boss bar, wave banner, combo strip — never blocks ship!) */}
          <div className="mx-auto mt-2 flex w-full max-w-md flex-col items-center gap-2">
            {/* Boss Health Bar */}
            {hud.phase === 'PLAYING' && hud.bossActive && (
              <div className="w-full rounded-xl border border-orange-500/40 bg-[#1a0906]/90 px-3.5 py-2">
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="flex items-center gap-1.5 text-orange-300">
                    <DragonBossIcon className="h-4.5 w-4.5 shrink-0" />
                    {hud.bossName}
                  </span>
                  <span className="tabular-nums text-amber-200">
                    {hud.bossHp}/{hud.bossMaxHp}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/50">
                  <div
                    className="h-full bg-gradient-to-l from-amber-300 via-orange-500 to-red-600 transition-[width] duration-100"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Wave Mission Objective Card + Progress Hairline (when boss not active) */}
            {hud.phase === 'PLAYING' && !hud.bossActive && (
              <div className="flex w-full max-w-[300px] flex-col items-center gap-1.5">
                <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-[#050b18]/86 px-3 py-1.5 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-sky-100 min-w-0 truncate">
                    <MissionTargetIcon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{hud.mission.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0 tabular-nums">
                    <span className="font-display font-bold text-white">
                      {hud.mission.progress}/{hud.mission.target}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-300">
                      +{hud.mission.rewardCoins}
                      <CoinEmblemIcon className="h-3 w-3" />
                    </span>
                  </span>
                </div>
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-l from-emerald-300 via-sky-400 to-amber-300 transition-[width] duration-150"
                    style={{
                      width: `${Math.round(
                        Math.max(
                          hud.waveProgress * 100,
                          (hud.mission.progress / Math.max(1, hud.mission.target)) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Active Combo & Power-up Strip (visible during both normal waves and boss battles!) */}
            {hud.phase === 'PLAYING' &&
              (hud.combo >= 2 ||
                hud.tripleLaserRemaining > 0 ||
                hud.slowRemaining > 0 ||
                hud.hasShield ||
                hud.magnetRemaining > 0) && (
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-white/8 bg-[#0b070e]/72 px-3 py-1 text-xs font-medium">
                  {hud.combo >= 2 && (
                    <span className="inline-flex items-center gap-1 font-display font-bold text-amber-300 tabular-nums">
                      <StarEmblemIcon className="h-3.5 w-3.5" />
                      ×{multiplier}
                    </span>
                  )}
                  {hud.tripleLaserRemaining > 0 && (
                    <span className="inline-flex items-center gap-1 text-sky-300 tabular-nums">
                      <LaserBoltIcon triple className="h-4 w-4" />
                      {Math.ceil(hud.tripleLaserRemaining * 10)}ث
                    </span>
                  )}
                  {hud.slowRemaining > 0 && (
                    <span className="inline-flex items-center gap-1 text-violet-300 tabular-nums">
                      <ChronoIcon className="h-4 w-4" />
                      {Math.ceil(hud.slowRemaining * 5.5)}ث
                    </span>
                  )}
                  {hud.hasShield && (
                    <span className="inline-flex items-center gap-1 text-sky-300">
                      <ShieldCrestIcon className="h-4 w-4" />
                      درع
                    </span>
                  )}
                  {hud.magnetRemaining > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                      <MagnetCoilIcon className="h-4 w-4" />
                      {Math.ceil(hud.magnetRemaining * 7)}ث
                    </span>
                  )}
                </div>
              )}

            {/* Transient Banner Notice */}
            {hud.phase === 'PLAYING' && hud.banner && (
              <div
                key={hud.banner.id}
                className={`animate-overlay-in rounded-xl border px-4 py-1.5 font-display text-sm sm:text-base font-extrabold ${
                  hud.banner.tone === 'danger'
                    ? 'border-orange-500/45 bg-[#290c06]/92 text-orange-300'
                    : hud.banner.tone === 'info'
                      ? 'border-sky-400/40 bg-[#071828]/92 text-sky-200'
                      : 'border-amber-400/40 bg-[#201407]/92 text-amber-300'
                }`}
              >
                {hud.banner.text}
              </div>
            )}
          </div>

          <div className="flex-1" />

          {/* BOTTOM CONTROL DOCK: TITLE MENU (leaves center 3D ship completely unobstructed!) */}
          {hud.phase === 'TITLE_MENU' && (
            <div className="pointer-events-auto animate-overlay-in mx-auto w-full max-w-[460px] rounded-2xl border border-white/12 bg-[#0b070e]/90 p-4 sm:p-5 text-center shadow-[0_20px_60px_-15px_rgba(0,0,0,0.85)]">
              <div className="flex items-center justify-between gap-2.5 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={appIconUrl}
                    alt=""
                    aria-hidden="true"
                    className="h-11 w-11 rounded-xl border border-amber-300/40 object-cover shrink-0 shadow-[0_6px_20px_rgba(245,158,11,0.28)]"
                  />
                  <div className="text-right min-w-0">
                    <h1 className="font-display text-lg sm:text-xl font-extrabold text-white whitespace-nowrap leading-tight">
                      حزام الكويكبات الناري
                    </h1>
                    <p className="text-[11px] text-amber-300/90 tabular-nums whitespace-nowrap">
                      الأعلى: {hud.best} · النجوم: {hud.totalStars}
                    </p>
                  </div>
                </div>
              </div>

              {/* Active Ship Summary + Hangar Shop button */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShipEmblem id={activeShipCfg.id} className="h-10 w-10 shrink-0" />
                  <div className="text-right min-w-0">
                    <div className="font-display text-sm font-bold text-white truncate">
                      {activeShipCfg.name}
                    </div>
                    <div className="text-[11px] text-slate-300/90 truncate">
                      {activeShipCfg.perk}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    hasAffordableLockedShip
                      ? 'border-emerald-400/55 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/28'
                      : 'border-white/14 bg-white/8 text-slate-100 hover:bg-white/14'
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>المتجر</span>
                  {hasAffordableLockedShip && (
                    <span className="rounded-md bg-emerald-400 px-1 text-[10px] font-extrabold text-slate-950">
                      جديد
                    </span>
                  )}
                </button>
              </div>

              {/* Difficulty + Play row */}
              <div className="mt-3 flex flex-wrap sm:flex-nowrap items-center gap-2">
                <div
                  role="radiogroup"
                  aria-label="مستوى الصعوبة"
                  className="flex flex-1 items-center gap-1 rounded-xl border border-white/10 bg-black/35 p-1"
                >
                  {(['easy', 'normal', 'hard'] as Difficulty[]).map((diffId) => {
                    const selected = hud.difficulty === diffId;
                    return (
                      <button
                        key={diffId}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleDifficultyChange(diffId)}
                        className={`flex-1 min-h-[38px] px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                          selected
                            ? 'bg-white/16 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {DIFFICULTIES[diffId].label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-amber-400 px-7 py-2.5 font-display text-base font-extrabold text-slate-950 hover:bg-amber-300 active:scale-[0.97] transition cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                >
                  <Play className="h-4 w-4 fill-slate-950" />
                  ابدأ اللعب
                </button>
              </div>

              <p className="mt-3 text-[11px] text-slate-400">
                اسحب للتحرك · ليزر لتدمير النيازك · C لتبديل الكاميرا
                {!isOnline && (
                  <>
                    <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                    <span className="text-amber-300">دون اتصال</span>
                  </>
                )}
              </p>
            </div>
          )}

          {/* BOTTOM ACTION BAR DURING ACTIVE PLAY */}
          {hud.phase === 'PLAYING' && (
            <div className="pointer-events-auto mx-auto flex w-full max-w-md items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={handleToggleAutoFire}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                  hud.autoFire
                    ? 'border-sky-400/45 bg-[#092030]/88 text-sky-200'
                    : 'border-white/10 bg-[#0b070e]/80 text-slate-300 hover:text-white'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {hud.autoFire ? 'ليزر تلقائي: مفعل' : 'ليزر تلقائي: متوقف'}
              </button>

              {!hud.autoFire ? (
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setManualFiring(true)}
                  onPointerUp={() => engineRef.current?.setManualFiring(false)}
                  onPointerCancel={() => engineRef.current?.setManualFiring(false)}
                  onPointerLeave={() => engineRef.current?.setManualFiring(false)}
                  className="inline-flex h-12 min-w-[116px] items-center justify-center gap-2 rounded-xl border border-amber-300/60 bg-amber-400 px-5 font-display text-sm font-extrabold text-slate-950 active:scale-95 transition cursor-pointer"
                >
                  <LaserBoltIcon triple={hud.tripleLaserRemaining > 0} className="h-4 w-4" />
                  إطلاق
                </button>
              ) : (
                <span className="text-[11px] text-slate-300/80 whitespace-nowrap">
                  اسحب للتحرك · C للكاميرا
                </span>
              )}
            </div>
          )}

          {/* PAUSED MODAL */}
          {hud.phase === 'PAUSED' && (
            <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#060409]/76 p-4">
              <div className="animate-overlay-in w-full max-w-xs rounded-2xl border border-white/12 bg-[#0d0810] p-6 text-center shadow-2xl">
                <h2 className="font-display text-3xl font-extrabold text-white">
                  تم الإيقاف
                </h2>
                <p className="mt-2 text-sm text-slate-300 tabular-nums">
                  النقاط: {hud.score}
                  <span aria-hidden="true" className="mx-2 text-slate-500">·</span>
                  الموجة {hud.wave}
                </p>

                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handlePauseToggle}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 font-display text-base font-extrabold text-slate-950 hover:bg-amber-300 active:scale-[0.98] transition cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    متابعة اللعب
                  </button>
                  <button
                    type="button"
                    onClick={handleStart}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/6 px-6 py-2.5 text-sm font-bold text-slate-100 hover:bg-white/12 transition cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    إعادة الجولة
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnToMenu}
                    className="mt-1 min-h-[38px] text-sm font-medium text-slate-400 hover:text-slate-200 transition cursor-pointer"
                  >
                    القائمة الرئيسية
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SHIP HANGAR & COIN SHOP MODAL */}
          {shopOpen && hud.phase === 'TITLE_MENU' && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ship-shop-title"
              className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#030612]/82 p-4"
              onClick={() => setShopOpen(false)}
            >
              <div
                dir="rtl"
                className="animate-overlay-in flex max-h-[88dvh] w-full max-w-md flex-col rounded-2xl border border-white/12 bg-[#070d1f] p-4 sm:p-5 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h2
                      id="ship-shop-title"
                      className="font-display text-lg font-extrabold text-white"
                    >
                      متجر المركبات ({hud.unlockedShips.length}/{SHIPS.length})
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      لكل مركبة قدرات ومزايا قتالية خاصة
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 font-display text-sm font-extrabold text-emerald-300 tabular-nums">
                      <CoinEmblemIcon className="h-4 w-4" />
                      {hud.coins}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShopOpen(false)}
                      aria-label="إغلاق المتجر"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-2 overflow-y-auto pr-0.5">
                  {SHIPS.map((ship) => {
                    const unlocked = hud.unlockedShips.includes(ship.id);
                    const active = hud.selectedShip === ship.id;
                    const canAfford = hud.coins >= ship.price;
                    return (
                      <div
                        key={ship.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                          active
                            ? 'border-amber-300/60 bg-white/10'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ShipEmblem id={ship.id} className="h-11 w-11 shrink-0" />
                          <div className="text-right min-w-0">
                            <div className="font-display text-sm font-bold text-white truncate">
                              {ship.name}
                            </div>
                            <div className="text-[11px] text-slate-300/90 leading-snug">
                              {ship.perk}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {ship.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-md border border-white/10 bg-black/30 px-1.5 py-0.5 text-[10px] font-medium text-sky-200"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {active ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-200 whitespace-nowrap">
                            <Check className="h-3.5 w-3.5" />
                            مفعّلة
                          </span>
                        ) : unlocked ? (
                          <button
                            type="button"
                            onClick={() => handleShipAction(ship.id, true)}
                            className="shrink-0 rounded-xl border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/20 active:scale-95 transition cursor-pointer whitespace-nowrap"
                          >
                            اختيار
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleShipAction(ship.id, false)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold tabular-nums transition whitespace-nowrap ${
                              canAfford
                                ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 active:scale-95 cursor-pointer'
                                : 'border border-white/8 bg-black/30 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {!canAfford && <Lock className="h-3 w-3" />}
                            <CoinEmblemIcon className="h-3.5 w-3.5" />
                            {ship.price}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* CAMPAIGN VICTORY MODAL (Wave 5 Grand Boss defeated!) */}
          {hud.phase === 'VICTORY' && (
            <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#030612]/80 p-4">
              <div className="animate-overlay-in w-full max-w-sm rounded-2xl border border-amber-300/40 bg-[#070d1f] p-6 text-center shadow-2xl">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/35 bg-amber-400/12">
                  <TrophyEmblemIcon className="h-7 w-7" />
                </div>
                <p className="text-xs font-bold text-emerald-300">
                  أكملت جميع الموجات الخمس!
                </p>
                <h2 className="mt-1 font-display text-3xl font-extrabold text-white">
                  انتصار كوني!
                </h2>

                <div className="mt-4 flex items-center justify-center gap-4">
                  <div>
                    <div className="font-display text-4xl font-extrabold text-amber-300 tabular-nums leading-none">
                      {hud.score}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">نقطة</div>
                  </div>
                  <div className="h-10 w-px bg-white/10" />
                  <div>
                    <div className="flex items-center justify-center gap-1 font-display text-3xl font-extrabold text-emerald-300 tabular-nums leading-none">
                      +{hud.runCoins}
                      <CoinEmblemIcon className="h-5 w-5" />
                    </div>
                    <div className="mt-1 text-xs text-slate-400">عملة جديدة</div>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleContinueEndless}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 font-display text-base font-extrabold text-slate-950 hover:bg-amber-300 active:scale-[0.97] transition cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    متابعة التحدي اللانهائي
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenShopFromModal}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/14 px-6 py-2.5 text-sm font-bold text-emerald-200 hover:bg-emerald-500/24 transition cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    فتح متجر المركبات
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME OVER MODAL */}
          {hud.phase === 'GAME_OVER' && (
            <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#060409]/78 p-4">
              <div className="animate-overlay-in w-full max-w-sm rounded-2xl border border-white/12 bg-[#070d1f] p-6 text-center shadow-2xl">
                {hud.isNewBest && (
                  <p className="mb-1 text-xs font-bold text-amber-300">
                    رقم قياسي جديد!
                  </p>
                )}
                <h2 className="font-display text-3xl font-extrabold text-white">
                  انتهت الجولة
                </h2>

                <div className="mt-4 flex items-center justify-center gap-4">
                  <div>
                    <div className="font-display text-4xl font-extrabold text-amber-300 tabular-nums leading-none">
                      {hud.score}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">نقطة</div>
                  </div>
                  <div className="h-10 w-px bg-white/10" />
                  <div>
                    <div className="flex items-center justify-center gap-1 font-display text-2xl font-extrabold text-emerald-300 tabular-nums leading-none">
                      +{hud.runCoins}
                      <CoinEmblemIcon className="h-4 w-4" />
                    </div>
                    <div className="mt-1 text-xs text-slate-400">عملات الجولة</div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-4 divide-x divide-x-reverse divide-white/10 border-y border-white/10 py-3">
                  <div className="flex flex-col items-center gap-0.5 px-1">
                    <AsteroidEmblemIcon className="h-4 w-4 mb-0.5" />
                    <div className="font-display text-base font-bold text-white tabular-nums">
                      {hud.asteroidsDestroyed}
                    </div>
                    <div className="text-[11px] text-slate-400">محطمة</div>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 px-1">
                    <DragonBossIcon className="h-4 w-4 mb-0.5" />
                    <div className="font-display text-base font-bold text-orange-300 tabular-nums">
                      {hud.bossesDefeated}
                    </div>
                    <div className="text-[11px] text-slate-400">تنانين</div>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 px-1">
                    <StarEmblemIcon className="h-4 w-4 mb-0.5" />
                    <div className="font-display text-base font-bold text-sky-300 tabular-nums">
                      {hud.starsCaught}
                    </div>
                    <div className="text-[11px] text-slate-400">نجوم</div>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 px-1">
                    <TrophyEmblemIcon className="h-4 w-4 mb-0.5" />
                    <div className="font-display text-base font-bold text-amber-300 tabular-nums">
                      {hud.best}
                    </div>
                    <div className="text-[11px] text-slate-400">الأعلى</div>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleStart}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-8 py-2.5 font-display text-base font-extrabold text-slate-950 hover:bg-amber-300 active:scale-[0.97] transition cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    العب مجددًا
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleOpenShopFromModal}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/22 transition cursor-pointer"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      المتجر
                    </button>
                    <button
                      type="button"
                      onClick={handleReturnToMenu}
                      className="min-h-[40px] rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
                    >
                      القائمة الرئيسية
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
