// Map and Scenario Definitions for Soulgate: Eastern Front

export type TerrainType = 'road' | 'field' | 'forest' | 'water' | 'bridge' | 'building' | 'trench' | 'mud';

export interface MapObstacle {
  id: string;
  type: 'building' | 'wreck' | 'crater' | 'tree_cluster' | 'railway' | 'trench' | 'bridge';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  blocksMovement: boolean;
  blocksLineOfSight: boolean;
  coverBonus: number; // 0 to 0.7 damage reduction
  label?: string;
}

export interface MapRoad {
  points: { x: number; y: number }[];
  width: number;
  isPaved: boolean;
}

export interface MapWater {
  points: { x: number; y: number }[];
  width: number;
  bridges: { x: number; y: number; width: number; height: number; angle: number }[];
}

export interface StrategicObjectiveDef {
  id: string;
  name: string;
  codeName: string; // e.g. Alpha, Bravo, Charlie
  x: number;
  y: number;
  captureRadius: number;
  ticketDrainRate: number; // tickets/sec drained from opponent when held
  commandPointsBonus: number; // bonus CP/sec
  initialOwner: 'AFU' | 'RAF' | 'NEUTRAL';
  importance: 'critical' | 'strategic' | 'secondary';
  description: string;
}

export interface TacticalMapDef {
  id: string;
  name: string;
  region: string;
  theater: string;
  description: string;
  width: number; // 2400 px world
  height: number; // 1800 px world
  ambientLighting: 'day' | 'overcast' | 'dusk';
  dustIntensity: number;
  smokeIntensity: number;
  deploymentZones: {
    AFU: { x: number; y: number; width: number; height: number };
    RAF: { x: number; y: number; width: number; height: number };
  };
  roads: MapRoad[];
  rivers: MapWater[];
  obstacles: MapObstacle[];
  objectives: StrategicObjectiveDef[];
}

export const MAP_SCENARIOS: Record<string, TacticalMapDef> = {
  // Scenario A: Eastern Industrial Belt
  'industrial_belt': {
    id: 'industrial_belt',
    name: 'Pokrovsk Industrial Rail Axis',
    region: 'Pokrovsk-Myrnohrad Sector (48.28°N, 37.18°E)',
    theater: 'Heavy Rail & Coking Plant Sector',
    description: 'Real-world railway marshaling yard, coking silos, terraced terrikon spoil heaps, and fortified industrial warehouses along the E-50 logistics highway.',
    width: 2400,
    height: 1800,
    ambientLighting: 'overcast',
    dustIntensity: 0.6,
    smokeIntensity: 0.8,
    deploymentZones: {
      AFU: { x: 50, y: 700, width: 220, height: 400 },
      RAF: { x: 2130, y: 700, width: 220, height: 400 }
    },
    roads: [
      // Main central logistics artery
      {
        points: [{ x: 100, y: 900 }, { x: 600, y: 900 }, { x: 1200, y: 900 }, { x: 1800, y: 900 }, { x: 2300, y: 900 }],
        width: 44,
        isPaved: true
      },
      // Northern rail depot connector
      {
        points: [{ x: 600, y: 900 }, { x: 800, y: 450 }, { x: 1600, y: 450 }, { x: 1800, y: 900 }],
        width: 36,
        isPaved: false
      },
      // Southern industrial bypass
      {
        points: [{ x: 600, y: 900 }, { x: 900, y: 1400 }, { x: 1500, y: 1400 }, { x: 1800, y: 900 }],
        width: 36,
        isPaved: true
      }
    ],
    rivers: [],
    obstacles: [
      // Central Factory Complex
      { id: 'bld_factory_1', type: 'building', x: 1100, y: 750, width: 200, height: 110, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.6, label: 'Coke Plant Silo' },
      { id: 'bld_factory_2', type: 'building', x: 1100, y: 1050, width: 220, height: 120, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.6, label: 'Rolling Mill' },
      { id: 'bld_wh_1', type: 'building', x: 1380, y: 780, width: 140, height: 80, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.5, label: 'Warehouse A' },
      { id: 'bld_wh_2', type: 'building', x: 880, y: 1020, width: 140, height: 80, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.5, label: 'Warehouse B' },
      
      // Northern Rail Yard
      { id: 'rail_tracks', type: 'railway', x: 1200, y: 450, width: 800, height: 40, blocksMovement: false, blocksLineOfSight: false, coverBonus: 0.2, label: 'Freight Spur' },
      { id: 'bld_depot', type: 'building', x: 1200, y: 350, width: 180, height: 90, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.55, label: 'Rail Dispatcher' },
      
      // Slag Heaps (earthworks providing cover)
      { id: 'slag_north', type: 'crater', x: 850, y: 300, width: 160, height: 110, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.5, label: 'Slag Heap 01' },
      { id: 'slag_south', type: 'crater', x: 1550, y: 1500, width: 180, height: 120, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.5, label: 'Slag Heap 02' },

      // Southern Trenches
      { id: 'trench_south_1', type: 'trench', x: 1050, y: 1400, width: 220, height: 35, blocksMovement: false, blocksLineOfSight: false, coverBonus: 0.65, label: 'Trench Line Omega' },
      { id: 'trench_south_2', type: 'trench', x: 1350, y: 1400, width: 200, height: 35, blocksMovement: false, blocksLineOfSight: false, coverBonus: 0.65, label: 'Trench Line Sigma' },
      
      // Scattered Wrecks
      { id: 'wrk_1', type: 'wreck', x: 750, y: 920, width: 45, height: 26, rotation: 15, blocksMovement: true, blocksLineOfSight: false, coverBonus: 0.4 },
      { id: 'wrk_2', type: 'wreck', x: 1650, y: 880, width: 42, height: 24, rotation: -25, blocksMovement: true, blocksLineOfSight: false, coverBonus: 0.4 }
    ],
    objectives: [
      {
        id: 'obj_ind_alpha',
        name: 'Rail Freight Terminal',
        codeName: 'Alpha',
        x: 1200,
        y: 420,
        captureRadius: 150,
        ticketDrainRate: 2,
        commandPointsBonus: 3,
        initialOwner: 'NEUTRAL',
        importance: 'strategic',
        description: 'Controls rail logistics and provides elevated fire positions over the northern flank.'
      },
      {
        id: 'obj_ind_bravo',
        name: 'Central Factory Complex',
        codeName: 'Bravo',
        x: 1200,
        y: 900,
        captureRadius: 170,
        ticketDrainRate: 3,
        commandPointsBonus: 4,
        initialOwner: 'NEUTRAL',
        importance: 'critical',
        description: 'Key fortified stronghold commanding the main east-west arterial highway.'
      },
      {
        id: 'obj_ind_charlie',
        name: 'Southern Slag Redoubt',
        codeName: 'Charlie',
        x: 1200,
        y: 1420,
        captureRadius: 150,
        ticketDrainRate: 2,
        commandPointsBonus: 3,
        initialOwner: 'NEUTRAL',
        importance: 'strategic',
        description: 'Trench fortified slag heap anchoring the southern armored flanking corridor.'
      }
    ]
  },

  // Scenario B: Antonivka Dnipro River Crossing
  'southern_river': {
    id: 'southern_river',
    name: 'Antonivka Dnipro Crossing',
    region: 'Kherson-Antonivka Sector (46.67°N, 32.72°E)',
    theater: 'Dnipro Riverine Bridgehead',
    description: 'Strategic Dnipro riverfront steppe bisected by wide main-channel waters. Armored columns must secure the damaged M-14 concrete highway bridge and southern PMP combat pontoon crossing.',
    width: 2400,
    height: 1800,
    ambientLighting: 'day',
    dustIntensity: 0.4,
    smokeIntensity: 0.4,
    deploymentZones: {
      AFU: { x: 50, y: 700, width: 220, height: 400 },
      RAF: { x: 2130, y: 700, width: 220, height: 400 }
    },
    roads: [
      // West Approach to Highway Bridge
      {
        points: [{ x: 100, y: 750 }, { x: 700, y: 750 }, { x: 1120, y: 750 }],
        width: 48,
        isPaved: true
      },
      // East Approach from Highway Bridge
      {
        points: [{ x: 1280, y: 750 }, { x: 1700, y: 750 }, { x: 2300, y: 750 }],
        width: 48,
        isPaved: true
      },
      // Southern Pontoon Crossing Road
      {
        points: [{ x: 600, y: 750 }, { x: 800, y: 1350 }, { x: 1120, y: 1350 }],
        width: 38,
        isPaved: false
      },
      {
        points: [{ x: 1280, y: 1350 }, { x: 1600, y: 1350 }, { x: 1800, y: 750 }],
        width: 38,
        isPaved: false
      }
    ],
    rivers: [
      {
        points: [
          { x: 1200, y: 0 },
          { x: 1185, y: 400 },
          { x: 1215, y: 800 },
          { x: 1195, y: 1200 },
          { x: 1235, y: 1800 }
        ],
        width: 136,
        bridges: [
          // Antonivka M-14 Highway Bridge (widened for platoon formation transit)
          { x: 1200, y: 750, width: 192, height: 70, angle: 0 },
          // Southern PMP Pontoon Bridge
          { x: 1200, y: 1350, width: 186, height: 58, angle: 0 }
        ]
      }
    ],
    obstacles: [
      // Village West of Bridge
      { id: 'vlg_w_1', type: 'building', x: 850, y: 650, width: 90, height: 60, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.5, label: 'Farmstead West' },
      { id: 'vlg_w_2', type: 'building', x: 860, y: 860, width: 80, height: 65, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.5, label: 'Barn' },
      
      // Village East of Bridge
      { id: 'vlg_e_1', type: 'building', x: 1540, y: 660, width: 90, height: 60, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.5, label: 'Substation East' },
      { id: 'vlg_e_2', type: 'building', x: 1550, y: 850, width: 85, height: 65, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.5, label: 'Storage' },

      // Steppe Tree Belts (Windbreaks providing soft concealment)
      { id: 'treebelt_1', type: 'tree_cluster', x: 600, y: 400, width: 450, height: 40, blocksMovement: false, blocksLineOfSight: false, coverBonus: 0.35, label: 'Windbreak North' },
      { id: 'treebelt_2', type: 'tree_cluster', x: 1750, y: 400, width: 450, height: 40, blocksMovement: false, blocksLineOfSight: false, coverBonus: 0.35, label: 'Windbreak North-East' },
      { id: 'treebelt_3', type: 'tree_cluster', x: 600, y: 1550, width: 450, height: 40, blocksMovement: false, blocksLineOfSight: false, coverBonus: 0.35, label: 'Windbreak South' }
    ],
    objectives: [
      {
        id: 'obj_riv_alpha',
        name: 'Northern Grain Silos',
        codeName: 'Alpha',
        x: 1200,
        y: 280,
        captureRadius: 150,
        ticketDrainRate: 2,
        commandPointsBonus: 3,
        initialOwner: 'NEUTRAL',
        importance: 'strategic',
        description: 'Tall concrete grain elevators providing long-range spotting across both riverbanks.'
      },
      {
        id: 'obj_riv_bravo',
        name: 'M-14 Highway Bridgehead',
        codeName: 'Bravo',
        x: 1200,
        y: 750,
        captureRadius: 160,
        ticketDrainRate: 3,
        commandPointsBonus: 4,
        initialOwner: 'NEUTRAL',
        importance: 'critical',
        description: 'Primary concrete highway bridge; the only heavy transit route for main battle tanks across the water.'
      },
      {
        id: 'obj_riv_charlie',
        name: 'Southern Pontoon Crossing',
        codeName: 'Charlie',
        x: 1200,
        y: 1350,
        captureRadius: 150,
        ticketDrainRate: 2,
        commandPointsBonus: 3,
        initialOwner: 'NEUTRAL',
        importance: 'strategic',
        description: 'Tactical combat bridgehead allowing mechanized infantry and armor to bypass the main highway.'
      }
    ]
  },

  // Scenario C: Sumy-Yunakivka Forest Frontier
  'woodland_border': {
    id: 'woodland_border',
    name: 'Yunakivka Forest Frontier',
    region: 'Sumy H-07 Border Corridor (51.12°N, 35.03°E)',
    theater: 'Dense Pine Forest & Customs Chokepoints',
    description: 'Real-world Sumy northern pine belt along the H-07 frontier customs highway. Dense canopy limits sightlines, favoring ATGM ambushes, trench holds, and FPV overwatch.',
    width: 2400,
    height: 1800,
    ambientLighting: 'dusk',
    dustIntensity: 0.3,
    smokeIntensity: 0.5,
    deploymentZones: {
      AFU: { x: 50, y: 700, width: 220, height: 400 },
      RAF: { x: 2130, y: 700, width: 220, height: 400 }
    },
    roads: [
      // Meandering forestry road through central junction
      {
        points: [{ x: 100, y: 850 }, { x: 550, y: 750 }, { x: 1200, y: 900 }, { x: 1850, y: 1050 }, { x: 2300, y: 950 }],
        width: 38,
        isPaved: false
      },
      // Northern clearing bypass
      {
        points: [{ x: 550, y: 750 }, { x: 900, y: 400 }, { x: 1500, y: 400 }, { x: 1850, y: 1050 }],
        width: 32,
        isPaved: false
      },
      // Southern logging path
      {
        points: [{ x: 550, y: 750 }, { x: 1000, y: 1450 }, { x: 1600, y: 1450 }, { x: 1850, y: 1050 }],
        width: 32,
        isPaved: false
      }
    ],
    rivers: [],
    obstacles: [
      // Massive forest blocks (trees restrict vehicle movement and provide 50% cover)
      { id: 'forest_nw', type: 'tree_cluster', x: 650, y: 250, width: 450, height: 260, blocksMovement: false, blocksLineOfSight: true, coverBonus: 0.5, label: 'Pine Stand North' },
      { id: 'forest_ne', type: 'tree_cluster', x: 1700, y: 250, width: 450, height: 260, blocksMovement: false, blocksLineOfSight: true, coverBonus: 0.5, label: 'Pine Stand East' },
      { id: 'forest_sw', type: 'tree_cluster', x: 650, y: 1450, width: 450, height: 260, blocksMovement: false, blocksLineOfSight: true, coverBonus: 0.5, label: 'Pine Stand South-West' },
      { id: 'forest_se', type: 'tree_cluster', x: 1700, y: 1450, width: 450, height: 260, blocksMovement: false, blocksLineOfSight: true, coverBonus: 0.5, label: 'Pine Stand South-East' },

      // Central Border Outpost & Settlement
      { id: 'bld_outpost', type: 'building', x: 1180, y: 780, width: 120, height: 70, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.6, label: 'Frontier Customs Post' },
      { id: 'bld_sawmill', type: 'building', x: 1220, y: 1020, width: 140, height: 80, blocksMovement: true, blocksLineOfSight: true, coverBonus: 0.55, label: 'Logging Sawmill' },

      // Trenches along the tree line
      { id: 'trench_wood_1', type: 'trench', x: 1000, y: 880, width: 140, height: 30, blocksMovement: false, blocksLineOfSight: false, coverBonus: 0.7, label: 'Ambush Trench Alpha' },
      { id: 'trench_wood_2', type: 'trench', x: 1400, y: 920, width: 140, height: 30, blocksMovement: false, blocksLineOfSight: false, coverBonus: 0.7, label: 'Ambush Trench Bravo' }
    ],
    objectives: [
      {
        id: 'obj_wood_alpha',
        name: 'Northern Forest Clearing',
        codeName: 'Alpha',
        x: 1200,
        y: 400,
        captureRadius: 150,
        ticketDrainRate: 2,
        commandPointsBonus: 3,
        initialOwner: 'NEUTRAL',
        importance: 'strategic',
        description: 'Overwatch plateau commanding the northern bypass corridor.'
      },
      {
        id: 'obj_wood_bravo',
        name: 'Frontier Highway Crossroad',
        codeName: 'Bravo',
        x: 1200,
        y: 900,
        captureRadius: 160,
        ticketDrainRate: 3,
        commandPointsBonus: 4,
        initialOwner: 'NEUTRAL',
        importance: 'critical',
        description: 'Critical road junction controlling vehicular transit across the entire forest sector.'
      },
      {
        id: 'obj_wood_charlie',
        name: 'Sawmill Logging Camp',
        codeName: 'Charlie',
        x: 1200,
        y: 1450,
        captureRadius: 150,
        ticketDrainRate: 2,
        commandPointsBonus: 3,
        initialOwner: 'NEUTRAL',
        importance: 'strategic',
        description: 'Industrial lumber depot offering heavy timber cover and flanking access.'
      }
    ]
  }
};
