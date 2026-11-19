// Strategic Objectives & Victory Tickets System

import { FactionId } from '../data/units';

export type ObjectiveOwner = FactionId | 'NEUTRAL';

export interface ObjectiveState {
  id: string;
  name: string;
  codeName: string;
  x: number;
  y: number;
  captureRadius: number;
  currentOwner: ObjectiveOwner;
  captureProgress: number; // -100 (RAF control) to +100 (AFU control), 0 = Neutral
  isContested: boolean;
  ticketDrainRate: number;
  commandPointsBonus: number;
}

export interface MatchTicketState {
  AFU: number;
  RAF: number;
  matchElapsedSeconds: number;
  matchDurationSeconds: number;
  winner: FactionId | 'DRAW' | null;
}

/**
 * Updates an objective given unit presence within its radius
 */
export function updateObjectiveCapture(
  obj: ObjectiveState,
  dt: number,
  unitsInside: { faction: FactionId }[],
  captureSpeed: number = 18 // points per second
): ObjectiveState {
  let afuCount = 0;
  let rafCount = 0;

  for (const u of unitsInside) {
    if (u.faction === 'AFU') afuCount++;
    else if (u.faction === 'RAF') rafCount++;
  }

  // If both factions have units inside the circle, it is contested
  const isContested = afuCount > 0 && rafCount > 0;
  let captureProgress = obj.captureProgress;
  let currentOwner = obj.currentOwner;

  if (!isContested) {
    if (afuCount > 0) {
      // AFU is capturing (moving progress towards +100)
      const rate = captureSpeed * (1 + Math.min(3, (afuCount - 1) * 0.4));
      captureProgress = Math.min(100, captureProgress + rate * dt);
      if (captureProgress >= 100) {
        currentOwner = 'AFU';
      } else if (captureProgress > 0 && currentOwner === 'RAF') {
        currentOwner = 'NEUTRAL';
      }
    } else if (rafCount > 0) {
      // RAF is capturing (moving progress towards -100)
      const rate = captureSpeed * (1 + Math.min(3, (rafCount - 1) * 0.4));
      captureProgress = Math.max(-100, captureProgress - rate * dt);
      if (captureProgress <= -100) {
        currentOwner = 'RAF';
      } else if (captureProgress < 0 && currentOwner === 'AFU') {
        currentOwner = 'NEUTRAL';
      }
    }
  }

  return {
    ...obj,
    captureProgress,
    currentOwner,
    isContested
  };
}

/**
 * Drains tickets according to majority objective ownership
 */
export function updateMatchTickets(
  ticketState: MatchTicketState,
  objectives: ObjectiveState[],
  dt: number
): MatchTicketState {
  if (ticketState.winner !== null) {
    return ticketState;
  }

  const elapsed = ticketState.matchElapsedSeconds + dt;

  let afuPoints = 0;
  let rafPoints = 0;
  let afuDrainSum = 0;
  let rafDrainSum = 0;

  for (const obj of objectives) {
    if (obj.currentOwner === 'AFU') {
      afuPoints++;
      rafDrainSum += obj.ticketDrainRate;
    } else if (obj.currentOwner === 'RAF') {
      rafPoints++;
      afuDrainSum += obj.ticketDrainRate;
    }
  }

  // Ticket drain applies when one side holds more objectives than the other
  let afuTickets = ticketState.AFU;
  let rafTickets = ticketState.RAF;

  if (afuPoints > rafPoints) {
    // RAF loses tickets smoothly over frames
    const diff = afuPoints - rafPoints;
    rafTickets = Math.max(0, rafTickets - (rafDrainSum * 0.22 + diff * 0.35) * dt);
  } else if (rafPoints > afuPoints) {
    // AFU loses tickets smoothly over frames
    const diff = rafPoints - afuPoints;
    afuTickets = Math.max(0, afuTickets - (afuDrainSum * 0.22 + diff * 0.35) * dt);
  }

  // Check victory / game over
  let winner: FactionId | 'DRAW' | null = null;
  if (rafTickets <= 0 && afuTickets <= 0) {
    winner = 'DRAW';
  } else if (rafTickets <= 0) {
    winner = 'AFU';
  } else if (afuTickets <= 0) {
    winner = 'RAF';
  } else if (elapsed >= ticketState.matchDurationSeconds) {
    // Match timer expired
    if (afuTickets > rafTickets) winner = 'AFU';
    else if (rafTickets > afuTickets) winner = 'RAF';
    else winner = 'DRAW';
  }

  return {
    AFU: afuTickets,
    RAF: rafTickets,
    matchElapsedSeconds: elapsed,
    matchDurationSeconds: ticketState.matchDurationSeconds,
    winner
  };
}
