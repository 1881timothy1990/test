// Movement System: Terrain Modifiers, Road Speed Bonuses, Bridges, Cover & Obstacle Sliding

import { TacticalMapDef, TerrainType } from '../data/maps';
import { distance } from '../utils/geometry';

export interface TerrainModifier {
  speedFactor: number;
  coverBonus: number;
  concealmentFactor: number; // lower vision needed to be spotted
  passable: boolean;
}

export interface TerrainSample {
  terrain: TerrainType;
  coverBonus: number;
  concealmentFactor: number;
  blocked: boolean;
}

export const TERRAIN_MODIFIERS: Record<TerrainType, TerrainModifier> = {
  road: { speedFactor: 1.35, coverBonus: 0.0, concealmentFactor: 1.0, passable: true },
  field: { speedFactor: 1.0, coverBonus: 0.05, concealmentFactor: 1.0, passable: true },
  forest: { speedFactor: 0.65, coverBonus: 0.45, concealmentFactor: 0.6, passable: true },
  water: { speedFactor: 0.0, coverBonus: 0.0, concealmentFactor: 1.0, passable: false },
  bridge: { speedFactor: 1.25, coverBonus: 0.1, concealmentFactor: 1.0, passable: true },
  building: { speedFactor: 0.0, coverBonus: 0.65, concealmentFactor: 0.4, passable: false },
  trench: { speedFactor: 0.8, coverBonus: 0.65, concealmentFactor: 0.5, passable: true },
  mud: { speedFactor: 0.5, coverBonus: 0.0, concealmentFactor: 1.0, passable: true }
};

export function calculateEffectiveSpeed(
  baseSpeed: number,
  terrain: TerrainType,
  isReversing: boolean = false,
  isInfantry: boolean = false
): number {
  const mod = TERRAIN_MODIFIERS[terrain] || TERRAIN_MODIFIERS.field;
  if (!mod.passable) return 0;

  // Infantry are less slowed by forests and mud
  let speedFactor = mod.speedFactor;
  if (isInfantry && (terrain === 'forest' || terrain === 'mud')) {
    speedFactor = Math.min(1.0, speedFactor * 1.3);
  }

  let finalSpeed = baseSpeed * speedFactor;
  if (isReversing) {
    finalSpeed *= 0.5;
  }
  return finalSpeed;
}

export function isPointNearRoad(
  x: number,
  y: number,
  roadPoints: { x: number; y: number }[],
  roadWidth: number
): boolean {
  for (let i = 0; i < roadPoints.length - 1; i++) {
    const p1 = roadPoints[i];
    const p2 = roadPoints[i + 1];
    const d = distanceToSegment(x, y, p1.x, p1.y, p2.x, p2.y);
    if (d <= roadWidth / 2) {
      return true;
    }
  }
  return false;
}

export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
  if (l2 === 0) return distance(px, py, x1, y1);
  let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
  t = Math.max(0, Math.min(1, t));
  return distance(px, py, x1 + t * (x2 - x1), y1 + t * (y2 - y1));
}

export function sampleTerrainAt(x: number, y: number, map: TacticalMapDef): TerrainSample {
  // 1. Check Bridges & Rivers first
  for (const riv of map.rivers) {
    let onBridge = false;
    for (const b of riv.bridges) {
      if (
        Math.abs(x - b.x) <= b.width / 2 + 6 &&
        Math.abs(y - b.y) <= b.height / 2 + 6
      ) {
        onBridge = true;
        break;
      }
    }
    if (onBridge) {
      return { terrain: 'bridge', coverBonus: 0.1, concealmentFactor: 1.0, blocked: false };
    }

    for (let i = 0; i < riv.points.length - 1; i++) {
      const p1 = riv.points[i];
      const p2 = riv.points[i + 1];
      if (distanceToSegment(x, y, p1.x, p1.y, p2.x, p2.y) <= riv.width / 2) {
        return { terrain: 'water', coverBonus: 0.0, concealmentFactor: 1.0, blocked: true };
      }
    }
  }

  // 2. Check Obstacles (buildings, trenches, forests, craters)
  let bestCover = 0.05;
  let terrain: TerrainType = 'field';
  let concealmentFactor = 1.0;

  for (const obs of map.obstacles) {
    const pad = obs.blocksMovement ? 6 : 0;
    const halfW = obs.width / 2 + pad;
    const halfH = obs.height / 2 + pad;
    if (Math.abs(x - obs.x) <= halfW && Math.abs(y - obs.y) <= halfH) {
      if (obs.blocksMovement) {
        return {
          terrain: 'building',
          coverBonus: obs.coverBonus,
          concealmentFactor: 0.4,
          blocked: true
        };
      }
      if (obs.type === 'trench') {
        terrain = 'trench';
        bestCover = Math.max(bestCover, obs.coverBonus);
        concealmentFactor = Math.min(concealmentFactor, 0.5);
      } else if (obs.type === 'tree_cluster') {
        terrain = 'forest';
        bestCover = Math.max(bestCover, obs.coverBonus);
        concealmentFactor = Math.min(concealmentFactor, 0.6);
      }
    }
  }

  if (terrain !== 'field') {
    return { terrain, coverBonus: bestCover, concealmentFactor, blocked: false };
  }

  // 3. Check Roads
  for (const r of map.roads) {
    if (isPointNearRoad(x, y, r.points, r.width)) {
      return { terrain: 'road', coverBonus: 0.0, concealmentFactor: 1.0, blocked: false };
    }
  }

  return { terrain: 'field', coverBonus: 0.05, concealmentFactor: 1.0, blocked: false };
}

export function resolveObstacleCollision(
  oldX: number,
  oldY: number,
  newX: number,
  newY: number,
  map: TacticalMapDef
): { x: number; y: number } {
  const clampedX = Math.max(20, Math.min(map.width - 20, newX));
  const clampedY = Math.max(20, Math.min(map.height - 20, newY));

  const nextSample = sampleTerrainAt(clampedX, clampedY, map);
  if (!nextSample.blocked) {
    return { x: clampedX, y: clampedY };
  }

  // Try sliding along X or Y axis independently
  const slideX = sampleTerrainAt(clampedX, oldY, map);
  if (!slideX.blocked) {
    return { x: clampedX, y: oldY };
  }
  const slideY = sampleTerrainAt(oldX, clampedY, map);
  if (!slideY.blocked) {
    return { x: oldX, y: clampedY };
  }

  return { x: oldX, y: oldY };
}
