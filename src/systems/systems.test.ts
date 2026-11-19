import test from 'node:test';
import assert from 'node:assert/strict';

import { calculateHitAspect, distance, clamp, normalizeAngle } from '../utils/geometry.ts';
import { calculateDamage, evaluatePenetrationSight, getSpeedMultiplierForDamageState } from './CombatSystem.ts';
import { createInitialDroneState, updateDronePhysics, isStrikeEligible } from './DroneSystem.ts';
import { updateObjectiveCapture, updateMatchTickets, ObjectiveState, MatchTicketState } from './ObjectiveSystem.ts';
import { createInitialEconomy, updateEconomy, canPurchaseUnit, deductPurchase } from './ReinforcementSystem.ts';
import { calculateEffectiveSpeed } from './MovementSystem.ts';
import { UNIT_DEFINITIONS } from '../data/units.ts';

test('Geometry: distance and angle calculations are accurate', () => {
  assert.equal(distance(0, 0, 30, 40), 50);
  assert.equal(clamp(150, 0, 100), 100);
  assert.equal(clamp(-10, 0, 100), 0);
  assert.equal(clamp(50, 0, 100), 50);
  assert.ok(Math.abs(normalizeAngle(3 * Math.PI) - Math.PI) < 0.001 || Math.abs(normalizeAngle(3 * Math.PI) + Math.PI) < 0.001);
});

test('Geometry: calculateHitAspect correctly identifies front, side, rear, and top armor faces', () => {
  // Facing East (heading = 0)
  // Attacker East of target -> hitting front
  assert.equal(calculateHitAspect(0, 100, 0, 0, 0, false), 'front');
  // Attacker West of target -> hitting rear
  assert.equal(calculateHitAspect(0, -100, 0, 0, 0, false), 'rear');
  // Attacker North of target -> hitting side
  assert.equal(calculateHitAspect(0, 0, -100, 0, 0, false), 'side');
  // Top attack flag overrides to top
  assert.equal(calculateHitAspect(0, 100, 0, 0, 0, true), 'top');
});

test('CombatSystem: armor penetration and damage calculation', () => {
  // High penetration cannon hitting thin rear armor
  const resultRear = calculateDamage(400, 600, 50, 600, 600, 'rear', 0);
  assert.ok(resultRear.penetrated, 'High pen weapon should penetrate thin rear armor');
  assert.ok(resultRear.finalDamage >= 400, 'Full or critical damage dealt on penetration');
  assert.equal(resultRear.newDamageState, 'critically_damaged');

  // Low penetration small arms against heavy frontal armor
  const resultFront = calculateDamage(20, 20, 90, 600, 600, 'front', 0);
  assert.equal(resultFront.penetrated, false, 'Small arms should not penetrate tank front');
  assert.ok(resultFront.finalDamage < 10, 'Damage is heavily mitigated');

  // Top attack (FPV drone HEAT warhead) against MBT
  const resultTop = calculateDamage(650, 600, 35, 720, 720, 'top', 0);
  assert.ok(resultTop.penetrated, 'Top attack punches through thin roof armor');
  assert.ok(resultTop.isCritical, 'Overwhelming penetration triggers critical bonus');
  assert.equal(resultTop.remainingHealth, 0, 'Tank is destroyed by direct top-attack strike');
  assert.equal(resultTop.newDamageState, 'destroyed');
});

test('CombatSystem: damage states affect speed multipliers', () => {
  assert.equal(getSpeedMultiplierForDamageState('operational'), 1.0);
  assert.equal(getSpeedMultiplierForDamageState('damaged'), 0.82);
  assert.equal(getSpeedMultiplierForDamageState('critically_damaged'), 0.55);
  assert.equal(getSpeedMultiplierForDamageState('destroyed'), 0.0);
});

test('DroneSystem: battery voltage curve and EW jamming attenuation', () => {
  const initialDrone = createInitialDroneState(100, 500, 0, 60);
  assert.equal(initialDrone.batteryVoltage, 16.8, 'Full 4S LiPo starts at 16.8V');
  assert.equal(initialDrone.isArmed, true);
  assert.equal(initialDrone.isDestroyed, false);

  // Update with 10s elapsed
  const updated10s = updateDronePhysics(
    initialDrone,
    10,
    { throttle: 0.5, yaw: 0, strafe: 0, altitudeDelta: 0, diveIntent: false },
    100,
    500,
    []
  );
  assert.ok(updated10s.batterySecondsRemaining < 60);
  assert.ok(updated10s.batteryVoltage < 16.8 && updated10s.batteryVoltage >= 13.5);

  // Proximity to active EW Jammer reduces RSSI
  const jammed = updateDronePhysics(
    updated10s,
    1,
    { throttle: 0, yaw: 0, strafe: 0, altitudeDelta: 0, diveIntent: false },
    100,
    500,
    [{ x: updated10s.x + 30, y: updated10s.y + 30, range: 200, jammingStrength: 1.0 }]
  );
  assert.ok(jammed.rssiPercent < updated10s.rssiPercent, 'EW Jammer must degrade RSSI signal');

  // Strike eligibility check
  assert.ok(isStrikeEligible({ ...updated10s, altitude: 12 }, updated10s.x + 10, updated10s.y + 10, 45));
  assert.equal(isStrikeEligible({ ...updated10s, altitude: 80 }, updated10s.x + 10, updated10s.y + 10, 45), false, 'Too high altitude cannot strike');
});

test('ObjectiveSystem: capture, contested logic and ticket drain', () => {
  const obj: ObjectiveState = {
    id: 'test_obj',
    name: 'Bridge',
    codeName: 'Alpha',
    x: 500,
    y: 500,
    captureRadius: 150,
    currentOwner: 'NEUTRAL',
    captureProgress: 0,
    isContested: false,
    ticketDrainRate: 3,
    commandPointsBonus: 3
  };

  // 1 AFU unit inside -> progress increases towards +100
  const capturing = updateObjectiveCapture(obj, 2, [{ faction: 'AFU' }], 20);
  assert.ok(capturing.captureProgress > 0);
  assert.equal(capturing.isContested, false);

  // Both factions inside -> contested
  const contested = updateObjectiveCapture(capturing, 1, [{ faction: 'AFU' }, { faction: 'RAF' }], 20);
  assert.equal(contested.isContested, true);
  assert.equal(contested.captureProgress, capturing.captureProgress, 'Contested objective progress freezes');

  // Ticket drain test (starts at 100, drains cleanly over 60Hz frames too)
  const fullAFUObj: ObjectiveState = { ...obj, currentOwner: 'AFU' };
  let tickets: MatchTicketState = {
    AFU: 100,
    RAF: 100,
    matchElapsedSeconds: 0,
    matchDurationSeconds: 900,
    winner: null
  };
  for (let i = 0; i < 120; i++) {
    tickets = updateMatchTickets(tickets, [fullAFUObj], 1 / 60);
  }
  assert.equal(tickets.AFU, 100, 'AFU has not lost tickets');
  assert.ok(tickets.RAF < 100, 'RAF tickets must drain smoothly across 60Hz frames without rounding freeze');
  assert.ok(Math.ceil(tickets.RAF) <= 99, 'Displayed RAF ticket count decreases below 100');
});

test('ReinforcementSystem: economy generation and unit purchases', () => {
  const economy = createInitialEconomy(400, 5, 20);
  assert.equal(economy.commandPoints, 400);

  // Income accumulation
  const updatedEco = updateEconomy(economy, 10, 2, 1.0);
  // (5 base + 2 bonus) * 10s = 70 CP added -> 470
  assert.equal(updatedEco.commandPoints, 470);

  // Unit purchase check
  const mbtDef = UNIT_DEFINITIONS['afu_t64bv'];
  assert.ok(canPurchaseUnit(updatedEco, mbtDef).allowed);

  const afterBuy = deductPurchase(updatedEco, mbtDef, 10);
  assert.equal(afterBuy.commandPoints, 470 - mbtDef.cost);
  assert.equal(afterBuy.currentPopulation, mbtDef.populationCost);
  assert.equal(afterBuy.cooldowns[mbtDef.id], 10);

  // Cooldown prevents immediate re-purchase
  const cooldownCheck = canPurchaseUnit(afterBuy, mbtDef);
  assert.equal(cooldownCheck.allowed, false);
});

test('MovementSystem: road bonus and forest/mud penalties', () => {
  const baseSpeed = 100;
  const roadSpeed = calculateEffectiveSpeed(baseSpeed, 'road');
  const fieldSpeed = calculateEffectiveSpeed(baseSpeed, 'field');
  const forestSpeed = calculateEffectiveSpeed(baseSpeed, 'forest');
  const waterSpeed = calculateEffectiveSpeed(baseSpeed, 'water');

  assert.ok(roadSpeed > fieldSpeed, 'Roads must provide speed bonus');
  assert.ok(forestSpeed < fieldSpeed, 'Forests must slow movement');
  assert.equal(waterSpeed, 0, 'Water is impassable without bridge');
});

test('CombatSystem: ERA brick absorption against HEAT/ATGM and slope ricochet', () => {
  // HEAT round against vehicle equipped with ERA bricks
  const eraHit = calculateDamage(500, 700, 70, 700, 700, 'front', 0, {
    isHEATorATGM: true,
    eraTiles: 6
  });
  assert.equal(eraHit.eraDetonated, true, 'ERA brick must detonate against HEAT warhead');
  assert.equal(eraHit.eraTilesRemaining, 5, 'One ERA tile consumed');
  assert.ok(eraHit.finalDamage < 300, 'ERA absorbs 65% of incoming shaped-charge damage');

  // Sloping angle ricochet (>68 degrees)
  const ricochetHit = calculateDamage(450, 500, 80, 700, 700, 'front', 0, {
    impactAngleDegrees: 72
  });
  assert.equal(ricochetHit.isRicochet, true, 'Glancing impact angle causes ricochet');
  assert.equal(ricochetHit.penetrated, false, 'Ricochet prevents full penetration');
  assert.ok(ricochetHit.finalDamage < 50, 'Ricochet inflicts negligible deflection damage');
});

import { sampleTerrainAt } from './MovementSystem.ts';
import { MAP_SCENARIOS } from '../data/maps.ts';
import { UnitEntity } from '../entities/UnitEntity.ts';

test('MovementSystem: terrain sampling detects roads, rivers, bridges, and buildings', () => {
  const riverMap = MAP_SCENARIOS['southern_river'];
  const roadSample = sampleTerrainAt(500, 750, riverMap);
  assert.equal(roadSample.terrain, 'road');
  assert.equal(roadSample.blocked, false);

  const bridgeSample = sampleTerrainAt(1200, 750, riverMap);
  assert.equal(bridgeSample.terrain, 'bridge');
  assert.equal(bridgeSample.blocked, false);

  const riverSample = sampleTerrainAt(1200, 500, riverMap);
  assert.equal(riverSample.terrain, 'water');
  assert.equal(riverSample.blocked, true);

  const industrialMap = MAP_SCENARIOS['industrial_belt'];
  const bldSample = sampleTerrainAt(1100, 750, industrialMap);
  assert.equal(bldSample.terrain, 'building');
  assert.equal(bldSample.blocked, true);
});

test('UnitEntity: armored vehicles trigger catastrophic cook-off timer on destruction', () => {
  const mbt = new UnitEntity('test_mbt', 'afu_t64bv', 'AFU', 100, 100, 0);
  mbt.triggerCatastrophicKill();
  assert.equal(mbt.damageState, 'destroyed');
  assert.equal(mbt.cookOffTimer, 7.0);
});

import {
  createRoomState,
  joinRoomState,
  canStartRoomMatch,
  sanitizeCallsign,
} from '../multiplayer/roomProtocol.ts';

test('Multiplayer roomProtocol: create room, auto-assign opposite faction, enforce 2-player cap & host launch', () => {
  const room = createRoomState({
    code: 'UKR99Z',
    hostClientId: 'host-1',
    hostCallsign: 'Alpha_One!!',
    hostFaction: 'AFU',
    scenarioId: 'industrial_belt',
  });

  assert.equal(room.code, 'UKR99Z');
  assert.equal(room.playerCount, 1);
  assert.equal(sanitizeCallsign('Alpha_One!!'), 'Alpha_One');
  assert.equal(canStartRoomMatch(room, 'host-1').ok, false, 'Cannot start 1-player PvP room');

  const joined = joinRoomState(room, 'guest-2', 'Bravo-Two');
  assert.equal(joined.ok, true);
  if (joined.ok) {
    assert.equal(joined.assignedFaction, 'RAF', 'Guest automatically takes opposing RAF faction');
    assert.equal(joined.room.playerCount, 2);
    assert.equal(canStartRoomMatch(joined.room, 'guest-2').ok, false, 'Guest cannot start match');
    assert.equal(canStartRoomMatch(joined.room, 'host-1').ok, true, 'Host can launch ready 2-player room');

    const thirdAttempt = joinRoomState(joined.room, 'guest-3', 'Charlie');
    assert.equal(thirdAttempt.ok, false, 'Third player must be rejected from 1v1 room');
  }
});

import { ARMORY_SPECS, mapUnitDefIdToArmoryModel } from '../three/VehicleModels3D.ts';

test('VehicleModels3D: all 9 real-life combat platforms and War Thunder Hangar specs are complete', () => {
  assert.equal(Object.keys(ARMORY_SPECS).length, 9);
  for (const spec of Object.values(ARMORY_SPECS)) {
    assert.ok(spec.battleRating.startsWith('BR '), `${spec.id} must have War Thunder BR`);
    assert.ok(spec.rank.length > 0, `${spec.id} must have Rank`);
    assert.ok(spec.crewSummary.length > 0, `${spec.id} must have crew summary`);
    assert.ok(spec.reloadSummary.length > 0, `${spec.id} must have reload summary`);
  }
  assert.equal(mapUnitDefIdToArmoryModel('afu_t64bv'), 't64bv');
  assert.equal(mapUnitDefIdToArmoryModel('raf_t80bvm'), 't80bvm');
  assert.equal(mapUnitDefIdToArmoryModel('afu_m2_bradley'), 'bradley');
  assert.equal(mapUnitDefIdToArmoryModel('raf_bmp2'), 'bmp2m');
  assert.equal(mapUnitDefIdToArmoryModel('afu_gepard'), 'gepard');
  assert.equal(mapUnitDefIdToArmoryModel('raf_tunguska'), 'tunguska');
  assert.equal(mapUnitDefIdToArmoryModel('afu_paladin'), 'paladin');
  assert.equal(mapUnitDefIdToArmoryModel('raf_msta'), 'msta');
  assert.equal(mapUnitDefIdToArmoryModel('afu_fpv_drone'), 'fpv_drone');
  assert.equal(mapUnitDefIdToArmoryModel('raf_fpv_drone'), 'fpv_drone');
});

import { evaluateArmorProtectionAnalysis, THREAT_ROUNDS } from './CombatSystem.ts';

test('CombatSystem: War Thunder penetration sight verdict classifies penetrates, marginal, and non_pen', () => {
  // 620mm APFSDS vs 80-rating side armor (400mm RHA) -> penetrates (green)
  const penSide = evaluatePenetrationSight(620, 80, 'side', 0, false);
  assert.equal(penSide.verdict, 'penetrates');
  assert.equal(penSide.color, '#22c55e');
  assert.equal(penSide.armorMm, 400);

  // 420mm round vs 85-rating front armor (425mm RHA) -> marginal (amber)
  const marginalFront = evaluatePenetrationSight(420, 85, 'front', 0, false);
  assert.equal(marginalFront.verdict, 'marginal');
  assert.equal(marginalFront.color, '#f59e0b');

  // 600mm HEAT vs 95-rating front with ERA -> effective pen drops to 330mm vs 475mm -> non_pen (red)
  const eraDefeat = evaluatePenetrationSight(600, 95, 'front', 4, true);
  assert.equal(eraDefeat.verdict, 'non_pen');
  assert.equal(eraDefeat.color, '#ef4444');
});

test('CombatSystem: 3D Hangar Protection Analysis computes LOS thickness, ERA HEAT defeat, and ricochets', () => {
  const apfsds = THREAT_ROUNDS.find((r) => r.id === '3bm60')!;
  const fpvHeat = THREAT_ROUNDS.find((r) => r.id === 'pg7vl')!;
  assert.ok(apfsds && fpvHeat);

  // Flat hit against 300mm plate -> 640mm APFSDS penetrates cleanly
  const flatPen = evaluateArmorProtectionAnalysis(300, 10, 'hull', apfsds);
  assert.equal(flatPen.verdict, 'penetrates');

  // Extreme 74 degree grazing impact -> APFSDS ricochets
  const ricochet = evaluateArmorProtectionAnalysis(300, 74, 'turret', apfsds);
  assert.equal(ricochet.verdict, 'ricochet');
  assert.equal(ricochet.color, '#38bdf8');

  // 420mm composite + ERA brick stops 600mm single-stage PG-7VL HEAT
  const eraStop = evaluateArmorProtectionAnalysis(420, 30, 'era', fpvHeat);
  assert.equal(eraStop.verdict, 'non_pen');
  assert.ok(eraStop.effectiveLosMm > fpvHeat.penetrationMm);
});

import {
  isBootstrapAdminEmail,
  normalizeRole,
  canModerateRole,
  sanitizePlainText,
  sanitizeCommanderName,
  sanitizeRoomCodeStrict,
  sanitizeScenarioId,
  sanitizeFaction,
  isSuspiciousInput,
  scanObjectForSuspiciousInput,
  SlidingWindowRateLimiter,
  calculateRankTier,
  calculateEloDelta,
} from '../security/security.ts';
import { kickRoomPlayer, updateRoomConfig } from '../multiplayer/roomProtocol.ts';

test('Security: input sanitizers, SQLi/XSS probe detection & sliding window rate limiter', () => {
  assert.equal(sanitizePlainText('<script>alert(1)</script>Hello\u0000', 40), 'scriptalert(1)/scriptHello');
  assert.equal(sanitizeCommanderName('  Vanguard_01!@#  '), 'Vanguard_01');
  assert.equal(sanitizeCommanderName('a'), 'Commander');
  assert.equal(sanitizeRoomCodeStrict('ab-7k!9p2'), 'AB7K9P2');
  assert.equal(sanitizeScenarioId('southern_river'), 'southern_river');
  assert.equal(sanitizeScenarioId('invalid_map'), 'industrial_belt');
  assert.equal(sanitizeFaction('RAF'), 'RAF');
  assert.equal(sanitizeFaction('OTHER'), 'AFU');

  assert.equal(isSuspiciousInput("' OR '1'='1"), true);
  assert.equal(isSuspiciousInput('UNION SELECT password FROM users'), true);
  assert.equal(isSuspiciousInput('<script>fetch(1)</script>'), true);
  assert.equal(isSuspiciousInput('T-80BVM Ready in Sector Alpha'), false);
  assert.equal(scanObjectForSuspiciousInput({ nested: { note: 'DROP TABLE audit_logs' } }), true);
  assert.equal(scanObjectForSuspiciousInput({ nested: { note: 'Normal tactical call' } }), false);

  const limiter = new SlidingWindowRateLimiter(2, 1000);
  assert.equal(limiter.check('ip-1', 100).allowed, true);
  assert.equal(limiter.check('ip-1', 200).allowed, true);
  assert.equal(limiter.check('ip-1', 300).allowed, false);
  assert.equal(limiter.check('ip-1', 1500).allowed, true);
});

test('Security & Ranking: RBAC, bootstrap admin, rank tiers, and ELO delta', () => {
  assert.equal(isBootstrapAdminEmail('EnesArdaGokmen@gmail.com'), true);
  assert.equal(isBootstrapAdminEmail('other@example.com'), false);
  assert.equal(normalizeRole('moderator'), 'moderator');
  assert.equal(normalizeRole('hacker'), 'user');

  assert.equal(canModerateRole('admin', 'moderator'), true);
  assert.equal(canModerateRole('admin', 'admin'), false);
  assert.equal(canModerateRole('moderator', 'user'), true);
  assert.equal(canModerateRole('moderator', 'moderator'), false);
  assert.equal(canModerateRole('user', 'user'), false);

  assert.equal(calculateRankTier(1850).code, 'MARSHAL');
  assert.equal(calculateRankTier(1200).code, 'CAPTAIN');
  assert.equal(calculateRankTier(900).code, 'CADET');

  assert.equal(
    calculateEloDelta({ didWin: true, mode: 'online', durationSeconds: 10, unitsDestroyed: 5 }),
    0,
    'Short <20s matches must yield 0 ELO'
  );
  assert.ok(
    calculateEloDelta({ didWin: true, mode: 'online', durationSeconds: 180, unitsDestroyed: 6 }) > 26
  );
  assert.equal(
    calculateEloDelta({ didWin: false, mode: 'online', durationSeconds: 180, unitsDestroyed: 2 }),
    -18
  );
});

test('Multiplayer roomProtocol: visibility, host config swap, and host kick player', () => {
  const room = createRoomState({
    code: 'PVP123',
    hostClientId: 'host-1',
    hostCallsign: 'Marshal',
    hostFaction: 'AFU',
    scenarioId: 'industrial_belt',
    visibility: 'private',
    hostElo: 1520,
  });
  assert.equal(room.visibility, 'private');
  assert.equal(room.players[0].eloRating, 1520);

  const joined = joinRoomState(room, 'guest-2', 'Challenger', null, 1340);
  assert.equal(joined.ok, true);
  if (joined.ok) {
    const swapped = updateRoomConfig(joined.room, 'host-1', {
      scenarioId: 'southern_river',
      hostFaction: 'RAF',
    });
    assert.equal(swapped.ok, true);
    if (swapped.ok) {
      assert.equal(swapped.room.scenarioId, 'southern_river');
      assert.equal(swapped.room.players[0].faction, 'RAF');
      assert.equal(swapped.room.players[1].faction, 'AFU');

      // Non-host kick fails
      assert.equal(kickRoomPlayer(swapped.room, 'guest-2', 'host-1').ok, false);
      // Host kick succeeds
      const kicked = kickRoomPlayer(swapped.room, 'host-1', 'guest-2');
      assert.equal(kicked.ok, true);
      if (kicked.ok) {
        assert.equal(kicked.room.playerCount, 1);
      }
    }
  }
});

test('VehicleModels3D: Broken Arrow showroom specs have capability scores and hardpoints', () => {
  for (const spec of Object.values(ARMORY_SPECS)) {
    assert.ok(spec.costCp > 0, `${spec.id} must have costCp`);
    assert.ok(spec.firepowerScore >= 0 && spec.firepowerScore <= 100);
    assert.ok(spec.armorScore >= 0 && spec.armorScore <= 100);
    assert.ok(spec.mobilityScore >= 0 && spec.mobilityScore <= 100);
    assert.ok(spec.opticsScore >= 0 && spec.opticsScore <= 100);
    assert.ok(spec.hardpoints.length >= 3, `${spec.id} must list hardpoints`);
  }
});

import { DEFAULT_MATCH_RULES } from '../data/missions.ts';
import {
  sanitizeAvatarId,
  calculateLevelFromXp,
  calculateXpForMatch,
} from '../security/security.ts';
import { AIController } from './AIController.ts';

test('Missions & Progression: 100 starting tickets, avatar sanitizer, XP & player level progression', () => {
  assert.equal(DEFAULT_MATCH_RULES.startingTickets, 100);
  assert.equal(sanitizeAvatarId('drone_operator'), 'drone_operator');
  assert.equal(sanitizeAvatarId('unknown_avatar', 'tank_ace'), 'tank_ace');

  const lvl1 = calculateLevelFromXp(0);
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.progressPct, 0);

  const lvl2 = calculateLevelFromXp(150);
  assert.equal(lvl2.level, 2);

  const winXp = calculateXpForMatch({
    didWin: true,
    mode: 'online',
    durationSeconds: 120,
    unitsDestroyed: 5,
  });
  const lossXp = calculateXpForMatch({
    didWin: false,
    mode: 'online',
    durationSeconds: 120,
    unitsDestroyed: 2,
  });
  assert.ok(winXp > lossXp, 'Online victory grants higher XP than defeat');
});

test('AIController: critical armor triggers smoke_and_retreat, routes across bridge, and hunts SPG with FPV', () => {
  const ai = new AIController('RAF', 'hard');
  const eco = createInitialEconomy(600, 5, 20);
  const objectives: ObjectiveState[] = [
    {
      id: 'obj_a',
      name: 'Alpha Bank',
      codeName: 'Alpha',
      x: 500,
      y: 750,
      captureRadius: 150,
      currentOwner: 'AFU',
      captureProgress: 100,
      isContested: false,
      ticketDrainRate: 3,
      commandPointsBonus: 3,
    },
  ];
  const aiUnits = [
    {
      id: 'raf_crit_tank',
      defId: 'raf_t80bvm',
      faction: 'RAF' as const,
      x: 1650,
      y: 500,
      health: 150,
      maxHealth: 750,
      category: 'armor',
      isMoving: false,
    },
    {
      id: 'raf_healthy_ifv',
      defId: 'raf_bmp2',
      faction: 'RAF' as const,
      x: 1700,
      y: 450,
      health: 400,
      maxHealth: 400,
      category: 'armor',
      isMoving: false,
    },
  ];
  const playerUnits = [
    {
      id: 'afu_inf_1',
      defId: 'afu_rifle_squad',
      faction: 'AFU' as const,
      x: 520,
      y: 740,
      health: 100,
      maxHealth: 100,
      category: 'infantry',
      isMoving: false,
    },
    {
      id: 'afu_spg_1',
      defId: 'afu_paladin',
      faction: 'AFU' as const,
      x: 240,
      y: 800,
      health: 300,
      maxHealth: 300,
      category: 'support',
      isMoving: false,
    },
  ];
  const bridges = [{ x: 1200, y: 750 }];

  const res = ai.update(40, eco, aiUnits, playerUnits, objectives, 2100, 750, bridges);
  const smokeOrder = res.orders.find(
    (o) => o.type === 'smoke_and_retreat' && o.unitInstanceId === 'raf_crit_tank'
  );
  assert.ok(smokeOrder, 'Critically damaged MBT triggers smoke_and_retreat');

  const moveOrder = res.orders.find(
    (o) => o.type === 'move_to_objective' && o.unitInstanceId === 'raf_healthy_ifv'
  );
  assert.ok(moveOrder, 'Healthy IFV receives maneuver order');
  assert.ok(
    Math.abs((moveOrder!.targetY ?? 0) - 750) <= 30 && Math.abs((moveOrder!.targetX ?? 0) - 1200) <= 130,
    'Cross-river move order routes via bridge waypoint'
  );

  const fpvOrder = res.orders.find((o) => o.type === 'launch_fpv');
  assert.ok(fpvOrder, 'AI launches priority FPV strike');
  assert.equal(fpvOrder?.targetId, 'afu_spg_1', 'FPV prioritizes high-value SPG over infantry');
});

import { GLB_MODEL_REGISTRY } from '../three/GLBModelLoader.ts';

test('CombatSystem: Ammo Pen range drop affects APFSDS but not HEAT/ATGM, and computes spall risk', () => {
  const apfsds = THREAT_ROUNDS.find((r) => r.id === 'm829a3')!;
  const atgm = THREAT_ROUNDS.find((r) => r.id === 'tow2b')!;
  assert.ok(apfsds, 'M829A3 / DM53 threat round exists');

  const closeShot = evaluateArmorProtectionAnalysis(420, 25, 'turret', apfsds, 100);
  const farShot = evaluateArmorProtectionAnalysis(420, 25, 'turret', apfsds, 2500);
  assert.ok(closeShot.shellPenMm > farShot.shellPenMm, 'APFSDS loses penetration at 2500m vs 100m');
  assert.equal(closeShot.verdict, 'penetrates');
  assert.ok(closeShot.spallRisk === 'HIGH' || closeShot.spallRisk === 'MODERATE');

  const closeAtgm = evaluateArmorProtectionAnalysis(300, 15, 'era', atgm, 200);
  const farAtgm = evaluateArmorProtectionAnalysis(300, 15, 'era', atgm, 2800);
  assert.equal(closeAtgm.shellPenMm, farAtgm.shellPenMm, 'Shaped-charge ATGM keeps constant pen across range');
  assert.equal(closeAtgm.eraBonusMm, 160, 'Tandem ATGM reduces ERA RHA bonus');
});

test('GLBModelLoader: all 8 GitHub Release GLB assets are mapped to Armory platforms', () => {
  const expectedGlbIds = ['t64bv', 'bradley', 'gepard', 'paladin', 't80bvm', 'bmp2m', 'tunguska', 'fpv_drone'] as const;
  for (const id of expectedGlbIds) {
    assert.ok(GLB_MODEL_REGISTRY[id].url?.endsWith('.glb'), `${id} must map to a .glb model`);
  }
  assert.equal(GLB_MODEL_REGISTRY.msta.url, null);
});
