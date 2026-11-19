// Faction Configuration and Tactical Support Abilities

import { FactionId } from './units';
export type { FactionId };

export interface SupportAbilityDef {
  id: string;
  name: string;
  cost: number;
  cooldown: number; // in seconds
  description: string;
  icon: string;
  type: 'fpv_drone' | 'artillery_barrage' | 'su25_airstrike' | 'recon_uav' | 'smoke_screen';
  radius?: number;
  damage?: number;
}

export interface FactionConfig {
  id: FactionId;
  name: string;
  shortName: string;
  color: string;
  secondaryColor: string;
  emblemText: string;
  description: string;
  units: string[];
  supportAbilities: SupportAbilityDef[];
}

export const FACTIONS: Record<FactionId, FactionConfig> = {
  AFU: {
    id: 'AFU',
    name: 'Armed Forces of Ukraine',
    shortName: 'AFU',
    color: '#3b82f6', // Cobalt blue
    secondaryColor: '#eab308', // Sunflower gold
    emblemText: 'UA-TRIDENT',
    description: 'Agile defensive and counter-offensive forces utilizing western precision armor, reconnaissance drone networks, and devastating FPV strike tactics.',
    units: [
      'afu_rifle_squad',
      'afu_at_team',
      'afu_m2_bradley',
      'afu_t64bv',
      'afu_gepard',
      'afu_paladin',
      'afu_fpv_drone'
    ],
    supportAbilities: [
      {
        id: 'afu_call_fpv',
        name: 'FPV Strike Quad',
        cost: 150,
        cooldown: 30,
        description: 'Deploy a player-piloted kamikaze FPV drone with HEAT warhead for precision armor hunting.',
        icon: 'crosshair',
        type: 'fpv_drone'
      },
      {
        id: 'afu_call_artillery',
        name: 'Paladin 155mm Strike',
        cost: 200,
        cooldown: 45,
        description: 'Call in a 4-shell precision heavy howitzer barrage on designated grid coordinates.',
        icon: 'bomb',
        type: 'artillery_barrage',
        radius: 120,
        damage: 480
      },
      {
        id: 'afu_call_recon',
        name: 'Leleka-100 UAV Scan',
        cost: 100,
        cooldown: 40,
        description: 'Launch high-altitude reconnaissance drone to sweep and reveal enemy positions through fog.',
        icon: 'radar',
        type: 'recon_uav',
        radius: 350
      },
      {
        id: 'afu_call_airstrike',
        name: 'Su-25 Rocket Run',
        cost: 300,
        cooldown: 60,
        description: 'Fast low-altitude close air support strike with S-8 unguided rocket pods.',
        icon: 'plane',
        type: 'su25_airstrike',
        radius: 160,
        damage: 550
      }
    ]
  },

  RAF: {
    id: 'RAF',
    name: 'Russian Armed Forces',
    shortName: 'RAF',
    color: '#dc2626', // Crimson red
    secondaryColor: '#f97316', // Orange
    emblemText: 'RF-STAR',
    description: 'Heavy mechanized combined-arms doctrine featuring massed artillery fire, turbine-powered T-80 armor, robust air defense grids, and massed strike drones.',
    units: [
      'raf_rifle_squad',
      'raf_at_team',
      'raf_bmp2',
      'raf_t80bvm',
      'raf_tunguska',
      'raf_msta',
      'raf_fpv_drone'
    ],
    supportAbilities: [
      {
        id: 'raf_call_fpv',
        name: 'FPV Ghoul Strike',
        cost: 150,
        cooldown: 30,
        description: 'Launch a pilotable FPV loitering strike drone targeting high-value hostile armored units.',
        icon: 'crosshair',
        type: 'fpv_drone'
      },
      {
        id: 'raf_call_artillery',
        name: 'Msta-S 152mm Barrage',
        cost: 200,
        cooldown: 45,
        description: 'Heavy howitzer battery salvo saturating the target zone with high-explosive fragmentation.',
        icon: 'bomb',
        type: 'artillery_barrage',
        radius: 120,
        damage: 500
      },
      {
        id: 'raf_call_recon',
        name: 'Orlan-10 UAV Sweep',
        cost: 100,
        cooldown: 40,
        description: 'Deploy Orlan reconnaissance drone providing real-time overhead intelligence.',
        icon: 'radar',
        type: 'recon_uav',
        radius: 350
      },
      {
        id: 'raf_call_airstrike',
        name: 'Su-25SM3 CAS Run',
        cost: 300,
        cooldown: 60,
        description: 'Twin-engine attack jet delivering heavy rocket strafe across the frontline.',
        icon: 'plane',
        type: 'su25_airstrike',
        radius: 160,
        damage: 560
      }
    ]
  }
};
