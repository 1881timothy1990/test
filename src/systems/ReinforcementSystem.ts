// Reinforcements Economy & Deployment System

import { UnitDef } from '../data/units';

export interface EconomyState {
  commandPoints: number;
  incomeRatePerSec: number;
  currentPopulation: number;
  maxPopulation: number;
  cooldowns: Record<string, number>; // ability/unit ID -> seconds remaining
}

export function createInitialEconomy(
  startingCP: number = 420,
  baseIncomeRate: number = 5,
  maxPop: number = 20
): EconomyState {
  return {
    commandPoints: startingCP,
    incomeRatePerSec: baseIncomeRate,
    currentPopulation: 0,
    maxPopulation: maxPop,
    cooldowns: {}
  };
}

export function updateEconomy(
  economy: EconomyState,
  dt: number,
  objectiveIncomeBonus: number = 0,
  difficultyMultiplier: number = 1.0
): EconomyState {
  // Update command points
  const totalIncomeRate = (economy.incomeRatePerSec + objectiveIncomeBonus) * difficultyMultiplier;
  const newCP = Math.min(2000, economy.commandPoints + totalIncomeRate * dt);

  // Tick cooldowns down
  const updatedCooldowns: Record<string, number> = {};
  for (const [key, value] of Object.entries(economy.cooldowns)) {
    const nextVal = Math.max(0, value - dt);
    if (nextVal > 0) {
      updatedCooldowns[key] = nextVal;
    }
  }

  return {
    ...economy,
    commandPoints: parseFloat(newCP.toFixed(1)),
    cooldowns: updatedCooldowns
  };
}

export function canPurchaseUnit(
  economy: EconomyState,
  unitDef: UnitDef
): { allowed: boolean; reason?: string } {
  if (economy.commandPoints < unitDef.cost) {
    return { allowed: false, reason: `Need ${unitDef.cost} CP (Current: ${Math.floor(economy.commandPoints)})` };
  }
  if (economy.currentPopulation + unitDef.populationCost > economy.maxPopulation) {
    return { allowed: false, reason: `Population limit reached (${economy.currentPopulation}/${economy.maxPopulation})` };
  }
  if ((economy.cooldowns[unitDef.id] ?? 0) > 0) {
    return { allowed: false, reason: `Unit on cooldown (${Math.ceil(economy.cooldowns[unitDef.id])}s)` };
  }
  return { allowed: true };
}

export function deductPurchase(
  economy: EconomyState,
  unitDef: UnitDef,
  cooldownSeconds: number = 6
): EconomyState {
  return {
    ...economy,
    commandPoints: Math.max(0, economy.commandPoints - unitDef.cost),
    currentPopulation: economy.currentPopulation + unitDef.populationCost,
    cooldowns: {
      ...economy.cooldowns,
      [unitDef.id]: cooldownSeconds
    }
  };
}
