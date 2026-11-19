// Master RTS Game Engine for Soulgate: Eastern Front
// Manages 60 FPS simulation, Canvas2D tactical rendering, terrain/bridge collision, ballistics, support strikes, AI, FPV drone, and online sync

import { FactionId, UNIT_DEFINITIONS } from '../data/units';
import { FACTIONS, SupportAbilityDef } from '../data/factions';
import { TacticalMapDef, MAP_SCENARIOS } from '../data/maps';
import { MatchRules, DEFAULT_MATCH_RULES, AIDifficulty } from '../data/missions';
import { TacticalCamera } from './TacticalCamera';
import { FPVDroneCamera } from './FPVDroneCamera';
import { UnitEntity, UnitWeaponState } from '../entities/UnitEntity';
import { Projectile, ParticlePool } from '../entities/ProjectileEntity';
import { ObjectiveState, updateObjectiveCapture, updateMatchTickets, MatchTicketState } from '../systems/ObjectiveSystem';
import { EconomyState, createInitialEconomy, updateEconomy, canPurchaseUnit, deductPurchase } from '../systems/ReinforcementSystem';
import { AIController, AISimulatedUnit } from '../systems/AIController';
import { DroneFlightState, createInitialDroneState, updateDronePhysics, isStrikeEligible } from '../systems/DroneSystem';
import { calculateDamage, evaluatePenetrationSight, SubsystemType } from '../systems/CombatSystem';
import { calculateEffectiveSpeed, resolveObstacleCollision, sampleTerrainAt } from '../systems/MovementSystem';
import { ArmorAspect, calculateHitAspect, distance, lineIntersectsBox } from '../utils/geometry';
import { audioManager } from '../audio/AudioManager';
import { GameSettings, loadGameSettings } from '../utils/storage';
import { renderStaticTerrain, renderMapLandmarkLabels } from './TerrainRenderer';
import { renderUnitTopDown, renderJetTopDown, renderUAVTopDown } from './UnitRenderer';

export type GameViewMode = 'tactical' | 'drone';
export type MatchState = 'title' | 'playing' | 'paused' | 'gameover';

export interface SelectionState {
  isDragging: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

export interface AARStats {
  winner: FactionId | 'DRAW' | null;
  playerFaction: FactionId;
  matchDurationFormatted: string;
  unitsDestroyed: number;
  unitsLost: number;
  objectivesHeld: number;
  droneStrikesSuccessful: number;
  totalDamageDealt: number;
}

export interface ActiveReconUAV {
  id: string;
  faction: FactionId;
  x: number;
  y: number;
  radius: number;
  remaining: number;
  angle: number;
}

export interface ActiveArtilleryMarker {
  id: string;
  x: number;
  y: number;
  radius: number;
  remaining: number;
  label: string;
}

export interface ActiveAirstrikeJet {
  id: string;
  faction: FactionId;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  targetX: number;
  targetY: number;
  progress: number;
  rocketsFired: boolean;
}

export interface ActiveAIDrone {
  id: string;
  faction: FactionId;
  x: number;
  y: number;
  targetUnitId: string;
  targetX: number;
  targetY: number;
  health: number;
  heading: number;
  speed: number;
}

export interface TreadTrack {
  x: number;
  y: number;
  heading: number;
  width: number;
  alpha: number;
}

export interface KillFeedEntry {
  id: string;
  attackerFaction: FactionId;
  attackerName: string;
  weaponName: string;
  victimFaction: FactionId;
  victimName: string;
  isAmmoExplosion: boolean;
  timestamp: number;
}

export type HitCamOutcome =
  | 'AMMUNITION EXPLODED'
  | 'TARGET DESTROYED'
  | 'CRITICAL HIT'
  | 'PENETRATED'
  | 'ERA DETONATED'
  | 'RICOCHET'
  | 'NON-PEN';

export interface HitCamEvent {
  id: string;
  targetName: string;
  targetFaction: FactionId;
  weaponName: string;
  hitAspect: ArmorAspect;
  damage: number;
  armorMm: number;
  effectivePen: number;
  outcome: HitCamOutcome;
  damagedSubsystem?: SubsystemType;
  remainingHealth: number;
  maxHealth: number;
  eraRemaining: number;
  timestamp: number;
}

export type OnlineOrderPayload =
  | { type: 'deploy_unit'; faction: FactionId; defId: string; unitId: string; x: number; y: number; heading: number }
  | { type: 'move_units'; faction: FactionId; unitIds: string[]; x: number; y: number; reverse: boolean }
  | { type: 'stop_units'; faction: FactionId; unitIds: string[] }
  | { type: 'deploy_smoke'; faction: FactionId; unitIds: string[] }
  | { type: 'entrench_units'; faction: FactionId; unitIds: string[] }
  | { type: 'support_ability'; faction: FactionId; abilityType: SupportAbilityDef['type']; targetX: number; targetY: number };

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private animationFrameId: number | null = null;
  private lastTime: number = 0;

  // Configuration
  public settings: GameSettings;
  public playerFaction: FactionId = 'AFU';
  public aiFaction: FactionId = 'RAF';
  public currentMap: TacticalMapDef = MAP_SCENARIOS['industrial_belt'];
  public difficulty: AIDifficulty = 'normal';
  public matchRules: MatchRules = { ...DEFAULT_MATCH_RULES };
  public isOnlineMatch: boolean = false;
  public isRenderSuspended: boolean = false;

  // Game & View Mode State
  public matchState: MatchState = 'title';
  public viewMode: GameViewMode = 'tactical';
  public camera: TacticalCamera;
  public droneCamera: FPVDroneCamera;

  // Entities
  public units: UnitEntity[] = [];
  public objectives: ObjectiveState[] = [];
  public projectiles: Projectile[] = [];
  public particles: ParticlePool;
  public reconUAVs: ActiveReconUAV[] = [];
  public artilleryMarkers: ActiveArtilleryMarker[] = [];
  public airstrikeJets: ActiveAirstrikeJet[] = [];
  public aiDrones: ActiveAIDrone[] = [];
  private treadTracks: TreadTrack[] = [];
  private trackEmitCounter = 0;

  // Active FPV Drone (if airborne)
  public activeDrone: DroneFlightState | null = null;
  private droneInputState = {
    throttle: 0,
    yaw: 0,
    strafe: 0,
    altitudeDelta: 0,
    diveIntent: false
  };

  // Support Abilities & Targeting
  public abilityCooldowns: Record<string, number> = {};
  public pendingSupportAbility: SupportAbilityDef | null = null;
  public isAttackMoveMode: boolean = false;
  public inspectedEnemyUnitId: string | null = null;
  public controlGroups: Record<number, string[]> = {};
  private lastGroupSelectTs: { group: number; ts: number } = { group: -1, ts: 0 };

  // Economy & Match Tickets
  public playerEconomy: EconomyState;
  public aiEconomy: EconomyState;
  public ticketState: MatchTicketState;
  public aiController: AIController;

  // Selection & Mouse
  public selection: SelectionState = {
    isDragging: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0
  };
  private isMiddleMouseDown: boolean = false;
  private lastMouseX: number = 0;
  private lastMouseY: number = 0;
  private hoverWorldX: number = 0;
  private hoverWorldY: number = 0;
  private hoveredEnemy: UnitEntity | null = null;
  public killFeed: KillFeedEntry[] = [];
  public latestHitCam: HitCamEvent | null = null;
  private titlePanPhase: number = 0;
  private titleFrameAccum: number = 0;
  private hudThrottleAccum: number = 0;
  private hitstopTimer: number = 0;
  private staticFrameDrawn: boolean = false;
  private terrainCacheCanvas: HTMLCanvasElement | null = null;
  private terrainCacheMapId: string = '';

  // AAR Stats Tracking
  public stats = {
    unitsDestroyed: 0,
    unitsLost: 0,
    droneStrikesSuccessful: 0,
    totalDamageDealt: 0
  };

  // Keyboard held set & listener cleanup controller
  private keysHeld: Set<string> = new Set();
  private eventAbortController: AbortController | null = null;

  // Callbacks to React UI / Multiplayer Transport
  public onStateChange?: (state: MatchState) => void;
  public onViewModeChange?: (mode: GameViewMode) => void;
  public onHudUpdate?: () => void;
  public onMatchEnd?: (stats: AARStats) => void;
  public onLocalOrder?: (order: OnlineOrderPayload) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas rendering context is unavailable in this browser.');
    }
    this.ctx = ctx;
    this.settings = loadGameSettings();

    this.camera = new TacticalCamera(this.currentMap.width, this.currentMap.height);
    this.droneCamera = new FPVDroneCamera();
    this.particles = new ParticlePool(this.settings.graphicsQuality === 'quality' ? 1100 : 650);

    this.playerEconomy = createInitialEconomy();
    this.aiEconomy = createInitialEconomy();
    this.ticketState = {
      AFU: this.matchRules.startingTickets,
      RAF: this.matchRules.startingTickets,
      matchElapsedSeconds: 0,
      matchDurationSeconds: this.matchRules.matchDurationSeconds,
      winner: null
    };
    this.aiController = new AIController(this.aiFaction, this.difficulty);

    this.bindEvents();
    this.resizeCanvas();
    this.setupTitleDiorama();
  }

  private setupTitleDiorama(): void {
    // Populate an ambient battlefield preview visible behind the Title Screen
    this.currentMap = MAP_SCENARIOS['industrial_belt'];
    this.objectives = this.currentMap.objectives.map(o => ({
      id: o.id,
      name: o.name,
      codeName: o.codeName,
      x: o.x,
      y: o.y,
      captureRadius: o.captureRadius,
      currentOwner: o.initialOwner,
      captureProgress: 0,
      isContested: false,
      ticketDrainRate: o.ticketDrainRate,
      commandPointsBonus: o.commandPointsBonus
    }));
    this.units = [];
    this.spawnUnit('afu_t64bv', 'AFU', 920, 880, 0.1);
    this.spawnUnit('afu_m2_bradley', 'AFU', 840, 960, -0.05);
    this.spawnUnit('afu_rifle_squad', 'AFU', 980, 1020, 0);
    this.spawnUnit('raf_t80bvm', 'RAF', 1480, 900, Math.PI);
    this.spawnUnit('raf_bmp2', 'RAF', 1540, 820, Math.PI + 0.1);
    this.spawnUnit('raf_rifle_squad', 'RAF', 1420, 800, Math.PI);
    this.camera.setCenter(1200, 900, true);
  }

  public initMatch(
    faction: FactionId = 'AFU',
    scenarioId: string = 'industrial_belt',
    difficulty: AIDifficulty = 'normal',
    isOnline: boolean = false
  ): void {
    this.isOnlineMatch = isOnline;
    this.playerFaction = faction;
    this.aiFaction = faction === 'AFU' ? 'RAF' : 'AFU';
    this.currentMap = MAP_SCENARIOS[scenarioId] || MAP_SCENARIOS['industrial_belt'];
    this.difficulty = difficulty;

    this.camera = new TacticalCamera(this.currentMap.width, this.currentMap.height);
    this.camera.viewportWidth = this.canvas.width;
    this.camera.viewportHeight = this.canvas.height;

    this.units = [];
    this.projectiles = [];
    this.reconUAVs = [];
    this.artilleryMarkers = [];
    this.airstrikeJets = [];
    this.aiDrones = [];
    this.treadTracks = [];
    this.abilityCooldowns = {};
    this.pendingSupportAbility = null;
    this.inspectedEnemyUnitId = null;
    this.hoveredEnemy = null;
    this.killFeed = [];
    this.latestHitCam = null;
    this.particles = new ParticlePool(this.settings.graphicsQuality === 'quality' ? 1100 : 650);
    this.activeDrone = null;
    this.viewMode = 'tactical';

    this.stats = {
      unitsDestroyed: 0,
      unitsLost: 0,
      droneStrikesSuccessful: 0,
      totalDamageDealt: 0
    };

    this.objectives = this.currentMap.objectives.map(o => ({
      id: o.id,
      name: o.name,
      codeName: o.codeName,
      x: o.x,
      y: o.y,
      captureRadius: o.captureRadius,
      currentOwner: o.initialOwner,
      captureProgress: o.initialOwner === 'AFU' ? 100 : o.initialOwner === 'RAF' ? -100 : 0,
      isContested: false,
      ticketDrainRate: o.ticketDrainRate,
      commandPointsBonus: o.commandPointsBonus
    }));

    this.playerEconomy = createInitialEconomy(this.matchRules.startingCommandPoints, this.matchRules.baseIncomeRate, this.matchRules.maxPopulationCap);
    this.aiEconomy = createInitialEconomy(this.matchRules.startingCommandPoints, this.matchRules.baseIncomeRate, this.matchRules.maxPopulationCap);
    this.ticketState = {
      AFU: this.matchRules.startingTickets,
      RAF: this.matchRules.startingTickets,
      matchElapsedSeconds: 0,
      matchDurationSeconds: this.matchRules.matchDurationSeconds,
      winner: null
    };

    this.aiController = new AIController(this.aiFaction, this.difficulty);

    this.spawnInitialForces();

    const playerSpawn = this.currentMap.deploymentZones[this.playerFaction];
    this.camera.setCenter(playerSpawn.x + playerSpawn.width / 2, playerSpawn.y + playerSpawn.height / 2, true);

    this.setMatchState('playing');
    audioManager.init();
    audioManager.setVolumes(
      this.settings.masterVolume,
      this.settings.sfxVolume,
      this.settings.droneVolume,
      this.settings.ambientVolume,
      this.settings.isMuted
    );
  }

  private spawnInitialForces(): void {
    const afuZone = this.currentMap.deploymentZones.AFU;
    const rafZone = this.currentMap.deploymentZones.RAF;

    const afuRoster = ['afu_rifle_squad', 'afu_at_team', 'afu_m2_bradley', 'afu_t64bv'];
    const rafRoster = ['raf_rifle_squad', 'raf_at_team', 'raf_bmp2', 'raf_t80bvm'];

    this.spawnUnit(afuRoster[0], 'AFU', afuZone.x + 50, afuZone.y + 80, 0, 'init_afu_0');
    this.spawnUnit(afuRoster[1], 'AFU', afuZone.x + 50, afuZone.y + 160, 0, 'init_afu_1');
    this.spawnUnit(afuRoster[2], 'AFU', afuZone.x + 110, afuZone.y + 240, 0, 'init_afu_2');
    this.spawnUnit(afuRoster[3], 'AFU', afuZone.x + 150, afuZone.y + 320, 0, 'init_afu_3');

    this.spawnUnit(rafRoster[0], 'RAF', rafZone.x + 50, rafZone.y + 80, Math.PI, 'init_raf_0');
    this.spawnUnit(rafRoster[1], 'RAF', rafZone.x + 50, rafZone.y + 160, Math.PI, 'init_raf_1');
    this.spawnUnit(rafRoster[2], 'RAF', rafZone.x + 110, rafZone.y + 240, Math.PI, 'init_raf_2');
    this.spawnUnit(rafRoster[3], 'RAF', rafZone.x + 150, rafZone.y + 320, Math.PI, 'init_raf_3');

    // Sync initial starter population cost
    const starterPop = 1 + 1 + 2 + 3; // 7
    this.playerEconomy = { ...this.playerEconomy, currentPopulation: starterPop };
    this.aiEconomy = { ...this.aiEconomy, currentPopulation: starterPop };
  }

  public spawnUnit(defId: string, faction: FactionId, x: number, y: number, heading: number = 0, explicitId?: string): UnitEntity | null {
    const def = UNIT_DEFINITIONS[defId];
    if (!def) return null;

    const id = explicitId || `unit_${faction}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const unit = new UnitEntity(id, defId, faction, x, y, heading);
    this.units.push(unit);
    return unit;
  }

  public purchaseAndDeployUnit(defId: string): UnitEntity | null {
    const def = UNIT_DEFINITIONS[defId];
    if (!def || def.faction !== this.playerFaction) return null;

    const check = canPurchaseUnit(this.playerEconomy, def);
    if (!check.allowed) return null;

    this.playerEconomy = deductPurchase(this.playerEconomy, def, 6);
    const pZone = this.currentMap.deploymentZones[this.playerFaction];
    const spawnX = pZone.x + 30 + Math.random() * Math.max(40, pZone.width - 60);
    const spawnY = pZone.y + 30 + Math.random() * Math.max(40, pZone.height - 60);
    const heading = this.playerFaction === 'AFU' ? 0 : Math.PI;
    const unit = this.spawnUnit(def.id, this.playerFaction, spawnX, spawnY, heading);
    if (unit && this.isOnlineMatch) {
      this.onLocalOrder?.({
        type: 'deploy_unit',
        faction: this.playerFaction,
        defId: def.id,
        unitId: unit.id,
        x: spawnX,
        y: spawnY,
        heading
      });
    }
    audioManager.playOrderConfirm();
    return unit;
  }

  // ===================== SUPPORT ABILITIES & FPV DRONE =====================

  public activateSupportAbility(ability: SupportAbilityDef): void {
    const cd = this.abilityCooldowns[ability.id] || 0;
    if (cd > 0 || this.playerEconomy.commandPoints < ability.cost) return;

    if (ability.type === 'fpv_drone') {
      this.deployFPVDrone();
      return;
    }

    // Enter target designation mode on tactical canvas
    this.pendingSupportAbility = ability;
    audioManager.playUIClick();
    this.onHudUpdate?.();
  }

  public cancelPendingAbility(): void {
    this.pendingSupportAbility = null;
    this.onHudUpdate?.();
  }

  private executeSupportStrike(ability: SupportAbilityDef, worldX: number, worldY: number, faction: FactionId, broadcast: boolean = true): void {
    if (faction === this.playerFaction) {
      if (this.playerEconomy.commandPoints < ability.cost) return;
      this.playerEconomy = {
        ...this.playerEconomy,
        commandPoints: Math.max(0, this.playerEconomy.commandPoints - ability.cost)
      };
      this.abilityCooldowns[ability.id] = ability.cooldown;
      this.pendingSupportAbility = null;

      if (broadcast && this.isOnlineMatch) {
        this.onLocalOrder?.({
          type: 'support_ability',
          faction,
          abilityType: ability.type,
          targetX: worldX,
          targetY: worldY
        });
      }
    }

    if (ability.type === 'artillery_barrage') {
      this.launchArtilleryBarrage(faction, worldX, worldY, ability.damage ?? 480, ability.radius ?? 120, ability.name);
    } else if (ability.type === 'recon_uav') {
      this.reconUAVs.push({
        id: `uav_${Date.now()}_${Math.random()}`,
        faction,
        x: worldX,
        y: worldY,
        radius: ability.radius ?? 350,
        remaining: 18.0,
        angle: 0
      });
      audioManager.playOrderConfirm();
    } else if (ability.type === 'su25_airstrike') {
      const startX = faction === 'AFU' ? -150 : this.currentMap.width + 150;
      const endX = faction === 'AFU' ? this.currentMap.width + 150 : -150;
      this.airstrikeJets.push({
        id: `jet_${Date.now()}_${Math.random()}`,
        faction,
        startX,
        startY: worldY - 80,
        endX,
        endY: worldY + 80,
        targetX: worldX,
        targetY: worldY,
        progress: 0,
        rocketsFired: false
      });
      audioManager.playTankCannonFire();
    }
  }

  private launchArtilleryBarrage(faction: FactionId, targetX: number, targetY: number, damage: number, radius: number, label: string): void {
    this.artilleryMarkers.push({
      id: `arty_m_${Date.now()}_${Math.random()}`,
      x: targetX,
      y: targetY,
      radius,
      remaining: 3.4,
      label
    });

    const originX = faction === 'AFU' ? 40 : this.currentMap.width - 40;
    const originY = targetY + (Math.random() - 0.5) * 180;
    const howitzerDef = UNIT_DEFINITIONS[faction === 'AFU' ? 'afu_paladin' : 'raf_msta'].weapons[0];

    for (let s = 0; s < 4; s++) {
      const scatterX = targetX + (Math.random() - 0.5) * radius * 0.9;
      const scatterY = targetY + (Math.random() - 0.5) * radius * 0.9;
      const dist = distance(originX, originY, scatterX, scatterY);
      this.projectiles.push({
        id: `arty_shell_${Date.now()}_${s}_${Math.random()}`,
        type: 'artillery',
        startX: originX,
        startY: originY,
        currentX: originX,
        currentY: originY,
        targetX: scatterX,
        targetY: scatterY,
        speed: 440 - s * 25,
        progress: -s * 0.14,
        totalDistance: Math.max(100, dist),
        damage,
        armorPenetration: 380,
        splashRadius: 65,
        attackerFaction: faction,
        attackerId: 'support_artillery',
        weaponDef: howitzerDef,
        isExpired: false,
        color: '#f59e0b',
        arcHeight: 160
      });
    }
    audioManager.playTankCannonFire();
  }

  public deployFPVDrone(): boolean {
    const droneDefId = this.playerFaction === 'AFU' ? 'afu_fpv_drone' : 'raf_fpv_drone';
    const def = UNIT_DEFINITIONS[droneDefId];
    if (!def) return false;

    const canBuy = canPurchaseUnit(this.playerEconomy, def);
    if (!canBuy.allowed) return false;

    this.playerEconomy = deductPurchase(this.playerEconomy, def, 25);
    this.abilityCooldowns[this.playerFaction === 'AFU' ? 'afu_call_fpv' : 'raf_call_fpv'] = 25;

    const base = this.currentMap.deploymentZones[this.playerFaction];
    const startX = base.x + base.width / 2;
    const startY = base.y + base.height / 2;
    const heading = this.playerFaction === 'AFU' ? 0 : Math.PI;

    this.activeDrone = createInitialDroneState(startX, startY, heading, this.matchRules.droneFlightBatterySeconds);
    this.setViewMode('drone');
    audioManager.startDroneMotor();
    return true;
  }

  public setViewMode(mode: GameViewMode): void {
    this.viewMode = mode;
    if (mode === 'tactical') {
      audioManager.stopDroneMotor();
    }
    this.onViewModeChange?.(mode);
  }

  public setMatchState(state: MatchState): void {
    this.matchState = state;
    this.staticFrameDrawn = false;
    document.body.dataset.state = state;
    this.onStateChange?.(state);
  }

  // ===================== ONLINE MULTIPLAYER SYNC =====================

  public applyRemoteOrder(order: OnlineOrderPayload): void {
    if (order.faction === this.playerFaction) return; // local already executed

    if (order.type === 'deploy_unit') {
      const def = UNIT_DEFINITIONS[order.defId];
      if (def) {
        this.spawnUnit(order.defId, order.faction, order.x, order.y, order.heading, order.unitId);
        this.aiEconomy.currentPopulation += def.populationCost;
      }
    } else if (order.type === 'move_units') {
      for (let i = 0; i < order.unitIds.length; i++) {
        const u = this.units.find(unit => unit.id === order.unitIds[i]);
        if (u && u.damageState !== 'destroyed') {
          const offsetRadius = order.unitIds.length > 1 ? 25 * Math.sqrt(i) : 0;
          const angle = i * 2.399;
          u.setMoveDestination(order.x + Math.cos(angle) * offsetRadius, order.y + Math.sin(angle) * offsetRadius, order.reverse);
        }
      }
    } else if (order.type === 'stop_units') {
      for (const id of order.unitIds) {
        this.units.find(u => u.id === id)?.stop();
      }
    } else if (order.type === 'deploy_smoke') {
      for (const id of order.unitIds) {
        this.units.find(u => u.id === id)?.deploySmoke();
      }
    } else if (order.type === 'entrench_units') {
      for (const id of order.unitIds) {
        this.units.find(u => u.id === id)?.toggleEntrench();
      }
    } else if (order.type === 'support_ability') {
      const factionCfg = FACTIONS[order.faction];
      const ability = factionCfg.supportAbilities.find(a => a.type === order.abilityType);
      if (ability) {
        this.executeSupportStrike(ability, order.targetX, order.targetY, order.faction, false);
      }
    }
  }

  // ===================== UNIT ORDER HELPERS (WIRED TO UI & MP) =====================

  public orderSelectedStop(): void {
    const selected = this.units.filter(u => u.isSelected && u.faction === this.playerFaction && u.damageState !== 'destroyed');
    if (selected.length === 0) return;
    selected.forEach(u => u.stop());
    if (this.isOnlineMatch) {
      this.onLocalOrder?.({ type: 'stop_units', faction: this.playerFaction, unitIds: selected.map(u => u.id) });
    }
    audioManager.playUIClick();
  }

  public orderSelectedSmoke(): void {
    const selected = this.units.filter(u => u.isSelected && u.faction === this.playerFaction && u.damageState !== 'destroyed');
    let used = false;
    selected.forEach(u => {
      if (u.deploySmoke()) {
        used = true;
        for (let k = 0; k < 10; k++) {
          this.particles.emit(u.x + (Math.random() - 0.5) * 18, u.y + (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 20, -10, 22, '#cbd5e1', 5.0, 'smoke');
        }
      }
    });
    if (used && this.isOnlineMatch) {
      this.onLocalOrder?.({ type: 'deploy_smoke', faction: this.playerFaction, unitIds: selected.map(u => u.id) });
    }
    if (used) audioManager.playUIClick();
  }

  public orderSelectedEntrench(): void {
    const selected = this.units.filter(u => u.isSelected && u.faction === this.playerFaction && u.damageState !== 'destroyed');
    let toggled = false;
    selected.forEach(u => {
      if (u.toggleEntrench()) toggled = true;
    });
    if (toggled && this.isOnlineMatch) {
      this.onLocalOrder?.({ type: 'entrench_units', faction: this.playerFaction, unitIds: selected.map(u => u.id) });
    }
    if (toggled) audioManager.playOrderConfirm();
  }

  // ===================== MAIN LOOP =====================

  public start(): void {
    if (this.animationFrameId !== null) return;
    this.lastTime = performance.now();
    const loop = (currentTime: number) => {
      const rawDt = (currentTime - this.lastTime) / 1000;
      this.lastTime = currentTime;
      const dt = Math.min(rawDt, 0.05);

      if (this.isRenderSuspended) {
        this.animationFrameId = requestAnimationFrame(loop);
        return;
      }

      if (this.matchState === 'title') {
        this.titlePanPhase += dt * 0.18;
        this.titleFrameAccum += dt;
        this.camera.setCenter(
          1200 + Math.cos(this.titlePanPhase) * 220,
          900 + Math.sin(this.titlePanPhase * 0.7) * 130,
          true
        );
        this.camera.update(dt);
        if (Math.random() < 0.08) {
          this.particles.emitEngineDamageSmoke(1200 + (Math.random() - 0.5) * 400, 900 + (Math.random() - 0.5) * 200);
        }
        this.particles.update(dt);
        if (this.titleFrameAccum >= 0.04) {
          this.titleFrameAccum = 0;
          this.render();
        }
      } else if (this.matchState === 'playing') {
        this.staticFrameDrawn = false;
        if (this.hitstopTimer > 0) {
          this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
          this.camera.update(dt);
          this.particles.update(dt);
          this.render();
        } else {
          this.updateSimulation(dt);
          this.render();
        }
      } else if (!this.staticFrameDrawn) {
        this.render();
        this.staticFrameDrawn = true;
      }
      this.animationFrameId = requestAnimationFrame(loop);
    };
    this.animationFrameId = requestAnimationFrame(loop);
  }

  public triggerHitstop(durationSeconds: number): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, durationSeconds);
  }

  public stop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.eventAbortController?.abort();
    this.eventAbortController = null;
    this.clearAllInputs();
    audioManager.stopDroneMotor();
  }

  // ===================== SIMULATION STEP =====================

  private updateSimulation(dt: number): void {
    // 1. Camera Input & Update
    if (this.viewMode === 'tactical') {
      const panSpeed = 620 * dt;
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) this.camera.panBy(0, -panSpeed);
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) this.camera.panBy(0, panSpeed);
      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) this.camera.panBy(-panSpeed, 0);
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) this.camera.panBy(panSpeed, 0);
      this.camera.update(dt);
    }

    // Tick support ability cooldowns
    for (const key of Object.keys(this.abilityCooldowns)) {
      if (this.abilityCooldowns[key] > 0) {
        this.abilityCooldowns[key] = Math.max(0, this.abilityCooldowns[key] - dt);
      }
    }

    // Prune War Thunder Kill-Feed (8s TTL) & Hit-Cam (4.5s TTL)
    const nowMs = Date.now();
    if (this.killFeed.length > 0) {
      this.killFeed = this.killFeed.filter((k) => nowMs - k.timestamp < 8000);
    }
    if (this.latestHitCam && nowMs - this.latestHitCam.timestamp > 4500) {
      this.latestHitCam = null;
    }

    // 2. FPV Drone Physics & Controls
    if (this.activeDrone) {
      const jammers = this.units
        .filter(u => u.faction !== this.playerFaction && u.def.category === 'support' && u.damageState !== 'destroyed')
        .map(u => ({ x: u.x, y: u.y, range: 350, jammingStrength: 0.9 }));

      const homeBase = this.currentMap.deploymentZones[this.playerFaction];
      this.activeDrone = updateDronePhysics(
        this.activeDrone,
        dt,
        this.droneInputState,
        homeBase.x + homeBase.width / 2,
        homeBase.y + homeBase.height / 2,
        jammers
      );

      const speedRatio = this.activeDrone.speed / 200;
      audioManager.updateDroneMotor(speedRatio, this.activeDrone.isDiving);

      if (this.activeDrone.isDiving || this.activeDrone.altitude <= 15) {
        for (const target of this.units) {
          if (target.faction !== this.playerFaction && target.damageState !== 'destroyed') {
            if (isStrikeEligible(this.activeDrone, target.x, target.y, 48)) {
              this.resolveDroneStrike(this.activeDrone, target);
              break;
            }
          }
        }
      }

      if (this.activeDrone && (this.activeDrone.isDestroyed || this.activeDrone.isSignalLost)) {
        audioManager.playStaticGlitch();
        audioManager.stopDroneMotor();
        this.setViewMode('tactical');
        this.camera.setCenter(this.activeDrone.x, this.activeDrone.y, false);
        this.camera.addTrauma(0.4);
        this.activeDrone = null;
      }
    }

    // 3. Support Entities Update (Recon UAVs, Artillery Markers, Su-25 Jets, AI FPV Drones)
    this.updateSupportEntities(dt);

    // 4. Economy & Reinforcements Update
    let playerObjBonus = 0;
    let aiObjBonus = 0;
    for (const obj of this.objectives) {
      if (obj.currentOwner === this.playerFaction) playerObjBonus += obj.commandPointsBonus;
      else if (obj.currentOwner === this.aiFaction) aiObjBonus += obj.commandPointsBonus;
    }

    this.playerEconomy = updateEconomy(this.playerEconomy, dt, playerObjBonus, 1.0);
    this.aiEconomy = updateEconomy(this.aiEconomy, dt, aiObjBonus, 1.0);

    // 5. Objectives & Capture Updates
    for (let i = 0; i < this.objectives.length; i++) {
      const obj = this.objectives[i];
      const unitsInside = this.units.filter(u => u.damageState !== 'destroyed' && distance(u.x, u.y, obj.x, obj.y) <= obj.captureRadius);
      this.objectives[i] = updateObjectiveCapture(obj, dt, unitsInside);
    }

    // 6. Match Tickets & Victory Check
    this.ticketState = updateMatchTickets(this.ticketState, this.objectives, dt);
    if (this.ticketState.winner !== null && this.matchState === 'playing') {
      this.handleMatchVictory(this.ticketState.winner);
    }

    // 7. Units Update (Terrain Speed, Collision Slide & Combat)
    this.trackEmitCounter += dt;
    const shouldEmitTrack = this.trackEmitCounter >= 0.22;
    if (shouldEmitTrack) this.trackEmitCounter = 0;

    for (const unit of this.units) {
      const prevX = unit.x;
      const prevY = unit.y;
      const sample = sampleTerrainAt(unit.x, unit.y, this.currentMap);
      const effectiveFactor = calculateEffectiveSpeed(1.0, sample.terrain, false, unit.def.category === 'infantry');

      unit.update(dt, effectiveFactor);

      // Prevent clipping into buildings or driving into unbridged rivers
      if (unit.x !== prevX || unit.y !== prevY) {
        const resolved = resolveObstacleCollision(prevX, prevY, unit.x, unit.y, this.currentMap);
        unit.x = resolved.x;
        unit.y = resolved.y;

        if (shouldEmitTrack && unit.def.silhouette.hasTreads) {
          this.treadTracks.push({
            x: unit.x,
            y: unit.y,
            heading: unit.heading,
            width: unit.def.silhouette.width,
            alpha: 0.35
          });
          if (this.treadTracks.length > 260) this.treadTracks.shift();
        }
        if (Math.random() < 0.2 && sample.terrain !== 'road' && unit.def.category !== 'infantry') {
          this.particles.emit(unit.x, unit.y, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, 6, '#78716c', 0.8, 'dust');
        }
      }

      // Dynamic smoke & cook-offs
      if (unit.damageState === 'destroyed') {
        if (unit.cookOffTimer > 0) {
          this.particles.emitCookOffEmber(unit.x, unit.y);
        } else if (unit.destroyedTimer < 120 && Math.random() < 0.22) {
          this.particles.emit(unit.x, unit.y, (Math.random() - 0.5) * 8, -20 - Math.random() * 20, 15, '#1c1917', 1.8, 'smoke');
        }
      } else {
        if (unit.isSmoking && Math.random() < 0.35) {
          this.particles.emit(unit.x + (Math.random() - 0.5) * 20, unit.y + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 10, -10, 20, '#e2e8f0', 2.4, 'smoke');
        }
        if (!unit.subsystems.engine && Math.random() < 0.35) {
          this.particles.emitEngineDamageSmoke(unit.x, unit.y);
        }
        this.resolveUnitCombat(unit);
      }
    }

    // Fade tread tracks slowly
    for (let i = this.treadTracks.length - 1; i >= 0; i--) {
      this.treadTracks[i].alpha -= dt * 0.015;
      if (this.treadTracks[i].alpha <= 0.02) {
        this.treadTracks.splice(i, 1);
      }
    }

    // 8. Projectiles & Particles
    this.updateProjectiles(dt);
    this.particles.update(dt);

    // 9. AI Controller Decision Update (only in offline skirmish mode)
    if (!this.isOnlineMatch) {
      this.runAIDecision(dt);
    }

    // 10. Throttled React HUD notification (~15Hz)
    this.hudThrottleAccum += dt;
    if (this.hudThrottleAccum >= 0.066) {
      this.hudThrottleAccum = 0;
      this.onHudUpdate?.();
    }
  }

  private updateSupportEntities(dt: number): void {
    // Recon UAVs
    for (let i = this.reconUAVs.length - 1; i >= 0; i--) {
      const uav = this.reconUAVs[i];
      uav.remaining -= dt;
      uav.angle = (uav.angle + dt * 1.4) % (Math.PI * 2);
      if (uav.remaining <= 0) this.reconUAVs.splice(i, 1);
    }

    // Artillery warning markers
    for (let i = this.artilleryMarkers.length - 1; i >= 0; i--) {
      this.artilleryMarkers[i].remaining -= dt;
      if (this.artilleryMarkers[i].remaining <= 0) this.artilleryMarkers.splice(i, 1);
    }

    // Su-25 Close Air Support Jets
    for (let i = this.airstrikeJets.length - 1; i >= 0; i--) {
      const jet = this.airstrikeJets[i];
      jet.progress += dt * 0.45;
      const curX = jet.startX + (jet.endX - jet.startX) * jet.progress;
      const curY = jet.startY + (jet.endY - jet.startY) * jet.progress;

      // Fire rocket salvo near midpoint
      if (!jet.rocketsFired && distance(curX, curY, jet.targetX, jet.targetY) < 420) {
        jet.rocketsFired = true;
        const rocketDef = UNIT_DEFINITIONS[jet.faction === 'AFU' ? 'afu_m2_bradley' : 'raf_bmp2'].weapons[1];
        for (let r = 0; r < 6; r++) {
          const tx = jet.targetX + (Math.random() - 0.5) * 140;
          const ty = jet.targetY + (Math.random() - 0.5) * 100;
          this.projectiles.push({
            id: `s8_${Date.now()}_${r}_${Math.random()}`,
            type: 'atgm',
            startX: curX,
            startY: curY,
            currentX: curX,
            currentY: curY,
            targetX: tx,
            targetY: ty,
            speed: 780,
            progress: -r * 0.05,
            totalDistance: distance(curX, curY, tx, ty),
            damage: 260,
            armorPenetration: 420,
            splashRadius: 50,
            attackerFaction: jet.faction,
            attackerId: 'su25_cas',
            weaponDef: rocketDef,
            isExpired: false,
            color: '#f97316'
          });
        }
      }

      if (jet.progress >= 1.0) this.airstrikeJets.splice(i, 1);
    }

    // Enemy / AI FPV Strike Drones
    for (let i = this.aiDrones.length - 1; i >= 0; i--) {
      const d = this.aiDrones[i];
      const tgt = this.units.find(u => u.id === d.targetUnitId && u.damageState !== 'destroyed');
      if (tgt) {
        d.targetX = tgt.x;
        d.targetY = tgt.y;
      }

      const angle = Math.atan2(d.targetY - d.y, d.targetX - d.x);
      d.heading = angle;
      d.x += Math.cos(angle) * d.speed * dt;
      d.y += Math.sin(angle) * d.speed * dt;

      // Friendly SPAAG (Gepard/Tunguska) & rifles shoot down incoming drones
      for (const defUnit of this.units) {
        if (defUnit.faction !== d.faction && defUnit.damageState !== 'destroyed') {
          const dist = distance(defUnit.x, defUnit.y, d.x, d.y);
          const hasAA = defUnit.weapons.some(w => w.def.validTargets.includes('drone') && dist <= w.def.range);
          if (hasAA && Math.random() < (defUnit.def.category === 'support' ? 1.8 : 0.45) * dt) {
            d.health -= 25;
            this.particles.emit(d.x, d.y, 0, 0, 4, '#fef08a', 0.2, 'spark');
          }
        }
      }

      if (d.health <= 0) {
        this.particles.emitExplosion(d.x, d.y, 'light');
        this.aiDrones.splice(i, 1);
        continue;
      }

      if (distance(d.x, d.y, d.targetX, d.targetY) <= 22) {
        if (tgt) {
          this.applyDroneDamageToUnit(d.faction, tgt);
        } else {
          this.particles.emitExplosion(d.x, d.y, 'medium');
        }
        this.aiDrones.splice(i, 1);
      }
    }
  }

  private resolveUnitCombat(unit: UnitEntity): void {
    const visionBoost = this.reconUAVs.some(uav => uav.faction === unit.faction && distance(unit.x, unit.y, uav.x, uav.y) <= uav.radius) ? 140 : 0;
    const engageLimit = 560 + visionBoost;

    if (!unit.currentTarget || unit.currentTarget.damageState === 'destroyed' || distance(unit.x, unit.y, unit.currentTarget.x, unit.currentTarget.y) > engageLimit) {
      let closestTarget: UnitEntity | null = null;
      let closestDist = Infinity;

      for (const other of this.units) {
        if (other.faction !== unit.faction && other.damageState !== 'destroyed') {
          const d = distance(unit.x, unit.y, other.x, other.y);
          // Smoke screens hide stationary/far targets beyond 130px unless revealed by Recon UAV
          if (other.isSmoking && d > 130 && visionBoost === 0) continue;
          if (d < closestDist && d <= engageLimit) {
            closestDist = d;
            closestTarget = other;
          }
        }
      }
      unit.currentTarget = closestTarget;
    }

    if (!unit.currentTarget) return;

    const dist = distance(unit.x, unit.y, unit.currentTarget.x, unit.currentTarget.y);

    for (const w of unit.weapons) {
      if (w.cooldownRemaining <= 0 && w.ammoRemaining > 0 && dist <= w.def.range) {
        // Indirect artillery shoots over obstacles
        if (w.def.type !== 'artillery') {
          let losBlocked = false;
          for (const obs of this.currentMap.obstacles) {
            if (obs.blocksLineOfSight && lineIntersectsBox(unit.x, unit.y, unit.currentTarget.x, unit.currentTarget.y, obs.x, obs.y, obs.width, obs.height)) {
              losBlocked = true;
              break;
            }
          }
          if (losBlocked) continue;
        }

        this.fireWeapon(unit, unit.currentTarget, w);
        w.cooldownRemaining = w.def.reloadTime;
        w.ammoRemaining--;
        unit.muzzleFlashTimer = 0.08;
        unit.recoilOffset = 6;
      }
    }
  }

  private fireWeapon(attacker: UnitEntity, target: UnitEntity, weapon: UnitWeaponState): void {
    const pType: Projectile['type'] =
      weapon.def.type === 'cannon'
        ? 'cannon'
        : weapon.def.type === 'autocannon'
        ? 'autocannon'
        : weapon.def.type === 'atgm'
        ? 'atgm'
        : weapon.def.type === 'artillery'
        ? 'artillery'
        : weapon.def.type === 'sam'
        ? 'sam'
        : 'bullet';

    const p: Projectile = {
      id: `proj_${Date.now()}_${Math.random()}`,
      type: pType,
      startX: attacker.x,
      startY: attacker.y,
      currentX: attacker.x,
      currentY: attacker.y,
      targetX: target.x,
      targetY: target.y,
      speed: weapon.def.projectileSpeed,
      progress: 0,
      totalDistance: Math.max(1, distance(attacker.x, attacker.y, target.x, target.y)),
      damage: weapon.def.damage,
      armorPenetration: weapon.def.armorPenetration,
      splashRadius: weapon.def.splashRadius,
      attackerFaction: attacker.faction,
      attackerId: attacker.id,
      targetUnitId: target.id,
      weaponDef: weapon.def,
      isExpired: false,
      color: attacker.faction === 'AFU' ? '#60a5fa' : '#f87171',
      arcHeight: pType === 'artillery' ? 120 : undefined
    };
    this.projectiles.push(p);

    if (weapon.def.type === 'cannon' || weapon.def.type === 'artillery') {
      audioManager.playTankCannonFire();
      this.camera.addTrauma(0.12);
    } else if (weapon.def.type === 'autocannon' || weapon.def.type === 'sam') {
      audioManager.playAutocannonFire();
    } else {
      audioManager.playRifleFire();
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const step = p.speed * dt;
      p.progress += step / (p.totalDistance || 1);

      if (p.progress < 0) continue; // staggered salvo delay

      const dx = p.targetX - p.startX;
      const dy = p.targetY - p.startY;
      const t = Math.min(1, p.progress);
      p.currentX = p.startX + dx * t;
      p.currentY = p.startY + dy * t;

      // ATGM rocket exhaust smoke trail
      if (p.type === 'atgm' && Math.random() < 0.65) {
        this.particles.emit(p.currentX, p.currentY, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, 4, '#e2e8f0', 0.45, 'smoke');
      }

      if (p.progress >= 1.0) {
        p.isExpired = true;
        this.resolveProjectileImpact(p);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private decrementPopulationForUnit(unit: UnitEntity): void {
    if (unit.faction === this.playerFaction) {
      this.playerEconomy = {
        ...this.playerEconomy,
        currentPopulation: Math.max(0, this.playerEconomy.currentPopulation - unit.def.populationCost)
      };
    } else {
      this.aiEconomy = {
        ...this.aiEconomy,
        currentPopulation: Math.max(0, this.aiEconomy.currentPopulation - unit.def.populationCost)
      };
    }
  }

  private resolveProjectileImpact(p: Projectile): void {
    const intensity = p.type === 'cannon' || p.type === 'atgm' || p.type === 'artillery' ? 'medium' : 'light';
    this.particles.emitExplosion(p.currentX, p.currentY, intensity);
    audioManager.playExplosion(intensity);

    for (const target of this.units) {
      if (target.faction !== p.attackerFaction && target.damageState !== 'destroyed') {
        const d = distance(p.currentX, p.currentY, target.x, target.y);
        const radius = Math.max(20, p.splashRadius);
        if (d <= radius) {
          const hitAspect = calculateHitAspect(target.heading, p.startX, p.startY, target.x, target.y, p.type === 'artillery');
          const terrainSample = sampleTerrainAt(target.x, target.y, this.currentMap);
          const coverMultiplier = Math.min(0.7, terrainSample.coverBonus + (target.isEntrenched ? 0.25 : 0));

          const isHEAT = p.weaponDef.ammoType === 'HEAT' || p.weaponDef.ammoType === 'TANDEM_ATGM' || p.type === 'atgm';
          // Approximate glancing angle when hitting armored front at oblique side vector
          const impactVecAngle = Math.atan2(target.y - p.startY, target.x - p.startX);
          const angleOffNormal = Math.abs(Math.sin(impactVecAngle - target.heading)) * 75;

          const combatResult = calculateDamage(
            p.damage,
            p.armorPenetration,
            target.def.armor[hitAspect],
            target.health,
            target.maxHealth,
            hitAspect,
            coverMultiplier,
            {
              isHEATorATGM: isHEAT,
              eraTiles: target.eraTilesRemaining,
              impactAngleDegrees: p.type === 'cannon' && hitAspect === 'front' ? angleOffNormal : 15
            }
          );

          target.health = combatResult.remainingHealth;
          target.damageState = combatResult.newDamageState;
          target.eraTilesRemaining = combatResult.eraTilesRemaining;
          target.suppression = Math.min(100, target.suppression + combatResult.suppressionAdded);

          if (combatResult.eraDetonated) {
            this.particles.emitERABrickDetonation(target.x, target.y);
            audioManager.playERABlast();
          }

          if (combatResult.isRicochet) {
            const ricochetAngle = impactVecAngle + Math.PI * 0.45;
            this.particles.emitRicochet(target.x, target.y, ricochetAngle);
            audioManager.playRicochet();
          }

          if (combatResult.damagedSubsystem) {
            target.damageSubsystem(combatResult.damagedSubsystem);
          }

          if (p.attackerFaction === this.playerFaction) {
            this.stats.totalDamageDealt += combatResult.finalDamage;
          }

          if (target.damageState === 'destroyed') {
            target.triggerCatastrophicKill();
            this.decrementPopulationForUnit(target);
            this.particles.emitExplosion(target.x, target.y, 'heavy');
            audioManager.playExplosion('heavy');
            this.camera.addTrauma(0.38);
            if (target.def.category !== 'infantry') {
              this.triggerHitstop(0.045);
            }

            if (target.faction === this.playerFaction) {
              this.stats.unitsLost++;
            } else {
              this.stats.unitsDestroyed++;
            }

            const attackerUnit = this.units.find(u => u.id === p.attackerId);
            const attackerName = attackerUnit
              ? attackerUnit.def.name
              : p.attackerId === 'su25_cas'
              ? 'Su-25 CAS'
              : p.attackerId === 'support_artillery'
              ? '155mm Battery'
              : `${p.attackerFaction} Fire`;

            const atkFaction: FactionId = p.attackerFaction === 'RAF' ? 'RAF' : 'AFU';
            this.pushKillFeed({
              id: `kill_${Date.now()}_${Math.random()}`,
              attackerFaction: atkFaction,
              attackerName,
              weaponName: p.weaponDef.name,
              victimFaction: target.faction,
              victimName: target.def.name,
              isAmmoExplosion: target.isTurretBlown,
              timestamp: Date.now()
            });
          }

          if (p.attackerFaction === this.playerFaction && target.faction !== this.playerFaction) {
            const outcome: HitCamOutcome =
              target.damageState === 'destroyed'
                ? target.isTurretBlown
                  ? 'AMMUNITION EXPLODED'
                  : 'TARGET DESTROYED'
                : combatResult.eraDetonated
                ? 'ERA DETONATED'
                : combatResult.isRicochet
                ? 'RICOCHET'
                : combatResult.damagedSubsystem || combatResult.isCritical
                ? 'CRITICAL HIT'
                : combatResult.penetrated
                ? 'PENETRATED'
                : 'NON-PEN';

            this.latestHitCam = {
              id: `hit_${Date.now()}_${Math.random()}`,
              targetName: target.def.name,
              targetFaction: target.faction,
              weaponName: p.weaponDef.name,
              hitAspect,
              damage: combatResult.finalDamage,
              armorMm: combatResult.effectiveArmor * 5,
              effectivePen: p.armorPenetration,
              outcome,
              damagedSubsystem: combatResult.damagedSubsystem,
              remainingHealth: target.health,
              maxHealth: target.maxHealth,
              eraRemaining: target.eraTilesRemaining,
              timestamp: Date.now()
            };
          }

          if (target.def.category === 'infantry') {
            this.particles.emitBlood(target.x, target.y, this.settings.bloodIntensity);
          }
        }
      }
    }
  }

  private pushKillFeed(entry: KillFeedEntry): void {
    this.killFeed = [entry, ...this.killFeed].slice(0, 5);
  }

  private applyDroneDamageToUnit(attackerFaction: FactionId, target: UnitEntity): void {
    this.particles.emitExplosion(target.x, target.y, 'heavy');
    audioManager.playExplosion('heavy');
    this.camera.addTrauma(0.45);

    const result = calculateDamage(
      650,
      600,
      target.def.armor.top,
      target.health,
      target.maxHealth,
      'top',
      0,
      {
        isHEATorATGM: true,
        eraTiles: target.eraTilesRemaining
      }
    );

    target.health = result.remainingHealth;
    target.damageState = result.newDamageState;
    target.eraTilesRemaining = result.eraTilesRemaining;

    if (result.eraDetonated) {
      this.particles.emitERABrickDetonation(target.x, target.y);
      audioManager.playERABlast();
    }

    if (attackerFaction === this.playerFaction) {
      this.stats.droneStrikesSuccessful++;
      this.stats.totalDamageDealt += result.finalDamage;
    }

    if (target.damageState === 'destroyed') {
      target.triggerCatastrophicKill();
      this.decrementPopulationForUnit(target);
      this.triggerHitstop(0.045);
      if (target.faction === this.playerFaction) {
        this.stats.unitsLost++;
      } else {
        this.stats.unitsDestroyed++;
      }
      this.pushKillFeed({
        id: `kill_${Date.now()}_${Math.random()}`,
        attackerFaction,
        attackerName: 'FPV Strike Drone',
        weaponName: 'PG-7VL Tandem HEAT',
        victimFaction: target.faction,
        victimName: target.def.name,
        isAmmoExplosion: target.isTurretBlown,
        timestamp: Date.now()
      });
    }

    if (attackerFaction === this.playerFaction && target.faction !== this.playerFaction) {
      this.latestHitCam = {
        id: `hit_${Date.now()}_${Math.random()}`,
        targetName: target.def.name,
        targetFaction: target.faction,
        weaponName: 'PG-7VL Top-Attack',
        hitAspect: 'top',
        damage: result.finalDamage,
        armorMm: result.effectiveArmor * 5,
        effectivePen: 600,
        outcome:
          target.damageState === 'destroyed'
            ? target.isTurretBlown
              ? 'AMMUNITION EXPLODED'
              : 'TARGET DESTROYED'
            : result.eraDetonated
            ? 'ERA DETONATED'
            : result.isCritical || result.damagedSubsystem
            ? 'CRITICAL HIT'
            : 'PENETRATED',
        damagedSubsystem: result.damagedSubsystem,
        remainingHealth: target.health,
        maxHealth: target.maxHealth,
        eraRemaining: target.eraTilesRemaining,
        timestamp: Date.now()
      };
    }
  }

  private resolveDroneStrike(_drone: DroneFlightState, target: UnitEntity): void {
    this.applyDroneDamageToUnit(this.playerFaction, target);
    this.activeDrone = null;
    audioManager.playStaticGlitch();
    audioManager.stopDroneMotor();
    this.setViewMode('tactical');
    this.camera.setCenter(target.x, target.y, false);
  }

  // ===================== AI CONTROLLER TICK =====================

  private runAIDecision(dt: number): void {
    const aiSpawn = this.currentMap.deploymentZones[this.aiFaction];

    const aiUnits: AISimulatedUnit[] = this.units
      .filter(u => u.faction === this.aiFaction && u.damageState !== 'destroyed')
      .map(u => ({
        id: u.id,
        defId: u.defId,
        faction: u.faction,
        x: u.x,
        y: u.y,
        health: u.health,
        maxHealth: u.def.maxHealth,
        category: u.def.category,
        isMoving: u.isMoving,
        currentTargetId: u.currentTarget?.id
      }));

    const playerUnits: AISimulatedUnit[] = this.units
      .filter(u => u.faction === this.playerFaction && u.damageState !== 'destroyed')
      .map(u => ({
        id: u.id,
        defId: u.defId,
        faction: u.faction,
        x: u.x,
        y: u.y,
        health: u.health,
        maxHealth: u.def.maxHealth,
        category: u.def.category,
        isMoving: u.isMoving
      }));

    const bridges = this.currentMap.rivers.flatMap(r => r.bridges.map(b => ({ x: b.x, y: b.y })));

    const { updatedEconomy, orders } = this.aiController.update(
      dt,
      this.aiEconomy,
      aiUnits,
      playerUnits,
      this.objectives,
      aiSpawn.x + aiSpawn.width / 2,
      aiSpawn.y + aiSpawn.height / 2,
      bridges
    );

    this.aiEconomy = updatedEconomy;

    for (const order of orders) {
      if (order.type === 'deploy_unit' && order.unitDefId) {
        this.spawnUnit(order.unitDefId, this.aiFaction, order.targetX!, order.targetY!, this.aiFaction === 'AFU' ? 0 : Math.PI);
      } else if (order.type === 'move_to_objective' && order.unitInstanceId) {
        const u = this.units.find(unit => unit.id === order.unitInstanceId);
        if (u) {
          u.setMoveDestination(order.targetX!, order.targetY!);
        }
      } else if (order.type === 'smoke_and_retreat' && order.unitInstanceId) {
        const u = this.units.find(unit => unit.id === order.unitInstanceId);
        if (u) {
          if (u.deploySmoke()) {
            for (let k = 0; k < 8; k++) {
              this.particles.emit(u.x + (Math.random() - 0.5) * 16, u.y + (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18, -10, 20, '#cbd5e1', 4.5, 'smoke');
            }
          }
          if (order.targetX !== undefined && order.targetY !== undefined) {
            u.setMoveDestination(order.targetX, order.targetY, true);
          }
        }
      } else if (order.type === 'call_artillery' && order.targetX !== undefined && order.targetY !== undefined) {
        this.launchArtilleryBarrage(this.aiFaction, order.targetX, order.targetY, 440, 125, 'INCOMING ENEMY ARTILLERY');
      } else if (order.type === 'launch_fpv' && order.targetId && order.targetX !== undefined && order.targetY !== undefined) {
        this.aiDrones.push({
          id: `ai_fpv_${Date.now()}_${Math.random()}`,
          faction: this.aiFaction,
          x: aiSpawn.x + aiSpawn.width / 2,
          y: aiSpawn.y + aiSpawn.height / 2,
          targetUnitId: order.targetId,
          targetX: order.targetX,
          targetY: order.targetY,
          health: 45,
          heading: 0,
          speed: 145
        });
      }
    }
  }

  // ===================== MATCH COMPLETION =====================

  private handleMatchVictory(winner: FactionId | 'DRAW'): void {
    this.setMatchState('gameover');
    audioManager.stopDroneMotor();

    const elapsed = Math.round(this.ticketState.matchElapsedSeconds);
    const mins = Math.floor(elapsed / 60);
    const secs = elapsed % 60;
    const formatted = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    const heldCount = this.objectives.filter(o => o.currentOwner === this.playerFaction).length;

    const aar: AARStats = {
      winner,
      playerFaction: this.playerFaction,
      matchDurationFormatted: formatted,
      unitsDestroyed: this.stats.unitsDestroyed,
      unitsLost: this.stats.unitsLost,
      objectivesHeld: heldCount,
      droneStrikesSuccessful: this.stats.droneStrikesSuccessful,
      totalDamageDealt: this.stats.totalDamageDealt
    };

    this.onMatchEnd?.(aar);
  }

  // ===================== CANVAS RENDERING =====================

  private render(): void {
    const width = this.canvas.width;
    const height = this.canvas.height;
    this.ctx.clearRect(0, 0, width, height);

    if (this.viewMode === 'drone' && this.activeDrone) {
      this.droneCamera.render(this.ctx, this.activeDrone, this.currentMap, this.units, this.particles, width, height);
      return;
    }

    this.ctx.save();
    const cx = width / 2;
    const cy = height / 2;
    this.ctx.translate(cx + this.camera.shakeOffsetX, cy + this.camera.shakeOffsetY);
    this.ctx.scale(this.camera.zoom, this.camera.zoom);
    this.ctx.translate(-this.camera.x, -this.camera.y);

    // 1. Terrain Base + Tread Tracks
    this.renderTerrainBase();
    this.renderTreadTracks();

    // 2. Strategic Objectives
    this.renderObjectives();

    // 3. Wrecks & Scorch Marks
    this.renderGroundDebris();

    // 4. Units (Infantry & Vehicles)
    this.renderUnits();

    // 5. Projectiles & Airborne Support Entities (Jets, Drones, UAVs, Artillery Markers)
    this.renderProjectiles();
    this.renderSupportAirborne();

    // 6. Active Particles & Crisp Landmark Labels
    this.renderParticles();
    if (this.matchState !== 'title') {
      renderMapLandmarkLabels(this.ctx, this.currentMap);
    }

    this.ctx.restore();

    // 7. War Thunder Armor Penetration Crosshair Sight on Hovered Enemy
    if (this.matchState === 'playing' && this.viewMode === 'tactical') {
      this.renderPenetrationCrosshair();
    }

    // 8. Tactical Drag Selection Box (in screen space)
    if (this.selection.isDragging) {
      const sx = Math.min(this.selection.startX, this.selection.currentX);
      const sy = Math.min(this.selection.startY, this.selection.currentY);
      const sw = Math.abs(this.selection.currentX - this.selection.startX);
      const sh = Math.abs(this.selection.currentY - this.selection.startY);

      this.ctx.strokeStyle = '#22c55e';
      this.ctx.lineWidth = 1.5;
      this.ctx.setLineDash([4, 4]);
      this.ctx.strokeRect(sx, sy, sw, sh);
      this.ctx.fillStyle = 'rgba(34, 197, 94, 0.12)';
      this.ctx.fillRect(sx, sy, sw, sh);
      this.ctx.setLineDash([]);
    }
  }

  private renderPenetrationCrosshair(): void {
    const enemy = this.hoveredEnemy;
    if (!enemy || enemy.damageState === 'destroyed') return;
    const armedSelected = this.units.filter(
      (u) => u.isSelected && u.faction === this.playerFaction && u.damageState !== 'destroyed' && u.weapons.length > 0
    );
    if (armedSelected.length === 0) return;
    const shooter = armedSelected.reduce((best, cur) =>
      cur.weapons[0].def.armorPenetration > best.weapons[0].def.armorPenetration ? cur : best
    );

    const primaryWeapon = shooter.weapons[0].def;
    const isArty = primaryWeapon.type === 'artillery';
    const aspect = calculateHitAspect(enemy.heading, shooter.x, shooter.y, enemy.x, enemy.y, isArty);
    const isHEAT = primaryWeapon.ammoType === 'HEAT' || primaryWeapon.ammoType === 'TANDEM_ATGM';
    const sight = evaluatePenetrationSight(
      primaryWeapon.armorPenetration,
      enemy.def.armor[aspect],
      aspect,
      enemy.eraTilesRemaining,
      isHEAT
    );
    const distMeters = Math.round(distance(shooter.x, shooter.y, enemy.x, enemy.y));
    const inRange = distMeters <= primaryWeapon.range;

    const sx = (enemy.x - this.camera.x) * this.camera.zoom + this.canvas.width / 2;
    const sy = (enemy.y - this.camera.y) * this.camera.zoom + this.canvas.height / 2;
    const shooterSx = (shooter.x - this.camera.x) * this.camera.zoom + this.canvas.width / 2;
    const shooterSy = (shooter.y - this.camera.y) * this.camera.zoom + this.canvas.height / 2;

    this.ctx.save();
    // Subtle dotted firing vector line from best selected unit to hovered target
    this.ctx.strokeStyle = `${sight.color}66`;
    this.ctx.lineWidth = 1.25;
    this.ctx.setLineDash([5, 5]);
    this.ctx.beginPath();
    this.ctx.moveTo(shooterSx, shooterSy);
    this.ctx.lineTo(sx, sy);
    this.ctx.stroke();
    this.ctx.setLineDash([]);

    // Crisp War Thunder '+' Penetration Sight Reticle over Enemy Hull
    this.ctx.strokeStyle = sight.color;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(sx, sy, 14, 0, Math.PI * 2);
    this.ctx.moveTo(sx - 20, sy);
    this.ctx.lineTo(sx - 6, sy);
    this.ctx.moveTo(sx + 6, sy);
    this.ctx.lineTo(sx + 20, sy);
    this.ctx.moveTo(sx, sy - 20);
    this.ctx.lineTo(sx, sy - 6);
    this.ctx.moveTo(sx, sy + 6);
    this.ctx.lineTo(sx, sy + 20);
    this.ctx.stroke();

    // Compact RHA Penetration vs Armor Telemetry Tag
    const verdictLabel =
      sight.verdict === 'penetrates' ? 'PEN' : sight.verdict === 'marginal' ? 'EDGE' : 'NO PEN';
    const tag = `${distMeters}m · ${verdictLabel} ${sight.penetrationMm}/${sight.armorMm}mm [${aspect.toUpperCase()}]${inRange ? '' : ' OUT-RNG'}`;
    this.ctx.font = 'bold 10px monospace';
    const tw = this.ctx.measureText(tag).width + 12;
    const bx = Math.round(sx - tw / 2);
    const by = Math.round(sy + 24);
    this.ctx.fillStyle = 'rgba(9, 9, 11, 0.9)';
    this.ctx.fillRect(bx, by, tw, 18);
    this.ctx.strokeStyle = sight.color;
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(bx, by, tw, 18);
    this.ctx.fillStyle = sight.color;
    this.ctx.textAlign = 'center';
    this.ctx.fillText(tag, sx, by + 12);
    this.ctx.restore();
  }

  private renderTerrainBase(): void {
    const cacheKey = this.currentMap.id;
    if (!this.terrainCacheCanvas || this.terrainCacheMapId !== cacheKey) {
      const offscreen = document.createElement('canvas');
      offscreen.width = this.currentMap.width;
      offscreen.height = this.currentMap.height;
      const octx = offscreen.getContext('2d');
      if (octx) {
        renderStaticTerrain(octx, this.currentMap);
        this.terrainCacheCanvas = offscreen;
        this.terrainCacheMapId = cacheKey;
      }
    }

    if (this.terrainCacheCanvas) {
      this.ctx.drawImage(this.terrainCacheCanvas, 0, 0);
      return;
    }
    renderStaticTerrain(this.ctx, this.currentMap);
  }

  // (Static terrain drawing delegated cleanly to TerrainRenderer.ts)

  private renderTreadTracks(): void {
    for (const tr of this.treadTracks) {
      this.ctx.save();
      this.ctx.translate(tr.x, tr.y);
      this.ctx.rotate(tr.heading);
      this.ctx.fillStyle = `rgba(24, 24, 27, ${tr.alpha})`;
      this.ctx.fillRect(-4, -tr.width / 2 - 2, 8, 3);
      this.ctx.fillRect(-4, tr.width / 2 - 1, 8, 3);
      this.ctx.restore();
    }
  }

  private renderObjectives(): void {
    for (const o of this.objectives) {
      this.ctx.save();
      this.ctx.translate(o.x, o.y);

      const color = o.currentOwner === 'AFU' ? '#3b82f6' : o.currentOwner === 'RAF' ? '#dc2626' : '#94a3b8';

      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = 2;
      if (o.isContested) this.ctx.setLineDash([8, 8]);
      this.ctx.beginPath();
      this.ctx.arc(0, 0, o.captureRadius, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.setLineDash([]);

      this.ctx.fillStyle = `${color}18`;
      this.ctx.fill();

      // Capture progress arc
      if (Math.abs(o.captureProgress) > 1 && Math.abs(o.captureProgress) < 100) {
        const capColor = o.captureProgress > 0 ? '#3b82f6' : '#dc2626';
        this.ctx.strokeStyle = capColor;
        this.ctx.lineWidth = 4;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 23, -Math.PI / 2, -Math.PI / 2 + (Math.abs(o.captureProgress) / 100) * Math.PI * 2);
        this.ctx.stroke();
      }

      this.ctx.fillStyle = '#0f172a';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, 18, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      this.ctx.fillStyle = '#f8fafc';
      this.ctx.font = 'bold 12px monospace';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(o.codeName, 0, 4);

      if (this.matchState !== 'title') {
        this.ctx.font = 'bold 11px monospace';
        this.ctx.fillStyle = o.isContested ? '#f59e0b' : color;
        this.ctx.fillText(o.isContested ? `[CONTESTED] ${o.name}` : o.name, 0, -o.captureRadius - 10);
      }

      this.ctx.restore();
    }
  }

  private renderGroundDebris(): void {
    for (const p of this.particles.getActiveParticles()) {
      if (p.type === 'scorch' || p.type === 'blood') {
        this.ctx.save();
        this.ctx.globalAlpha = p.alpha;
        this.ctx.fillStyle = p.color;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();
      }
    }
  }

  private renderUnits(): void {
    for (const u of this.units) {
      this.ctx.save();
      this.ctx.translate(u.x, u.y);

      if (u.isSelected) {
        this.ctx.strokeStyle = '#22c55e';
        this.ctx.lineWidth = 1.5;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, u.def.silhouette.length * 0.75, 0, Math.PI * 2);
        this.ctx.stroke();
      } else if (this.inspectedEnemyUnitId === u.id) {
        this.ctx.strokeStyle = '#ef4444';
        this.ctx.lineWidth = 1.5;
        this.ctx.setLineDash([4, 3]);
        this.ctx.beginPath();
        this.ctx.arc(0, 0, u.def.silhouette.length * 0.8, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
      }

      if (u.isMoving && u.targetX !== null && u.targetY !== null && u.isSelected) {
        const dx = u.targetX - u.x;
        const dy = u.targetY - u.y;
        this.ctx.save();
        this.ctx.strokeStyle = u.isReversing ? 'rgba(245, 158, 11, 0.72)' : 'rgba(34, 197, 94, 0.68)';
        this.ctx.lineWidth = 1.5;
        this.ctx.setLineDash([4, 4]);
        this.ctx.beginPath();
        this.ctx.moveTo(0, 0);
        this.ctx.lineTo(dx, dy);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        // Destination diamond marker
        this.ctx.translate(dx, dy);
        this.ctx.rotate(Math.PI / 4);
        this.ctx.fillStyle = u.isReversing ? '#f59e0b' : '#22c55e';
        this.ctx.fillRect(-3.5, -3.5, 7, 7);
        this.ctx.restore();
      }

      // Ground shadow
      this.ctx.save();
      this.ctx.rotate(u.heading);
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      const sl = u.def.silhouette.length;
      const sw = u.def.silhouette.width;
      this.ctx.fillRect(-sl / 2 + 4, -sw / 2 + 5, sl, sw);
      this.ctx.restore();

      const isDestroyed = u.damageState === 'destroyed';
      renderUnitTopDown(this.ctx, u);

      this.ctx.restore();

      // Status Plate
      if (!isDestroyed && (u.isSelected || this.inspectedEnemyUnitId === u.id || u.health < u.maxHealth || u.suppression > 25)) {
        const hpPercent = u.health / u.maxHealth;
        const barW = 38;
        const barH = 4;
        const barX = u.x - barW / 2;
        const barY = u.y - u.def.silhouette.length * 0.75 - 14;

        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        this.ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
        this.ctx.fillStyle = hpPercent > 0.5 ? '#22c55e' : hpPercent > 0.25 ? '#f59e0b' : '#ef4444';
        this.ctx.fillRect(barX, barY, barW * hpPercent, barH);

        let tagOffset = 0;
        this.ctx.font = 'bold 8px monospace';
        this.ctx.textAlign = 'left';

        if (!u.subsystems.tracks) {
          this.ctx.fillStyle = '#ef4444';
          this.ctx.fillText('TRK', barX + tagOffset, barY - 3);
          tagOffset += 18;
        }
        if (!u.subsystems.engine) {
          this.ctx.fillStyle = '#f97316';
          this.ctx.fillText('ENG', barX + tagOffset, barY - 3);
          tagOffset += 18;
        }
        if (!u.subsystems.turret) {
          this.ctx.fillStyle = '#eab308';
          this.ctx.fillText('TUR', barX + tagOffset, barY - 3);
          tagOffset += 18;
        }
        if (u.isEntrenched) {
          this.ctx.fillStyle = '#a3e635';
          this.ctx.fillText('DIG', barX + tagOffset, barY - 3);
        }
        if (u.def.hasERA && u.eraTilesRemaining > 0) {
          this.ctx.fillStyle = '#06b6d4';
          this.ctx.fillText(`ERA:${u.eraTilesRemaining}`, barX + barW - 24, barY - 3);
        }
        if (u.suppression > 25) {
          this.ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
          this.ctx.fillRect(barX, barY + barH + 1, barW * (u.suppression / 100), 2);
        }
      }
    }
  }

  private renderProjectiles(): void {
    for (const p of this.projectiles) {
      if (p.progress < 0) continue;
      this.ctx.save();
      const angle = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);

      if (p.type === 'artillery' && p.arcHeight) {
        const arcOffset = Math.sin(Math.min(1, p.progress) * Math.PI) * p.arcHeight;
        // Ground shadow
        this.ctx.fillStyle = 'rgba(0,0,0,0.4)';
        this.ctx.beginPath();
        this.ctx.arc(p.currentX, p.currentY, 3, 0, Math.PI * 2);
        this.ctx.fill();

        // High-altitude shell
        this.ctx.fillStyle = '#fbbf24';
        this.ctx.beginPath();
        this.ctx.arc(p.currentX, p.currentY - arcOffset, 4.5, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.strokeStyle = '#f97316';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(p.currentX, p.currentY - arcOffset);
        this.ctx.lineTo(p.currentX - Math.cos(angle) * 18, p.currentY - arcOffset - Math.sin(angle) * 18);
        this.ctx.stroke();
      } else {
        this.ctx.strokeStyle = p.type === 'atgm' ? '#f97316' : p.color;
        this.ctx.lineWidth = p.type === 'cannon' ? 3.5 : p.type === 'atgm' ? 3 : p.type === 'autocannon' || p.type === 'sam' ? 2.5 : 1.5;

        const trailLength = p.type === 'cannon' ? 32 : Math.min(25, p.speed * 0.04);
        const tailX = p.currentX - Math.cos(angle) * trailLength;
        const tailY = p.currentY - Math.sin(angle) * trailLength;

        this.ctx.beginPath();
        this.ctx.moveTo(tailX, tailY);
        this.ctx.lineTo(p.currentX, p.currentY);
        this.ctx.stroke();

        this.ctx.fillStyle = '#ffffff';
        this.ctx.beginPath();
        this.ctx.arc(p.currentX, p.currentY, p.type === 'cannon' ? 2.5 : 1.8, 0, Math.PI * 2);
        this.ctx.fill();
      }
      this.ctx.restore();
    }
  }

  private renderSupportAirborne(): void {
    // Artillery target warning markers
    for (const m of this.artilleryMarkers) {
      this.ctx.save();
      this.ctx.translate(m.x, m.y);
      this.ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      this.ctx.lineWidth = 2;
      this.ctx.setLineDash([6, 6]);
      this.ctx.beginPath();
      this.ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.setLineDash([]);
      this.ctx.fillStyle = 'rgba(239, 68, 68, 0.1)';
      this.ctx.fill();
      this.ctx.fillStyle = '#fca5a5';
      this.ctx.font = 'bold 10px monospace';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(m.label, 0, -m.radius - 6);
      this.ctx.restore();
    }

    // Recon UAV orbit & radar sweep
    for (const uav of this.reconUAVs) {
      this.ctx.save();
      this.ctx.translate(uav.x, uav.y);
      this.ctx.strokeStyle = 'rgba(6, 182, 212, 0.55)';
      this.ctx.lineWidth = 1.5;
      this.ctx.setLineDash([8, 6]);
      this.ctx.beginPath();
      this.ctx.arc(0, 0, uav.radius, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.setLineDash([]);

      // Orbiting Leleka-100 / Orlan-10 fixed-wing UAV
      const ox = Math.cos(uav.angle) * 55;
      const oy = Math.sin(uav.angle) * 55;
      renderUAVTopDown(this.ctx, ox, oy, uav.angle + Math.PI / 2, uav.faction);
      this.ctx.restore();
    }

    // Su-25 Frogfoot Close Air Support Jets
    for (const jet of this.airstrikeJets) {
      const x = jet.startX + (jet.endX - jet.startX) * jet.progress;
      const y = jet.startY + (jet.endY - jet.startY) * jet.progress;
      const angle = Math.atan2(jet.endY - jet.startY, jet.endX - jet.startX);
      renderJetTopDown(this.ctx, x, y, angle, jet.faction);
    }

    // Enemy / AI FPV Strike Drones
    for (const d of this.aiDrones) {
      this.ctx.save();
      this.ctx.translate(d.x, d.y);
      this.ctx.rotate(d.heading);
      this.ctx.strokeStyle = '#ef4444';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(-7, -7);
      this.ctx.lineTo(7, 7);
      this.ctx.moveTo(-7, 7);
      this.ctx.lineTo(7, -7);
      this.ctx.stroke();
      this.ctx.fillStyle = '#f59e0b';
      this.ctx.beginPath();
      this.ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    }
  }

  private renderParticles(): void {
    for (const p of this.particles.getActiveParticles()) {
      if (p.type === 'scorch' || p.type === 'blood') continue;
      this.ctx.save();
      this.ctx.globalAlpha = p.alpha;
      if (p.type === 'shockwave') {
        this.ctx.strokeStyle = p.color;
        this.ctx.lineWidth = Math.max(1.2, 3.5 * p.alpha);
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        this.ctx.stroke();
      } else {
        this.ctx.fillStyle = p.color;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        this.ctx.fill();
      }
      this.ctx.restore();
    }
  }

  // ===================== INPUT & EVENT BINDINGS =====================

  private clearAllInputs(): void {
    this.keysHeld.clear();
    this.droneInputState.throttle = 0;
    this.droneInputState.yaw = 0;
    this.droneInputState.strafe = 0;
    this.droneInputState.altitudeDelta = 0;
    this.droneInputState.diveIntent = false;
    this.selection.isDragging = false;
    this.isMiddleMouseDown = false;
  }

  private bindEvents(): void {
    this.eventAbortController?.abort();
    this.eventAbortController = new AbortController();
    const { signal } = this.eventAbortController;

    window.addEventListener('resize', () => this.resizeCanvas(), { signal });
    window.addEventListener('blur', () => this.clearAllInputs(), { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) this.clearAllInputs();
      },
      { signal }
    );

    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') {
        if (e.code === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }
      this.keysHeld.add(e.code);

      if (this.matchState === 'playing') {
        // Select All Player Combat Units (Ctrl+A)
        if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA' && this.viewMode === 'tactical') {
          e.preventDefault();
          this.selectAllPlayerUnits();
          return;
        }

        // Control Groups (Ctrl+1..5 assign, 1..5 recall, double-tap center)
        const digitMatch = /^Digit([1-5])$/.exec(e.code);
        if (digitMatch && this.viewMode === 'tactical') {
          const groupNum = Number(digitMatch[1]);
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            this.assignControlGroup(groupNum);
          } else {
            this.selectControlGroup(groupNum);
          }
          return;
        }

        if (e.code === 'KeyF') {
          if (this.viewMode === 'tactical') {
            if (this.activeDrone) {
              this.setViewMode('drone');
            } else {
              const fpvId = this.playerFaction === 'AFU' ? 'afu_call_fpv' : 'raf_call_fpv';
              if ((this.abilityCooldowns[fpvId] || 0) <= 0) {
                this.deployFPVDrone();
              }
            }
          } else if (this.viewMode === 'drone') {
            this.setViewMode('tactical');
          }
        }
        if (e.code === 'KeyQ' && this.viewMode === 'tactical') {
          this.toggleAttackMoveMode();
        }
        if (e.code === 'KeyH' && this.viewMode === 'tactical') {
          this.centerCameraOnForce();
        }
        if ((e.code === 'Equal' || e.code === 'NumpadAdd') && this.viewMode === 'tactical') {
          this.camera.zoomBy(0.18);
        }
        if ((e.code === 'Minus' || e.code === 'NumpadSubtract') && this.viewMode === 'tactical') {
          this.camera.zoomBy(-0.18);
        }
        if (e.code === 'KeyS' && this.viewMode === 'tactical') {
          this.orderSelectedStop();
        }
        if (e.code === 'KeyX' && this.viewMode === 'tactical') {
          this.orderSelectedSmoke();
        }
        if (e.code === 'KeyE' && this.viewMode === 'tactical') {
          this.orderSelectedEntrench();
        }
      }

      if (e.code === 'Escape') {
        if (this.pendingSupportAbility) {
          this.cancelPendingAbility();
        } else if (this.isAttackMoveMode) {
          this.isAttackMoveMode = false;
          this.onHudUpdate?.();
        } else if (this.viewMode === 'drone') {
          this.setViewMode('tactical');
        } else if (this.matchState === 'playing') {
          this.setMatchState('paused');
        } else if (this.matchState === 'paused') {
          this.setMatchState('playing');
        }
      }

      if (this.viewMode === 'drone') {
        if (e.code === 'KeyW') this.droneInputState.throttle = 1;
        if (e.code === 'KeyS') this.droneInputState.throttle = -1;
        if (e.code === 'KeyA') this.droneInputState.yaw = -1;
        if (e.code === 'KeyD') this.droneInputState.yaw = 1;
        if (e.code === 'KeyQ') this.droneInputState.strafe = -1;
        if (e.code === 'KeyE') this.droneInputState.strafe = 1;
        if (e.code === 'Space') this.droneInputState.diveIntent = true;
        if (e.code === 'ShiftLeft') this.droneInputState.altitudeDelta = 1;
        if (e.code === 'ControlLeft') this.droneInputState.altitudeDelta = -1;
      }
    }, { signal });

    window.addEventListener('keyup', (e) => {
      this.keysHeld.delete(e.code);

      if (this.viewMode === 'drone') {
        if (e.code === 'KeyW' || e.code === 'KeyS') this.droneInputState.throttle = 0;
        if (e.code === 'KeyA' || e.code === 'KeyD') this.droneInputState.yaw = 0;
        if (e.code === 'KeyQ' || e.code === 'KeyE') this.droneInputState.strafe = 0;
        if (e.code === 'Space') this.droneInputState.diveIntent = false;
        if (e.code === 'ShiftLeft' || e.code === 'ControlLeft') this.droneInputState.altitudeDelta = 0;
      }
    }, { signal });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.matchState !== 'playing') return;

      if (e.button === 0) {
        if (this.viewMode === 'drone') {
          this.droneInputState.diveIntent = true;
          return;
        }

        // If awaiting support strike target click
        if (this.pendingSupportAbility) {
          const worldPos = this.camera.screenToWorld(e.clientX, e.clientY);
          this.executeSupportStrike(this.pendingSupportAbility, worldPos.x, worldPos.y, this.playerFaction, true);
          return;
        }

        // If Attack-Move designation mode is active
        if (this.isAttackMoveMode) {
          const worldPos = this.camera.screenToWorld(e.clientX, e.clientY);
          this.issueAttackMoveOrder(worldPos.x, worldPos.y);
          return;
        }

        this.selection.isDragging = true;
        this.selection.startX = e.clientX;
        this.selection.startY = e.clientY;
        this.selection.currentX = e.clientX;
        this.selection.currentY = e.clientY;
      } else if (e.button === 1) {
        this.isMiddleMouseDown = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      } else if (e.button === 2) {
        e.preventDefault();
        if (this.pendingSupportAbility) {
          this.cancelPendingAbility();
          return;
        }
        if (this.isAttackMoveMode) {
          this.isAttackMoveMode = false;
          this.onHudUpdate?.();
          return;
        }
        const worldPos = this.camera.screenToWorld(e.clientX, e.clientY);
        this.issueMoveOrder(worldPos.x, worldPos.y, e.shiftKey);
      }
    }, { signal });

    this.canvas.addEventListener('mousemove', (e) => {
      if (this.selection.isDragging) {
        this.selection.currentX = e.clientX;
        this.selection.currentY = e.clientY;
      } else if (this.isMiddleMouseDown) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.camera.panBy(-dx, -dy);
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
      if (this.matchState === 'playing' && this.viewMode === 'tactical') {
        const worldPos = this.camera.screenToWorld(e.clientX, e.clientY);
        this.hoverWorldX = worldPos.x;
        this.hoverWorldY = worldPos.y;
        this.hoveredEnemy =
          this.units.find(
            (u) =>
              u.faction !== this.playerFaction &&
              u.damageState !== 'destroyed' &&
              distance(this.hoverWorldX, this.hoverWorldY, u.x, u.y) <= 28
          ) || null;
      } else {
        this.hoveredEnemy = null;
      }
    }, { signal });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.selection.isDragging) {
        this.selection.isDragging = false;
        this.finishSelection(e.shiftKey);
      } else if (e.button === 1) {
        this.isMiddleMouseDown = false;
      }
    }, { signal });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.viewMode === 'tactical') {
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        this.camera.zoomBy(delta);
      }
    }, { passive: false, signal });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  }

  private finishSelection(isAdditive: boolean): void {
    const sx = Math.min(this.selection.startX, this.selection.currentX);
    const sy = Math.min(this.selection.startY, this.selection.currentY);
    const sw = Math.abs(this.selection.currentX - this.selection.startX);
    const sh = Math.abs(this.selection.currentY - this.selection.startY);

    if (sw < 6 && sh < 6) {
      const clickWorld = this.camera.screenToWorld(this.selection.startX, this.selection.startY);
      let clickedUnit: UnitEntity | null = null;
      for (const u of this.units) {
        if (u.damageState !== 'destroyed' && distance(clickWorld.x, clickWorld.y, u.x, u.y) <= 26) {
          clickedUnit = u;
          break;
        }
      }

      if (!isAdditive) {
        for (const u of this.units) u.isSelected = false;
      }

      if (clickedUnit) {
        if (clickedUnit.faction === this.playerFaction) {
          clickedUnit.isSelected = true;
          this.inspectedEnemyUnitId = null;
        } else {
          // Allow inspecting hostile telemetry read-only without granting command
          this.inspectedEnemyUnitId = clickedUnit.id;
        }
        audioManager.playUIClick();
      } else {
        this.inspectedEnemyUnitId = null;
      }
      this.onHudUpdate?.();
      return;
    }

    const p1 = this.camera.screenToWorld(sx, sy);
    const p2 = this.camera.screenToWorld(sx + sw, sy + sh);
    const minX = Math.min(p1.x, p2.x);
    const maxX = Math.max(p1.x, p2.x);
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);

    if (!isAdditive) {
      for (const u of this.units) u.isSelected = false;
    }

    let selectedAny = false;
    for (const u of this.units) {
      if (u.faction === this.playerFaction && u.damageState !== 'destroyed') {
        if (u.x >= minX && u.x <= maxX && u.y >= minY && u.y <= maxY) {
          u.isSelected = true;
          selectedAny = true;
        }
      }
    }

    if (selectedAny) {
      this.inspectedEnemyUnitId = null;
      audioManager.playUIClick();
    }
    this.onHudUpdate?.();
  }

  public issueMoveOrder(worldX: number, worldY: number, reverse: boolean): void {
    const selectedUnits = this.units.filter(u => u.isSelected && u.faction === this.playerFaction && u.damageState !== 'destroyed');
    if (selectedUnits.length === 0) return;

    // Right-click directly on a hostile unit focuses fire + closes into range if needed
    const clickedEnemy = this.units.find(
      (u) => u.faction !== this.playerFaction && u.damageState !== 'destroyed' && distance(worldX, worldY, u.x, u.y) <= 28
    );

    const count = selectedUnits.length;
    for (let i = 0; i < count; i++) {
      const unit = selectedUnits[i];
      if (clickedEnemy) {
        unit.currentTarget = clickedEnemy;
        const maxRange = unit.weapons[0]?.def.range ?? 240;
        if (distance(unit.x, unit.y, clickedEnemy.x, clickedEnemy.y) <= maxRange * 0.9) {
          unit.stop();
          continue;
        }
      }
      const offsetRadius = count > 1 ? 25 * Math.sqrt(i) : 0;
      const angle = i * 2.399;
      unit.setMoveDestination(worldX + Math.cos(angle) * offsetRadius, worldY + Math.sin(angle) * offsetRadius, reverse);
    }

    if (this.isOnlineMatch) {
      this.onLocalOrder?.({
        type: 'move_units',
        faction: this.playerFaction,
        unitIds: selectedUnits.map(u => u.id),
        x: worldX,
        y: worldY,
        reverse
      });
    }

    audioManager.playOrderConfirm();
  }

  public toggleAttackMoveMode(): void {
    const hasSelected = this.units.some(u => u.isSelected && u.faction === this.playerFaction && u.damageState !== 'destroyed');
    if (!hasSelected) return;
    this.isAttackMoveMode = !this.isAttackMoveMode;
    audioManager.playUIClick();
    this.onHudUpdate?.();
  }

  public issueAttackMoveOrder(worldX: number, worldY: number): void {
    this.isAttackMoveMode = false;
    this.issueMoveOrder(worldX, worldY, false);
    this.onHudUpdate?.();
  }

  public selectAllPlayerUnits(): void {
    let any = false;
    for (const u of this.units) {
      if (u.faction === this.playerFaction && u.damageState !== 'destroyed') {
        u.isSelected = true;
        any = true;
      } else {
        u.isSelected = false;
      }
    }
    if (any) {
      this.inspectedEnemyUnitId = null;
      audioManager.playUIClick();
      this.onHudUpdate?.();
    }
  }

  public assignControlGroup(groupNum: number): void {
    const selectedIds = this.units
      .filter(u => u.isSelected && u.faction === this.playerFaction && u.damageState !== 'destroyed')
      .map(u => u.id);
    if (selectedIds.length === 0) return;
    this.controlGroups[groupNum] = selectedIds;
    audioManager.playOrderConfirm();
    this.onHudUpdate?.();
  }

  public selectControlGroup(groupNum: number): void {
    const ids = this.controlGroups[groupNum] || [];
    const aliveUnits = this.units.filter(u => ids.includes(u.id) && u.damageState !== 'destroyed');
    if (aliveUnits.length === 0) return;

    for (const u of this.units) u.isSelected = false;
    let sumX = 0;
    let sumY = 0;
    for (const u of aliveUnits) {
      u.isSelected = true;
      sumX += u.x;
      sumY += u.y;
    }
    this.inspectedEnemyUnitId = null;

    const now = performance.now();
    if (this.lastGroupSelectTs.group === groupNum && now - this.lastGroupSelectTs.ts < 380) {
      this.camera.setCenter(sumX / aliveUnits.length, sumY / aliveUnits.length, false);
    }
    this.lastGroupSelectTs = { group: groupNum, ts: now };

    audioManager.playUIClick();
    this.onHudUpdate?.();
  }

  public centerCameraOnForce(): void {
    const selected = this.units.filter(u => u.isSelected && u.faction === this.playerFaction && u.damageState !== 'destroyed');
    if (selected.length > 0) {
      const cx = selected.reduce((acc, u) => acc + u.x, 0) / selected.length;
      const cy = selected.reduce((acc, u) => acc + u.y, 0) / selected.length;
      this.camera.setCenter(cx, cy, false);
    } else {
      const zone = this.currentMap.deploymentZones[this.playerFaction];
      this.camera.setCenter(zone.x + zone.width / 2, zone.y + zone.height / 2, false);
    }
  }

  public adminGrantCp(delta: number): void {
    if (this.isOnlineMatch) return;
    this.playerEconomy = {
      ...this.playerEconomy,
      commandPoints: Math.max(0, Math.min(9999, this.playerEconomy.commandPoints + delta)),
    };
    this.onHudUpdate?.();
  }

  public adminAdjustTickets(faction: FactionId, delta: number): void {
    if (this.isOnlineMatch || this.ticketState.winner !== null) return;
    this.ticketState = {
      ...this.ticketState,
      [faction]: Math.max(0, Math.min(999, this.ticketState[faction] + delta)),
    };
    this.onHudUpdate?.();
  }

  public adminCaptureObjectives(faction: FactionId): void {
    if (this.isOnlineMatch) return;
    this.objectives = this.objectives.map(obj => ({
      ...obj,
      currentOwner: faction,
      captureProgress: faction === 'AFU' ? 100 : -100,
      isContested: false,
    }));
    this.onHudUpdate?.();
  }

  public resizeCanvas(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = w;
    this.canvas.height = h;
    this.camera.viewportWidth = w;
    this.camera.viewportHeight = h;
  }
}
