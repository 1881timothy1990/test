export interface CommanderAvatar {
  id: string;
  label: string;
  branch: string;
  accentColor: string;
  bgGradient: [string, string];
  badgeCode: string;
}

export const COMMANDER_AVATARS: CommanderAvatar[] = [
  {
    id: 'tank_ace',
    label: 'Armored Ace',
    branch: 'Heavy Armor',
    accentColor: '#d99a3c',
    bgGradient: ['#23271e', '#11140f'],
    badgeCode: 'ARM',
  },
  {
    id: 'drone_operator',
    label: 'FPV Wing Lead',
    branch: 'Unmanned Strike',
    accentColor: '#38bdf8',
    bgGradient: ['#162432', '#0b1219'],
    badgeCode: 'UAV',
  },
  {
    id: 'artillery_cmdr',
    label: 'Fire Direction',
    branch: 'SPG Battery',
    accentColor: '#f97316',
    bgGradient: ['#2c1c16', '#140c09'],
    badgeCode: 'ART',
  },
  {
    id: 'ifv_hunter',
    label: 'Mech Infantry',
    branch: 'Assault Group',
    accentColor: '#4ade80',
    bgGradient: ['#19281e', '#0d1510'],
    badgeCode: 'IFV',
  },
  {
    id: 'air_defense',
    label: 'SHORAD Radar',
    branch: 'Air Defense',
    accentColor: '#60a5fa',
    bgGradient: ['#182235', '#0c111c'],
    badgeCode: 'SAM',
  },
  {
    id: 'recon_scout',
    label: 'Forward Observer',
    branch: 'Deep Recon',
    accentColor: '#a3e635',
    bgGradient: ['#1e2918', '#0e140b'],
    badgeCode: 'REC',
  },
  {
    id: 'sof_operator',
    label: 'Night Raider',
    branch: 'Special Ops',
    accentColor: '#e2e8f0',
    bgGradient: ['#20242c', '#0e1015'],
    badgeCode: 'SOF',
  },
  {
    id: 'theater_marshal',
    label: 'Theater Marshal',
    branch: 'High Command',
    accentColor: '#facc15',
    bgGradient: ['#2d2415', '#151008'],
    badgeCode: 'CMD',
  },
];

export const COMMANDER_AVATAR_MAP: Record<string, CommanderAvatar> = Object.fromEntries(
  COMMANDER_AVATARS.map((a) => [a.id, a])
);

export function getCommanderAvatar(avatarId?: string | null): CommanderAvatar {
  if (avatarId && COMMANDER_AVATAR_MAP[avatarId]) {
    return COMMANDER_AVATAR_MAP[avatarId];
  }
  return COMMANDER_AVATARS[0];
}
