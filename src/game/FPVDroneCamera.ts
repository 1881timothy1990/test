// FPV Drone Pilot Viewport & Analog OSD Renderer

import { DroneFlightState } from '../systems/DroneSystem';
import { UnitEntity } from '../entities/UnitEntity';
import { TacticalMapDef } from '../data/maps';
import { ParticlePool } from '../entities/ProjectileEntity';
import { renderUnitTopDown } from './UnitRenderer';

export class FPVDroneCamera {
  private skyCacheKey: string = '';
  private skyGradient: CanvasGradient | null = null;
  private groundCacheKey: string = '';
  private groundGradient: CanvasGradient | null = null;
  private overlayCacheKey: string = '';
  private overlayCacheCanvas: HTMLCanvasElement | null = null;

  private getOverlayCanvas(width: number, height: number): HTMLCanvasElement | null {
    const key = `${width}x${height}`;
    if (this.overlayCacheCanvas && this.overlayCacheKey === key) {
      return this.overlayCacheCanvas;
    }
    if (typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const octx = canvas.getContext('2d');
    if (!octx) return null;

    // 1. Pre-baked 4x4 analog scanline pattern
    const patCanvas = document.createElement('canvas');
    patCanvas.width = 4;
    patCanvas.height = 4;
    const pctx = patCanvas.getContext('2d');
    if (pctx) {
      pctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      pctx.fillRect(0, 0, 4, 2);
      const scanPat = octx.createPattern(patCanvas, 'repeat');
      if (scanPat) {
        octx.fillStyle = scanPat;
        octx.fillRect(0, 0, width, height);
      }
    }

    // 2. Pre-baked lens vignette radial gradient
    const cx = width / 2;
    const cy = height / 2;
    const vig = octx.createRadialGradient(cx, cy, width * 0.25, cx, cy, width * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
    octx.fillStyle = vig;
    octx.fillRect(0, 0, width, height);

    this.overlayCacheCanvas = canvas;
    this.overlayCacheKey = key;
    return canvas;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    drone: DroneFlightState,
    map: TacticalMapDef,
    units: UnitEntity[],
    particles: ParticlePool,
    width: number,
    height: number
  ): void {
    ctx.save();

    // 1. Cached Clear background (Eastern European overcast sky / horizon haze)
    const skyKey = `${map.ambientLighting}_${height}`;
    if (!this.skyGradient || this.skyCacheKey !== skyKey) {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      if (map.ambientLighting === 'dusk') {
        grad.addColorStop(0, '#1e293b');
        grad.addColorStop(0.45, '#475569');
        grad.addColorStop(1, '#7c2d12');
      } else if (map.ambientLighting === 'day') {
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(0.45, '#7dd3fc');
        grad.addColorStop(1, '#cbd5e1');
      } else {
        grad.addColorStop(0, '#334155');
        grad.addColorStop(0.45, '#475569');
        grad.addColorStop(1, '#64748b');
      }
      this.skyGradient = grad;
      this.skyCacheKey = skyKey;
    }
    ctx.fillStyle = this.skyGradient;
    ctx.fillRect(0, 0, width, height);

    // Distant treeline silhouette band at horizon
    const cx = width / 2;
    const cy = height / 2;
    const pitchOffset = (drone.pitch - 20) * 8;
    const horizonY = Math.max(height * 0.16, Math.min(height * 0.78, height * 0.34 - pitchOffset));

    // Ground plane transformation
    ctx.save();
    ctx.translate(cx, horizonY);
    const rollAngle = drone.speed > 50 ? -Math.sin(drone.heading) * 0.09 : 0;
    ctx.rotate(rollAngle);

    // Subtle distant horizon treeline silhouette just above y = 0
    ctx.fillStyle = map.ambientLighting === 'dusk' ? '#1e241e' : '#232d22';
    ctx.fillRect(-width * 1.6, -10, width * 3.2, 12);

    // Cached Ground base gradient
    const gKey = `${height}`;
    if (!this.groundGradient || this.groundCacheKey !== gKey) {
      const gGrad = ctx.createLinearGradient(0, 0, 0, height * 1.5);
      gGrad.addColorStop(0, '#3f3f46');
      gGrad.addColorStop(0.25, '#2b3024');
      gGrad.addColorStop(1, '#18181b');
      this.groundGradient = gGrad;
      this.groundCacheKey = gKey;
    }
    ctx.fillStyle = this.groundGradient;
    ctx.fillRect(-width * 1.6, 0, width * 3.2, height * 2.4);

    // Clip all ground-projected roads, rivers, buildings, and units below the horizon
    ctx.beginPath();
    ctx.rect(-width * 1.6, 0, width * 3.2, height * 2.4);
    ctx.clip();

    // Battlefield projection beneath FPV lens
    const fovScale = Math.max(0.6, 125 / (drone.altitude + 20));
    ctx.scale(fovScale, fovScale);

    const forwardOffset = drone.altitude * Math.tan((drone.pitch * Math.PI) / 180) * 1.8;
    const viewWorldX = drone.x + Math.cos(drone.heading) * forwardOffset;
    const viewWorldY = drone.y + Math.sin(drone.heading) * forwardOffset;

    ctx.rotate(-drone.heading - Math.PI / 2);
    ctx.translate(-viewWorldX, -viewWorldY);

    // Grid reference marks on ground
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    const startGX = Math.max(0, Math.floor((viewWorldX - 900) / 150) * 150);
    const endGX = Math.min(map.width, viewWorldX + 900);
    const startGY = Math.max(0, Math.floor((viewWorldY - 900) / 150) * 150);
    const endGY = Math.min(map.height, viewWorldY + 900);

    for (let x = startGX; x <= endGX; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, startGY);
      ctx.lineTo(x, endGY);
      ctx.stroke();
    }
    for (let y = startGY; y <= endGY; y += 150) {
      ctx.beginPath();
      ctx.moveTo(startGX, y);
      ctx.lineTo(endGX, y);
      ctx.stroke();
    }

    // Rivers & Bridges
    for (const riv of map.rivers) {
      ctx.beginPath();
      ctx.moveTo(riv.points[0].x, riv.points[0].y);
      for (let i = 1; i < riv.points.length; i++) {
        ctx.lineTo(riv.points[i].x, riv.points[i].y);
      }
      ctx.lineWidth = riv.width;
      ctx.strokeStyle = '#1e3a5f';
      ctx.lineCap = 'round';
      ctx.stroke();

      for (const b of riv.bridges) {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);
      }
    }

    // Draw Map Roads
    for (const road of map.roads) {
      if (road.points.length > 1) {
        ctx.beginPath();
        ctx.moveTo(road.points[0].x, road.points[0].y);
        for (let i = 1; i < road.points.length; i++) {
          ctx.lineTo(road.points[i].x, road.points[i].y);
        }
        ctx.lineWidth = road.width;
        ctx.strokeStyle = road.isPaved ? '#52525b' : '#78716c';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    // Draw Map Obstacles (trenches, buildings, craters, forests)
    for (const obs of map.obstacles) {
      ctx.save();
      ctx.translate(obs.x, obs.y);
      if (obs.rotation) ctx.rotate((obs.rotation * Math.PI) / 180);

      if (obs.type === 'building') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(-obs.width / 2 + 6, -obs.height / 2 + 6, obs.width, obs.height);
        ctx.fillStyle = '#3f3f46';
        ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
        ctx.strokeStyle = '#71717a';
        ctx.lineWidth = 2;
        ctx.strokeRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
      } else if (obs.type === 'trench') {
        ctx.fillStyle = '#44403c';
        ctx.fillRect(-obs.width / 2 - 4, -obs.height / 2 - 4, obs.width + 8, obs.height + 8);
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
      } else if (obs.type === 'tree_cluster') {
        ctx.fillStyle = 'rgba(20, 83, 45, 0.72)';
        ctx.beginPath();
        ctx.arc(0, 0, obs.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (obs.type === 'crater') {
        ctx.fillStyle = '#292524';
        ctx.beginPath();
        ctx.ellipse(0, 0, obs.width / 2, obs.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (obs.type === 'wreck') {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
      }
      ctx.restore();
    }

    // Draw Units in Drone View with Tactical Identification & Target Brackets
    for (const u of units) {
      if (u.damageState === 'destroyed' && u.destroyedTimer > 45) continue;

      ctx.save();
      ctx.translate(u.x, u.y);

      const isDestroyed = u.damageState === 'destroyed';
      const l = u.def.silhouette.length;
      const w = u.def.silhouette.width;

      // Ground contact shadow
      ctx.save();
      ctx.rotate(u.heading);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-l / 2 + 4, -w / 2 + 4, l, w);
      ctx.restore();

      renderUnitTopDown(ctx, u);

      // Target bracket on live armor/support
      if (!isDestroyed) {
        ctx.strokeStyle = u.faction === 'AFU' ? 'rgba(59, 130, 246, 0.7)' : 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 1.5;
        const r = Math.max(l, w) * 0.75;
        ctx.strokeRect(-r, -r, r * 2, r * 2);
      }

      ctx.restore();
    }

    // Draw Active Particles in world view
    for (const p of particles.getActiveParticles()) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.type === 'shockwave') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, 3 * p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore(); // end world-under-drone transform

    // 3. Single flat blit of pre-baked analog scanlines + vignette overlay
    const overlayCanvas = this.getOverlayCanvas(width, height);
    if (overlayCanvas) {
      ctx.drawImage(overlayCanvas, 0, 0);
    }

    // 4. Analog Static Noise (EW Jamming / Distance Signal Drop)
    const staticIntensity = (100 - drone.rssiPercent) / 100;
    if (staticIntensity > 0.05 || drone.isSignalLost) {
      const numLines = Math.round(staticIntensity * 45);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      for (let i = 0; i < numLines; i++) {
        const lineY = Math.random() * height;
        const lineH = 1 + Math.random() * 4;
        ctx.fillRect(0, lineY, width, lineH);
      }
      if (staticIntensity > 0.4) {
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('EW INTERFERENCE DETECTED - SIGNAL DEGRADING', cx, height * 0.22);
      }
    }

    if (drone.isSignalLost) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      for (let i = 0; i < 1600; i++) {
        ctx.fillRect(Math.random() * width, Math.random() * height, 2, 2);
      }
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 30px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NO VIDEO CARRIER - FAILSAFE TRIGGERED', cx, cy);
      ctx.restore();
      return;
    }

    // 5. Authentic Betaflight / INAV OSD Telemetry
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#22c55e';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'left';

    ctx.fillText(`MODE: ${drone.isDiving ? 'DIVE STRIKE' : 'HORIZON ACRO'}`, 36, 78);
    ctx.fillText(`ARMED: YES [PG-7VL HEAT]`, 36, 100);
    ctx.fillText(`VTX: R8 5.8GHz 2500mW`, 36, 122);

    ctx.textAlign = 'right';
    const batColor = drone.batteryVoltage < 14.2 ? '#ef4444' : '#22c55e';
    ctx.fillStyle = batColor;
    ctx.fillText(`BAT: ${drone.batteryVoltage}V [4S LIPO]`, width - 36, 78);
    ctx.fillText(`CELL: ${(drone.batteryVoltage / 4).toFixed(2)}V  PWR: ${Math.round((drone.batterySecondsRemaining / drone.maxBatterySeconds) * 100)}%`, width - 36, 100);

    const rssiColor = drone.rssiPercent < 35 ? '#ef4444' : '#22c55e';
    ctx.fillStyle = rssiColor;
    ctx.fillText(`LQ: 100%  RSSI: ${drone.rssiDbm} dBm [${drone.rssiPercent}%]`, width - 36, 122);

    // Center Crosshair & Dynamic Pitch Ladder
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rollAngle * 0.5);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.moveTo(-28, 0); ctx.lineTo(-18, 0);
    ctx.moveTo(18, 0); ctx.lineTo(28, 0);
    ctx.moveTo(0, -28); ctx.lineTo(0, -18);
    ctx.moveTo(0, 18); ctx.lineTo(0, 28);
    ctx.stroke();

    // Artificial horizon pitch brackets
    ctx.beginPath();
    ctx.moveTo(-82, 0); ctx.lineTo(-42, 0);
    ctx.moveTo(42, 0); ctx.lineTo(82, 0);
    ctx.moveTo(-54, -36); ctx.lineTo(-22, -36);
    ctx.moveTo(22, -36); ctx.lineTo(54, -36);
    ctx.moveTo(-54, 36); ctx.lineTo(-22, 36);
    ctx.moveTo(22, 36); ctx.lineTo(54, 36);
    ctx.stroke();

    // Left vertical speed ladder bar
    const spdNorm = Math.min(1, drone.speed / 260);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
    ctx.strokeRect(-118, -48, 6, 96);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-118, 48 - spdNorm * 96, 6, spdNorm * 96);

    if (drone.isDiving) {
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(-52, -52, 104, 104);
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TERMINAL DIVE LOCKED', 0, -66);
    }

    ctx.restore();

    // Bottom Telemetry
    ctx.textAlign = 'left';
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`ALT: ${Math.round(drone.altitude)}m AGL`, 36, height - 62);
    ctx.fillText(`SPD: ${Math.round(drone.speed * 0.72)} km/h`, 36, height - 40);

    const hdgDeg = Math.round((((drone.heading * 180) / Math.PI) % 360 + 360) % 360);
    ctx.textAlign = 'right';
    ctx.fillText(`HDG: ${hdgDeg}°`, width - 36, height - 62);
    ctx.fillText(`GRID: ${Math.round(drone.x)}E / ${Math.round(drone.y)}N`, width - 36, height - 40);

    ctx.restore();
  }
}
