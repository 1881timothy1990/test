// Unit Entity: State, Turret Aiming, Weapons, Subsystem Damage & Animation

import { FactionId, UnitDef, UNIT_DEFINITIONS, WeaponDef } from '../data/units';
import { DamageState, SubsystemType } from '../systems/CombatSystem';
import { normalizeAngle } from '../utils/geometry';

export interface UnitWeaponState {
  def: WeaponDef;
  cooldownRemaining: number;
  burstShotsLeft: number;
  burstTimer: number;
  ammoRemaining: number;
}

export class UnitEntity {
  public id: string;
  public defId: string;
  public def: UnitDef;
  public faction: FactionId;

  // Spatial
  public x: number;
  public y: number;
  public heading: number = 0; // hull angle
  public turretHeading: number = 0; // turret angle

  // Navigation
  public targetX: number | null = null;
  public targetY: number | null = null;
  public isMoving: boolean = false;
  public isReversing: boolean = false;
  public waypoints: { x: number; y: number }[] = [];

  // Combat State
  public health: number;
  public maxHealth: number;
  public damageState: DamageState = 'operational';
  public suppression: number = 0;
  public eraTilesRemaining: number = 0;
  public weapons: UnitWeaponState[] = [];
  public currentTarget: UnitEntity | null = null;
  public recoilOffset: number = 0;
  public muzzleFlashTimer: number = 0;

  // Subsystems (true = operational, false = damaged)
  public subsystems = {
    engine: true,
    tracks: true,
    turret: true,
    optics: true
  };
  public repairTimers: Partial<Record<SubsystemType, number>> = {};

  // Tactical
  public isSelected: boolean = false;
  public isVisibleToPlayer: boolean = true;
  public isEntrenched: boolean = false;
  public smokeCooldown: number = 0;
  public isSmoking: boolean = false;
  public smokeDurationRemaining: number = 0;

  // Wreckage & Catastrophic Destruction State
  public destroyedTimer: number = 0;
  public isTurretBlown: boolean = false;
  public blownTurretOffsetX: number = 0;
  public blownTurretOffsetY: number = 0;
  public blownTurretHeading: number = 0;
  public cookOffTimer: number = 0;

  // Animation cycles
  public treadAnim: number = 0;
  public radarAngle: number = 0;
  public towElevated: boolean = false;

  constructor(id: string, defId: string, faction: FactionId, x: number, y: number, initialHeading: number = 0) {
    this.id = id;
    this.defId = defId;
    this.def = UNIT_DEFINITIONS[defId];
    this.faction = faction;
    this.x = x;
    this.y = y;
    this.heading = initialHeading;
    this.turretHeading = initialHeading;
    this.maxHealth = this.def.maxHealth;
    this.health = this.def.maxHealth;
    this.eraTilesRemaining = this.def.eraTilesMax ?? 0;

    // Initialize weapon states
    this.weapons = this.def.weapons.map(w => ({
      def: w,
      cooldownRemaining: 0,
      burstShotsLeft: w.burstCount,
      burstTimer: 0,
      ammoRemaining: w.ammoMax
    }));
  }

  public update(dt: number, terrainSpeedFactor: number = 1.0): void {
    if (this.damageState === 'destroyed') {
      this.destroyedTimer += dt;
      if (this.cookOffTimer > 0) {
        this.cookOffTimer = Math.max(0, this.cookOffTimer - dt);
      }
      return;
    }

    // Radar dish rotation for air defense vehicles
    if (this.def.silhouette.hasRadar) {
      this.radarAngle = (this.radarAngle + dt * 4.2) % (Math.PI * 2);
    }

    // Recover suppression over time
    if (this.suppression > 0) {
      this.suppression = Math.max(0, this.suppression - dt * 8);
    }

    // Subsystem field repairs
    for (const sub of ['engine', 'tracks', 'turret', 'optics'] as SubsystemType[]) {
      if (this.repairTimers[sub] !== undefined && this.repairTimers[sub]! > 0) {
        this.repairTimers[sub]! -= dt;
        if (this.repairTimers[sub]! <= 0) {
          this.subsystems[sub] = true;
          delete this.repairTimers[sub];
        }
      }
    }

    // Muzzle flash decay
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }
    if (this.recoilOffset > 0) {
      this.recoilOffset = Math.max(0, this.recoilOffset - dt * 18);
    }

    // Smoke deployment timers
    if (this.smokeCooldown > 0) {
      this.smokeCooldown = Math.max(0, this.smokeCooldown - dt);
    }
    if (this.isSmoking) {
      this.smokeDurationRemaining -= dt;
      if (this.smokeDurationRemaining <= 0) {
        this.isSmoking = false;
      }
    }

    // Weapon cooldown updates
    for (const w of this.weapons) {
      if (w.cooldownRemaining > 0) {
        w.cooldownRemaining = Math.max(0, w.cooldownRemaining - dt);
      }
      if (w.burstTimer > 0) {
        w.burstTimer = Math.max(0, w.burstTimer - dt);
      }
    }

    // Movement updates
    if (this.isMoving && this.targetX !== null && this.targetY !== null) {
      // If entrenched, break entrenchment
      if (this.isEntrenched) this.isEntrenched = false;

      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 8) {
        if (this.waypoints.length > 0) {
          const next = this.waypoints.shift()!;
          this.targetX = next.x;
          this.targetY = next.y;
        } else {
          this.isMoving = false;
          this.targetX = null;
          this.targetY = null;
        }
      } else {
        const moveAngle = Math.atan2(dy, dx);
        const desiredHeading = this.isReversing ? normalizeAngle(moveAngle + Math.PI) : moveAngle;

        // Turn towards desired heading
        const angleDiff = normalizeAngle(desiredHeading - this.heading);
        let turnSpeedRad = (this.def.turnSpeed * Math.PI) / 180;
        if (!this.subsystems.tracks) turnSpeedRad *= 0.4; // track damage impairs pivot

        const turnStep = Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), turnSpeedRad * dt);
        this.heading = normalizeAngle(this.heading + turnStep);

        // Move forward if aligned within 60 degrees
        if (Math.abs(angleDiff) < 1.05 || this.def.category === 'infantry') {
          let speedMultiplier = terrainSpeedFactor;
          if (!this.subsystems.tracks) speedMultiplier *= 0.35;
          if (!this.subsystems.engine) speedMultiplier *= 0.45;
          if (this.suppression > 50) speedMultiplier *= 0.65; // suppressed units crawl

          const effectiveSpeed = (this.isReversing ? this.def.reverseSpeed : this.def.speed) * speedMultiplier;
          const step = Math.min(dist, effectiveSpeed * dt);
          const dir = this.isReversing ? -1 : 1;
          this.x += Math.cos(this.heading) * step * dir;
          this.y += Math.sin(this.heading) * step * dir;
          this.treadAnim += step * 0.25;
        }
      }
    }

    // Turret tracking
    if (this.subsystems.turret) {
      if (this.currentTarget && this.currentTarget.damageState !== 'destroyed') {
        const aimAngle = Math.atan2(this.currentTarget.y - this.y, this.currentTarget.x - this.x);
        const turretDiff = normalizeAngle(aimAngle - this.turretHeading);
        const turretTurnSpeed = 2.8; // rad/sec
        const step = Math.sign(turretDiff) * Math.min(Math.abs(turretDiff), turretTurnSpeed * dt);
        this.turretHeading = normalizeAngle(this.turretHeading + step);
      } else {
        // Smoothly align turret to hull heading when idle
        const diff = normalizeAngle(this.heading - this.turretHeading);
        this.turretHeading = normalizeAngle(this.turretHeading + Math.sign(diff) * Math.min(Math.abs(diff), 1.8 * dt));
      }
    }
  }

  public damageSubsystem(sub: SubsystemType, duration: number = 14): void {
    this.subsystems[sub] = false;
    this.repairTimers[sub] = duration;
  }

  public setMoveDestination(x: number, y: number, reverse: boolean = false): void {
    this.targetX = x;
    this.targetY = y;
    this.isMoving = true;
    this.isReversing = reverse;
    this.waypoints = [];
  }

  public stop(): void {
    this.isMoving = false;
    this.targetX = null;
    this.targetY = null;
    this.waypoints = [];
  }

  public toggleEntrench(): boolean {
    if (this.def.category !== 'infantry' || this.isMoving || this.damageState === 'destroyed') return false;
    this.isEntrenched = !this.isEntrenched;
    return true;
  }

  public deploySmoke(): boolean {
    if (this.smokeCooldown > 0 || this.damageState === 'destroyed') return false;
    this.isSmoking = true;
    this.smokeDurationRemaining = 12.0;
    this.smokeCooldown = 35.0;
    return true;
  }

  public triggerCatastrophicKill(): void {
    this.damageState = 'destroyed';
    this.health = 0;
    this.isMoving = false;
    this.targetX = null;
    this.targetY = null;
    this.waypoints = [];

    // Jack-in-the-box turret blow off for tanks / armored fighting vehicles
    if (this.def.silhouette.turretLength && (this.def.category === 'armor' || this.def.category === 'support')) {
      this.isTurretBlown = Math.random() < 0.7;
      if (this.isTurretBlown) {
        const throwDist = 18 + Math.random() * 28;
        const throwAngle = Math.random() * Math.PI * 2;
        this.blownTurretOffsetX = Math.cos(throwAngle) * throwDist;
        this.blownTurretOffsetY = Math.sin(throwAngle) * throwDist;
        this.blownTurretHeading = Math.random() * Math.PI * 2;
      }
      this.cookOffTimer = 7.0; // intense cook-off jet for 7 seconds
    }
  }
}
