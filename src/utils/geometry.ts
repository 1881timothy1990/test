// Spatial & Geometric Math Utilities for Tactical Combat & Line of Sight

export interface Point2D {
  x: number;
  y: number;
}

export function distance(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleBetween(x1: number, y1: number, x2: number, y2: number): number {
  return Math.atan2(y2 - y1, x2 - x1);
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function normalizeAngle(angle: number): number {
  while (angle > Math.PI) angle -= 2 * Math.PI;
  while (angle < -Math.PI) angle += 2 * Math.PI;
  return angle;
}

export type ArmorAspect = 'front' | 'side' | 'rear' | 'top';

/**
 * Determines which armor face was struck by an incoming projectile based on target facing heading
 * targetFacing: heading in radians (-PI to PI)
 * impactAngle: angle from attacker to target in radians
 * isTopAttack: true for dive-bombing FPV drones or top-attack ATGMs (TOW-2B / NLAW)
 */
export function calculateHitAspect(
  targetFacing: number,
  attackerX: number,
  attackerY: number,
  targetX: number,
  targetY: number,
  isTopAttack: boolean = false
): ArmorAspect {
  if (isTopAttack) {
    return 'top';
  }

  // Vector from target to attacker
  const incomingAngle = Math.atan2(attackerY - targetY, attackerX - targetX);
  
  // Angle difference relative to where the vehicle is facing
  const relativeAngle = Math.abs(normalizeAngle(incomingAngle - targetFacing));

  // Front arc: within 45 degrees of facing (0 to PI/4)
  if (relativeAngle <= Math.PI / 4) {
    return 'front';
  }
  // Rear arc: within 45 degrees of directly behind (3*PI/4 to PI)
  if (relativeAngle >= (3 * Math.PI) / 4) {
    return 'rear';
  }
  // Otherwise it's side armor
  return 'side';
}

/**
 * Checks if a line segment between (x1, y1) and (x2, y2) intersects an axis-aligned box
 */
export function lineIntersectsBox(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
): boolean {
  // Liang-Barsky line clipping algorithm
  let t0 = 0.0;
  let t1 = 1.0;
  const dx = x2 - x1;
  const dy = y2 - y1;

  const p = [-dx, dx, -dy, dy];
  const q = [
    x1 - (boxX - boxW / 2),
    boxX + boxW / 2 - x1,
    y1 - (boxY - boxH / 2),
    boxY + boxH / 2 - y1
  ];

  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return true;
}
