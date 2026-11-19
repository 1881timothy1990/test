// Tactical AI Controller: Combined-Arms Counter-Picking, Bridge Routing, Cluster Artillery & Defensive Smoke

import { FactionId, UNIT_DEFINITIONS } from '../data/units';
import { ObjectiveState } from './ObjectiveSystem';
import { EconomyState, canPurchaseUnit, deductPurchase } from './ReinforcementSystem';
import { AIDifficulty, DIFFICULTY_PRESETS } from '../data/missions';
import { distance } from '../utils/geometry';

export interface AIOrder {
  type:
    | 'deploy_unit'
    | 'move_to_objective'
    | 'attack_target'
    | 'call_artillery'
    | 'launch_fpv'
    | 'smoke_and_retreat';
  unitDefId?: string;
  unitInstanceId?: string;
  targetX?: number;
  targetY?: number;
  targetId?: string;
}

export interface AISimulatedUnit {
  id: string;
  defId: string;
  faction: FactionId;
  x: number;
  y: number;
  health: number;
  maxHealth?: number;
  category: string;
  isMoving: boolean;
  currentTargetId?: string;
}

export interface AIBridgePoint {
  x: number;
  y: number;
}

export class AIController {
  private faction: FactionId;
  private difficulty: AIDifficulty;
  private timer: number = 0;
  private fpvTimer: number = 0;
  private artilleryCooldown: number = 0;
  private smokeRetreatedIds = new Set<string>();

  constructor(faction: FactionId, difficulty: AIDifficulty = 'normal') {
    this.faction = faction;
    this.difficulty = difficulty;
  }

  public update(
    dt: number,
    economy: EconomyState,
    aiUnits: AISimulatedUnit[],
    playerUnits: AISimulatedUnit[],
    objectives: ObjectiveState[],
    spawnX: number,
    spawnY: number,
    bridges: AIBridgePoint[] = []
  ): { updatedEconomy: EconomyState; orders: AIOrder[] } {
    this.timer += dt * 1000;
    this.fpvTimer += dt;
    this.artilleryCooldown = Math.max(0, this.artilleryCooldown - dt);

    const config = DIFFICULTY_PRESETS[this.difficulty];
    const orders: AIOrder[] = [];
    let currentEconomy = economy;

    // Run decision cycle at intervals
    if (this.timer < config.aiDecisionInterval) {
      return { updatedEconomy: currentEconomy, orders };
    }
    this.timer = 0;

    // 1. TACTICAL COUNTER-REINFORCEMENTS
    if (currentEconomy.currentPopulation < currentEconomy.maxPopulation) {
      const roster =
        this.faction === 'RAF'
          ? {
              infantry: 'raf_rifle_squad',
              at: 'raf_at_team',
              ifv: 'raf_bmp2',
              mbt: 'raf_t80bvm',
              sam: 'raf_tunguska',
              spg: 'raf_msta',
            }
          : {
              infantry: 'afu_rifle_squad',
              at: 'afu_at_team',
              ifv: 'afu_m2_bradley',
              mbt: 'afu_t64bv',
              sam: 'afu_gepard',
              spg: 'afu_paladin',
            };

      let aiInf = 0;
      let aiAt = 0;
      let aiArmor = 0;
      let aiSam = 0;
      let aiSpg = 0;
      for (const u of aiUnits) {
        if (u.defId.includes('at_team')) aiAt++;
        else if (u.category === 'infantry') aiInf++;
        else if (u.category === 'armor') aiArmor++;
        else if (u.defId.includes('gepard') || u.defId.includes('tunguska')) aiSam++;
        else if (u.defId.includes('paladin') || u.defId.includes('msta')) aiSpg++;
      }

      let playerArmor = 0;
      let playerInf = 0;
      for (const p of playerUnits) {
        if (p.category === 'armor') playerArmor++;
        if (p.category === 'infantry') playerInf++;
      }

      let chosenDefId: string | null = null;
      if (aiInf < 2) {
        chosenDefId = roster.infantry;
      } else if (playerArmor >= 2 && aiAt < 2 && currentEconomy.commandPoints >= 110) {
        chosenDefId = roster.at;
      } else if (aiArmor < 2 && currentEconomy.commandPoints >= 250) {
        chosenDefId = roster.ifv;
      } else if (currentEconomy.commandPoints >= 380 && (aiArmor < 4 || playerArmor >= 2)) {
        chosenDefId = roster.mbt;
      } else if (aiSam < 1 && currentEconomy.commandPoints >= 290) {
        chosenDefId = roster.sam;
      } else if (
        this.difficulty !== 'easy' &&
        aiSpg < 1 &&
        aiArmor >= 2 &&
        currentEconomy.commandPoints >= 320
      ) {
        chosenDefId = roster.spg;
      } else if (playerInf >= 3 && currentEconomy.commandPoints >= 240) {
        chosenDefId = roster.ifv;
      } else if (currentEconomy.commandPoints >= 150) {
        chosenDefId = aiInf < aiAt + 2 ? roster.infantry : roster.at;
      }

      if (chosenDefId) {
        const def = UNIT_DEFINITIONS[chosenDefId];
        if (def && canPurchaseUnit(currentEconomy, def).allowed) {
          currentEconomy = deductPurchase(currentEconomy, def, 8);
          orders.push({
            type: 'deploy_unit',
            unitDefId: chosenDefId,
            targetX: spawnX + (Math.random() - 0.5) * 70,
            targetY: spawnY + (Math.random() - 0.5) * 160,
          });
        }
      }
    }

    // 2. SURVIVABILITY: Pop defensive smoke & retreat critically damaged heavy armor
    for (const unit of aiUnits) {
      const maxHp = unit.maxHealth && unit.maxHealth > 0 ? unit.maxHealth : 100;
      const hpRatio = unit.health / maxHp;
      if (
        unit.category === 'armor' &&
        hpRatio > 0 &&
        hpRatio <= 0.3 &&
        !this.smokeRetreatedIds.has(unit.id)
      ) {
        this.smokeRetreatedIds.add(unit.id);
        orders.push({
          type: 'smoke_and_retreat',
          unitInstanceId: unit.id,
          targetX: spawnX + (Math.random() - 0.5) * 60,
          targetY: spawnY + (Math.random() - 0.5) * 100,
        });
      }
    }

    // 3. MANEUVER: Prioritize neutral/enemy critical objectives + bridge waypoint routing
    const targetObjectives = [...objectives].sort((a, b) => {
      const aUnowned = a.currentOwner !== this.faction ? 10 : 1;
      const bUnowned = b.currentOwner !== this.faction ? 10 : 1;
      const aCrit = a.codeName === 'Bravo' ? 3 : 0;
      const bCrit = b.codeName === 'Bravo' ? 3 : 0;
      const aContested = a.isContested ? 2 : 0;
      const bContested = b.isContested ? 2 : 0;
      return bUnowned + bCrit + bContested - (aUnowned + aCrit + aContested);
    });

    for (let i = 0; i < aiUnits.length; i++) {
      const unit = aiUnits[i];
      if (this.smokeRetreatedIds.has(unit.id)) continue;

      // Long-range SPG should stay back in friendly rear sectors, not rush capture zones
      const isSpg = unit.defId.includes('paladin') || unit.defId.includes('msta');
      if (isSpg) {
        const homeDist = distance(unit.x, unit.y, spawnX, spawnY);
        if (homeDist < 420) continue;
      }

      if (unit.isMoving && Math.random() > 0.28) continue;

      const targetObj = targetObjectives[i % Math.max(1, Math.min(2, targetObjectives.length))];
      if (!targetObj) continue;

      // River bridge routing check (when unit and objective sit on opposite banks of central river x~1200)
      let destX = targetObj.x;
      let destY = targetObj.y;
      const angle = ((i % 6) / 6) * Math.PI * 2;
      const spreadRadius = unit.category === 'infantry' ? 42 : 76;
      destX += Math.cos(angle) * spreadRadius;
      destY += Math.sin(angle) * spreadRadius;

      if (bridges.length > 0) {
        const riverX = 1200;
        const unitLeft = unit.x < riverX - 95;
        const unitRight = unit.x > riverX + 95;
        const objLeft = targetObj.x < riverX - 45;
        const objRight = targetObj.x > riverX + 45;

        const needsCrossing = (unitLeft && !objLeft) || (unitRight && !objRight);
        if (needsCrossing) {
          let nearestBridge = bridges[0];
          let minD = distance(unit.x, unit.y, bridges[0].x, bridges[0].y);
          for (let b = 1; b < bridges.length; b++) {
            const d = distance(unit.x, unit.y, bridges[b].x, bridges[b].y);
            if (d < minD) {
              minD = d;
              nearestBridge = bridges[b];
            }
          }
          // Aim strictly down bridge centerline until crossing midpoint
          destX = nearestBridge.x + (unitLeft ? 95 : -95);
          destY = nearestBridge.y + (Math.random() - 0.5) * 14;
        }
      }

      if (isSpg) {
        destX = spawnX + (this.faction === 'RAF' ? -340 : 340);
        destY = Math.max(240, Math.min(1560, targetObj.y + (Math.random() - 0.5) * 140));
      }

      orders.push({
        type: 'move_to_objective',
        unitInstanceId: unit.id,
        targetX: destX,
        targetY: destY,
      });
    }

    // 4. FPV PRECISION STRIKE: Priority hunt SPGs > MBTs > IFVs > SAMs
    if (
      this.fpvTimer >= config.aiFpvFrequencySeconds &&
      currentEconomy.commandPoints >= 150 &&
      playerUnits.length > 0
    ) {
      const scoredTargets = [...playerUnits]
        .filter((u) => u.health > 0)
        .sort((a, b) => {
          const score = (u: AISimulatedUnit) => {
            if (u.defId.includes('paladin') || u.defId.includes('msta')) return 100;
            if (u.defId.includes('t80') || u.defId.includes('t64')) return 85;
            if (u.category === 'armor') return 70;
            if (u.defId.includes('gepard') || u.defId.includes('tunguska')) return 60;
            return 25;
          };
          return score(b) - score(a);
        });

      const target = scoredTargets[0];
      if (target) {
        this.fpvTimer = 0;
        currentEconomy = {
          ...currentEconomy,
          commandPoints: Math.max(0, currentEconomy.commandPoints - 150),
        };
        orders.push({
          type: 'launch_fpv',
          targetId: target.id,
          targetX: target.x,
          targetY: target.y,
        });
      }
    }

    // 5. SMART ARTILLERY BARRAGE: Target densest player unit cluster
    if (
      this.artilleryCooldown <= 0 &&
      currentEconomy.commandPoints >= 200 &&
      playerUnits.length >= 2 &&
      Math.random() < config.aiAggression * 0.55
    ) {
      let bestTarget = playerUnits[0];
      let bestClusterCount = 0;

      for (const candidate of playerUnits) {
        let cluster = 0;
        for (const other of playerUnits) {
          if (distance(candidate.x, candidate.y, other.x, other.y) <= 165) {
            cluster += other.category === 'infantry' ? 1.4 : 1.0;
          }
        }
        if (cluster > bestClusterCount) {
          bestClusterCount = cluster;
          bestTarget = candidate;
        }
      }

      if (bestClusterCount >= 2 || (this.difficulty === 'hard' && playerUnits.length >= 3)) {
        this.artilleryCooldown = this.difficulty === 'hard' ? 22 : 34;
        currentEconomy = {
          ...currentEconomy,
          commandPoints: Math.max(0, currentEconomy.commandPoints - 200),
        };
        orders.push({
          type: 'call_artillery',
          targetX: bestTarget.x + (Math.random() - 0.5) * 32,
          targetY: bestTarget.y + (Math.random() - 0.5) * 32,
        });
      }
    }

    return { updatedEconomy: currentEconomy, orders };
  }
}
