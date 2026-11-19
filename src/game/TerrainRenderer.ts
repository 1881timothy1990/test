// Authentic Aerial Satellite / Recon Terrain Renderer (Baked once per map into Offscreen Cache)

import { FactionId } from '../data/units';
import { TacticalMapDef } from '../data/maps';

function drawSeededPatchwork(
  ctx: CanvasRenderingContext2D,
  map: TacticalMapDef
): void {
  const isDay = map.ambientLighting === 'day';
  const isDusk = map.ambientLighting === 'dusk';

  const baseColor = isDay ? '#2e3623' : isDusk ? '#1f261c' : '#252920';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, map.width, map.height);

  // Subtle Eastern European agricultural field parcels & elevation contour bands
  const cellW = 300;
  const cellH = 225;
  const fieldColors = isDay
    ? ['#343d27', '#2b3320', '#3d4228', '#272c1e']
    : isDusk
    ? ['#222a1e', '#1c2219', '#272d20', '#1a2017']
    : ['#292d23', '#22261e', '#2e3126', '#20221c'];

  for (let gx = 0; gx < map.width; gx += cellW) {
    for (let gy = 0; gy < map.height; gy += cellH) {
      const hash = ((gx / cellW) * 19 + (gy / cellH) * 31) % fieldColors.length;
      ctx.fillStyle = fieldColors[hash];
      ctx.fillRect(gx + 3, gy + 3, cellW - 6, cellH - 6);

      // Subtle grass/hedgerow field borders
      ctx.strokeStyle = isDay ? 'rgba(65, 82, 42, 0.35)' : 'rgba(28, 36, 24, 0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx + 3, gy + 3, cellW - 6, cellH - 6);

      // Plowed tractor furrow lines across steppe plots
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.13)';
      ctx.lineWidth = 1;
      const horizontal = ((gx + gy) / 75) % 2 === 0;
      if (horizontal) {
        for (let py = gy + 14; py < gy + cellH - 8; py += 12) {
          ctx.beginPath();
          ctx.moveTo(gx + 6, py);
          ctx.lineTo(gx + cellW - 6, py);
          ctx.stroke();
        }
      } else {
        for (let px = gx + 14; px < gx + cellW - 8; px += 12) {
          ctx.beginPath();
          ctx.moveTo(px, gy + 6);
          ctx.lineTo(px, gy + cellH - 6);
          ctx.stroke();
        }
      }
    }
  }

  // Subtle topographic hill-shading contours
  ctx.strokeStyle = isDay ? 'rgba(255, 255, 255, 0.035)' : 'rgba(148, 163, 184, 0.03)';
  ctx.lineWidth = 1.5;
  for (let c = 0; c < 5; c++) {
    const cx = (map.width * (0.18 + c * 0.17)) % map.width;
    const cy = (map.height * (0.25 + ((c * 37) % 50) / 100));
    const rx = 180 + (c % 3) * 90;
    const ry = 110 + (c % 2) * 70;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, c * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx - 8, cy - 6, rx * 0.65, ry * 0.65, c * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ambient shell-crater pockmarks & scorched earth in active sectors
  const craterCount = map.id === 'industrial_belt' ? 42 : map.id === 'woodland_border' ? 24 : 16;
  for (let i = 0; i < craterCount; i++) {
    const cx = 320 + ((i * 397 + 123) % (map.width - 640));
    const cy = 140 + ((i * 613 + 77) % (map.height - 280));
    const r = 6 + (i % 7);

    ctx.fillStyle = 'rgba(68, 56, 44, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(20, 17, 15, 0.78)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sunlit crater rim highlight (top-left light source)
    ctx.strokeStyle = 'rgba(168, 162, 158, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, Math.PI * 0.9, Math.PI * 1.65);
    ctx.stroke();
  }

  // Industrial concrete yard apron & helipad stencil for industrial_belt
  if (map.id === 'industrial_belt') {
    ctx.fillStyle = 'rgba(54, 56, 60, 0.6)';
    ctx.fillRect(820, 620, 740, 560);
    ctx.strokeStyle = 'rgba(113, 113, 122, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(820, 620, 740, 560);

    // Concrete slab expansion joints
    ctx.strokeStyle = 'rgba(24, 24, 27, 0.35)';
    ctx.lineWidth = 1;
    for (let sx = 880; sx < 1540; sx += 60) {
      ctx.beginPath();
      ctx.moveTo(sx, 620);
      ctx.lineTo(sx, 1180);
      ctx.stroke();
    }

    // Rail logistics concrete yard
    ctx.fillStyle = 'rgba(48, 50, 54, 0.55)';
    ctx.fillRect(800, 380, 800, 120);

    // Stenciled Logistics Helipad on yard apron
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(1180, 720, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
    ctx.textAlign = 'center';
    ctx.fillText('H', 1180, 727);
  }
}

export function renderStaticTerrain(
  ctx: CanvasRenderingContext2D,
  map: TacticalMapDef
): void {
  // 1. Biome Ground Patchwork & Ambient Shelling Texture
  drawSeededPatchwork(ctx, map);

  // 2. Deployment Staging Zones
  for (const fac of ['AFU', 'RAF'] as FactionId[]) {
    const z = map.deploymentZones[fac];
    ctx.strokeStyle = fac === 'AFU' ? 'rgba(59, 130, 246, 0.45)' : 'rgba(220, 38, 38, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(z.x, z.y, z.width, z.height);
    ctx.setLineDash([]);
    ctx.fillStyle = fac === 'AFU' ? 'rgba(59, 130, 246, 0.06)' : 'rgba(220, 38, 38, 0.06)';
    ctx.fillRect(z.x, z.y, z.width, z.height);

    // Concrete FOB helipad / staging pad markings
    ctx.fillStyle = fac === 'AFU' ? 'rgba(96, 165, 250, 0.65)' : 'rgba(248, 113, 113, 0.65)';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${fac} FOB STAGING`, z.x + 8, z.y + 16);
  }

  // 3. Faint Military MGRS Coordinate Grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
  ctx.lineWidth = 1;
  for (let x = 0; x < map.width; x += 150) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, map.height);
    ctx.stroke();
  }
  for (let y = 0; y < map.height; y += 150) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(map.width, y);
    ctx.stroke();
  }

  // 4. Paved Highways & Rutted Supply Tracks
  for (const r of map.roads) {
    if (r.points.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(r.points[0].x, r.points[0].y);
    for (let i = 1; i < r.points.length; i++) {
      ctx.lineTo(r.points[i].x, r.points[i].y);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer muddy shoulder / verge
    ctx.lineWidth = r.width + 16;
    ctx.strokeStyle = 'rgba(32, 27, 21, 0.45)';
    ctx.stroke();

    // Embankment & Gravel Shoulder
    ctx.lineWidth = r.width + 8;
    ctx.strokeStyle = r.isPaved ? '#383a36' : '#3a342a';
    ctx.stroke();

    // Roadway Surface
    ctx.lineWidth = r.width;
    ctx.strokeStyle = r.isPaved ? '#4b4e54' : '#65594a';
    ctx.stroke();

    if (r.isPaved) {
      // Asphalt subtle crown highlight & broken yellow center line
      ctx.lineWidth = r.width * 0.45;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.stroke();

      ctx.lineWidth = 1.8;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
      ctx.setLineDash([14, 14]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Twin muddy wheel ruts on dirt tracks
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(38, 30, 22, 0.5)';
      ctx.stroke();
    }
  }

  // 5. Rivers, Sandbanks & Bridges (Concrete Highway Bridge vs Combat PMP Pontoon)
  for (const riv of map.rivers) {
    ctx.beginPath();
    ctx.moveTo(riv.points[0].x, riv.points[0].y);
    for (let i = 1; i < riv.points.length; i++) {
      ctx.lineTo(riv.points[i].x, riv.points[i].y);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Reeds / Sandy Shoreline
    ctx.lineWidth = riv.width + 26;
    ctx.strokeStyle = '#5c5340';
    ctx.stroke();

    // Shallow Water Edge
    ctx.lineWidth = riv.width + 8;
    ctx.strokeStyle = '#24476e';
    ctx.stroke();

    // Main Water Body
    ctx.lineWidth = riv.width;
    ctx.strokeStyle = '#1b385a';
    ctx.stroke();

    // Deep Channel Core
    ctx.lineWidth = riv.width * 0.52;
    ctx.strokeStyle = '#132744';
    ctx.stroke();

    // Flowing Current Ripples
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.16)';
    ctx.setLineDash([24, 38]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bridges
    riv.bridges.forEach((b, bIdx) => {
      const isPontoon = bIdx > 0 || b.height <= 60;
      ctx.save();
      ctx.translate(b.x, b.y);

      if (isPontoon) {
        // Authentic Segmented PMP Military Pontoon Crossing
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fillRect(-b.width / 2 + 4, -b.height / 2 + 6, b.width, b.height);

        const segCount = 7;
        const segW = b.width / segCount;
        for (let s = 0; s < segCount; s++) {
          const sx = -b.width / 2 + s * segW;
          ctx.fillStyle = s % 2 === 0 ? '#3f4a33' : '#4a553c';
          ctx.fillRect(sx + 1, -b.height / 2, segW - 2, b.height);
          ctx.strokeStyle = '#1c1917';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(sx + 1, -b.height / 2, segW - 2, b.height);
          // Wheel track planks & top specular lip
          ctx.fillStyle = '#292524';
          ctx.fillRect(sx + 2, -b.height / 4, segW - 4, 4);
          ctx.fillRect(sx + 2, b.height / 4 - 4, segW - 4, 4);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(sx + 2, -b.height / 2 + 1, segW - 4, 2);
        }
      } else {
        // Heavy Concrete M-14 Highway Bridge with Abutments, Piers & Safety Guardrails
        ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
        ctx.fillRect(-b.width / 2 + 6, -b.height / 2 + 8, b.width, b.height);

        // Reinforced concrete riverbank abutments
        ctx.fillStyle = '#52525b';
        ctx.fillRect(-b.width / 2 - 10, -b.height / 2 - 4, 14, b.height + 8);
        ctx.fillRect(b.width / 2 - 4, -b.height / 2 - 4, 14, b.height + 8);

        // Concrete bridge piers in water
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-b.width / 3, -b.height / 2 - 6, 14, b.height + 12);
        ctx.fillRect(b.width / 3 - 14, -b.height / 2 - 6, 14, b.height + 12);

        // Asphalt deck
        ctx.fillStyle = '#475569';
        ctx.fillRect(-b.width / 2, -b.height / 2, b.width, b.height);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(-b.width / 2, -b.height / 2, b.width, b.height);

        // Center road divider + expansion joints
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(-b.width / 2 + 4, 0);
        ctx.lineTo(b.width / 2 - 4, 0);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        for (let px = -b.width / 2 + 20; px < b.width / 2; px += 20) {
          ctx.beginPath();
          ctx.moveTo(px, -b.height / 2);
          ctx.lineTo(px, b.height / 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    });
  }

  // 6. Tactical Terrain Obstacles & Structures
  for (const obs of map.obstacles) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    if (obs.rotation) ctx.rotate((obs.rotation * Math.PI) / 180);

    if (obs.type === 'building') {
      // Concrete foundation apron & drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.fillRect(-obs.width / 2 + 6, -obs.height / 2 + 7, obs.width, obs.height);

      const isSiloComplex = obs.id.includes('factory_1') || obs.id.includes('silo');
      const isFarm = obs.id.includes('vlg_') || obs.id.includes('sawmill');

      ctx.fillStyle = isFarm ? '#452e27' : '#313238';
      ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
      // Sunlit roof bevel highlight (top-left)
      ctx.strokeStyle = '#62626d';
      ctx.lineWidth = 2;
      ctx.strokeRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);

      if (isSiloComplex) {
        // Cylindrical Coke Plant Storage Silos & Piping
        const siloR = Math.min(obs.height, obs.width) * 0.24;
        for (const sx of [-obs.width * 0.28, 0, obs.width * 0.28]) {
          ctx.fillStyle = '#3f3f46';
          ctx.beginPath();
          ctx.arc(sx, 0, siloR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#71717a';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = '#18181b';
          ctx.beginPath();
          ctx.arc(sx, 0, siloR * 0.45, 0, Math.PI * 2);
          ctx.fill();

          // Top-left rim sheen
          ctx.strokeStyle = 'rgba(228, 228, 231, 0.22)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(sx, 0, siloR - 2, Math.PI * 0.85, Math.PI * 1.65);
          ctx.stroke();
        }
      } else if (isFarm) {
        // Pitched Roof Ridge & Timber Tiles
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-obs.width / 2 + 4, 0);
        ctx.lineTo(obs.width / 2 - 4, 0);
        ctx.stroke();
      } else {
        // Industrial Corrugated Roof Trusses, Skylights & Rooftop HVAC Units
        ctx.strokeStyle = '#474750';
        ctx.lineWidth = 1.5;
        for (let rx = -obs.width / 2 + 14; rx < obs.width / 2 - 6; rx += 14) {
          ctx.beginPath();
          ctx.moveTo(rx, -obs.height / 2 + 4);
          ctx.lineTo(rx, obs.height / 2 - 4);
          ctx.stroke();
        }
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-obs.width * 0.28, -obs.height * 0.22, obs.width * 0.56, obs.height * 0.44);
        // Rooftop AC/exhaust vents
        ctx.fillStyle = '#52525b';
        ctx.fillRect(-obs.width * 0.38, -obs.height * 0.34, 10, 8);
        ctx.fillRect(obs.width * 0.3, obs.height * 0.22, 9, 8);
      }
    } else if (obs.type === 'tree_cluster') {
      const rx = obs.width / 2;
      const ry = (obs.height || obs.width) / 2;

      // Dappled forest floor underbrush
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(5, 6, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#143820';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Scatter organic individual tree crowns inside the cluster bounds
      const treeCols = Math.max(4, Math.floor(obs.width / 38));
      const treeRows = Math.max(1, Math.floor((obs.height || 40) / 36));
      for (let c = 0; c < treeCols; c++) {
        for (let rr = 0; rr < treeRows; rr++) {
          const tx = -rx * 0.78 + (c / Math.max(1, treeCols - 1)) * (rx * 1.56) + ((rr % 2) * 10 - 5);
          const ty =
            treeRows === 1
              ? (((c * 17) % 11) - 5)
              : -ry * 0.72 + (rr / Math.max(1, treeRows - 1)) * (ry * 1.44);
          const cr = 14 + ((c * 7 + rr * 13) % 9);

          ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
          ctx.beginPath();
          ctx.arc(tx + 3, ty + 4, cr, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = (c + rr) % 3 === 0 ? '#166534' : (c + rr) % 2 === 0 ? '#15803d' : '#14532d';
          ctx.beginPath();
          ctx.arc(tx, ty, cr, 0, Math.PI * 2);
          ctx.fill();

          // Sunlit foliage crown highlight
          ctx.fillStyle = 'rgba(134, 239, 172, 0.14)';
          ctx.beginPath();
          ctx.arc(tx - cr * 0.25, ty - cr * 0.25, cr * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (obs.type === 'trench') {
      // Dug-out parapet spoil dirt berm
      ctx.fillStyle = '#44403c';
      ctx.fillRect(-obs.width / 2 - 5, -obs.height / 2 - 5, obs.width + 10, obs.height + 10);

      // Zigzag fighting trench + firing bays
      ctx.fillStyle = '#181512';
      ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);

      // Timber duckboards
      ctx.fillStyle = '#2d241e';
      ctx.fillRect(-obs.width / 2, -3.5, obs.width, 7);
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 1;
      for (let tx = -obs.width / 2; tx < obs.width / 2; tx += 7) {
        ctx.beginPath();
        ctx.moveTo(tx, -3.5);
        ctx.lineTo(tx, 3.5);
        ctx.stroke();
      }

      // Sandbagged parapet bricks with top sheen
      ctx.fillStyle = '#918878';
      for (let sx = -obs.width / 2 + 2; sx < obs.width / 2 - 10; sx += 11) {
        ctx.fillRect(sx, -obs.height / 2 - 3, 9, 3.5);
        ctx.fillRect(sx + 4, obs.height / 2 - 0.5, 9, 3.5);
      }
    } else if (obs.type === 'railway') {
      // Ballast gravel bed
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);

      // Wooden sleepers
      ctx.fillStyle = '#27272a';
      for (let rx = -obs.width / 2; rx < obs.width / 2; rx += 12) {
        ctx.fillRect(rx, -obs.height / 2 + 2, 6, obs.height - 4);
      }

      // Twin steel rails
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-obs.width / 2, -obs.height / 4, obs.width, 3);
      ctx.fillRect(-obs.width / 2, obs.height / 4 - 3, obs.width, 3);

      // Parked Industrial Freight Gondola Cars
      for (const carX of [-240, -145, 160, 255]) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(carX + 3, -10, 74, 22);
        ctx.fillStyle = carX > 0 ? '#5b3428' : '#334155';
        ctx.fillRect(carX, -11, 72, 20);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(carX, -11, 72, 20);
      }
    } else if (obs.type === 'wreck') {
      // Charred armored hull wreck
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(2, 2, obs.width * 0.65, obs.height * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
    } else if (obs.type === 'crater') {
      // Terraced Donbas Slag Heap (terrikon) elevation contours
      const layers = [
        { s: 1.0, col: '#44403c' },
        { s: 0.78, col: '#36322f' },
        { s: 0.54, col: '#292524' },
        { s: 0.3, col: '#1c1917' },
      ];
      for (const l of layers) {
        ctx.fillStyle = l.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, (obs.width / 2) * l.s, (obs.height / 2) * l.s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120, 113, 108, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

export function renderMapLandmarkLabels(
  ctx: CanvasRenderingContext2D,
  map: TacticalMapDef
): void {
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  for (const obs of map.obstacles) {
    if (!obs.label) continue;
    if (obs.type === 'building' || obs.type === 'railway' || obs.type === 'crater') {
      const textW = ctx.measureText(obs.label).width + 10;
      ctx.fillStyle = 'rgba(9, 9, 11, 0.68)';
      ctx.fillRect(obs.x - textW / 2, obs.y - 7, textW, 14);
      ctx.fillStyle = '#e4e4e7';
      ctx.fillText(obs.label, obs.x, obs.y + 3.5);
    }
  }
}
