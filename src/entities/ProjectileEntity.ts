// Projectile and Particle Pool Entities for Ballistics, Explosions & Smoke

import { WeaponDef } from '../data/units';

export interface Projectile {
  id: string;
  type: 'bullet' | 'autocannon' | 'cannon' | 'atgm' | 'artillery' | 'sam';
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  targetX: number;
  targetY: number;
  speed: number;
  progress: number; // 0 to 1
  totalDistance: number;
  damage: number;
  armorPenetration: number;
  splashRadius: number;
  attackerFaction: string;
  attackerId: string;
  targetUnitId?: string;
  weaponDef: WeaponDef;
  isExpired: boolean;
  color: string;
  arcHeight?: number; // for artillery parabolas
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  startSize: number;
  color: string;
  alpha: number;
  maxLife: number;
  life: number;
  type: 'fire' | 'smoke' | 'spark' | 'debris' | 'shockwave' | 'blood' | 'dust' | 'scorch';
  rotation: number;
  vRot: number;
}

export class ParticlePool {
  private particles: Particle[] = [];
  private maxCapacity: number = 750;

  constructor(capacity: number = 750) {
    this.maxCapacity = capacity;
    // Pre-allocate fixed array
    for (let i = 0; i < this.maxCapacity; i++) {
      this.particles.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 0,
        startSize: 0,
        color: '#ffffff',
        alpha: 0,
        maxLife: 1,
        life: 0,
        type: 'smoke',
        rotation: 0,
        vRot: 0
      });
    }
  }

  public emit(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    lifetime: number,
    type: 'fire' | 'smoke' | 'spark' | 'debris' | 'shockwave' | 'blood' | 'dust' | 'scorch'
  ): void {
    // Find first dead particle
    for (let i = 0; i < this.maxCapacity; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.startSize = size;
        p.size = size;
        p.color = color;
        p.alpha = 1.0;
        p.maxLife = lifetime;
        p.life = lifetime;
        p.type = type;
        p.rotation = Math.random() * Math.PI * 2;
        p.vRot = (Math.random() - 0.5) * 4;
        return;
      }
    }
  }

  public emitExplosion(x: number, y: number, intensity: 'light' | 'medium' | 'heavy' = 'medium'): void {
    const count = intensity === 'heavy' ? 36 : intensity === 'medium' ? 22 : 12;
    const baseRadius = intensity === 'heavy' ? 45 : intensity === 'medium' ? 30 : 18;

    // Shockwave ring
    this.emit(x, y, 0, 0, baseRadius * 0.4, '#ffffff', 0.28, 'shockwave');

    // Scorch mark on ground
    this.emit(x, y, 0, 0, baseRadius * 1.1, '#1c1917', 25.0, 'scorch');

    // Fire & flash core
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * (intensity === 'heavy' ? 140 : 80);
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const colors = ['#f59e0b', '#ef4444', '#fbbf24', '#f97316', '#78350f'];
      const color = colors[Math.floor(Math.random() * colors.length)];
      this.emit(x, y, vx, vy, 12 + Math.random() * 16, color, 0.45 + Math.random() * 0.35, 'fire');
    }

    // Billowing smoke cloud
    const smokeCount = intensity === 'heavy' ? 24 : 14;
    for (let i = 0; i < smokeCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 10 + Math.random() * 45;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed - 15; // rise up
      const smokeColor = Math.random() > 0.4 ? '#292524' : '#44403c';
      this.emit(x, y, vx, vy, 18 + Math.random() * 24, smokeColor, 1.4 + Math.random() * 1.2, 'smoke');
    }

    // Flying sparks & hot shrapnel
    for (let i = 0; i < count / 2; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * 160;
      this.emit(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 3, '#fde047', 0.5 + Math.random() * 0.4, 'spark');
    }
  }

  public emitRicochet(x: number, y: number, angle: number): void {
    // Sharp spray of deflection sparks
    for (let i = 0; i < 14; i++) {
      const sparkAngle = angle + (Math.random() - 0.5) * 1.2;
      const speed = 120 + Math.random() * 200;
      this.emit(x, y, Math.cos(sparkAngle) * speed, Math.sin(sparkAngle) * speed, 2.5, '#fef08a', 0.25 + Math.random() * 0.2, 'spark');
    }
    // Tiny puff of metal dust
    this.emit(x, y, 0, 0, 8, '#94a3b8', 0.4, 'smoke');
  }

  public emitERABrickDetonation(x: number, y: number): void {
    // ERA reactive explosive tile counter-blast
    this.emit(x, y, 0, 0, 16, '#ffffff', 0.15, 'shockwave');
    for (let i = 0; i < 16; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 110;
      this.emit(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 10, '#f97316', 0.35, 'fire');
    }
    // Heavy black gunpowder smoke
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 40;
      this.emit(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 10, 14, '#1c1917', 0.9, 'smoke');
    }
  }

  public emitCookOffEmber(x: number, y: number): void {
    // Ammunition cooking off: jet of flame and high-speed fiery sparks
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.6; // jet shooting upwards
    const speed = 40 + Math.random() * 90;
    this.emit(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 7 + Math.random() * 8, '#f59e0b', 0.4, 'fire');
    this.emit(x, y, (Math.random() - 0.5) * 20, -30 - Math.random() * 30, 2, '#fef08a', 0.6, 'spark');
    if (Math.random() < 0.3) {
      this.emit(x, y, (Math.random() - 0.5) * 15, -15 - Math.random() * 20, 12, '#27272a', 1.0, 'smoke');
    }
  }

  public emitEngineDamageSmoke(x: number, y: number): void {
    const vx = (Math.random() - 0.5) * 12;
    const vy = -15 - Math.random() * 20;
    this.emit(x, y, vx, vy, 10 + Math.random() * 6, '#18181b', 0.8, 'smoke');
  }

  public emitBlood(x: number, y: number, intensity: 'disabled' | 'moderate' | 'realistic'): void {
    if (intensity === 'disabled') return;
    const count = intensity === 'realistic' ? 12 : 5;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 15 + Math.random() * 40;
      this.emit(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 3.5 + Math.random() * 3, '#991b1b', 4.0, 'blood');
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < this.maxCapacity; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.alpha = 0;
          continue;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;

        // Friction / drag
        p.vx *= 0.95;
        p.vy *= 0.95;

        const lifeRatio = p.life / p.maxLife;

        if (p.type === 'smoke') {
          p.size = p.startSize * (1 + (1 - lifeRatio) * 1.8);
          p.alpha = Math.min(0.65, lifeRatio * 0.9);
          p.vy -= 8 * dt; // slow drift upward
        } else if (p.type === 'fire') {
          p.size = p.startSize * lifeRatio;
          p.alpha = lifeRatio;
        } else if (p.type === 'shockwave') {
          p.size = p.startSize + (1 - lifeRatio) * 70;
          p.alpha = lifeRatio * 0.8;
        } else if (p.type === 'scorch' || p.type === 'blood') {
          p.alpha = Math.min(0.7, lifeRatio);
        } else {
          p.alpha = lifeRatio;
        }
      }
    }
  }

  public getActiveParticles(): Particle[] {
    return this.particles.filter(p => p.life > 0);
  }
}
