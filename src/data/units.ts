// Faction and Unit Definitions for Soulgate: Eastern Front

export type FactionId = 'AFU' | 'RAF';

export type UnitCategory = 
  | 'infantry'
  | 'armor'
  | 'support'
  | 'air'
  | 'drone';

export type AmmoType = 'APFSDS' | 'HEAT' | 'HE_FRAG' | 'TANDEM_ATGM' | 'BALLISTIC' | 'SAM';

export interface WeaponDef {
  name: string;
  type: 'ballistic' | 'autocannon' | 'cannon' | 'atgm' | 'artillery' | 'sam' | 'warhead';
  ammoType?: AmmoType;
  damage: number;
  armorPenetration: number; // mm equivalent penetration
  range: number; // in pixels / meters
  fireRate: number; // shots per minute or reload in seconds
  burstCount: number;
  burstDelay: number; // ms
  reloadTime: number; // seconds
  projectileSpeed: number; // px/s
  splashRadius: number; // px
  ammoMax: number;
  validTargets: ('infantry' | 'light_vehicle' | 'heavy_armor' | 'air' | 'building' | 'drone')[];
}

export interface UnitDef {
  id: string;
  name: string;
  faction: FactionId;
  category: UnitCategory;
  role: string;
  cost: number; // Command Points
  populationCost: number;
  maxHealth: number;
  // Armor ratings (0-100 scale: front, side, rear, top)
  armor: {
    front: number;
    side: number;
    rear: number;
    top: number;
  };
  hasERA?: boolean;
  eraTilesMax?: number; // Reactive armor tiles that absorb HEAT/ATGM impacts
  speed: number; // Base speed in px/sec
  reverseSpeed: number;
  turnSpeed: number; // deg/sec
  visionRange: number; // px
  weapons: WeaponDef[];
  specialAbilities: string[];
  description: string;
  icon: string;
  silhouette: {
    length: number;
    width: number;
    color: string;
    turretLength?: number;
    turretWidth?: number;
    hasTreads?: boolean;
    roadWheels?: number;
    hasRadar?: boolean;
    hasTowLauncher?: boolean;
    hasDualGuns?: boolean;
    barrelMuzzleBrake?: boolean;
    isSquad?: boolean;
    squadCount?: number;
    camoPattern?: 'digital' | 'olive' | 'nato_3tone' | 'steppe';
  };
}

export const UNIT_DEFINITIONS: Record<string, UnitDef> = {
  // ===================== UKRAINE (AFU) =====================
  'afu_rifle_squad': {
    id: 'afu_rifle_squad',
    name: 'Mech. Rifle Squad',
    faction: 'AFU',
    category: 'infantry',
    role: 'Frontline infantry with M4/AK-74 assault rifles and light RPG-7 support.',
    cost: 80,
    populationCost: 1,
    maxHealth: 160,
    armor: { front: 10, side: 10, rear: 10, top: 5 },
    speed: 75,
    reverseSpeed: 50,
    turnSpeed: 180,
    visionRange: 320,
    weapons: [
      {
        name: '5.56mm / 5.45mm Rifles',
        type: 'ballistic',
        damage: 14,
        armorPenetration: 15,
        range: 220,
        fireRate: 400,
        burstCount: 3,
        burstDelay: 120,
        reloadTime: 2.2,
        projectileSpeed: 550,
        splashRadius: 0,
        ammoMax: 240,
        validTargets: ['infantry', 'light_vehicle', 'drone']
      },
      {
        name: 'RPG-7V2 Heat',
        type: 'atgm',
        damage: 180,
        armorPenetration: 350,
        range: 190,
        fireRate: 8,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 6.5,
        projectileSpeed: 280,
        splashRadius: 18,
        ammoMax: 4,
        validTargets: ['light_vehicle', 'heavy_armor', 'building']
      }
    ],
    specialAbilities: ['entrench', 'smoke_grenade'],
    description: 'Tough motorized infantry trained in urban defense and field trench warfare.',
    icon: 'user-group',
    silhouette: { length: 24, width: 24, color: '#3b82f6', isSquad: true, squadCount: 4 }
  },

  'afu_at_team': {
    id: 'afu_at_team',
    name: 'Anti-Armor Squad',
    faction: 'AFU',
    category: 'infantry',
    role: 'Specialized heavy anti-tank team with NLAW & Stugna-P laser-guided missiles.',
    cost: 130,
    populationCost: 1,
    maxHealth: 100,
    armor: { front: 5, side: 5, rear: 5, top: 5 },
    speed: 65,
    reverseSpeed: 45,
    turnSpeed: 160,
    visionRange: 360,
    weapons: [
      {
        name: 'Stugna-P ATGM',
        type: 'atgm',
        damage: 380,
        armorPenetration: 800,
        range: 480,
        fireRate: 4,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 8.0,
        projectileSpeed: 320,
        splashRadius: 22,
        ammoMax: 6,
        validTargets: ['light_vehicle', 'heavy_armor', 'building']
      }
    ],
    specialAbilities: ['camouflage', 'laser_designation'],
    description: 'Long-range tank hunters capable of punching through modern reactive armor.',
    icon: 'target',
    silhouette: { length: 20, width: 20, color: '#2563eb', isSquad: true, squadCount: 2 }
  },

  'afu_m2_bradley': {
    id: 'afu_m2_bradley',
    name: 'M2A2 Bradley ODS',
    faction: 'AFU',
    category: 'armor',
    role: 'High-firepower Infantry Fighting Vehicle with 25mm Bushmaster autocannon and TOW-2B.',
    cost: 260,
    populationCost: 2,
    maxHealth: 480,
    armor: { front: 55, side: 40, rear: 25, top: 30 },
    hasERA: true,
    eraTilesMax: 6,
    speed: 95,
    reverseSpeed: 45,
    turnSpeed: 85,
    visionRange: 380,
    weapons: [
      {
        name: '25mm M242 Bushmaster',
        type: 'autocannon',
        ammoType: 'APFSDS',
        damage: 28,
        armorPenetration: 110,
        range: 330,
        fireRate: 300,
        burstCount: 5,
        burstDelay: 90,
        reloadTime: 3.5,
        projectileSpeed: 620,
        splashRadius: 10,
        ammoMax: 400,
        validTargets: ['infantry', 'light_vehicle', 'drone', 'air']
      },
      {
        name: 'BGM-71 TOW-2B',
        type: 'atgm',
        ammoType: 'TANDEM_ATGM',
        damage: 420,
        armorPenetration: 750,
        range: 460,
        fireRate: 3,
        burstCount: 2,
        burstDelay: 2500,
        reloadTime: 12.0,
        projectileSpeed: 300,
        splashRadius: 25,
        ammoMax: 4,
        validTargets: ['light_vehicle', 'heavy_armor', 'building']
      }
    ],
    specialAbilities: ['smoke_screen', 'thermal_optics', 'reverse_drive'],
    description: 'Deadly IFV armed with rapid-fire armor-piercing autocannon and top-attack TOW missiles.',
    icon: 'shield',
    silhouette: {
      length: 44,
      width: 26,
      color: '#1e40af',
      turretLength: 20,
      turretWidth: 15,
      hasTreads: true,
      roadWheels: 6,
      hasTowLauncher: true,
      camoPattern: 'nato_3tone'
    }
  },

  'afu_t64bv': {
    id: 'afu_t64bv',
    name: 'T-64BV Mod. 2017',
    faction: 'AFU',
    category: 'armor',
    role: 'Main Battle Tank featuring 125mm smoothbore gun, Kontakt-1 ERA, and night thermals.',
    cost: 380,
    populationCost: 3,
    maxHealth: 720,
    armor: { front: 85, side: 60, rear: 35, top: 35 },
    hasERA: true,
    eraTilesMax: 12,
    speed: 80,
    reverseSpeed: 30,
    turnSpeed: 65,
    visionRange: 360,
    weapons: [
      {
        name: '125mm 2A46M Gun',
        type: 'cannon',
        ammoType: 'APFSDS',
        damage: 460,
        armorPenetration: 620,
        range: 420,
        fireRate: 8,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 6.8,
        projectileSpeed: 680,
        splashRadius: 28,
        ammoMax: 36,
        validTargets: ['light_vehicle', 'heavy_armor', 'building']
      },
      {
        name: '12.7mm NSVT MG',
        type: 'ballistic',
        ammoType: 'BALLISTIC',
        damage: 18,
        armorPenetration: 30,
        range: 260,
        fireRate: 450,
        burstCount: 4,
        burstDelay: 100,
        reloadTime: 3.0,
        projectileSpeed: 580,
        splashRadius: 0,
        ammoMax: 500,
        validTargets: ['infantry', 'drone', 'light_vehicle']
      }
    ],
    specialAbilities: ['reverse_maneuver', 'deploy_smoke'],
    description: 'Heavily upgraded main battle tank capable of trading shots with modern adversary armor.',
    icon: 'truck',
    silhouette: {
      length: 52,
      width: 29,
      color: '#1d4ed8',
      turretLength: 28,
      turretWidth: 19,
      hasTreads: true,
      roadWheels: 6,
      barrelMuzzleBrake: false,
      camoPattern: 'digital'
    }
  },

  'afu_gepard': {
    id: 'afu_gepard',
    name: 'Gepard 1A2 SPAAG',
    faction: 'AFU',
    category: 'support',
    role: 'Mobile Air Defense System with dual 35mm Oerlikon autocannons and search radar.',
    cost: 290,
    populationCost: 2,
    maxHealth: 440,
    armor: { front: 45, side: 35, rear: 20, top: 25 },
    speed: 90,
    reverseSpeed: 40,
    turnSpeed: 75,
    visionRange: 460,
    weapons: [
      {
        name: 'Twin 35mm Oerlikon KDA',
        type: 'sam',
        ammoType: 'APFSDS',
        damage: 45,
        armorPenetration: 90,
        range: 420,
        fireRate: 550,
        burstCount: 6,
        burstDelay: 60,
        reloadTime: 2.8,
        projectileSpeed: 750,
        splashRadius: 14,
        ammoMax: 640,
        validTargets: ['air', 'drone', 'light_vehicle', 'infantry']
      }
    ],
    specialAbilities: ['radar_sweep', 'drone_interception'],
    description: 'Premier air defense weapon; devastating against low-flying drones, cruise missiles, and light armor.',
    icon: 'radar',
    silhouette: {
      length: 46,
      width: 27,
      color: '#0369a1',
      turretLength: 22,
      turretWidth: 17,
      hasTreads: true,
      roadWheels: 7,
      hasDualGuns: true,
      hasRadar: true,
      camoPattern: 'nato_3tone'
    }
  },

  'afu_paladin': {
    id: 'afu_paladin',
    name: 'M109A6 Paladin SPG',
    faction: 'AFU',
    category: 'support',
    role: '155mm Self-Propelled Howitzer for long-range tactical fire missions.',
    cost: 350,
    populationCost: 2,
    maxHealth: 380,
    armor: { front: 35, side: 25, rear: 15, top: 20 },
    speed: 70,
    reverseSpeed: 30,
    turnSpeed: 55,
    visionRange: 300,
    weapons: [
      {
        name: '155mm M284 Howitzer',
        type: 'artillery',
        ammoType: 'HE_FRAG',
        damage: 520,
        armorPenetration: 380,
        range: 850,
        fireRate: 4,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 9.0,
        projectileSpeed: 360,
        splashRadius: 55,
        ammoMax: 30,
        validTargets: ['infantry', 'light_vehicle', 'heavy_armor', 'building']
      }
    ],
    specialAbilities: ['barrage_mission', 'smoke_barrage'],
    description: 'Devastating indirect artillery capable of wiping out entrenched infantry and armored columns.',
    icon: 'bomb',
    silhouette: {
      length: 50,
      width: 27,
      color: '#0284c7',
      turretLength: 32,
      turretWidth: 17,
      hasTreads: true,
      roadWheels: 7,
      barrelMuzzleBrake: true,
      camoPattern: 'nato_3tone'
    }
  },

  'afu_fpv_drone': {
    id: 'afu_fpv_drone',
    name: 'FPV Strike Quad',
    faction: 'AFU',
    category: 'drone',
    role: 'Precision kamikaze FPV drone armed with PG-7VL anti-armor shaped-charge warhead.',
    cost: 150,
    populationCost: 1,
    maxHealth: 45,
    armor: { front: 0, side: 0, rear: 0, top: 0 },
    speed: 165,
    reverseSpeed: 80,
    turnSpeed: 210,
    visionRange: 420,
    weapons: [
      {
        name: 'PG-7VL HEAT Warhead',
        type: 'warhead',
        damage: 650,
        armorPenetration: 600, // Top attacks bypass heavy side/front armor
        range: 35,
        fireRate: 1,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 99,
        projectileSpeed: 220,
        splashRadius: 36,
        ammoMax: 1,
        validTargets: ['heavy_armor', 'light_vehicle', 'infantry', 'building']
      }
    ],
    specialAbilities: ['fpv_pilot_camera', 'high_speed_dive'],
    description: 'Player-piloted strike drone designed to hunt and destroy enemy armor from above.',
    icon: 'crosshair',
    silhouette: { length: 16, width: 16, color: '#f59e0b' }
  },

  // ===================== RUSSIA (RAF) =====================
  'raf_rifle_squad': {
    id: 'raf_rifle_squad',
    name: 'Motorized Rifle Squad',
    faction: 'RAF',
    category: 'infantry',
    role: 'Frontline Russian rifle squad armed with AK-12s, PKM machine gun, and RPG-26.',
    cost: 80,
    populationCost: 1,
    maxHealth: 160,
    armor: { front: 10, side: 10, rear: 10, top: 5 },
    speed: 75,
    reverseSpeed: 50,
    turnSpeed: 180,
    visionRange: 320,
    weapons: [
      {
        name: '5.45mm AK-12 / PKM',
        type: 'ballistic',
        damage: 15,
        armorPenetration: 15,
        range: 220,
        fireRate: 420,
        burstCount: 3,
        burstDelay: 110,
        reloadTime: 2.2,
        projectileSpeed: 550,
        splashRadius: 0,
        ammoMax: 240,
        validTargets: ['infantry', 'light_vehicle', 'drone']
      },
      {
        name: 'RPG-26 Aglen',
        type: 'atgm',
        damage: 170,
        armorPenetration: 320,
        range: 180,
        fireRate: 8,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 6.5,
        projectileSpeed: 270,
        splashRadius: 16,
        ammoMax: 4,
        validTargets: ['light_vehicle', 'heavy_armor', 'building']
      }
    ],
    specialAbilities: ['entrench', 'smoke_grenade'],
    description: 'Motorized rifle infantry with sustained fire capability and anti-tank munitions.',
    icon: 'user-group',
    silhouette: { length: 24, width: 24, color: '#dc2626', isSquad: true, squadCount: 4 }
  },

  'raf_at_team': {
    id: 'raf_at_team',
    name: 'Kornet ATGM Squad',
    faction: 'RAF',
    category: 'infantry',
    role: '9M133 Kornet laser beam-riding heavy anti-tank guided missile team.',
    cost: 130,
    populationCost: 1,
    maxHealth: 100,
    armor: { front: 5, side: 5, rear: 5, top: 5 },
    speed: 65,
    reverseSpeed: 45,
    turnSpeed: 160,
    visionRange: 360,
    weapons: [
      {
        name: '9M133 Kornet-E',
        type: 'atgm',
        damage: 400,
        armorPenetration: 850,
        range: 480,
        fireRate: 4,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 8.5,
        projectileSpeed: 330,
        splashRadius: 22,
        ammoMax: 6,
        validTargets: ['light_vehicle', 'heavy_armor', 'building']
      }
    ],
    specialAbilities: ['camouflage', 'thermobaric_warhead'],
    description: 'Heavy tandem-charge anti-tank team designed to breach fortified armor and bunkers.',
    icon: 'target',
    silhouette: { length: 20, width: 20, color: '#b91c1c', isSquad: true, squadCount: 2 }
  },

  'raf_bmp2': {
    id: 'raf_bmp2',
    name: 'BMP-2M Berezhok',
    faction: 'RAF',
    category: 'armor',
    role: 'Modernized IFV with 30mm 2A42 automatic cannon and quad Kornet launchers.',
    cost: 250,
    populationCost: 2,
    maxHealth: 440,
    armor: { front: 45, side: 30, rear: 20, top: 25 },
    speed: 100,
    reverseSpeed: 45,
    turnSpeed: 85,
    visionRange: 370,
    weapons: [
      {
        name: '30mm 2A42 Autocannon',
        type: 'autocannon',
        ammoType: 'APFSDS',
        damage: 32,
        armorPenetration: 100,
        range: 330,
        fireRate: 320,
        burstCount: 5,
        burstDelay: 85,
        reloadTime: 3.2,
        projectileSpeed: 640,
        splashRadius: 12,
        ammoMax: 450,
        validTargets: ['infantry', 'light_vehicle', 'drone', 'air']
      },
      {
        name: 'Berezhok Kornet ATGM',
        type: 'atgm',
        ammoType: 'TANDEM_ATGM',
        damage: 410,
        armorPenetration: 800,
        range: 470,
        fireRate: 3,
        burstCount: 2,
        burstDelay: 2000,
        reloadTime: 11.0,
        projectileSpeed: 310,
        splashRadius: 24,
        ammoMax: 4,
        validTargets: ['light_vehicle', 'heavy_armor', 'building']
      }
    ],
    specialAbilities: ['smoke_screen', 'rapid_fire'],
    description: 'Versatile frontline combat vehicle pairing heavy 30mm auto-fire with long-range ATGMs.',
    icon: 'shield',
    silhouette: {
      length: 44,
      width: 25,
      color: '#991b1b',
      turretLength: 22,
      turretWidth: 15,
      hasTreads: true,
      roadWheels: 6,
      hasTowLauncher: true,
      camoPattern: 'olive'
    }
  },

  'raf_t80bvm': {
    id: 'raf_t80bvm',
    name: 'T-80BVM / T-90M',
    faction: 'RAF',
    category: 'armor',
    role: 'Gas-turbine Main Battle Tank with Relikt explosive reactive armor and Sosna-U optics.',
    cost: 390,
    populationCost: 3,
    maxHealth: 740,
    armor: { front: 88, side: 65, rear: 35, top: 35 },
    hasERA: true,
    eraTilesMax: 14,
    speed: 88,
    reverseSpeed: 32,
    turnSpeed: 70,
    visionRange: 360,
    weapons: [
      {
        name: '125mm 2A46M-4 Gun',
        type: 'cannon',
        ammoType: 'APFSDS',
        damage: 470,
        armorPenetration: 640,
        range: 420,
        fireRate: 8,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 6.5,
        projectileSpeed: 690,
        splashRadius: 28,
        ammoMax: 36,
        validTargets: ['light_vehicle', 'heavy_armor', 'building']
      },
      {
        name: '12.7mm Kord MG',
        type: 'ballistic',
        ammoType: 'BALLISTIC',
        damage: 18,
        armorPenetration: 30,
        range: 260,
        fireRate: 450,
        burstCount: 4,
        burstDelay: 100,
        reloadTime: 3.0,
        projectileSpeed: 580,
        splashRadius: 0,
        ammoMax: 500,
        validTargets: ['infantry', 'drone', 'light_vehicle']
      }
    ],
    specialAbilities: ['turbine_dash', 'deploy_smoke'],
    description: 'Fast, heavily protected MBT with Relikt ERA and devastating high-velocity main gun.',
    icon: 'truck',
    silhouette: {
      length: 52,
      width: 29,
      color: '#7f1d1d',
      turretLength: 28,
      turretWidth: 19,
      hasTreads: true,
      roadWheels: 6,
      camoPattern: 'steppe'
    }
  },

  'raf_tunguska': {
    id: 'raf_tunguska',
    name: '2S6M Tunguska SPAAG',
    faction: 'RAF',
    category: 'support',
    role: 'Integrated air-defense complex with twin 30mm 2A38 guns and 9M311 surface-to-air missiles.',
    cost: 300,
    populationCost: 2,
    maxHealth: 440,
    armor: { front: 40, side: 30, rear: 20, top: 25 },
    speed: 85,
    reverseSpeed: 35,
    turnSpeed: 75,
    visionRange: 460,
    weapons: [
      {
        name: 'Twin 30mm 2A38M',
        type: 'sam',
        ammoType: 'APFSDS',
        damage: 42,
        armorPenetration: 85,
        range: 410,
        fireRate: 600,
        burstCount: 6,
        burstDelay: 55,
        reloadTime: 2.8,
        projectileSpeed: 740,
        splashRadius: 14,
        ammoMax: 600,
        validTargets: ['air', 'drone', 'light_vehicle', 'infantry']
      }
    ],
    specialAbilities: ['radar_sweep', 'ew_jammer_pulse'],
    description: 'Fierce counter-air and anti-drone vehicle with dense autocannon barrage.',
    icon: 'radar',
    silhouette: {
      length: 46,
      width: 27,
      color: '#9a3412',
      turretLength: 22,
      turretWidth: 17,
      hasTreads: true,
      roadWheels: 6,
      hasDualGuns: true,
      hasRadar: true,
      camoPattern: 'olive'
    }
  },

  'raf_msta': {
    id: 'raf_msta',
    name: '2S19 Msta-S 152mm',
    faction: 'RAF',
    category: 'support',
    role: 'Heavy 152mm self-propelled howitzer with automated ammunition handling.',
    cost: 350,
    populationCost: 2,
    maxHealth: 380,
    armor: { front: 35, side: 25, rear: 15, top: 20 },
    speed: 70,
    reverseSpeed: 30,
    turnSpeed: 55,
    visionRange: 300,
    weapons: [
      {
        name: '152mm 2A64 Howitzer',
        type: 'artillery',
        ammoType: 'HE_FRAG',
        damage: 530,
        armorPenetration: 390,
        range: 850,
        fireRate: 4,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 8.8,
        projectileSpeed: 350,
        splashRadius: 56,
        ammoMax: 30,
        validTargets: ['infantry', 'light_vehicle', 'heavy_armor', 'building']
      }
    ],
    specialAbilities: ['barrage_mission', 'smoke_barrage'],
    description: 'Heavy howitzer providing devastating grid-square artillery suppression.',
    icon: 'bomb',
    silhouette: {
      length: 50,
      width: 27,
      color: '#c2410c',
      turretLength: 32,
      turretWidth: 17,
      hasTreads: true,
      roadWheels: 6,
      barrelMuzzleBrake: true,
      camoPattern: 'steppe'
    }
  },

  'raf_fpv_drone': {
    id: 'raf_fpv_drone',
    name: 'FPV Ghoul / Vandal',
    faction: 'RAF',
    category: 'drone',
    role: 'Strike quadcopter rigged with PG-7V shaped charge for armor roof-hunting.',
    cost: 150,
    populationCost: 1,
    maxHealth: 45,
    armor: { front: 0, side: 0, rear: 0, top: 0 },
    speed: 165,
    reverseSpeed: 80,
    turnSpeed: 210,
    visionRange: 420,
    weapons: [
      {
        name: 'PG-7V Warhead',
        type: 'warhead',
        damage: 650,
        armorPenetration: 600,
        range: 35,
        fireRate: 1,
        burstCount: 1,
        burstDelay: 0,
        reloadTime: 99,
        projectileSpeed: 220,
        splashRadius: 36,
        ammoMax: 1,
        validTargets: ['heavy_armor', 'light_vehicle', 'infantry', 'building']
      }
    ],
    specialAbilities: ['fpv_pilot_camera', 'high_speed_dive'],
    description: 'Player-piloted loitering munition delivering shaped-charge roof strikes.',
    icon: 'crosshair',
    silhouette: { length: 16, width: 16, color: '#ef4444' }
  }
};
