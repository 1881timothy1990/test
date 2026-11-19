// Combat System: Ballistic Penetration, ERA Bricks, Slope Ricochet, Subsystem Criticals & Damage States

import { ArmorAspect } from '../utils/geometry';

export type DamageState = 'operational' | 'damaged' | 'critically_damaged' | 'destroyed';
export type SubsystemType = 'engine' | 'tracks' | 'turret' | 'optics';

export interface DamageOptions {
  isHEATorATGM?: boolean;
  eraTiles?: number;
  impactAngleDegrees?: number; // 0 = perpendicular flat hit, >68 = glancing ricochet
}

export interface CombatResult {
  rawDamage: number;
  finalDamage: number;
  effectiveArmor: number;
  penetrated: boolean;
  isCritical: boolean;
  isRicochet: boolean;
  eraDetonated: boolean;
  eraTilesRemaining: number;
  damagedSubsystem?: SubsystemType;
  suppressionAdded: number;
  remainingHealth: number;
  newDamageState: DamageState;
}

export function calculateDamage(
  incomingDamage: number,
  armorPenetration: number,
  targetArmorRating: number, // 0 to 100
  targetHealth: number,
  maxHealth: number,
  aspect: ArmorAspect,
  coverMultiplier: number = 0, // 0 = no cover, up to 0.7 = heavy building/trench cover
  options: DamageOptions = {}
): CombatResult {
  const safeCover = Math.max(0, Math.min(0.8, coverMultiplier));
  const damageAfterCover = incomingDamage * (1 - safeCover);

  let eraTilesRemaining = options.eraTiles ?? 0;
  let eraDetonated = false;

  // Aspect modifier:
  // Front/side armor gets standard rating
  // Rear armor is vulnerable (-30% rating)
  // Top armor is extremely thin (-60% rating)
  let effectiveArmor = targetArmorRating;
  if (aspect === 'rear') {
    effectiveArmor = Math.round(targetArmorRating * 0.7);
  } else if (aspect === 'top') {
    effectiveArmor = Math.round(targetArmorRating * 0.4);
  }

  // 1. Sloped Armor Glancing Ricochet Check (>68 degrees off-normal)
  if (
    options.impactAngleDegrees !== undefined &&
    options.impactAngleDegrees >= 68 &&
    aspect !== 'top' &&
    targetArmorRating >= 25
  ) {
    const deflectionDamage = Math.min(30, Math.round(damageAfterCover * 0.06));
    const remainingHealth = Math.max(0, targetHealth - deflectionDamage);
    return {
      rawDamage: incomingDamage,
      finalDamage: deflectionDamage,
      effectiveArmor,
      penetrated: false,
      isCritical: false,
      isRicochet: true,
      eraDetonated: false,
      eraTilesRemaining,
      suppressionAdded: 12,
      remainingHealth,
      newDamageState: deriveDamageState(remainingHealth, maxHealth)
    };
  }

  // 2. Explosive Reactive Armor (Kontakt-1 / Relikt / BRAT) against HEAT/ATGM shaped charges
  let effectiveDamagePool = damageAfterCover;
  let effectivePenetration = armorPenetration;

  if (options.isHEATorATGM && eraTilesRemaining > 0) {
    eraDetonated = true;
    eraTilesRemaining -= 1;
    // ERA flyer plates disrupt the copper shaped-charge jet, absorbing ~65% damage & halving effective pen
    effectiveDamagePool = damageAfterCover * 0.35;
    effectivePenetration = armorPenetration * 0.55;
  }

  // 3. Penetration Check (5mm RHA equivalent per armor point)
  const armorThreshold = effectiveArmor * 5;
  const penetrated = effectivePenetration >= armorThreshold;

  let finalDamage = 0;
  let isCritical = false;
  let damagedSubsystem: SubsystemType | undefined;

  if (penetrated) {
    finalDamage = Math.round(effectiveDamagePool);
    if (effectivePenetration > armorThreshold * 1.5 && !eraDetonated) {
      finalDamage = Math.round(finalDamage * 1.25);
      isCritical = true;
    }

    // Critical subsystem damage on penetrating strikes against armored vehicles
    if (targetArmorRating >= 20 && (isCritical || finalDamage >= maxHealth * 0.22)) {
      const subs: SubsystemType[] =
        aspect === 'rear'
          ? ['engine', 'tracks']
          : aspect === 'side'
          ? ['tracks', 'engine', 'turret']
          : ['turret', 'optics', 'tracks'];
      // Deterministic hash-like selection if no RNG needed, or random weighted
      const idx = Math.floor((effectivePenetration + finalDamage) % subs.length);
      damagedSubsystem = subs[idx];
    }
  } else {
    // Non-penetrating spall / concussion
    const penetrationRatio = Math.max(0.15, effectivePenetration / (armorThreshold || 1));
    finalDamage = Math.round(effectiveDamagePool * penetrationRatio * 0.55);
    if (incomingDamage > 100 && !eraDetonated && finalDamage < 25) {
      finalDamage = 25;
    }
  }

  const remainingHealth = Math.max(0, targetHealth - finalDamage);
  const newDamageState = deriveDamageState(remainingHealth, maxHealth);
  const suppressionAdded = penetrated ? 35 : eraDetonated ? 24 : 18;

  return {
    rawDamage: incomingDamage,
    finalDamage,
    effectiveArmor,
    penetrated,
    isCritical,
    isRicochet: false,
    eraDetonated,
    eraTilesRemaining,
    damagedSubsystem,
    suppressionAdded,
    remainingHealth,
    newDamageState
  };
}

export function deriveDamageState(remainingHealth: number, maxHealth: number): DamageState {
  if (remainingHealth <= 0) return 'destroyed';
  const healthPercent = remainingHealth / (maxHealth || 1);
  if (healthPercent <= 0.25) return 'critically_damaged';
  if (healthPercent <= 0.55) return 'damaged';
  return 'operational';
}

export function getSpeedMultiplierForDamageState(state: DamageState): number {
  switch (state) {
    case 'operational': return 1.0;
    case 'damaged': return 0.82;
    case 'critically_damaged': return 0.55;
    case 'destroyed': return 0.0;
  }
}

export type PenetrationVerdict = 'penetrates' | 'marginal' | 'non_pen';

export interface PenetrationSightResult {
  verdict: PenetrationVerdict;
  color: string;
  armorMm: number;
  penetrationMm: number;
  aspect: ArmorAspect;
}

export function evaluatePenetrationSight(
  weaponPenetrationMm: number,
  targetArmorRating: number,
  aspect: ArmorAspect,
  eraTilesRemaining: number = 0,
  isHEATorATGM: boolean = false
): PenetrationSightResult {
  let effectiveArmor = targetArmorRating;
  if (aspect === 'rear') {
    effectiveArmor = Math.round(targetArmorRating * 0.7);
  } else if (aspect === 'top') {
    effectiveArmor = Math.round(targetArmorRating * 0.4);
  }
  const armorMm = effectiveArmor * 5;
  const effectivePen =
    isHEATorATGM && eraTilesRemaining > 0
      ? Math.round(weaponPenetrationMm * 0.55)
      : weaponPenetrationMm;

  if (effectivePen >= armorMm * 1.15) {
    return {
      verdict: 'penetrates',
      color: '#22c55e',
      armorMm,
      penetrationMm: effectivePen,
      aspect,
    };
  }
  if (effectivePen >= armorMm * 0.85) {
    return {
      verdict: 'marginal',
      color: '#f59e0b',
      armorMm,
      penetrationMm: effectivePen,
      aspect,
    };
  }
  return {
    verdict: 'non_pen',
    color: '#ef4444',
    armorMm,
    penetrationMm: effectivePen,
    aspect,
  };
}

export interface ThreatRoundDef {
  id: string;
  label: string;
  caliber: string;
  penetrationMm: number;
  isHEAT: boolean;
  velocityMs: number;
  rangeDropPerKm: number; // Fractional kinetic pen loss per 1,000m (0 for chemical HEAT/ATGM)
}

export const THREAT_ROUNDS: ThreatRoundDef[] = [
  {
    id: '3bm60',
    label: '125mm 3BM60 Svinets-2',
    caliber: 'APFSDS',
    penetrationMm: 640,
    isHEAT: false,
    velocityMs: 1660,
    rangeDropPerKm: 0.065,
  },
  {
    id: 'm829a3',
    label: '120mm M829A3 / DM53',
    caliber: 'APFSDS',
    penetrationMm: 710,
    isHEAT: false,
    velocityMs: 1750,
    rangeDropPerKm: 0.055,
  },
  {
    id: 'tow2b',
    label: 'BGM-71F TOW-2B / Kornet',
    caliber: 'TANDEM ATGM',
    penetrationMm: 780,
    isHEAT: true,
    velocityMs: 320,
    rangeDropPerKm: 0,
  },
  {
    id: 'pg7vl',
    label: 'PG-7VL FPV Warhead',
    caliber: 'HEAT',
    penetrationMm: 600,
    isHEAT: true,
    velocityMs: 140,
    rangeDropPerKm: 0,
  },
  {
    id: 'm919',
    label: '25mm M919 DU / 30mm APDS',
    caliber: 'AUTOCANNON',
    penetrationMm: 110,
    isHEAT: false,
    velocityMs: 1385,
    rangeDropPerKm: 0.16,
  },
];

export type ProtectionZone = 'hull' | 'turret' | 'era' | 'gun' | 'track';

export interface ProtectionAnalysisResult {
  zone: ProtectionZone;
  nominalArmorMm: number;
  effectiveLosMm: number;
  impactAngleDeg: number;
  distanceM: number;
  shellPenMm: number;
  eraBonusMm: number;
  spallRisk: 'HIGH' | 'MODERATE' | 'LOW' | 'NONE';
  verdict: 'penetrates' | 'marginal' | 'non_pen' | 'ricochet';
  color: string;
  summary: string;
}

export function evaluateArmorProtectionAnalysis(
  nominalArmorMm: number,
  impactAngleDeg: number,
  zone: ProtectionZone,
  round: ThreatRoundDef,
  distanceM: number = 500
): ProtectionAnalysisResult {
  const clampedAngle = Math.max(0, Math.min(89, impactAngleDeg));
  const clampedDist = Math.max(0, Math.min(4000, distanceM));
  const cosAngle = Math.max(0.18, Math.cos((clampedAngle * Math.PI) / 180));

  // Kinetic APFSDS/APDS loses velocity & RHA penetration over distance; HEAT jet retains constant pen
  const rangeFactor = round.isHEAT
    ? 1
    : Math.max(0.35, 1 - (clampedDist / 1000) * (round.rangeDropPerKm ?? 0.065));
  const effectivePenAtRange = Math.round(round.penetrationMm * rangeFactor);

  // Sloped Line-of-Sight armor calculation
  let effectiveLosMm = Math.round(nominalArmorMm / cosAngle);
  let eraBonusMm = 0;

  // ERA adds heavy HEAT disruption resistance (~340mm RHA vs single HEAT, ~160mm vs Tandem ATGM)
  if (zone === 'era' && round.isHEAT) {
    eraBonusMm = round.id === 'tow2b' ? 160 : 340;
  } else if (zone === 'era') {
    eraBonusMm = 115; // Heavy Relikt / Kontakt flyer plate bonus vs KE rod
  }
  effectiveLosMm += eraBonusMm;

  // Steep ricochet threshold: APFSDS skips above 72 deg, autocannon >67 deg, HEAT/ATGM fuses up to 77 deg
  const ricochetDeg = round.isHEAT ? 77 : round.caliber === 'AUTOCANNON' ? 67 : 72;
  if (clampedAngle >= ricochetDeg && zone !== 'track') {
    return {
      zone,
      nominalArmorMm,
      effectiveLosMm,
      impactAngleDeg: Math.round(clampedAngle),
      distanceM: clampedDist,
      shellPenMm: effectivePenAtRange,
      eraBonusMm,
      spallRisk: 'NONE',
      verdict: 'ricochet',
      color: '#38bdf8',
      summary: `RICOCHET (${Math.round(clampedAngle)}° obliquity deflects ${round.caliber})`,
    };
  }

  const ratio = effectivePenAtRange / Math.max(1, effectiveLosMm);
  if (ratio >= 1.1) {
    return {
      zone,
      nominalArmorMm,
      effectiveLosMm,
      impactAngleDeg: Math.round(clampedAngle),
      distanceM: clampedDist,
      shellPenMm: effectivePenAtRange,
      eraBonusMm,
      spallRisk: ratio >= 1.45 ? 'HIGH' : 'MODERATE',
      verdict: 'penetrates',
      color: '#22c55e',
      summary: `FULL PEN (${effectivePenAtRange}mm @ ${clampedDist}m vs ${effectiveLosMm}mm LOS)`,
    };
  }
  if (ratio >= 0.88) {
    return {
      zone,
      nominalArmorMm,
      effectiveLosMm,
      impactAngleDeg: Math.round(clampedAngle),
      distanceM: clampedDist,
      shellPenMm: effectivePenAtRange,
      eraBonusMm,
      spallRisk: 'LOW',
      verdict: 'marginal',
      color: '#f59e0b',
      summary: `MARGINAL (${effectivePenAtRange}mm @ ${clampedDist}m vs ${effectiveLosMm}mm LOS)`,
    };
  }
  return {
    zone,
    nominalArmorMm,
    effectiveLosMm,
    impactAngleDeg: Math.round(clampedAngle),
    distanceM: clampedDist,
    shellPenMm: effectivePenAtRange,
    eraBonusMm,
    spallRisk: 'NONE',
    verdict: 'non_pen',
    color: '#ef4444',
    summary: `NON-PEN (${effectivePenAtRange}mm defeated by ${effectiveLosMm}mm LOS)`,
  };
}
