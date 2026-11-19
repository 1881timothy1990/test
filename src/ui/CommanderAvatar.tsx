import React from 'react';
import { getCommanderAvatar } from '../data/avatars';

interface CommanderAvatarProps {
  avatarId?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  level?: number;
  role?: 'player' | 'moderator' | 'admin';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CommanderAvatarProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-20 h-20',
};

function renderPortraitVector(id: string, accent: string): React.ReactNode {
  switch (id) {
    case 'tank_ace':
      return (
        <>
          {/* Tanker helmet (TSh-4) + goggles */}
          <path d="M16 44 C16 34 22 31 32 31 C42 31 48 34 48 44 Z" fill="#2a3123" stroke="#526043" strokeWidth="1.2" />
          <path d="M21 27 C21 15 43 15 43 27 L44 35 L20 35 Z" fill="#1b1f18" stroke="#4c5544" strokeWidth="1.2" />
          <rect x="24" y="18" width="16" height="5" rx="2" fill="#0f120d" stroke={accent} strokeWidth="1.1" />
          <rect x="25.5" y="19.2" width="5.5" height="2.6" rx="1" fill={accent} opacity="0.7" />
          <rect x="33" y="19.2" width="5.5" height="2.6" rx="1" fill={accent} opacity="0.7" />
          <path d="M25 27 H39 L37 33 H27 Z" fill="#c9a88a" />
          <path d="M23 27 C23 23 26 23 26 27 M38 27 C38 23 41 23 41 27" stroke="#3b4434" strokeWidth="2.5" />
          <polygon points="32,37 35,40 32,43 29,40" fill={accent} opacity="0.9" />
        </>
      );
    case 'drone_operator':
      return (
        <>
          {/* FPV tactical visor & headset */}
          <path d="M15 44 C16 34 23 31 32 31 C41 31 48 34 49 44 Z" fill="#1e2c3a" stroke="#3c5670" strokeWidth="1.2" />
          <path d="M22 25 C22 14 42 14 42 25 L41 33 L23 33 Z" fill="#24313f" />
          <rect x="20" y="21" width="24" height="8" rx="2.5" fill="#0c1520" stroke={accent} strokeWidth="1.4" />
          <line x1="23" y1="25" x2="41" y2="25" stroke={accent} strokeWidth="1.2" opacity="0.85" />
          <line x1="43" y1="22" x2="46" y2="12" stroke="#94a3b8" strokeWidth="1.3" />
          <circle cx="46" cy="12" r="1.4" fill={accent} />
        </>
      );
    case 'artillery_cmdr':
      return (
        <>
          {/* Officer peaked cap + rangefinder silhouette */}
          <path d="M15 44 C16 34 22 31 32 31 C42 31 48 34 49 44 Z" fill="#2e241d" stroke="#665041" strokeWidth="1.2" />
          <polygon points="20,17 44,17 41,24 23,24" fill="#3a2c22" stroke="#7c5f4b" strokeWidth="1" />
          <rect x="22" y="22" width="20" height="3.2" fill={accent} />
          <path d="M25 26 H39 L37 33 H27 Z" fill="#cda88b" />
          <rect x="22" y="26.5" width="8.5" height="4" rx="1" fill="#111" stroke={accent} strokeWidth="0.9" />
          <rect x="33.5" y="26.5" width="8.5" height="4" rx="1" fill="#111" stroke={accent} strokeWidth="0.9" />
        </>
      );
    case 'ifv_hunter':
      return (
        <>
          {/* High-cut ballistic helmet + NVG mount */}
          <path d="M15 44 C16 34 22 31 32 31 C42 31 48 34 49 44 Z" fill="#223125" stroke="#45644b" strokeWidth="1.2" />
          <path d="M20 26 C20 14 44 14 44 26 L42 30 L22 30 Z" fill="#2b3d2e" stroke="#4f6e54" strokeWidth="1.1" />
          <rect x="29" y="16" width="6" height="5" rx="1" fill="#111812" stroke={accent} strokeWidth="1" />
          <path d="M25 27 H39 L37 34 H27 Z" fill="#c7a386" />
          <path d="M24 26 H40" stroke="#111" strokeWidth="2.5" />
        </>
      );
    case 'air_defense':
      return (
        <>
          {/* Radar operator + sweep reticle */}
          <circle cx="32" cy="24" r="13" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="3 2" opacity="0.55" />
          <path d="M15 44 C16 34 22 31 32 31 C42 31 48 34 49 44 Z" fill="#1a2639" stroke="#3d5680" strokeWidth="1.2" />
          <path d="M22 25 C22 15 42 15 42 25 L41 33 L23 33 Z" fill="#23324a" />
          <rect x="23" y="23" width="18" height="4.5" rx="1.5" fill="#0d1726" stroke={accent} strokeWidth="1.1" />
          <path d="M32 11 V15 M19 24 H22 M42 24 H45" stroke={accent} strokeWidth="1.3" />
        </>
      );
    case 'recon_scout':
      return (
        <>
          {/* Hooded recon sniper silhouette */}
          <path d="M13 44 L21 20 C25 13 39 13 43 20 L51 44 Z" fill="#24301d" stroke="#4e693e" strokeWidth="1.2" />
          <path d="M24 22 C24 17 40 17 40 22 L38 33 L26 33 Z" fill="#131910" />
          <circle cx="28" cy="26" r="2" fill={accent} />
          <circle cx="36" cy="26" r="2" fill={accent} />
          <line x1="25" y1="31" x2="39" y2="31" stroke="#3c4f31" strokeWidth="2" />
        </>
      );
    case 'sof_operator':
      return (
        <>
          {/* Quad-NVG tactical silhouette */}
          <path d="M15 44 C16 34 22 31 32 31 C42 31 48 34 49 44 Z" fill="#1e222b" stroke="#475569" strokeWidth="1.2" />
          <path d="M21 26 C21 15 43 15 43 26 L41 34 L23 34 Z" fill="#14171f" stroke="#475569" strokeWidth="1" />
          <circle cx="24.5" cy="22" r="2.3" fill="#090d14" stroke={accent} strokeWidth="1.1" />
          <circle cx="29.5" cy="22" r="2.3" fill="#090d14" stroke={accent} strokeWidth="1.1" />
          <circle cx="34.5" cy="22" r="2.3" fill="#090d14" stroke={accent} strokeWidth="1.1" />
          <circle cx="39.5" cy="22" r="2.3" fill="#090d14" stroke={accent} strokeWidth="1.1" />
          <path d="M26 28 H38 L37 33 H27 Z" fill="#2b313e" />
        </>
      );
    case 'theater_marshal':
    default:
      return (
        <>
          {/* Decorated Marshal uniform + gold stars */}
          <path d="M14 44 C15 33 22 30 32 30 C42 30 49 33 50 44 Z" fill="#2b2419" stroke={accent} strokeWidth="1.3" />
          <polygon points="19,16 45,16 42,23 22,23" fill="#3b3020" stroke={accent} strokeWidth="1.1" />
          <rect x="21" y="21.5" width="22" height="2.8" fill={accent} />
          <path d="M25 25 H39 L37 32 H27 Z" fill="#d3ae90" />
          <polygon points="32,34 33.4,37 36.7,37.4 34.2,39.5 34.9,42.8 32,41.1 29.1,42.8 29.8,39.5 27.3,37.4 30.6,37" fill={accent} />
        </>
      );
  }
}

export const CommanderAvatarBadge: React.FC<CommanderAvatarProps> = ({
  avatarId,
  size = 'md',
  level,
  role,
  className = '',
}) => {
  const avatar = getCommanderAvatar(avatarId);
  const frameBorder =
    role === 'admin'
      ? 'border-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
      : role === 'moderator'
        ? 'border-sky-400/80'
        : 'border-[#5a6650]';

  return (
    <div className={`relative inline-flex shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}>
      <svg
        viewBox="0 0 64 48"
        className={`w-full h-full rounded border ${frameBorder} overflow-hidden bg-[#111510]`}
        aria-label={avatar.label}
      >
        <defs>
          <linearGradient id={`av-${avatar.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={avatar.bgGradient[0]} />
            <stop offset="100%" stopColor={avatar.bgGradient[1]} />
          </linearGradient>
        </defs>
        <rect width="64" height="48" fill={`url(#av-${avatar.id})`} />
        <path d="M0 10 H64 M0 38 H64" stroke={avatar.accentColor} strokeOpacity="0.14" strokeWidth="1" />
        <polygon points="4,4 12,4 4,12" fill={avatar.accentColor} opacity="0.45" />
        {renderPortraitVector(avatar.id, avatar.accentColor)}
        <rect x="2" y="38" width="22" height="8" rx="1" fill="#090c08" fillOpacity="0.82" />
        <text
          x="13"
          y="44"
          textAnchor="middle"
          fill={avatar.accentColor}
          fontSize="5.5"
          fontWeight="bold"
          fontFamily="monospace"
        >
          {avatar.badgeCode}
        </text>
      </svg>
      {typeof level === 'number' && (
        <span className="absolute -bottom-1 -right-1 px-1 min-w-[18px] h-4 flex items-center justify-center rounded bg-[#0c100a] border border-amber-500/70 text-[9px] font-mono font-bold text-amber-300 leading-none">
          {level}
        </span>
      )}
    </div>
  );
};
