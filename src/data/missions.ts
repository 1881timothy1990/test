// Mission parameters, match rules, and difficulty tuning

export type AIDifficulty = 'easy' | 'normal' | 'hard';

export interface DifficultyConfig {
  id: AIDifficulty;
  name: string;
  description: string;
  aiIncomeMultiplier: number;
  aiDecisionInterval: number; // ms between tactical reassessments
  aiAggression: number; // 0.0 to 1.0
  aiFpvFrequencySeconds: number; // how often AI might deploy FPV
  aiTargetAccuracy: number; // 0.0 to 1.0
}

export const DIFFICULTY_PRESETS: Record<AIDifficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    name: 'Cadet (Easy)',
    description: 'Slower enemy reactions, lower reinforcement rate, and cautious tactical pushes.',
    aiIncomeMultiplier: 0.8,
    aiDecisionInterval: 2500,
    aiAggression: 0.45,
    aiFpvFrequencySeconds: 90,
    aiTargetAccuracy: 0.85
  },
  normal: {
    id: 'normal',
    name: 'Veteran (Normal)',
    description: 'Standard combined-arms tactics, competitive reinforcement rate, and coordinated assaults.',
    aiIncomeMultiplier: 1.0,
    aiDecisionInterval: 1400,
    aiAggression: 0.70,
    aiFpvFrequencySeconds: 50,
    aiTargetAccuracy: 0.95
  },
  hard: {
    id: 'hard',
    name: 'Elite (Hard)',
    description: 'Relentless flanking, rapid drone strikes, aggressive counter-battery, and maximum pressure.',
    aiIncomeMultiplier: 1.25,
    aiDecisionInterval: 800,
    aiAggression: 0.92,
    aiFpvFrequencySeconds: 32,
    aiTargetAccuracy: 1.0
  }
};

export interface MatchRules {
  startingTickets: number; // Default 100 tickets
  matchDurationSeconds: number; // 900s (15 minutes)
  baseIncomeRate: number; // 5 CP per second
  startingCommandPoints: number; // 400 CP
  maxPopulationCap: number; // 20 units
  droneFlightBatterySeconds: number; // 60s
}

export const DEFAULT_MATCH_RULES: MatchRules = {
  startingTickets: 100,
  matchDurationSeconds: 900,
  baseIncomeRate: 5,
  startingCommandPoints: 420,
  maxPopulationCap: 20,
  droneFlightBatterySeconds: 55
};
