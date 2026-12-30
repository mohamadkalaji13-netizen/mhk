import { ShipId } from '../game/types';

export function ShipEmblem({ id, className = 'h-8 w-8' }: { id: ShipId; className?: string }) {
  if (id === 'falcon') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="falconHull" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="48%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <linearGradient id="falconWing" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="65%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#0c4a6e" />
          </linearGradient>
          <linearGradient id="falconGlass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="50%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <radialGradient id="falconGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="60%" stopColor="#0ea5e9" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Twin thruster glows */}
        <ellipse cx="19.5" cy="39" rx="3.4" ry="6" fill="url(#falconGlow)" />
        <ellipse cx="28.5" cy="39" rx="3.4" ry="6" fill="url(#falconGlow)" />
        {/* Swept delta wings */}
        <path
          d="M24 14 L5 35 L15 32.5 L20 27 Z"
          fill="url(#falconWing)"
          stroke="#082f49"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M24 14 L43 35 L33 32.5 L28 27 Z"
          fill="url(#falconWing)"
          stroke="#082f49"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Wingtip plasma cannons */}
        <rect x="6.5" y="25" width="2.2" height="9" rx="1" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="0.6" />
        <rect x="39.3" y="25" width="2.2" height="9" rx="1" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="0.6" />
        {/* Armored stealth fuselage */}
        <path
          d="M24 4 L31.5 29 L29 36 L24 33.5 L19 36 L16.5 29 Z"
          fill="url(#falconHull)"
          stroke="#7dd3fc"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* Hull centerline bevel highlight */}
        <path d="M24 5.5 L28 28 L24 26 Z" fill="#cbd5e1" fillOpacity="0.28" />
        {/* Cockpit canopy with specular glint */}
        <ellipse cx="24" cy="19.5" rx="3.2" ry="6" fill="url(#falconGlass)" stroke="#0f172a" strokeWidth="0.9" />
        <path d="M22.6 15.8 C22.3 17.5 22.3 19.8 22.7 21.4" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" strokeOpacity="0.8" />
      </svg>
    );
  }

  if (id === 'comet') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="cometHull" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef3c7" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
          <linearGradient id="cometFin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="60%" stopColor="#e11d48" />
            <stop offset="100%" stopColor="#881337" />
          </linearGradient>
          <radialGradient id="cometCore" cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="55%" stopColor="#312e81" />
            <stop offset="100%" stopColor="#0f172a" />
          </radialGradient>
          <radialGradient id="cometFlame" cx="50%" cy="35%" r="55%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="50%" stopColor="#fb7185" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#e11d48" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Solar flare thruster */}
        <ellipse cx="24" cy="40" rx="5.6" ry="6.5" fill="url(#cometFlame)" />
        {/* Twin crimson swept fins */}
        <path
          d="M17.5 21 L5 36.5 L16 33 L18 28 Z"
          fill="url(#cometFin)"
          stroke="#4c0519"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M30.5 21 L43 36.5 L32 33 L30 28 Z"
          fill="url(#cometFin)"
          stroke="#4c0519"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Sculpted gold fuselage */}
        <path
          d="M24 3.5 C30.5 12.5 32 24 30.5 35 L24 33 L17.5 35 C16 24 17.5 12.5 24 3.5 Z"
          fill="url(#cometHull)"
          stroke="#78350f"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* Crimson nose cone accent */}
        <path d="M24 3.5 C26.6 7.5 28 11.2 28.5 14 L19.5 14 C20 11.2 21.4 7.5 24 3.5 Z" fill="url(#cometFin)" />
        {/* Golden energy strip */}
        <path d="M24 14 L24 33" stroke="#fef08a" strokeWidth="1.2" strokeOpacity="0.65" />
        {/* Specular highlight */}
        <path d="M20.5 16 C19.8 20.5 19.7 25.5 20.2 30" stroke="#fffbeb" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.55" />
        {/* Panoramic porthole */}
        <circle cx="24" cy="22" r="4" fill="url(#cometCore)" stroke="#fef3c7" strokeWidth="1.2" />
        <circle cx="22.7" cy="20.6" r="1.1" fill="#ffffff" fillOpacity="0.85" />
      </svg>
    );
  }

  if (id === 'vanguard') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="vanHull" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="50%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id="vanWing" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6ee7b7" />
            <stop offset="55%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
          <radialGradient id="vanGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#a7f3d0" />
            <stop offset="60%" stopColor="#10b981" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="19" cy="39.5" rx="3.4" ry="5.5" fill="url(#vanGlow)" />
        <ellipse cx="29" cy="39.5" rx="3.4" ry="5.5" fill="url(#vanGlow)" />
        {/* Forward-swept interceptor wings */}
        <path
          d="M21 26 L5 18 L8 31 L20 33 Z"
          fill="url(#vanWing)"
          stroke="#064e3b"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M27 26 L43 18 L40 31 L28 33 Z"
          fill="url(#vanWing)"
          stroke="#064e3b"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M24 3.5 L31 28 L29 36 L24 33 L19 36 L17 28 Z"
          fill="url(#vanHull)"
          stroke="#34d399"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <ellipse cx="24" cy="19" rx="3" ry="5.8" fill="#10b981" stroke="#064e3b" strokeWidth="1" />
        <path d="M22.7 15.5 C22.4 17.5 22.4 19.5 22.8 21" stroke="#ecfdf5" strokeWidth="1" strokeLinecap="round" strokeOpacity="0.85" />
      </svg>
    );
  }

  if (id === 'titan') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="titanHull" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7a726c" />
            <stop offset="52%" stopColor="#4b4440" />
            <stop offset="100%" stopColor="#1f1b19" />
          </linearGradient>
          <linearGradient id="titanArmor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b84a3c" />
            <stop offset="55%" stopColor="#8f2f24" />
            <stop offset="100%" stopColor="#4f1711" />
          </linearGradient>
        </defs>
        {/* Quad thruster vents */}
        <rect x="13" y="34" width="4.5" height="6" rx="1.2" fill="#f97316" fillOpacity="0.8" />
        <rect x="19" y="35" width="4" height="6.5" rx="1.2" fill="#fdba74" fillOpacity="0.9" />
        <rect x="25" y="35" width="4" height="6.5" rx="1.2" fill="#fdba74" fillOpacity="0.9" />
        <rect x="30.5" y="34" width="4.5" height="6" rx="1.2" fill="#f97316" fillOpacity="0.8" />
        {/* Broad armored gunship wings */}
        <path
          d="M17 16 L4 22 L4 32 L13 36 L19 34 Z"
          fill="url(#titanArmor)"
          stroke="#191615"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M31 16 L44 22 L44 32 L35 36 L29 34 Z"
          fill="url(#titanArmor)"
          stroke="#191615"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Heavy twin plasma cannons */}
        <rect x="7.5" y="13" width="3.5" height="12" rx="1" fill="#292421" stroke="#7a6550" strokeWidth="0.9" />
        <rect x="37" y="13" width="3.5" height="12" rx="1" fill="#292421" stroke="#7a6550" strokeWidth="0.9" />
        {/* Reinforced fuselage */}
        <path
          d="M24 4 L34 15 L33 34 L24 32 L15 34 L14 15 Z"
          fill="url(#titanHull)"
          stroke="#7a6550"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path d="M24 6 L29 31 L24 30 Z" fill="#191615" fillOpacity="0.28" />
        <rect x="19" y="15" width="10" height="8" rx="3" fill="#4a2a12" stroke="#b0916e" strokeWidth="1" />
        <line x1="20.5" y1="17.5" x2="27.5" y2="17.5" stroke="#fdba74" strokeWidth="0.9" strokeOpacity="0.65" />
      </svg>
    );
  }

  if (id === 'phoenix') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="phxHull" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#664f4e" />
            <stop offset="50%" stopColor="#382a2a" />
            <stop offset="100%" stopColor="#1a1312" />
          </linearGradient>
          <linearGradient id="phxWing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d9772c" />
            <stop offset="52%" stopColor="#b04f18" />
            <stop offset="100%" stopColor="#5e2409" />
          </linearGradient>
        </defs>
        <ellipse cx="19" cy="39" rx="3" ry="5.2" fill="#f59e0b" fillOpacity="0.58" />
        <ellipse cx="29" cy="39" rx="3" ry="5.2" fill="#f59e0b" fillOpacity="0.58" />
        {/* Crescent solar wings */}
        <path
          d="M21 15 L10 19 L3 30 L10 37 L15 29 L20 33 Z"
          fill="url(#phxWing)"
          stroke="#d4a24c"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path
          d="M27 15 L38 19 L45 30 L38 37 L33 29 L28 33 Z"
          fill="url(#phxWing)"
          stroke="#d4a24c"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* Sleek charcoal fuselage */}
        <path
          d="M24 3.5 L31 27 L28.5 36 L24 33 L19.5 36 L17 27 Z"
          fill="url(#phxHull)"
          stroke="#a68432"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path d="M24 4.5 L28 32 L24 31 Z" fill="#000000" fillOpacity="0.25" />
        <ellipse cx="24" cy="19" rx="3" ry="5.8" fill="#52310f" stroke="#d4a24c" strokeWidth="1" />
        <path d="M22.7 15.5 C22.4 17.5 22.4 19.5 22.8 21" stroke="#fef3c7" strokeWidth="1" strokeLinecap="round" strokeOpacity="0.7" />
      </svg>
    );
  }

  if (id === 'phantom') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="phmHull" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#46556c" />
            <stop offset="50%" stopColor="#202733" />
            <stop offset="100%" stopColor="#0d1118" />
          </linearGradient>
          <linearGradient id="phmWing" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#567ba8" />
            <stop offset="55%" stopColor="#36527a" />
            <stop offset="100%" stopColor="#18273d" />
          </linearGradient>
        </defs>
        <ellipse cx="19.5" cy="39" rx="2.5" ry="5" fill="#60a5fa" fillOpacity="0.55" />
        <ellipse cx="28.5" cy="39" rx="2.5" ry="5" fill="#60a5fa" fillOpacity="0.55" />
        {/* Razor stealth diamond wings */}
        <path
          d="M24 8 L5 31 L14 35 L19 30 L24 33 Z"
          fill="url(#phmWing)"
          stroke="#0d1118"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M24 8 L43 31 L34 35 L29 30 L24 33 Z"
          fill="url(#phmWing)"
          stroke="#0d1118"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M24 2.5 L30.5 29 L28 36 L24 33.5 L20 36 L17.5 29 Z"
          fill="url(#phmHull)"
          stroke="#64748b"
          strokeWidth="0.95"
          strokeLinejoin="round"
        />
        <path d="M24 4 L27.5 31 L24 30 Z" fill="#000000" fillOpacity="0.35" />
        <path d="M24 12 L27 21 L24 24 L21 21 Z" fill="#1b3a57" stroke="#93c5fd" strokeWidth="0.8" />
      </svg>
    );
  }

  if (id === 'nova') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="novaHull" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a855f7" />
            <stop offset="48%" stopColor="#581c87" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>
          <linearGradient id="novaGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="55%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
          <radialGradient id="novaGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f5d0fe" />
            <stop offset="55%" stopColor="#a855f7" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#6b21a8" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Triple royal thruster flare */}
        <ellipse cx="16.5" cy="39" rx="2.8" ry="5" fill="url(#novaGlow)" />
        <ellipse cx="24" cy="40.5" rx="3.8" ry="6.2" fill="url(#novaGlow)" />
        <ellipse cx="31.5" cy="39" rx="2.8" ry="5" fill="url(#novaGlow)" />
        {/* Layered starcruiser wings */}
        <path
          d="M21 15 L4 29 L9 36 L20 32 Z"
          fill="url(#novaGold)"
          stroke="#4c1d95"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M27 15 L44 29 L39 36 L28 32 Z"
          fill="url(#novaGold)"
          stroke="#4c1d95"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M24 3 L32.5 29 L29.5 36.5 L24 33.5 L18.5 36.5 L15.5 29 Z"
          fill="url(#novaHull)"
          stroke="#fde047"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <ellipse cx="24" cy="19.5" rx="3.3" ry="6.2" fill="#e879f9" stroke="#3b0764" strokeWidth="1" />
        <path d="M22.6 15.6 C22.3 17.6 22.3 19.6 22.8 21.4" stroke="#fdf4ff" strokeWidth="1.1" strokeLinecap="round" strokeOpacity="0.9" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="expHull" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="52%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <linearGradient id="expAccent" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <radialGradient id="expWindow" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="48%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#0c4a6e" />
        </radialGradient>
        <radialGradient id="expFlame" cx="50%" cy="35%" r="55%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="55%" stopColor="#f97316" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Main plasma thruster plume */}
      <ellipse cx="24" cy="39.5" rx="5.2" ry="6.2" fill="url(#expFlame)" />
      {/* Side booster fins */}
      <path
        d="M17 22 L6 35.5 L16 33 L18 28.5 Z"
        fill="url(#expAccent)"
        stroke="#78350f"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M31 22 L42 35.5 L32 33 L30 28.5 Z"
        fill="url(#expAccent)"
        stroke="#78350f"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Main brushed-titanium hull */}
      <path
        d="M24 4.5 C30 12 31.8 24 30.5 34.5 L24 32.8 L17.5 34.5 C16.2 24 18 12 24 4.5 Z"
        fill="url(#expHull)"
        stroke="#334155"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Nose cone */}
      <path d="M24 4.5 C26.8 8.3 28.4 11.8 29 15 L19 15 C19.6 11.8 21.2 8.3 24 4.5 Z" fill="url(#expAccent)" />
      {/* Hull armor glint */}
      <path d="M20.3 16.5 C19.6 21 19.6 26.5 20.1 31" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.65" />
      {/* Viewport dome */}
      <circle cx="24" cy="22.5" r="4.1" fill="url(#expWindow)" stroke="#475569" strokeWidth="1.2" />
      <circle cx="22.6" cy="21.1" r="1.2" fill="#ffffff" fillOpacity="0.88" />
    </svg>
  );
}

export function HeartCrystalIcon({
  filled,
  className = 'h-4 w-4 sm:h-[19px] sm:w-[19px]',
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="heartLit" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fda4af" />
          <stop offset="45%" stopColor="#f43f5e" />
          <stop offset="100%" stopColor="#9f1239" />
        </linearGradient>
      </defs>
      <path
        d="M12 21.2 C10.7 20 3.2 13.8 3.2 8.5 C3.2 5.4 5.6 3.2 8.4 3.2 C10.1 3.2 11.3 4.1 12 5.2 C12.7 4.1 13.9 3.2 15.6 3.2 C18.4 3.2 20.8 5.4 20.8 8.5 C20.8 13.8 13.3 20 12 21.2 Z"
        fill={filled ? 'url(#heartLit)' : 'rgba(15, 23, 42, 0.35)'}
        stroke={filled ? '#fecdd3' : 'rgba(100, 116, 139, 0.55)'}
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M7 7.6 C7.4 6.1 8.5 5.4 9.8 5.5"
          stroke="#fff1f2"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
      )}
    </svg>
  );
}

export function StarEmblemIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="starFacet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.2 L14.9 8.4 L21.7 9.2 L16.7 13.9 L18 20.7 L12 17.4 L6 20.7 L7.3 13.9 L2.3 9.2 L9.1 8.4 Z"
        fill="url(#starFacet)"
        stroke="#fef3c7"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d="M12 2.2 L12 17.4 L16.7 13.9 L14.9 8.4 Z" fill="#fde047" fillOpacity="0.4" />
    </svg>
  );
}

export function ShieldCrestIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="shieldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="52%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5 L20 5.8 V11.4 C20 16.4 16.6 19.9 12 21.8 C7.4 19.9 4 16.4 4 11.4 V5.8 Z"
        fill="url(#shieldGrad)"
        stroke="#e0f2fe"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M12 4.8 L12 19.5 C15.2 18 17.8 15.1 17.8 11.4 V7.1 Z" fill="#0284c7" fillOpacity="0.45" />
      <path d="M12 7 L14.2 11.2 L12 16 L9.8 11.2 Z" fill="#e0f2fe" fillOpacity="0.9" />
    </svg>
  );
}

export function MagnetCoilIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="magArc" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="50%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path
        d="M5.5 7.5 V13 C5.5 16.9 8.4 20 12 20 C15.6 20 18.5 16.9 18.5 13 V7.5"
        fill="none"
        stroke="url(#magArc)"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <rect x="3.5" y="4" width="4.4" height="4" rx="1" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="0.9" />
      <rect x="16.1" y="4" width="4.4" height="4" rx="1" fill="#fb7185" stroke="#ffe4e6" strokeWidth="0.9" />
    </svg>
  );
}

export function ChronoIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="chronoFace" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ede9fe" />
          <stop offset="55%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#4c1d95" />
        </linearGradient>
      </defs>
      <rect x="9.5" y="2" width="5" height="2.2" rx="0.8" fill="#ddd6fe" />
      <circle cx="12" cy="13" r="8.2" fill="url(#chronoFace)" stroke="#ddd6fe" strokeWidth="1.2" />
      <path d="M12 8.2 V13.2 L15.4 15" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="1.2" fill="#fde047" />
    </svg>
  );
}

export function LaserBoltIcon({
  triple = false,
  className = 'h-4 w-4',
}: {
  triple?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="boltCyan" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#e0f2fe" />
        </linearGradient>
        <linearGradient id="boltGold" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#ea580c" />
          <stop offset="55%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#fef9c3" />
        </linearGradient>
      </defs>
      {triple ? (
        <>
          <rect x="10.4" y="2.5" width="3.2" height="19" rx="1.6" fill="url(#boltGold)" />
          <rect x="4" y="6.5" width="2.8" height="14" rx="1.4" transform="rotate(-12 5.4 13.5)" fill="url(#boltCyan)" />
          <rect x="17.2" y="6.5" width="2.8" height="14" rx="1.4" transform="rotate(12 18.6 13.5)" fill="url(#boltCyan)" />
        </>
      ) : (
        <path
          d="M13.5 2 L5.5 13 H11.2 L10.2 22 L18.5 10.5 H12.8 Z"
          fill="url(#boltGold)"
          stroke="#fef9c3"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function BossCoreIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="lavaCore" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="48%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#dc2626" />
        </radialGradient>
      </defs>
      <path
        d="M12 2.2 L16.5 4.8 L20.8 8.2 L20.2 14.2 L16.8 19.6 L12 21.8 L7.2 19.6 L3.8 14.2 L3.2 8.2 L7.5 4.8 Z"
        fill="#2c100d"
        stroke="#fb923c"
        strokeWidth="1.2"
      />
      <circle cx="12" cy="12" r="5" fill="url(#lavaCore)" />
      <path d="M5 10 L8.5 11.5 M19 10 L15.5 11.5 M12 3.5 L12 7 M9 19 L10.5 16 M15 19 L13.5 16" stroke="#fdba74" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

export function AsteroidEmblemIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="rockBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#94a3b8" />
          <stop offset="48%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1e1b2e" />
        </linearGradient>
      </defs>
      <path
        d="M8 3.2 L16.2 4 L20.6 9.6 L19.2 17.2 L13 21 L5.4 18.6 L3.2 11.5 L5.2 5.8 Z"
        fill="url(#rockBody)"
        stroke="#cbd5e1"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <circle cx="9.2" cy="9.5" r="2.1" fill="#1e293b" stroke="#64748b" strokeWidth="0.7" />
      <circle cx="15.2" cy="14" r="1.7" fill="#1e293b" stroke="#f97316" strokeWidth="0.7" />
      <path d="M10.8 11.2 L13.8 12.8 M16.4 9.5 L14.4 12.2" stroke="#fb923c" strokeWidth="1.05" strokeLinecap="round" />
    </svg>
  );
}

export function TrophyEmblemIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="trophyGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <path
        d="M7 5 H4.5 C4.5 9 5.5 11.2 8 11.6 M17 5 H19.5 C19.5 9 18.5 11.2 16 11.6"
        fill="none"
        stroke="#fde047"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M7 3.5 H17 V9.5 C17 12.8 14.8 15 12 15 C9.2 15 7 12.8 7 9.5 Z"
        fill="url(#trophyGold)"
        stroke="#fef3c7"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <rect x="10.4" y="14.8" width="3.2" height="3.2" fill="#d97706" />
      <path d="M7.5 18.2 H16.5 L17.3 20.5 H6.7 Z" fill="url(#trophyGold)" stroke="#fef3c7" strokeWidth="0.8" strokeLinejoin="round" />
    </svg>
  );
}

export function CoinEmblemIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="coinRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="48%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      <polygon
        points="12,2.2 20.6,7.1 20.6,16.9 12,21.8 3.4,16.9 3.4,7.1"
        fill="url(#coinRim)"
        stroke="#d1fae5"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <polygon
        points="12,6.4 16.5,12 12,17.6 7.5,12"
        fill="#ecfdf5"
        fillOpacity="0.92"
      />
      <polygon
        points="12,6.4 16.5,12 12,12"
        fill="#6ee7b7"
        fillOpacity="0.55"
      />
    </svg>
  );
}

export function MissionTargetIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeOpacity="0.9" />
      <circle cx="12" cy="12" r="4.2" fill="#0ea5e9" fillOpacity="0.35" stroke="#bae6fd" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="1.5" fill="#fef08a" />
      <path d="M12 1.8 V5.2 M12 18.8 V22.2 M1.8 12 H5.2 M18.8 12 H22.2" stroke="#7dd3fc" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function DragonBossIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="dragonScale" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#dc2626" />
          <stop offset="55%" stopColor="#991b1b" />
          <stop offset="100%" stopColor="#450a0a" />
        </linearGradient>
      </defs>
      {/* Swept horns */}
      <path d="M8 7 L3.5 2.5 L6.5 9 Z M16 7 L20.5 2.5 L17.5 9 Z" fill="#d4a24c" stroke="#451a03" strokeWidth="0.6" strokeLinejoin="round" />
      {/* Armored horned dragon skull */}
      <path
        d="M12 4.5 L18 8.2 L19.2 13.5 L15.8 18.2 L12 21 L8.2 18.2 L4.8 13.5 L6 8.2 Z"
        fill="url(#dragonScale)"
        stroke="#f59e0b"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Fierce glowing slit eyes */}
      <path d="M7.5 11.4 L10.6 12.6 L8.6 13.4 Z M16.5 11.4 L13.4 12.6 L15.4 13.4 Z" fill="#fef08a" />
      {/* Fiery mouth breath crack */}
      <path d="M9.5 16.2 L12 18.4 L14.5 16.2 L12 16.8 Z" fill="#fb923c" />
    </svg>
  );
}
