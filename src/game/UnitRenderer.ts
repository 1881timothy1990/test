// Authentic Top-Down Real-Life Military Unit, Infantry, Aircraft & Drone Renderer

import { FactionId } from '../data/units';
import { UnitEntity } from '../entities/UnitEntity';

function getHullPalette(defId: string, isDestroyed: boolean): {
  base: string;
  trim: string;
  accent: string;
  camo2: string;
} {
  if (isDestroyed) {
    return { base: '#18181b', trim: '#27272a', accent: '#09090b', camo2: '#1f1f23' };
  }
  switch (defId) {
    case 'afu_t64bv':
      return { base: '#3d4a2d', trim: '#29331e', accent: '#6b6f50', camo2: '#878364' }; // MM-14 digital
    case 'afu_m2_bradley':
    case 'afu_gepard':
    case 'afu_paladin':
      return { base: '#37482f', trim: '#253120', accent: '#533c29', camo2: '#1e211c' }; // NATO CARC 3-tone
    case 'raf_t80bvm':
    case 'raf_msta':
      return { base: '#6b6047', trim: '#4b4331', accent: '#344127', camo2: '#8b8061' }; // Steppe tricolor
    case 'raf_bmp2':
    case 'raf_tunguska':
    default:
      return { base: '#3b452a', trim: '#28301c', accent: '#4d5836', camo2: '#2d3520' }; // 4BO olive
  }
}

function drawFactionInsignia(
  ctx: CanvasRenderingContext2D,
  faction: FactionId,
  x: number,
  y: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  if (faction === 'AFU') {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -3.2);
    ctx.lineTo(0, 3.2);
    ctx.moveTo(-3.2, 0);
    ctx.lineTo(3.2, 0);
    ctx.stroke();
  } else {
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Z', 0, 0.5);
  }
  ctx.restore();
}

export function renderUnitTopDown(
  ctx: CanvasRenderingContext2D,
  u: UnitEntity,
  options: { simplified?: boolean } = {}
): void {
  const isDestroyed = u.damageState === 'destroyed';
  const l = u.def.silhouette.length;
  const w = u.def.silhouette.width;

  // ===================== INFANTRY & ATGM SQUADS =====================
  if (u.def.category === 'infantry') {
    ctx.save();
    ctx.rotate(u.heading);
    const isAT = u.defId.includes('_at_');
    const count = isDestroyed ? 1 : u.def.silhouette.squadCount || (isAT ? 2 : 4);

    // Subtle squad ground cohesion shadow halo
    if (!isDestroyed && !options.simplified) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, isAT ? 12 : 15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sandbagged foxhole parapet when entrenched
    if (u.isEntrenched && !isDestroyed) {
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.arc(0, 0, isAT ? 13 : 16, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#78716c';
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#292524';
      ctx.stroke();
    }

    const uniform = isDestroyed ? '#3f3f46' : u.faction === 'AFU' ? '#4b5a36' : '#534733';
    const helmet = isDestroyed ? '#27272a' : u.faction === 'AFU' ? '#3d4a2b' : '#423928';
    const vest = isDestroyed ? '#27272a' : '#262922';

    const slots: [number, number][] = isAT
      ? [
          [2, -6],
          [-4, 6],
        ]
      : [
          [7, -6],
          [3, 7],
          [-6, -7],
          [-8, 6],
        ];

    for (let s = 0; s < count; s++) {
      const [ox, oy] = slots[s % slots.length];
      ctx.save();
      ctx.translate(ox, oy);

      // Soldier drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(1.5, 1.5, 4.6, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shoulders + Plate Carrier
      ctx.fillStyle = uniform;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = vest;
      ctx.fillRect(-2.4, -2.5, 4.4, 5);

      // Helmet + NVG mount highlight
      ctx.fillStyle = helmet;
      ctx.beginPath();
      ctx.arc(0.4, 0, 2.7, 0, Math.PI * 2);
      ctx.fill();
      if (!isDestroyed) {
        ctx.fillStyle = u.faction === 'AFU' ? '#60a5fa' : '#f87171';
        ctx.fillRect(-1.8, -1.2, 1.5, 2.4); // IFF armband/patch
      }

      // Weapon: Gunner on AT team gets Stugna-P / Kornet tripod launcher!
      if (!isDestroyed) {
        if (isAT && s === 0) {
          // Tripod legs
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(4, 0);
          ctx.lineTo(1, -5);
          ctx.moveTo(4, 0);
          ctx.lineTo(1, 5);
          ctx.moveTo(4, 0);
          ctx.lineTo(8, 0);
          ctx.stroke();

          // ATGM launch tube
          ctx.fillStyle = u.faction === 'AFU' ? '#365314' : '#4d5d38';
          ctx.fillRect(-2, -1.6, 13, 3.2);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(10, -2, 2, 4);
        } else {
          // M4 / AK-74 rifle barrel
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(2, -0.8, 7.5, 1.6);
        }

        if (u.muzzleFlashTimer > 0) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(10.5, 0, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // ===================== TRACKED & ARMORED VEHICLES =====================
  const pal = getHullPalette(u.defId, isDestroyed);
  const wheelCount = u.def.silhouette.roadWheels || 6;

  ctx.save();
  ctx.rotate(u.heading);

  // 1. Tracks, sprockets & mudguards
  if (u.def.silhouette.hasTreads) {
    const trackW = 4.6;
    const leftY = -w / 2 - 2.6;
    const rightY = w / 2 - 2;

    ctx.fillStyle = '#141416';
    ctx.fillRect(-l / 2 + 1, leftY, l - 2, trackW);
    ctx.fillRect(-l / 2 + 1, rightY, l - 2, trackW);

    if (!options.simplified) {
      // Animated track cleats
      ctx.fillStyle = '#27272a';
      const cleatOffset = u.treadAnim % 6;
      for (let tx = -l / 2 + 2 + cleatOffset; tx < l / 2 - 2; tx += 6) {
        ctx.fillRect(tx, leftY, 1.8, trackW);
        ctx.fillRect(tx, rightY, 1.8, trackW);
      }

      // Roadwheel edges
      const spacing = (l - 8) / Math.max(1, wheelCount - 1);
      ctx.fillStyle = '#09090b';
      for (let i = 0; i < wheelCount; i++) {
        const wx = -l / 2 + 4 + i * spacing;
        ctx.fillRect(wx - 1.5, leftY + 1, 3, 2);
        ctx.fillRect(wx - 1.5, rightY + 1.5, 3, 2);
      }
    }

    // Track damage blown-off link
    if (!u.subsystems.tracks) {
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-l / 2, leftY + 2);
      ctx.lineTo(-l / 2 - 8, leftY + 7);
      ctx.stroke();
    }
  }

  // 2. Authentic Beveled Hull Contour (differs by real-world vehicle family)
  const isBMP = u.defId === 'raf_bmp2';
  const isBradley = u.defId === 'afu_m2_bradley';
  const isSPG = u.defId === 'afu_paladin' || u.defId === 'raf_msta';
  const isMBT = u.defId === 'afu_t64bv' || u.defId === 'raf_t80bvm';
  const isSPAAG = u.defId === 'afu_gepard' || u.defId === 'raf_tunguska';

  ctx.fillStyle = pal.base;
  ctx.beginPath();
  if (isBMP) {
    // Sharp amphibious wedge prow
    ctx.moveTo(-l / 2, -w / 2 + 2);
    ctx.lineTo(l / 2 - 8, -w / 2);
    ctx.lineTo(l / 2 + 4, -w / 5);
    ctx.lineTo(l / 2 + 4, w / 5);
    ctx.lineTo(l / 2 - 8, w / 2);
    ctx.lineTo(-l / 2, w / 2 - 2);
  } else {
    // Chamfered armored hull corners
    ctx.moveTo(-l / 2 + 2, -w / 2);
    ctx.lineTo(l / 2 - 4, -w / 2);
    ctx.lineTo(l / 2 + 2, -w / 2 + 4);
    ctx.lineTo(l / 2 + 2, w / 2 - 4);
    ctx.lineTo(l / 2 - 4, w / 2);
    ctx.lineTo(-l / 2 + 2, w / 2);
    ctx.lineTo(-l / 2, w / 2 - 3);
    ctx.lineTo(-l / 2, -w / 2 + 3);
  }
  ctx.closePath();
  ctx.fill();

  // Side armored skirts for MBTs / Bradley / Gepard
  if (isMBT || isBradley || u.defId === 'afu_gepard') {
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-l / 2 + 2, -w / 2 - 1.5, l - 5, 2.5);
    ctx.fillRect(-l / 2 + 2, w / 2 - 1, l - 5, 2.5);
  }

  // Camo Splinter / Pixel Overlays
  if (!isDestroyed && !options.simplified) {
    if (u.defId === 'afu_t64bv') {
      ctx.fillStyle = pal.camo2;
      for (let px = -l / 2 + 6; px < l / 2 - 8; px += 7) {
        ctx.fillRect(px, -w / 2 + 3, 4, 3);
        ctx.fillRect(px + 2, w / 2 - 6, 3, 3);
      }
    } else if (isBradley || isSPG || isSPAAG) {
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(-l / 4, -w / 2 + 1);
      ctx.lineTo(-l / 12, -w / 2 + 1);
      ctx.lineTo(l / 10, w / 2 - 1);
      ctx.lineTo(-l / 10, w / 2 - 1);
      ctx.closePath();
      ctx.fill();
    } else if (u.defId === 'raf_t80bvm') {
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(-l / 3, -w / 2 + 1);
      ctx.lineTo(-l / 8, -w / 2 + 1);
      ctx.lineTo(l / 8, w / 2 - 1);
      ctx.lineTo(-l / 12, w / 2 - 1);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Hull Outline + Top-Left Beveled Armor Sheen
  ctx.strokeStyle = isDestroyed ? '#27272a' : '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (!isDestroyed && !options.simplified) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-l / 2 + 4, -w / 2 + 1.5);
    ctx.lineTo(l / 2 - 5, -w / 2 + 1.5);
    ctx.stroke();
  }

  // Rear Engine Radiator / Gas Turbine Deck Details
  if (!options.simplified) {
    ctx.fillStyle = '#18181b';
    if (u.defId === 'raf_t80bvm') {
      // Twin turbine intake louvers + rear exhaust grill
      ctx.fillRect(-l / 2 + 2, -w * 0.34, l * 0.25, w * 0.68);
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 0.8;
      for (let gx = -l / 2 + 4; gx < -l / 2 + l * 0.25; gx += 3) {
        ctx.beginPath();
        ctx.moveTo(gx, -w * 0.3);
        ctx.lineTo(gx, w * 0.3);
        ctx.stroke();
      }
    } else {
      ctx.fillRect(-l / 2 + 3, -w * 0.3, l * 0.22, w * 0.6);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-l / 2 + 4, -w * 0.24, l * 0.08, w * 0.48);
    }

    // Dual cylindrical external fuel drums on Soviet/UA MBTs
    if (isMBT) {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-l / 2 - 3.5, -w / 2 + 3, 3.5, 6.5);
      ctx.fillRect(-l / 2 - 3.5, w / 2 - 9.5, 3.5, 6.5);
      // Glacis V-wave splash shield
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(l / 2 - 11, -w / 2 + 3);
      ctx.lineTo(l / 2 - 7, 0);
      ctx.lineTo(l / 2 - 11, w / 2 - 3);
      ctx.stroke();
    }

    // Bradley rear troop ramp seam / BMP twin rear doors
    if (isBradley) {
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-l / 2 + 1, -w * 0.32, 6, w * 0.64);
    } else if (isBMP) {
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-l / 2, 0);
      ctx.lineTo(-l / 2 + 7, 0);
      ctx.stroke();
      // Trim vane on nose
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(l / 2 - 1, -w * 0.34, 2.5, w * 0.68);
    } else if (isSPG) {
      // Front hull barrel travel-lock A-frame
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(l / 2 - 7, -5);
      ctx.lineTo(l / 2 - 2, 0);
      ctx.lineTo(l / 2 - 7, 5);
      ctx.stroke();
    }
  }

  // Faction Identification Mark
  if (!isDestroyed) {
    drawFactionInsignia(ctx, u.faction, isSPG ? l / 2 - 8 : l / 2 - 7, 0);
  }

  // ERA Bricks on Glacis with specular metallic edge
  if (u.def.hasERA && !options.simplified) {
    const maxBricks = u.def.eraTilesMax ?? 10;
    const rows = 4;
    const cols = Math.ceil(maxBricks / rows);
    const startX = l / 2 - 15;
    for (let r = 0; r < rows; r++) {
      const brickY = -w / 3 + r * ((2 * w) / (3 * rows));
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const brickX = startX + c * 3.8;
        const aliveBrick = idx < u.eraTilesRemaining;
        ctx.fillStyle = aliveBrick ? (isDestroyed ? '#27272a' : '#4d5c38') : '#09090b';
        ctx.fillRect(brickX, brickY, 2.8, 2.6);
        if (aliveBrick && !isDestroyed) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
          ctx.fillRect(brickX, brickY, 2.8, 0.7);
        }
      }
    }
  }

  // 3. Turret Assembly
  if (u.isTurretBlown) {
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#44403c';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (u.def.silhouette.turretLength) {
    ctx.save();
    // SPGs set turret noticeably rearward!
    const turretOffsetX = isSPG ? -l * 0.14 : isBMP || isBradley ? -2 : 2;
    ctx.translate(turretOffsetX, 0);
    ctx.rotate(u.turretHeading - u.heading);

    const tw = u.def.silhouette.turretWidth!;
    const tl = u.def.silhouette.turretLength;

    if (isMBT) {
      // Cast turret dome with directional rim highlight & angled ERA cheek armor
      ctx.fillStyle = pal.base;
      ctx.beginPath();
      ctx.ellipse(-1, 0, tw * 0.56, tw * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (!isDestroyed && !options.simplified) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
        ctx.beginPath();
        ctx.ellipse(-2.2, -tw * 0.16, tw * 0.34, tw * 0.22, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (u.defId === 'raf_t80bvm') {
        // Relikt V-wedge cheeks
        ctx.fillStyle = pal.trim;
        ctx.beginPath();
        ctx.moveTo(tw * 0.28, -tw * 0.45);
        ctx.lineTo(tw * 0.64, -tw * 0.14);
        ctx.lineTo(tw * 0.34, -tw * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(tw * 0.28, tw * 0.45);
        ctx.lineTo(tw * 0.64, tw * 0.14);
        ctx.lineTo(tw * 0.34, tw * 0.08);
        ctx.closePath();
        ctx.fill();
      } else {
        // T-64BV Kontakt-1 turret bricks + rear stowage bin
        ctx.fillStyle = pal.trim;
        ctx.fillRect(-tw * 0.68, -tw * 0.32, 4, tw * 0.64);
      }

      // Cupola + Sosna-U optic
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(-2, tw * 0.24, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(tw * 0.24, -tw * 0.26, 2.4, 2.2);
    } else if (isSPG) {
      // Massive boxy elongated SPG turret
      ctx.fillStyle = pal.base;
      ctx.beginPath();
      ctx.moveTo(-tw * 0.85, -tw * 0.48);
      ctx.lineTo(tw * 0.48, -tw * 0.44);
      ctx.lineTo(tw * 0.62, -tw * 0.25);
      ctx.lineTo(tw * 0.62, tw * 0.25);
      ctx.lineTo(tw * 0.48, tw * 0.44);
      ctx.lineTo(-tw * 0.85, tw * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Rear ammo hatch + cupola
      ctx.fillStyle = pal.trim;
      ctx.fillRect(-tw * 0.8, -tw * 0.36, 4, tw * 0.72);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, tw * 0.25, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (isSPAAG) {
      // Wide octagonal SPAAG turret
      ctx.fillStyle = pal.base;
      ctx.beginPath();
      ctx.moveTo(-tw * 0.58, -tw * 0.45);
      ctx.lineTo(tw * 0.38, -tw * 0.48);
      ctx.lineTo(tw * 0.54, -tw * 0.24);
      ctx.lineTo(tw * 0.54, tw * 0.24);
      ctx.lineTo(tw * 0.38, tw * 0.48);
      ctx.lineTo(-tw * 0.58, tw * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Front tracking radar dome
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(tw * 0.45, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Tunguska 8 SAM launch canisters (4 left, 4 right)
      if (u.defId === 'raf_tunguska') {
        ctx.fillStyle = '#365314';
        ctx.fillRect(-tw * 0.25, -tw * 0.64, tw * 0.65, 3);
        ctx.fillRect(-tw * 0.25, tw * 0.64 - 3, tw * 0.65, 3);
      }

      // Rotating curved surveillance radar bar
      ctx.save();
      ctx.translate(-tw * 0.44, 0);
      ctx.rotate(u.radarAngle);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 7, -Math.PI * 0.38, Math.PI * 0.38);
      ctx.stroke();
      ctx.restore();
    } else {
      // Bradley / BMP-2M IFV turret
      ctx.fillStyle = pal.base;
      ctx.beginPath();
      ctx.ellipse(0, 0, tw * 0.5, tw * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (isBradley) {
        // Left-side twin TOW launcher box
        ctx.fillStyle = '#475569';
        ctx.fillRect(-tw * 0.35, -tw * 0.68, tw * 0.72, 4.2);
      } else if (isBMP) {
        // Berezhok quad Kornet launchers on BOTH sides
        ctx.fillStyle = '#475569';
        ctx.fillRect(-tw * 0.3, -tw * 0.68, tw * 0.66, 3.2);
        ctx.fillRect(-tw * 0.3, tw * 0.68 - 3.2, tw * 0.66, 3.2);
      }
    }

    // 4. Gun Barrels, Bore Evacuator, Muzzle Brake & Muzzle Flash
    const barrelL = tl - u.recoilOffset;
    if (isSPAAG) {
      ctx.fillStyle = '#0f172a';
      const gunOffsetY = u.defId === 'raf_tunguska' ? tw * 0.5 : tw * 0.46;
      ctx.fillRect(tw * 0.2, -gunOffsetY, barrelL, 2.2);
      ctx.fillRect(tw * 0.2, gunOffsetY - 2.2, barrelL, 2.2);
      if (u.muzzleFlashTimer > 0) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(tw * 0.2 + barrelL + 3, -gunOffsetY + 1, 5.5, 0, Math.PI * 2);
        ctx.arc(tw * 0.2 + barrelL + 3, gunOffsetY - 1, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const gunStart = isSPG ? tw * 0.56 : tw * 0.42;
      const gunThick = isSPG ? 3.8 : isMBT ? 3.2 : 2.1;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(gunStart, -gunThick / 2, barrelL, gunThick);
      if (!isDestroyed) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(gunStart, -gunThick / 2, barrelL, 0.8);
      }

      if (isMBT || isSPG) {
        // Thermal shroud jacket band + bore evacuator collar
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(gunStart + barrelL * 0.44, -gunThick * 0.85, 5.5, gunThick * 1.7);
        ctx.fillStyle = '#334155';
        ctx.fillRect(gunStart + barrelL * 0.22, -gunThick * 0.65, 2.2, gunThick * 1.3);
      }

      if (u.def.silhouette.barrelMuzzleBrake || isBMP) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(gunStart + barrelL - 2.5, -gunThick * 1.1, 4.5, gunThick * 2.2);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(gunStart + barrelL - 1.2, -gunThick * 0.9, 1.8, 1);
        ctx.fillRect(gunStart + barrelL - 1.2, gunThick * 0.45, 1.8, 1);
      }

      if (u.muzzleFlashTimer > 0) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(gunStart + barrelL + 4, 0, isSPG || isMBT ? 8.5 : 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  ctx.restore();

  // Blown Turret Wreck
  if (u.isTurretBlown && u.def.silhouette.turretLength) {
    ctx.save();
    ctx.translate(u.blownTurretOffsetX, u.blownTurretOffsetY);
    ctx.rotate(u.blownTurretHeading);
    const tw = u.def.silhouette.turretWidth!;
    const tl = u.def.silhouette.turretLength;
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.ellipse(0, 0, tw * 0.5, tw * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#09090b';
    ctx.fillRect(tw * 0.35, -1.8, tl * 0.78, 3.2);
    ctx.restore();
  }
}

export function renderJetTopDown(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  faction: FactionId
): void {
  // Ground offset shadow
  ctx.save();
  ctx.translate(x + 28, y + 40);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(4, -5);
  ctx.lineTo(-8, -26);
  ctx.lineTo(-16, -26);
  ctx.lineTo(-12, -5);
  ctx.lineTo(-24, -10);
  ctx.lineTo(-27, 0);
  ctx.lineTo(-24, 10);
  ctx.lineTo(-12, 5);
  ctx.lineTo(-16, 26);
  ctx.lineTo(-8, 26);
  ctx.lineTo(4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Su-25 Frogfoot Aircraft Body
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Straight-tapered high wings + wingtip ECM pods
  ctx.fillStyle = faction === 'AFU' ? '#475569' : '#3f4a3c';
  ctx.beginPath();
  ctx.moveTo(6, -3);
  ctx.lineTo(-6, -27);
  ctx.lineTo(-15, -27);
  ctx.lineTo(-11, -3);
  ctx.lineTo(-11, 3);
  ctx.lineTo(-15, 27);
  ctx.lineTo(-6, 27);
  ctx.lineTo(6, 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Underwing UB-32 Rocket Pods
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-10, -21, 9, 2.5);
  ctx.fillRect(-10, -14, 9, 2.5);
  ctx.fillRect(-10, 11.5, 9, 2.5);
  ctx.fillRect(-10, 18.5, 9, 2.5);

  // Twin side turbojet nacelles + pointed nose
  ctx.fillStyle = faction === 'AFU' ? '#64748b' : '#4b5545';
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.lineTo(14, -3.8);
  ctx.lineTo(-22, -4.5);
  ctx.lineTo(-26, -1.5);
  ctx.lineTo(-26, 1.5);
  ctx.lineTo(-22, 4.5);
  ctx.lineTo(14, 3.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tailplane
  ctx.fillStyle = faction === 'AFU' ? '#475569' : '#3f4a3c';
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-24, -10);
  ctx.lineTo(-27, -10);
  ctx.lineTo(-25, 0);
  ctx.lineTo(-27, 10);
  ctx.lineTo(-24, 10);
  ctx.closePath();
  ctx.fill();

  // Glass cockpit canopy + faction stripe
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.ellipse(13, 0, 5.5, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = faction === 'AFU' ? '#3b82f6' : '#ef4444';
  ctx.fillRect(-13, -23, 3, 4);
  ctx.fillRect(-13, 19, 3, 4);

  ctx.restore();
}

export function renderUAVTopDown(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  faction: FactionId
): void {
  // Leleka-100 / Orlan-10 Reconnaissance UAV
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = faction === 'AFU' ? '#22d3ee' : '#f87171';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(2, -2);
  ctx.lineTo(-2, -16);
  ctx.lineTo(-5, -16);
  ctx.lineTo(-4, -2);
  ctx.lineTo(-11, -5);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-11, 5);
  ctx.lineTo(-4, 2);
  ctx.lineTo(-5, 16);
  ctx.lineTo(-2, 16);
  ctx.lineTo(2, 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}
