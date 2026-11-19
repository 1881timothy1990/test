import * as THREE from 'three';

export type ArmoryModelId =
  | 't64bv'
  | 't80bvm'
  | 'bradley'
  | 'bmp2m'
  | 'gepard'
  | 'tunguska'
  | 'paladin'
  | 'msta'
  | 'fpv_drone';

export type InspectionMode = 'exterior' | 'xray' | 'armor';

export interface ArmoryVehicleSpec {
  id: ArmoryModelId;
  name: string;
  faction: 'AFU' | 'RAF' | 'DRONE';
  categoryLabel: string;
  costCp: number;
  role: string;
  battleRating: string;
  rank: string;
  crewSummary: string;
  reloadSummary: string;
  armorFront: string;
  weapon: string;
  era: string;
  speed: string;
  opticsRange: string;
  firepowerScore: number;
  armorScore: number;
  mobilityScore: number;
  opticsScore: number;
  hardpoints: string[];
  hasTurret: boolean;
  isLightHull: boolean;
  unitDefIds: string[];
}

export const ARMORY_SPECS: Record<ArmoryModelId, ArmoryVehicleSpec> = {
  t64bv: {
    id: 't64bv',
    name: 'T-64BV Mod. 2017',
    faction: 'AFU',
    categoryLabel: 'ARMOR · MBT',
    costCp: 240,
    role: 'Main Battle Tank',
    battleRating: 'BR 10.0',
    rank: 'Rank VII',
    crewSummary: '3 Crew (Driver, Gunner, Commander)',
    reloadSummary: '6.8s MZ Autoloader (28-rd Carousel)',
    armorFront: '120mm Composite + Kontakt-1 ERA (~540mm KE)',
    weapon: '125mm 2A46M-1 Smoothbore (620mm APFSDS)',
    era: 'Kontakt-1 Bricks (Glacis, Turret & Side Skirts)',
    speed: '60 km/h · 5TDF 700hp Opposed Diesel',
    opticsRange: '2,400m · TPN-1-TPV Thermal Sight',
    firepowerScore: 88,
    armorScore: 86,
    mobilityScore: 68,
    opticsScore: 76,
    hardpoints: ['125mm 2A46M-1', '12.7mm NSVT', 'Kontakt-1 ERA', '81mm Smoke'],
    hasTurret: true,
    isLightHull: false,
    unitDefIds: ['afu_t64bv'],
  },
  bradley: {
    id: 'bradley',
    name: 'M2A2 ODS-SA Bradley',
    faction: 'AFU',
    categoryLabel: 'IFV · CAVALRY',
    costCp: 165,
    role: 'Infantry Fighting Vehicle',
    battleRating: 'BR 9.7',
    rank: 'Rank VI',
    crewSummary: '3 Crew + 6 Infantry Squad',
    reloadSummary: '300 rpm M242 + Dual TOW-2B Pod',
    armorFront: '55mm Aluminum-Steel Laminate + BRAT',
    weapon: '25mm Bushmaster (110mm) + TOW-2B (750mm)',
    era: 'BRAT Reactive Armor Tiles',
    speed: '66 km/h · VTA-903T 600hp V8 Diesel',
    opticsRange: '2,600m · CIV Thermal Hunter-Killer',
    firepowerScore: 82,
    armorScore: 54,
    mobilityScore: 78,
    opticsScore: 88,
    hardpoints: ['25mm M242 APFSDS', 'Dual TOW-2B ATGM', 'BRAT ERA', '7.62mm Coax'],
    hasTurret: true,
    isLightHull: true,
    unitDefIds: ['afu_m2_bradley'],
  },
  gepard: {
    id: 'gepard',
    name: 'Flakpanzer Gepard 1A2',
    faction: 'AFU',
    categoryLabel: 'AIR DEFENSE',
    costCp: 145,
    role: 'Self-Propelled Anti-Aircraft Gun',
    battleRating: 'BR 8.7',
    rank: 'Rank VI',
    crewSummary: '3 Crew (Driver, Gunner, Commander)',
    reloadSummary: '1,100 rpm Combined 35mm Belt Feed',
    armorFront: '50mm Welded Leopard-1 Hull Armor',
    weapon: 'Twin 35mm Oerlikon KDA + S/Ku-Band Radars',
    era: 'Dual Search & Tracking Radar Suite',
    speed: '65 km/h · MTU MB 838 830hp',
    opticsRange: '3,500m · S-Band 15km Air Search Radar',
    firepowerScore: 79,
    armorScore: 42,
    mobilityScore: 76,
    opticsScore: 95,
    hardpoints: ['2x 35mm Oerlikon KDA', 'Search Radar', 'Ku-Track Dish', 'FAPDS Belt'],
    hasTurret: true,
    isLightHull: true,
    unitDefIds: ['afu_gepard'],
  },
  paladin: {
    id: 'paladin',
    name: 'M109A6 Paladin',
    faction: 'AFU',
    categoryLabel: 'ARTILLERY · SPG',
    costCp: 190,
    role: '155mm Self-Propelled Howitzer',
    battleRating: 'BR 7.7',
    rank: 'Rank V',
    crewSummary: '4 Crew (Driver, Gunner, Commander, Loader)',
    reloadSummary: '9.0s Bustle Ready-Rack Howitzer',
    armorFront: '35mm Welded Aluminum Hull + Kevlar Liner',
    weapon: '155mm M284 L/39 Howitzer (380mm HE-FRAG)',
    era: 'Automated AFCS Ballistic Computer',
    speed: '61 km/h · Detroit 8V71T 440hp Diesel',
    opticsRange: '3,800m · Digital Fire Control Link',
    firepowerScore: 94,
    armorScore: 34,
    mobilityScore: 62,
    opticsScore: 70,
    hardpoints: ['155mm M284 L/39', 'M795 HE-FRAG', '12.7mm M2HB', 'AFCS Ballistic'],
    hasTurret: true,
    isLightHull: true,
    unitDefIds: ['afu_paladin'],
  },
  t80bvm: {
    id: 't80bvm',
    name: 'T-80BVM Obr. 2022',
    faction: 'RAF',
    categoryLabel: 'ARMOR · MBT',
    costCp: 265,
    role: 'Gas-Turbine Main Battle Tank',
    battleRating: 'BR 11.7',
    rank: 'Rank VII',
    crewSummary: '3 Crew (Driver, Gunner, Commander)',
    reloadSummary: '6.5s 6ETs40 Hydraulic Autoloader',
    armorFront: '130mm Composite + Relikt Wedge (~650mm KE)',
    weapon: '125mm 2A46M-4 (640mm APFSDS) + Sosna-U',
    era: 'Relikt Modular ERA Wedges & Side Panels',
    speed: '70 km/h · GTD-1250 1,250hp Gas Turbine',
    opticsRange: '2,800m · Sosna-U Catherine-FC Thermal',
    firepowerScore: 93,
    armorScore: 94,
    mobilityScore: 84,
    opticsScore: 84,
    hardpoints: ['125mm 2A46M-4', '9M119M Refleks', 'Relikt Heavy ERA', 'Sosna-U Optics'],
    hasTurret: true,
    isLightHull: false,
    unitDefIds: ['raf_t80bvm'],
  },
  bmp2m: {
    id: 'bmp2m',
    name: 'BMP-2M Berezhok',
    faction: 'RAF',
    categoryLabel: 'IFV · RECON',
    costCp: 160,
    role: 'Modernized Amphibious IFV',
    battleRating: 'BR 10.0',
    rank: 'Rank VII',
    crewSummary: '3 Crew + Amphibious Trim Vane',
    reloadSummary: '550 rpm 2A42 + 4x Ready Kornet-E',
    armorFront: '33mm Ribbed Steel Nose + Trim Vane',
    weapon: '30mm 2A42 (100mm) + 4x 9M133 Kornet (800mm)',
    era: 'Twin Dual Kornet ATGM Side Pods',
    speed: '65 km/h Land · 7 km/h Amphibious',
    opticsRange: '2,500m · B07K1 Thermal Sight',
    firepowerScore: 85,
    armorScore: 38,
    mobilityScore: 82,
    opticsScore: 82,
    hardpoints: ['30mm 2A42', '4x 9M133 Kornet', 'AG-30 Grenade', 'Amphibious Hull'],
    hasTurret: true,
    isLightHull: true,
    unitDefIds: ['raf_bmp2'],
  },
  tunguska: {
    id: 'tunguska',
    name: '2S6M Tunguska-M1',
    faction: 'RAF',
    categoryLabel: 'AIR DEFENSE',
    costCp: 175,
    role: 'Gun-Missile Air Defense System',
    battleRating: 'BR 10.7',
    rank: 'Rank VII',
    crewSummary: '4 Crew (Driver, Gunner, Operator, Commander)',
    reloadSummary: '5,000 rpm Quad 30mm + 8x 9M311M1',
    armorFront: '40mm GM-352M Tracked Chassis',
    weapon: 'Quad 30mm 2A38M + 8x 9M311M1 SAM Tubes',
    era: '1RL144M Surveillance + Hot Shot Radar',
    speed: '65 km/h · V-46-6 Turbodiesel',
    opticsRange: '3,600m · 1RL144M 18km Acquisition Radar',
    firepowerScore: 89,
    armorScore: 40,
    mobilityScore: 74,
    opticsScore: 96,
    hardpoints: ['Quad 30mm 2A38M', '8x 9M311M1 SAM', '1RL144M Radar', 'Stabilized Optics'],
    hasTurret: true,
    isLightHull: true,
    unitDefIds: ['raf_tunguska'],
  },
  msta: {
    id: 'msta',
    name: '2S19M1 Msta-S',
    faction: 'RAF',
    categoryLabel: 'ARTILLERY · SPG',
    costCp: 195,
    role: '152mm Self-Propelled Howitzer',
    battleRating: 'BR 7.7',
    rank: 'Rank V',
    crewSummary: '5 Crew + Mechanized Loader',
    reloadSummary: '8.8s Automated Conveyor Autoloader',
    armorFront: '35mm T-72/T-80 Hybrid Chassis',
    weapon: '152mm 2A64 L/47 Howitzer (390mm HE-FRAG)',
    era: 'Automated Shell Loading & Conveyor Rear',
    speed: '60 km/h · V-84A V12 Diesel',
    opticsRange: '3,800m · ASUNO Fire Control',
    firepowerScore: 95,
    armorScore: 36,
    mobilityScore: 60,
    opticsScore: 68,
    hardpoints: ['152mm 2A64 L/47', '3OF45 HE-FRAG', '12.7mm NSVT', 'Auto Conveyor'],
    hasTurret: true,
    isLightHull: true,
    unitDefIds: ['raf_msta'],
  },
  fpv_drone: {
    id: 'fpv_drone',
    name: '7" FPV Kamikaze Quad',
    faction: 'DRONE',
    categoryLabel: 'STRIKE · UAV',
    costCp: 150,
    role: 'Precision Loitering Strike Munition',
    battleRating: 'BR 11.7',
    rank: 'Strike UAV',
    crewSummary: 'Remote Pilot (5.8GHz Analog / ELRS)',
    reloadSummary: 'Single-Use Tandem HEAT Terminal Strike',
    armorFront: '3K Twill Carbon-Fiber Open Frame',
    weapon: 'PG-7VL 93mm HEAT Cone (600mm Roof Pen)',
    era: '5.8GHz 2.5W VTX + 6S 4500mAh LiPo',
    speed: '135 km/h Terminal Dive Attack',
    opticsRange: '1,800m · Low-Light Starlight FPV Cam',
    firepowerScore: 91,
    armorScore: 10,
    mobilityScore: 99,
    opticsScore: 78,
    hardpoints: ['PG-7VL 93mm HEAT', '6S 4500mAh LiPo', '2.5W 5.8GHz VTX', 'ELRS 915MHz Link'],
    hasTurret: false,
    isLightHull: true,
    unitDefIds: ['afu_fpv_drone', 'raf_fpv_drone'],
  },
};

export function mapUnitDefIdToArmoryModel(defId: string): ArmoryModelId {
  switch (defId) {
    case 'afu_t64bv':
      return 't64bv';
    case 'raf_t80bvm':
      return 't80bvm';
    case 'afu_m2_bradley':
      return 'bradley';
    case 'raf_bmp2':
      return 'bmp2m';
    case 'afu_gepard':
      return 'gepard';
    case 'raf_tunguska':
      return 'tunguska';
    case 'afu_paladin':
      return 'paladin';
    case 'raf_msta':
      return 'msta';
    case 'afu_fpv_drone':
    case 'raf_fpv_drone':
      return 'fpv_drone';
    default:
      return 't64bv';
  }
}

export interface BuiltVehicle3D {
  group: THREE.Group;
  turret: THREE.Group | null;
  gunPivot: THREE.Group | null;
  radars: THREE.Object3D[];
  rotors: THREE.Object3D[];
  textures: THREE.Texture[];
  materials: THREE.Material[];
  interactableMeshes: THREE.Mesh[];
  setInspectionMode: (mode: InspectionMode) => void;
}

export type CamoStyle = 'mm14' | 'nato3' | 'steppe' | 'olive' | 'urban' | 'desert' | 'carbon';
export type ArmorZone = 'hull' | 'turret' | 'era' | 'gun' | 'track';

function createSteelBumpTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle rolled steel grain + weld seams
  for (let i = 0; i < 1600; i++) {
    const x = (i * 193) % 256;
    const y = (i * 307) % 256;
    const v = 112 + ((i * 37) % 36);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 1);
  }
  ctx.strokeStyle = 'rgba(210,210,210,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 248, 248);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function drawWrappedEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number
): void {
  for (const ox of [-512, 0, 512]) {
    for (const oy of [-512, 0, 512]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function createCamoTexture(style: CamoStyle, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (style === 'mm14') {
    ctx.fillStyle = '#5c6649';
    ctx.fillRect(0, 0, 512, 512);
    const palette = ['#424a34', '#727858', '#8d876a', '#2e3426'];
    const cell = 16;
    for (let y = 0; y < 512; y += cell) {
      for (let x = 0; x < 512; x += cell) {
        const bx = Math.floor(x / 32);
        const by = Math.floor(y / 32);
        const cluster = ((bx * 47 + by * 97) ^ (bx * by * 13)) & 255;
        const fine = ((x * 19 + y * 53) ^ (x + y)) & 255;
        if (cluster > 118 || fine > 195) {
          ctx.fillStyle = palette[(cluster + fine) % palette.length];
          ctx.fillRect(x, y, cell, cell);
        }
      }
    }
  } else if (style === 'nato3') {
    ctx.fillStyle = '#3f5034';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#543d2a';
    drawWrappedEllipse(ctx, 130, 140, 145, 72, 0.35);
    drawWrappedEllipse(ctx, 390, 360, 165, 82, -0.45);
    drawWrappedEllipse(ctx, 290, 95, 110, 56, 0.85);
    ctx.fillStyle = '#1f231d';
    drawWrappedEllipse(ctx, 90, 380, 115, 48, -0.25);
    drawWrappedEllipse(ctx, 360, 210, 125, 44, 0.55);
    drawWrappedEllipse(ctx, 220, 280, 95, 38, -0.8);
  } else if (style === 'steppe') {
    ctx.fillStyle = '#6f6549';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#37442a';
    drawWrappedEllipse(ctx, 150, 160, 160, 68, 0.4);
    drawWrappedEllipse(ctx, 410, 400, 150, 74, -0.35);
    ctx.fillStyle = '#8e8261';
    drawWrappedEllipse(ctx, 330, 140, 125, 52, -0.55);
    drawWrappedEllipse(ctx, 120, 410, 110, 45, 0.25);
  } else if (style === 'olive') {
    ctx.fillStyle = '#404b2f';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#363f27';
    for (let i = 0; i < 40; i++) {
      drawWrappedEllipse(ctx, (i * 113) % 512, (i * 197) % 512, 54, 24, i * 0.6);
    }
  } else if (style === 'urban') {
    ctx.fillStyle = '#535862';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#363a42';
    for (let i = 0; i < 28; i++) {
      const rx = (i * 137) % 512;
      const ry = (i * 211) % 512;
      ctx.fillRect(rx, ry, 76, 44);
    }
    ctx.fillStyle = '#7b828e';
    for (let i = 0; i < 22; i++) {
      const rx = (i * 179 + 40) % 512;
      const ry = (i * 251 + 20) % 512;
      ctx.fillRect(rx, ry, 58, 32);
    }
  } else if (style === 'desert') {
    ctx.fillStyle = '#b4986a';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#92764c';
    drawWrappedEllipse(ctx, 140, 150, 155, 65, 0.35);
    drawWrappedEllipse(ctx, 390, 380, 140, 62, -0.4);
    ctx.fillStyle = '#cbb389';
    drawWrappedEllipse(ctx, 320, 120, 120, 48, -0.5);
  } else {
    ctx.fillStyle = '#191b20';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 8) {
      for (let x = 0; x < 512; x += 8) {
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#252831' : '#121418';
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
  for (let i = 0; i < 520; i++) {
    ctx.fillRect((i * 197) % 512, (i * 313) % 512, 3, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  if (style === 'mm14') {
    tex.magFilter = THREE.NearestFilter;
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function applyTriplanarUVs(geo: THREE.BufferGeometry, scale = 0.23): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  if (!pos || !norm) return;

  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u = 0;
    let v = 0;
    if (ny >= nx && ny >= nz) {
      u = x * scale;
      v = z * scale;
    } else if (nz >= nx && nz >= ny) {
      u = x * scale;
      v = y * scale;
    } else {
      u = z * scale;
      v = y * scale;
    }
    uvs[i * 2] = u + 0.5;
    uvs[i * 2 + 1] = v + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function createExtrudedHull(
  profilePoints: [number, number][],
  width: number,
  bevelSize = 0.03,
  uvScale = 0.23
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(profilePoints[0][0], profilePoints[0][1]);
  for (let i = 1; i < profilePoints.length; i++) {
    shape.lineTo(profilePoints[i][0], profilePoints[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.computeVertexNormals();
  applyTriplanarUVs(geo, uvScale);
  return geo;
}

function createTurnedBarrel(
  length: number,
  breechRadius: number,
  muzzleRadius: number,
  evacuatorPosRatio = 0.56,
  evacuatorRadius = breechRadius * 1.45,
  muzzleBrakeType: 'none' | 'double_baffle' | 'slotted_spg' | 'bmp_brake' = 'none'
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(breechRadius * 1.15, 0),
    new THREE.Vector2(breechRadius, length * 0.16),
  ];

  if (evacuatorPosRatio > 0.2) {
    pts.push(new THREE.Vector2(breechRadius * 0.92, length * (evacuatorPosRatio - 0.1)));
    pts.push(new THREE.Vector2(evacuatorRadius, length * (evacuatorPosRatio - 0.06)));
    pts.push(new THREE.Vector2(evacuatorRadius, length * (evacuatorPosRatio + 0.08)));
    pts.push(new THREE.Vector2(muzzleRadius * 1.08, length * (evacuatorPosRatio + 0.12)));
  }

  if (muzzleBrakeType === 'double_baffle') {
    pts.push(new THREE.Vector2(muzzleRadius, length * 0.87));
    pts.push(new THREE.Vector2(muzzleRadius * 1.85, length * 0.88));
    pts.push(new THREE.Vector2(muzzleRadius * 1.85, length * 0.92));
    pts.push(new THREE.Vector2(muzzleRadius * 1.15, length * 0.93));
    pts.push(new THREE.Vector2(muzzleRadius * 1.9, length * 0.95));
    pts.push(new THREE.Vector2(muzzleRadius * 1.9, length));
  } else if (muzzleBrakeType === 'slotted_spg') {
    pts.push(new THREE.Vector2(muzzleRadius, length * 0.85));
    pts.push(new THREE.Vector2(muzzleRadius * 1.95, length * 0.87));
    pts.push(new THREE.Vector2(muzzleRadius * 1.95, length * 0.99));
    pts.push(new THREE.Vector2(muzzleRadius * 1.25, length));
  } else if (muzzleBrakeType === 'bmp_brake') {
    pts.push(new THREE.Vector2(muzzleRadius, length * 0.92));
    pts.push(new THREE.Vector2(muzzleRadius * 1.75, length * 0.94));
    pts.push(new THREE.Vector2(muzzleRadius * 1.75, length));
  } else {
    pts.push(new THREE.Vector2(muzzleRadius, length * 0.97));
    pts.push(new THREE.Vector2(muzzleRadius * 1.18, length));
  }

  pts.push(new THREE.Vector2(muzzleRadius * 0.6, length));
  pts.push(new THREE.Vector2(0.001, length * 0.96));

  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// War Thunder Internal X-Ray Helpers
function addCrewMannequin(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  scale = 1,
  reclined = false
): THREE.Group {
  const crew = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.36 * scale, 0.28 * scale), mat);
  torso.position.y = 0.18 * scale;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 10, 10), mat);
  head.position.y = 0.44 * scale;
  crew.add(torso, head);
  crew.position.set(x, y, z);
  if (reclined) crew.rotation.z = 0.38;
  parent.add(crew);
  return crew;
}

function addAmmoCarousel(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  shellCount: number,
  mat: THREE.Material
): THREE.Group {
  const carousel = new THREE.Group();
  carousel.position.set(x, y, z);
  for (let i = 0; i < shellCount; i++) {
    const a = (i / shellCount) * Math.PI * 2;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.42, 8), mat);
    shell.rotation.z = Math.PI / 2;
    shell.rotation.y = -a;
    shell.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    carousel.add(shell);
  }
  parent.add(carousel);
  return carousel;
}

function addBustleAmmoRack(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  cols: number,
  rows: number,
  mat: THREE.Material
): THREE.Group {
  const rack = new THREE.Group();
  rack.position.set(x, y, z);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.48, 8), mat);
      shell.rotation.z = Math.PI / 2;
      shell.position.set(0, r * 0.13, (c - (cols - 1) / 2) * 0.14);
      rack.add(shell);
    }
  }
  parent.add(rack);
  return rack;
}

export function buildVehicleModel3D(
  modelId: ArmoryModelId,
  maxAnisotropy = 4,
  camoOverride?: CamoStyle
): BuiltVehicle3D {
  const group = new THREE.Group();
  const radars: THREE.Object3D[] = [];
  const rotors: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const xrayNodes: THREE.Object3D[] = [];
  const taggedMeshes: Array<{ mesh: THREE.Mesh; zone: ArmorZone; origMat: THREE.Material }> = [];
  const interactableMeshes: THREE.Mesh[] = [];

  const isHeavyMbt = modelId === 't64bv' || modelId === 't80bvm';
  const nominalZoneRha: Record<ArmorZone, number> = isHeavyMbt
    ? {
        hull: modelId === 't80bvm' ? 390 : 340,
        turret: modelId === 't80bvm' ? 540 : 480,
        era: modelId === 't80bvm' ? 420 : 360,
        gun: 220,
        track: 45,
      }
    : modelId === 'fpv_drone'
    ? { hull: 8, turret: 8, era: 12, gun: 15, track: 5 }
    : { hull: 55, turret: 65, era: 90, gun: 75, track: 30 };

  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  const registerMesh = (mesh: THREE.Mesh, zone: ArmorZone): THREE.Mesh => {
    mesh.userData = { armorZone: zone, nominalMm: nominalZoneRha[zone] };
    taggedMeshes.push({ mesh, zone, origMat: mesh.material as THREE.Material });
    interactableMeshes.push(mesh);
    return mesh;
  };

  const registerXray = <T extends THREE.Object3D>(obj: T): T => {
    obj.visible = false;
    xrayNodes.push(obj);
    return obj;
  };

  const camoMap: Record<ArmoryModelId, CamoStyle> = {
    t64bv: 'mm14',
    bradley: 'nato3',
    gepard: 'nato3',
    paladin: 'nato3',
    t80bvm: 'steppe',
    bmp2m: 'olive',
    tunguska: 'olive',
    msta: 'steppe',
    fpv_drone: 'carbon',
  };

  const activeCamo = camoOverride ?? camoMap[modelId];
  const tex = createCamoTexture(activeCamo, maxAnisotropy);
  textures.push(tex);
  const bumpTex = createSteelBumpTexture(maxAnisotropy);
  if (bumpTex) textures.push(bumpTex);

  const armorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bumpTex ?? undefined,
      bumpScale: 0.014,
      roughness: 0.72,
      metalness: 0.16,
    })
  );
  const eraMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bumpTex ?? undefined,
      bumpScale: 0.018,
      color: 0xd6d6cb,
      roughness: 0.56,
      metalness: 0.24,
    })
  );
  const wheelPaintMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: modelId === 't64bv' || modelId === 'gepard' || modelId === 'paladin' || modelId === 'bradley' ? 0x454f38 : 0x3b452b,
      roughness: 0.64,
      metalness: 0.25,
    })
  );
  const darkMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x242830,
      bumpMap: bumpTex ?? undefined,
      bumpScale: 0.01,
      roughness: 0.36,
      metalness: 0.82,
    })
  );
  const gunMetal = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d323d, roughness: 0.25, metalness: 0.88 }));
  const rubberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92, metalness: 0.05 }));
  const opticMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.92,
    })
  );
  const radarDishMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6f7568,
      roughness: 0.42,
      metalness: 0.48,
      side: THREE.DoubleSide,
    })
  );

  // Inspection Overlay Materials (War Thunder Ghost X-Ray & Armor Protection Heatmap)
  const isLightHull = ARMORY_SPECS[modelId].isLightHull;
  const ghostArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x526352,
      roughness: 0.4,
      metalness: 0.1,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const ghostDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.1,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    })
  );
  const heatmapMats: Record<ArmorZone, THREE.MeshStandardMaterial> = {
    hull: trackMat(
      new THREE.MeshStandardMaterial({
        color: isLightHull ? 0x22c55e : 0xeab308,
        emissive: isLightHull ? 0x064e3b : 0x713f12,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.2,
      })
    ),
    turret: trackMat(
      new THREE.MeshStandardMaterial({
        color: isLightHull ? 0x84cc16 : 0xef4444,
        emissive: isLightHull ? 0x365314 : 0x7f1d1d,
        emissiveIntensity: 0.38,
        roughness: 0.35,
        metalness: 0.2,
      })
    ),
    era: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xec4899,
        emissive: 0x831843,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.25,
      })
    ),
    gun: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.3,
        roughness: 0.35,
        metalness: 0.3,
      })
    ),
    track: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.28,
        roughness: 0.45,
        metalness: 0.2,
      })
    ),
  };

  // Internal X-Ray Module Materials (Classic War Thunder Palette)
  const xrayCrewMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6b87c,
      emissive: 0x6b5324,
      emissiveIntensity: 0.45,
      roughness: 0.45,
    })
  );
  const xrayAmmoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.55,
    })
  );
  const xrayEngineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x9a3412,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.4,
    })
  );
  const xrayBreechMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.6,
    })
  );
  const xrayFuelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x14532d,
      emissiveIntensity: 0.45,
      roughness: 0.45,
    })
  );

  const addSuspensionTagged = (
    length: number,
    hullWidth: number,
    wheelCount: number,
    wheelRadius: number,
    trackHeight: number,
    skirtMat: THREE.Material,
    hasSideSkirts: boolean
  ) => {
    const halfL = length / 2 + 0.12;
    const trackOuterShape = new THREE.Shape();
    trackOuterShape.moveTo(-halfL + 0.2, 0.03);
    trackOuterShape.lineTo(halfL - 0.2, 0.03);
    trackOuterShape.lineTo(halfL + 0.09, wheelRadius + 0.12);
    trackOuterShape.lineTo(halfL - 0.04, trackHeight);
    trackOuterShape.lineTo(-halfL + 0.04, trackHeight);
    trackOuterShape.lineTo(-halfL - 0.09, wheelRadius + 0.1);
    trackOuterShape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-halfL + 0.25, 0.11);
    hole.lineTo(-halfL + 0.02, wheelRadius + 0.1);
    hole.lineTo(-halfL + 0.1, trackHeight - 0.08);
    hole.lineTo(halfL - 0.1, trackHeight - 0.08);
    hole.lineTo(halfL - 0.01, wheelRadius + 0.12);
    hole.lineTo(halfL - 0.25, 0.11);
    hole.closePath();
    trackOuterShape.holes.push(hole);

    const trackGeo = new THREE.ExtrudeGeometry(trackOuterShape, { depth: 0.36, bevelEnabled: false });
    trackGeo.translate(0, 0, -0.18);
    trackGeo.computeVertexNormals();

    for (const side of [-1, 1]) {
      const trackZ = side * (hullWidth / 2 + 0.18);
      const wheelZ = side * (hullWidth / 2 + 0.22);

      const track = registerMesh(new THREE.Mesh(trackGeo, rubberMat), 'track');
      track.position.z = trackZ;
      track.castShadow = true;
      track.receiveShadow = true;
      group.add(track);

      for (let i = 0; i < wheelCount; i++) {
        const wx = -length / 2 + 0.44 + (i * (length - 0.88)) / (wheelCount - 1);
        const tire = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 18), rubberMat), 'track');
        tire.rotation.x = Math.PI / 2;
        tire.position.set(wx, wheelRadius + 0.08, wheelZ);
        tire.castShadow = true;
        group.add(tire);

        const rim = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.78, wheelRadius * 0.78, 0.3, 18), wheelPaintMat), 'track');
        rim.rotation.x = Math.PI / 2;
        rim.position.set(wx, wheelRadius + 0.08, wheelZ);
        group.add(rim);

        const hub = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.32, wheelRadius * 0.32, 0.33, 10), rubberMat), 'track');
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, wheelRadius + 0.08, wheelZ);
        group.add(hub);
      }

      const sprocket = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.85, wheelRadius * 0.85, 0.28, 12), wheelPaintMat), 'track');
      sprocket.rotation.x = Math.PI / 2;
      sprocket.position.set(-halfL + 0.06, wheelRadius + 0.22, wheelZ);
      group.add(sprocket);

      const idler = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.8, wheelRadius * 0.8, 0.26, 12), wheelPaintMat), 'track');
      idler.rotation.x = Math.PI / 2;
      idler.position.set(halfL - 0.05, wheelRadius + 0.23, wheelZ);
      group.add(idler);

      const fender = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(length + 0.26, 0.06, 0.44), skirtMat), 'hull');
      fender.position.set(0, trackHeight + 0.04, trackZ);
      fender.castShadow = true;
      group.add(fender);

      if (hasSideSkirts) {
        const skirt = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(length + 0.14, 0.25, 0.06), skirtMat), skirtMat === eraMat ? 'era' : 'hull');
        skirt.position.set(0, trackHeight - 0.08, side * (hullWidth / 2 + 0.39));
        skirt.castShadow = true;
        group.add(skirt);
      }
    }
  };

  const addInsigniaTagged = (faction: 'AFU' | 'RAF', x: number, y: number, z: number, scale = 1) => {
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72, metalness: 0.05 }));
    if (faction === 'AFU') {
      const vBar = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.015, 0.09 * scale), whiteMat), 'hull');
      vBar.position.set(x, y, z);
      const hBar = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09 * scale, 0.015, 0.32 * scale), whiteMat), 'hull');
      hBar.position.set(x, y, z);
      group.add(vBar, hBar);
    } else {
      const bar1 = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26 * scale, 0.015, 0.06 * scale), whiteMat), 'hull');
      bar1.position.set(x - 0.09 * scale, y, z);
      const bar2 = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26 * scale, 0.015, 0.06 * scale), whiteMat), 'hull');
      bar2.position.set(x + 0.09 * scale, y, z);
      const diag = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3 * scale, 0.015, 0.06 * scale), whiteMat), 'hull');
      diag.rotation.y = Math.PI / 4;
      diag.position.set(x, y, z);
      group.add(bar1, bar2, diag);
    }
  };

  let turret: THREE.Group | null = null;
  let gunPivot: THREE.Group | null = null;

  // ===================== 9. FPV DRONE =====================
  if (modelId === 'fpv_drone') {
    const lipoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.25 }));
    const propMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.28,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88,
      })
    );
    const warheadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5539, roughness: 0.48, metalness: 0.38 }));

    const bottomPlate = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.56), armorMat), 'hull');
    bottomPlate.position.y = 0.64;
    bottomPlate.castShadow = true;
    const topPlate = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 0.48), armorMat), 'hull');
    topPlate.position.y = 0.86;
    topPlate.castShadow = true;
    group.add(bottomPlate, topPlate);

    for (const sx of [-0.52, 0, 0.52]) {
      for (const sz of [-0.2, 0.2]) {
        const standoff = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), gunMetal), 'hull');
        standoff.position.set(sx, 0.75, sz);
        group.add(standoff);
      }
    }

    const lipo = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.24, 0.38), lipoMat), 'era');
    lipo.position.set(-0.08, 1.0, 0);
    lipo.castShadow = true;
    group.add(lipo);

    // Velcro battery strap + XT60 connector
    const strap = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.27, 0.42), darkMetal), 'hull');
    strap.position.set(-0.08, 1.0, 0);
    const xt60 = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.12), lipoMat), 'hull');
    xt60.position.set(0.32, 0.96, 0.1);
    group.add(strap, xt60);

    const mast = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.45, 8), darkMetal), 'gun');
    mast.position.set(-0.62, 1.04, 0.08);
    mast.rotation.z = 0.25;
    const lollipop = registerMesh(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), propMat), 'gun');
    lollipop.position.set(-0.68, 1.25, 0.08);
    const elrsT = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.38), darkMetal), 'gun');
    elrsT.position.set(0.72, 0.62, 0);
    group.add(mast, lollipop, elrsT);

    const camHousing = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.22), darkMetal), 'hull');
    camHousing.position.set(0.62, 0.78, 0);
    camHousing.rotation.z = -0.35;
    const camLens = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 16), opticMat), 'turret');
    camLens.rotation.z = Math.PI / 2 - 0.35;
    camLens.position.set(0.73, 0.81, 0);
    group.add(camHousing, camLens);

    const pgPts: THREE.Vector2[] = [
      new THREE.Vector2(0.001, -0.75),
      new THREE.Vector2(0.08, -0.75),
      new THREE.Vector2(0.11, -0.42),
      new THREE.Vector2(0.22, -0.15),
      new THREE.Vector2(0.22, 0.22),
      new THREE.Vector2(0.07, 0.62),
      new THREE.Vector2(0.07, 0.78),
      new THREE.Vector2(0.001, 0.82),
    ];
    const pgGeo = new THREE.LatheGeometry(pgPts, 18);
    pgGeo.rotateZ(-Math.PI / 2);
    const warhead = registerMesh(new THREE.Mesh(pgGeo, warheadMat), 'era');
    warhead.position.set(0.18, 0.36, 0);
    warhead.castShadow = true;
    group.add(warhead);

    // PG-7VL Rear stabilizing fins & zip-tie warhead clamps
    for (const fAng of [0, Math.PI / 2]) {
      const fin = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.015), darkMetal), 'era');
      fin.position.set(-0.56, 0.36, 0);
      fin.rotation.x = fAng;
      group.add(fin);
    }
    for (const clampX of [0.05, 0.32]) {
      const clamp = registerMesh(new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.018, 8, 18), darkMetal), 'hull');
      clamp.rotation.y = Math.PI / 2;
      clamp.position.set(clampX, 0.36, 0);
      group.add(clamp);
    }

    const fuseTip = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.065, 0.18, 12), gunMetal), 'gun');
    fuseTip.rotation.z = -Math.PI / 2;
    fuseTip.position.set(1.06, 0.36, 0);
    group.add(fuseTip);

    // Drone War Thunder X-Ray internals: Flight Controller stack + Copper HEAT Cone + 6S LiPo Cells
    const fcStack = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.34), xrayFuelMat));
    fcStack.position.set(0.05, 0.75, 0);
    group.add(fcStack);

    const copperCone = registerXray(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 14), xrayAmmoMat));
    copperCone.rotation.z = Math.PI / 2;
    copperCone.position.set(0.26, 0.36, 0);
    group.add(copperCone);

    const armAngles = [Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 4, (-3 * Math.PI) / 4];
    for (const ang of armAngles) {
      const arm = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.12), armorMat), 'hull');
      arm.position.set(Math.cos(ang) * 0.68, 0.65, Math.sin(ang) * 0.68);
      arm.rotation.y = -ang;
      arm.castShadow = true;
      group.add(arm);

      const mx = Math.cos(ang) * 1.32;
      const mz = Math.sin(ang) * 1.32;
      const motor = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.18, 14), gunMetal), 'track');
      motor.position.set(mx, 0.74, mz);
      group.add(motor);

      const stator = registerXray(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), xrayEngineMat));
      stator.position.set(mx, 0.74, mz);
      group.add(stator);

      const rotorGroup = new THREE.Group();
      rotorGroup.position.set(mx, 0.85, mz);
      for (let b = 0; b < 3; b++) {
        const blade = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.015, 0.09), propMat), 'track');
        blade.rotation.y = (b * Math.PI * 2) / 3;
        blade.position.set(Math.cos((b * Math.PI * 2) / 3) * 0.25, 0, -Math.sin((b * Math.PI * 2) / 3) * 0.25);
        rotorGroup.add(blade);
      }
      group.add(rotorGroup);
      rotors.push(rotorGroup);
    }
  }

  // ===================== MAIN BATTLE TANKS (T-64BV & T-80BVM) =====================
  else if (modelId === 't64bv' || modelId === 't80bvm') {
    const isT80 = modelId === 't80bvm';
    const hullLen = 3.95;
    const hullWidth = 2.05;

    const hullProfile: [number, number][] = [
      [-hullLen / 2, 0.44],
      [hullLen / 2 - 0.55, 0.44],
      [hullLen / 2 + 0.14, 0.74],
      [hullLen / 2 - 0.58, 1.09],
      [-hullLen / 2 + 0.06, 1.11],
      [-hullLen / 2 - 0.08, 0.92],
    ];
    const hull = registerMesh(new THREE.Mesh(createExtrudedHull(hullProfile, hullWidth, 0.025), armorMat), 'hull');
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    addSuspensionTagged(hullLen, hullWidth, 6, isT80 ? 0.23 : 0.2, 0.74, eraMat, true);

    const vSplash = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 1.35), darkMetal), 'hull');
    vSplash.position.set(hullLen / 2 - 0.42, 1.08, 0);
    group.add(vSplash);

    const driverOptic = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.34), opticMat), 'hull');
    driverOptic.position.set(hullLen / 2 - 0.58, 1.13, 0);
    group.add(driverOptic);

    if (isT80) {
      for (const zOff of [-0.55, 0, 0.55]) {
        const relikt = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.5), eraMat), 'era');
        relikt.position.set(hullLen / 2 - 0.15, 0.92, zOff);
        relikt.rotation.z = -0.42;
        relikt.castShadow = true;
        group.add(relikt);
      }
      const turbineDeck = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 1.48), darkMetal), 'hull');
      turbineDeck.position.set(-hullLen / 2 + 0.58, 1.13, 0);
      group.add(turbineDeck);
    } else {
      for (let row = 0; row < 2; row++) {
        for (let col = -2; col <= 2; col++) {
          const brick = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.34), eraMat), 'era');
          brick.position.set(hullLen / 2 - 0.12 - row * 0.28, 0.86 + row * 0.13, col * 0.37);
          brick.rotation.z = -0.44;
          brick.castShadow = true;
          group.add(brick);
        }
      }
      const radiator = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 1.3), darkMetal), 'hull');
      radiator.position.set(-hullLen / 2 + 0.55, 1.13, 0);
      group.add(radiator);
    }

    for (const side of [-0.52, 0.52]) {
      const drum = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.72, 16), darkMetal), 'hull');
      drum.rotation.x = Math.PI / 2;
      drum.position.set(-hullLen / 2 - 0.16, 0.82, side);
      drum.castShadow = true;
      group.add(drum);
    }

    addInsigniaTagged(isT80 ? 'RAF' : 'AFU', -0.9, 1.15, 0.58, 0.95);

    // X-Ray Internal Hull Modules: Driver, AZ/MZ Carousel, Powerpack & Fuel Tanks
    registerXray(addCrewMannequin(group, 1.25, 0.54, 0, xrayCrewMat, 0.9, true));
    registerXray(addAmmoCarousel(group, 0.18, 0.68, 0, 0.76, 16, xrayAmmoMat));

    const engineBlock = registerXray(new THREE.Mesh(
      isT80 ? new THREE.CylinderGeometry(0.42, 0.42, 1.08, 12) : new THREE.BoxGeometry(1.05, 0.44, 1.24),
      xrayEngineMat
    ));
    if (isT80) engineBlock.rotation.z = Math.PI / 2;
    engineBlock.position.set(-1.18, 0.76, 0);
    group.add(engineBlock);

    for (const side of [-0.74, 0.74]) {
      const fuelCell = registerXray(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.36, 0.24), xrayFuelMat));
      fuelCell.position.set(0.35, 0.72, side);
      group.add(fuelCell);
    }

    turret = new THREE.Group();
    turret.position.set(0.18, 1.11, 0);

    const domePts: THREE.Vector2[] = [
      new THREE.Vector2(1.06, 0),
      new THREE.Vector2(1.02, 0.18),
      new THREE.Vector2(0.84, 0.44),
      new THREE.Vector2(0.55, 0.54),
      new THREE.Vector2(0, 0.55),
    ];
    const domeGeo = new THREE.LatheGeometry(domePts, 20);
    domeGeo.scale(1.12, 1.0, 0.96);
    applyTriplanarUVs(domeGeo, 0.24);
    const dome = registerMesh(new THREE.Mesh(domeGeo, armorMat), 'turret');
    dome.castShadow = true;
    turret.add(dome);

    // X-Ray Turret Crew (Gunner left, Commander right) + Turret Ring
    registerXray(addCrewMannequin(turret, -0.1, -0.05, -0.45, xrayCrewMat, 0.9));
    registerXray(addCrewMannequin(turret, -0.15, 0.02, 0.45, xrayCrewMat, 0.9));

    if (isT80) {
      for (const side of [-1, 1]) {
        const cheek = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.36), eraMat), 'era');
        cheek.position.set(0.95, 0.25, side * 0.52);
        cheek.rotation.y = side * -0.48;
        cheek.rotation.z = -0.18;
        cheek.castShadow = true;
        turret.add(cheek);
      }
    } else {
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const a = i * 0.26;
        const brick = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.28), eraMat), 'era');
        brick.position.set(Math.cos(a) * 1.16, 0.24, Math.sin(a) * 1.02);
        brick.rotation.y = -a;
        brick.castShadow = true;
        turret.add(brick);
      }
      const bin = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 1.15), armorMat), 'turret');
      bin.position.set(-1.12, 0.28, 0);
      turret.add(bin);
    }

    gunPivot = new THREE.Group();
    gunPivot.position.set(0.92, 0.28, 0);
    const mantlet = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.44), darkMetal), 'gun');
    gunPivot.add(mantlet);

    const barrelGeo = createTurnedBarrel(3.25, 0.088, 0.068, 0.52, 0.118, 'none');
    const barrel = registerMesh(new THREE.Mesh(barrelGeo, gunMetal), 'gun');
    barrel.castShadow = true;
    gunPivot.add(barrel);

    const breech = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.28), xrayBreechMat));
    breech.position.set(-0.48, 0, 0);
    gunPivot.add(breech);

    turret.add(gunPivot);

    const sightBox = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.26), darkMetal), 'turret');
    sightBox.position.set(0.45, 0.62, -0.36);
    const sightGlass = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.18), opticMat), 'turret');
    sightGlass.position.set(0.61, 0.62, -0.36);
    turret.add(sightBox, sightGlass);

    const cupola = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.18, 12), armorMat), 'turret');
    cupola.position.set(-0.22, 0.6, 0.36);
    const hmg = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.85, 8), gunMetal), 'gun');
    hmg.rotation.z = Math.PI / 2;
    hmg.position.set(0.08, 0.74, 0.36);
    turret.add(cupola, hmg);

    for (const side of [-1, 1]) {
      const smokeBank = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.16), darkMetal), 'turret');
      smokeBank.position.set(0.35, 0.32, side * 1.02);
      smokeBank.rotation.y = side * 0.3;
      turret.add(smokeBank);
    }

    // Iconic Luna L-2AG IR Searchlight + OPVT Wading Snorkel + Front Glacis Tow Shackles & Headlights
    const irBody = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 12), darkMetal), 'turret');
    irBody.rotation.z = Math.PI / 2;
    irBody.position.set(0.76, 0.34, 0.56);
    const irGlass = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 12), opticMat), 'turret');
    irGlass.rotation.z = Math.PI / 2;
    irGlass.position.set(0.84, 0.34, 0.56);
    const snorkel = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.32, 10), darkMetal), 'turret');
    snorkel.rotation.x = Math.PI / 2;
    snorkel.position.set(-1.12, 0.44, 0);
    turret.add(irBody, irGlass, snorkel);

    for (const hz of [-0.72, 0.72]) {
      const headlamp = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10), opticMat), 'hull');
      headlamp.rotation.z = Math.PI / 2;
      headlamp.position.set(hullLen / 2 - 0.12, 1.12, hz);
      const shackle = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.1), darkMetal), 'hull');
      shackle.position.set(hullLen / 2 + 0.08, 0.72, hz * 0.65);
      group.add(headlamp, shackle);
    }

    group.add(turret);
  }

  // ===================== M2A2 ODS-SA BRADLEY =====================
  else if (modelId === 'bradley') {
    const hullLen = 3.65;
    const hullWidth = 1.98;

    const hullProfile: [number, number][] = [
      [-hullLen / 2, 0.44],
      [hullLen / 2 - 0.52, 0.44],
      [hullLen / 2 + 0.12, 0.88],
      [hullLen / 2 - 0.56, 1.38],
      [-hullLen / 2 + 0.08, 1.38],
      [-hullLen / 2 - 0.06, 0.85],
    ];
    const hull = registerMesh(new THREE.Mesh(createExtrudedHull(hullProfile, hullWidth, 0.025), armorMat), 'hull');
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    addSuspensionTagged(hullLen, hullWidth, 6, 0.22, 0.78, eraMat, true);

    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const brat = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.1), eraMat), 'era');
        brat.position.set(-0.9 + i * 0.64, 1.08, side * (hullWidth / 2 + 0.07));
        brat.castShadow = true;
        group.add(brat);
      }
    }
    const frontBrat = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 1.55), eraMat), 'era');
    frontBrat.position.set(hullLen / 2 - 0.14, 1.12, 0);
    frontBrat.rotation.z = -0.62;
    group.add(frontBrat);

    const ramp = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 1.18), darkMetal), 'hull');
    ramp.position.set(-hullLen / 2 - 0.01, 0.9, 0);
    ramp.rotation.z = 0.22;
    group.add(ramp);

    addInsigniaTagged('AFU', 1.15, 1.32, 0.48, 0.9);

    // X-Ray Internals: Front-Right Powerpack, Front-Left Driver, Ready 25mm Drum & Spare TOWs
    const bradEngine = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.54, 0.82), xrayEngineMat));
    bradEngine.position.set(1.02, 0.85, 0.42);
    group.add(bradEngine);
    registerXray(addCrewMannequin(group, 0.98, 0.62, -0.45, xrayCrewMat, 0.9, false));
    registerXray(addBustleAmmoRack(group, -1.1, 0.78, -0.42, 2, 2, xrayAmmoMat));
    const fuel = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.42), xrayFuelMat));
    fuel.position.set(-1.08, 0.72, 0.48);
    group.add(fuel);

    turret = new THREE.Group();
    turret.position.set(-0.08, 1.38, 0.05);

    const turretProfile: [number, number][] = [
      [-0.78, 0],
      [0.72, 0],
      [0.86, 0.26],
      [0.54, 0.62],
      [-0.68, 0.62],
      [-0.84, 0.24],
    ];
    const tBody = registerMesh(new THREE.Mesh(createExtrudedHull(turretProfile, 1.32, 0.02), armorMat), 'turret');
    tBody.castShadow = true;
    turret.add(tBody);

    registerXray(addCrewMannequin(turret, -0.1, -0.22, -0.32, xrayCrewMat, 0.9));
    registerXray(addCrewMannequin(turret, -0.1, -0.22, 0.34, xrayCrewMat, 0.9));

    gunPivot = new THREE.Group();
    gunPivot.position.set(0.76, 0.34, 0.14);
    const mantlet = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.38), darkMetal), 'gun');
    const bushmaster = registerMesh(new THREE.Mesh(createTurnedBarrel(2.15, 0.055, 0.036, 0, 0, 'bmp_brake'), gunMetal), 'gun');
    bushmaster.castShadow = true;
    gunPivot.add(mantlet, bushmaster);
    const breech = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.22), xrayBreechMat));
    breech.position.set(-0.35, 0, 0);
    gunPivot.add(breech);
    turret.add(gunPivot);

    const towBox = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.38, 0.42), eraMat), 'era');
    towBox.position.set(-0.05, 0.4, -0.88);
    towBox.castShadow = true;
    turret.add(towBox);
    for (const tz of [-0.97, -0.79]) {
      const cap = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), darkMetal), 'gun');
      cap.rotation.z = Math.PI / 2;
      cap.position.set(0.49, 0.4, tz);
      turret.add(cap);

      const towTube = registerXray(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.92, 10), xrayAmmoMat));
      towTube.rotation.z = Math.PI / 2;
      towTube.position.set(-0.05, 0.4, tz);
      turret.add(towTube);
    }

    const ibas = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.28), darkMetal), 'turret');
    ibas.position.set(0.42, 0.72, -0.34);
    const lens = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.18), opticMat), 'turret');
    lens.position.set(0.59, 0.72, -0.34);
    // Bradley Commander Independent Viewer (CIV) + Roof Stowage Rail + Driver Periscope Hoods
    const civ = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 12), darkMetal), 'turret');
    civ.position.set(-0.22, 0.72, 0.38);
    const civLens = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.16), opticMat), 'turret');
    civLens.position.set(-0.1, 0.75, 0.38);
    const bustle = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 1.1), darkMetal), 'turret');
    bustle.position.set(-0.88, 0.34, 0);
    turret.add(ibas, lens, civ, civLens, bustle);

    for (const hz of [-0.66, 0.66]) {
      const lightBox = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), darkMetal), 'hull');
      lightBox.position.set(hullLen / 2 - 0.18, 1.24, hz);
      group.add(lightBox);
    }

    group.add(turret);
  }

  // ===================== BMP-2M BEREZHOK =====================
  else if (modelId === 'bmp2m') {
    const hullLen = 3.85;
    const hullWidth = 1.88;

    const hullProfile: [number, number][] = [
      [-hullLen / 2, 0.4],
      [hullLen / 2 - 0.85, 0.4],
      [hullLen / 2 + 0.26, 0.76],
      [hullLen / 2 - 0.78, 1.12],
      [-hullLen / 2 + 0.04, 1.12],
      [-hullLen / 2 - 0.05, 0.82],
    ];
    const hull = registerMesh(new THREE.Mesh(createExtrudedHull(hullProfile, hullWidth, 0.02), armorMat), 'hull');
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    addSuspensionTagged(hullLen, hullWidth, 6, 0.21, 0.7, armorMat, false);

    const trimVane = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 1.5), darkMetal), 'hull');
    trimVane.position.set(hullLen / 2 + 0.1, 0.84, 0);
    trimVane.rotation.z = 0.6;
    group.add(trimVane);

    addInsigniaTagged('RAF', -1.2, 1.14, 0, 0.85);

    const bmpEngine = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.72), xrayEngineMat));
    bmpEngine.position.set(0.95, 0.74, 0.4);
    group.add(bmpEngine);
    registerXray(addCrewMannequin(group, 0.92, 0.56, -0.42, xrayCrewMat, 0.86, true));
    registerXray(addBustleAmmoRack(group, -1.15, 0.68, 0, 4, 1, xrayAmmoMat));

    turret = new THREE.Group();
    turret.position.set(-0.08, 1.12, 0);

    const domePts: THREE.Vector2[] = [
      new THREE.Vector2(0.92, 0),
      new THREE.Vector2(0.84, 0.24),
      new THREE.Vector2(0.62, 0.44),
      new THREE.Vector2(0, 0.46),
    ];
    const domeGeo = new THREE.LatheGeometry(domePts, 14);
    domeGeo.scale(1.08, 1.0, 0.96);
    applyTriplanarUVs(domeGeo, 0.24);
    const dome = registerMesh(new THREE.Mesh(domeGeo, armorMat), 'turret');
    dome.castShadow = true;
    turret.add(dome);

    registerXray(addCrewMannequin(turret, -0.1, -0.04, -0.35, xrayCrewMat, 0.86));
    registerXray(addCrewMannequin(turret, -0.1, -0.04, 0.35, xrayCrewMat, 0.86));

    gunPivot = new THREE.Group();
    gunPivot.position.set(0.84, 0.24, 0);
    const mantlet = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.34), darkMetal), 'gun');
    const cannon = registerMesh(new THREE.Mesh(createTurnedBarrel(2.45, 0.045, 0.028, 0, 0, 'bmp_brake'), gunMetal), 'gun');
    cannon.castShadow = true;
    gunPivot.add(mantlet, cannon);
    const breech = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.2), xrayBreechMat));
    breech.position.set(-0.35, 0, 0);
    gunPivot.add(breech);
    turret.add(gunPivot);

    for (const side of [-1, 1]) {
      const bracket = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.26), darkMetal), 'turret');
      bracket.position.set(-0.08, 0.36, side * 0.92);
      turret.add(bracket);
      for (const ty of [0.3, 0.5]) {
        const tube = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.24, 12), eraMat), 'era');
        tube.rotation.z = Math.PI / 2;
        tube.position.set(-0.05, ty, side * 1.04);
        tube.castShadow = true;
        turret.add(tube);

        const missile = registerXray(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.12, 10), xrayAmmoMat));
        missile.rotation.z = Math.PI / 2;
        missile.position.set(-0.05, ty, side * 1.04);
        turret.add(missile);
      }
    }

    const ag30 = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.45, 8), gunMetal), 'gun');
    ag30.rotation.z = Math.PI / 2;
    ag30.position.set(0.05, 0.56, -0.25);
    const sight = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.22, 10), opticMat), 'turret');
    sight.position.set(0.32, 0.54, 0.24);
    const irLight = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10), opticMat), 'turret');
    irLight.rotation.z = Math.PI / 2;
    irLight.position.set(0.75, 0.34, -0.32);
    turret.add(ag30, sight, irLight);

    // Unditching log beam strapped on rear troop roof + twin rear troop door hatches
    const logBeam = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.48, 10), darkMetal), 'hull');
    logBeam.rotation.x = Math.PI / 2;
    logBeam.position.set(-hullLen / 2 - 0.05, 0.96, 0);
    group.add(logBeam);

    group.add(turret);
  }

  // ===================== GEPARD 1A2 & 2S6M TUNGUSKA SPAAG =====================
  else if (modelId === 'gepard' || modelId === 'tunguska') {
    const isGepard = modelId === 'gepard';
    const hullLen = isGepard ? 4.2 : 4.0;
    const hullWidth = 2.08;

    const hullProfile: [number, number][] = [
      [-hullLen / 2, 0.44],
      [hullLen / 2 - 0.55, 0.44],
      [hullLen / 2 + 0.18, 0.78],
      [hullLen / 2 - 0.65, 1.12],
      [-hullLen / 2 + 0.06, 1.12],
      [-hullLen / 2 - 0.06, 0.85],
    ];
    const hull = registerMesh(new THREE.Mesh(createExtrudedHull(hullProfile, hullWidth, 0.025), armorMat), 'hull');
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    addSuspensionTagged(hullLen, hullWidth, isGepard ? 7 : 6, 0.22, 0.76, armorMat, isGepard);
    addInsigniaTagged(isGepard ? 'AFU' : 'RAF', 1.25, 1.13, 0.5, 0.88);

    registerXray(addCrewMannequin(group, 1.25, 0.55, 0.4, xrayCrewMat, 0.9, true));
    const spaagEngine = registerXray(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.46, 1.32), xrayEngineMat));
    spaagEngine.position.set(-1.15, 0.78, 0);
    group.add(spaagEngine);

    turret = new THREE.Group();
    turret.position.set(0.05, 1.12, 0);

    const tProfile: [number, number][] = [
      [-1.08, 0],
      [0.88, 0],
      [1.02, 0.34],
      [0.72, 0.72],
      [-0.95, 0.72],
      [-1.15, 0.35],
    ];
    const tMain = registerMesh(new THREE.Mesh(createExtrudedHull(tProfile, 1.65, 0.025), armorMat), 'turret');
    tMain.castShadow = true;
    turret.add(tMain);

    registerXray(addCrewMannequin(turret, 0.15, 0.08, -0.38, xrayCrewMat, 0.9));
    registerXray(addCrewMannequin(turret, 0.15, 0.08, 0.38, xrayCrewMat, 0.9));
    registerXray(addBustleAmmoRack(turret, -0.55, 0.25, 0, 5, 2, xrayAmmoMat));

    gunPivot = new THREE.Group();
    gunPivot.position.set(0.18, 0.42, 0);

    for (const side of [-1, 1]) {
      const pod = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.34, 0.28), darkMetal), 'gun');
      pod.position.set(0, 0, side * 1.02);
      gunPivot.add(pod);

      const podBreech = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.18), xrayBreechMat));
      podBreech.position.set(-0.05, 0, side * 1.02);
      gunPivot.add(podBreech);

      if (isGepard) {
        const barrel = registerMesh(new THREE.Mesh(createTurnedBarrel(2.45, 0.055, 0.04, 0, 0, 'bmp_brake'), gunMetal), 'gun');
        barrel.position.set(0.32, 0, side * 1.02);
        barrel.castShadow = true;
        gunPivot.add(barrel);

        const jacket = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.7, 12), darkMetal), 'gun');
        jacket.rotation.z = Math.PI / 2;
        jacket.position.set(0.68, 0, side * 1.02);
        gunPivot.add(jacket);
      } else {
        for (const dy of [-0.055, 0.055]) {
          const tube = registerMesh(new THREE.Mesh(createTurnedBarrel(2.15, 0.04, 0.028, 0, 0, 'none'), gunMetal), 'gun');
          tube.position.set(0.32, dy, side * 1.02);
          tube.castShadow = true;
          gunPivot.add(tube);
        }
        for (const rY of [-0.08, 0.14]) {
          for (const rZ of [1.22, 1.38]) {
            const samTube = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.68, 12), eraMat), 'era');
            samTube.rotation.z = Math.PI / 2;
            samTube.position.set(-0.05, rY, side * rZ);
            samTube.castShadow = true;
            gunPivot.add(samTube);

            const samCore = registerXray(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.5, 8), xrayAmmoMat));
            samCore.rotation.z = Math.PI / 2;
            samCore.position.set(-0.05, rY, side * rZ);
            gunPivot.add(samCore);
          }
        }
      }

      const smoke = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), darkMetal), 'turret');
      smoke.position.set(0.55, 0.25, side * 0.88);
      smoke.rotation.y = side * 0.25;
      turret.add(smoke);
    }
    turret.add(gunPivot);

    const trackPod = registerMesh(new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), isGepard ? radarDishMat : opticMat), 'turret');
    trackPod.position.set(0.95, 0.56, 0);
    turret.add(trackPod);

    const radarGroup = new THREE.Group();
    radarGroup.position.set(-0.85, 0.84, 0);
    const mast = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.36, 10), darkMetal), 'turret');
    radarGroup.add(mast);

    const dishCurve = new THREE.CylinderGeometry(0.68, 0.68, 0.42, 16, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
    const dish = registerMesh(new THREE.Mesh(dishCurve, radarDishMat), 'turret');
    dish.position.set(-0.18, 0.32, 0);
    dish.rotation.y = Math.PI;
    dish.castShadow = true;
    radarGroup.add(dish);

    const feedHorn = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 0.06), darkMetal), 'turret');
    feedHorn.position.set(0.18, 0.32, 0);
    radarGroup.add(feedHorn);

    turret.add(radarGroup);
    radars.push(radarGroup);

    group.add(turret);
  }

  // ===================== M109A6 PALADIN & 2S19 MSTA-S SPG =====================
  else {
    const isPaladin = modelId === 'paladin';
    const hullLen = 4.15;
    const hullWidth = 2.08;

    const hullProfile: [number, number][] = isPaladin
      ? [
          [-hullLen / 2, 0.44],
          [hullLen / 2 - 0.55, 0.44],
          [hullLen / 2 + 0.15, 0.72],
          [hullLen / 2 - 0.38, 1.24],
          [-hullLen / 2 + 0.06, 1.24],
          [-hullLen / 2 - 0.04, 0.86],
        ]
      : [
          [-hullLen / 2, 0.42],
          [hullLen / 2 - 0.52, 0.42],
          [hullLen / 2 + 0.14, 0.74],
          [hullLen / 2 - 0.55, 1.12],
          [-hullLen / 2 + 0.06, 1.12],
          [-hullLen / 2 - 0.06, 0.88],
        ];

    const hull = registerMesh(new THREE.Mesh(createExtrudedHull(hullProfile, hullWidth, 0.025), armorMat), 'hull');
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    addSuspensionTagged(hullLen, hullWidth, isPaladin ? 7 : 6, 0.22, 0.76, armorMat, !isPaladin);

    const travelLock = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 8), darkMetal), 'hull');
    travelLock.position.set(hullLen / 2 - 0.32, isPaladin ? 1.4 : 1.32, 0);
    travelLock.rotation.z = 0.35;
    group.add(travelLock);

    for (const sz of [-0.62, 0.62]) {
      const spade = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.34), darkMetal), 'hull');
      spade.position.set(-hullLen / 2 - 0.08, 0.68, sz);
      spade.rotation.z = -0.15;
      group.add(spade);
    }

    addInsigniaTagged(isPaladin ? 'AFU' : 'RAF', 1.1, isPaladin ? 1.26 : 1.14, -0.58, 0.9);

    // SPG X-Ray Internals: Front Driver + Engine (Paladin front-right, Msta rear)
    registerXray(addCrewMannequin(group, 1.35, 0.58, -0.45, xrayCrewMat, 0.9, false));
    const spgEngine = registerXray(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.48, 0.92), xrayEngineMat));
    spgEngine.position.set(isPaladin ? 1.1 : -1.25, 0.8, isPaladin ? 0.38 : 0);
    group.add(spgEngine);

    turret = new THREE.Group();
    turret.position.set(-0.48, isPaladin ? 1.24 : 1.12, 0);

    const spgTurretProfile: [number, number][] = [
      [-1.52, 0],
      [0.95, 0],
      [1.12, 0.38],
      [0.82, 0.84],
      [-1.42, 0.84],
      [-1.58, 0.42],
    ];
    const spgTurret = registerMesh(new THREE.Mesh(createExtrudedHull(spgTurretProfile, 1.84, 0.03), armorMat), 'turret');
    spgTurret.castShadow = true;
    turret.add(spgTurret);

    // SPG X-Ray Turret Crew + Large Rear Bustle Ready-Rack Shells
    registerXray(addCrewMannequin(turret, 0.25, 0.14, -0.48, xrayCrewMat, 0.9));
    registerXray(addCrewMannequin(turret, 0.1, 0.14, 0.48, xrayCrewMat, 0.9));
    registerXray(addCrewMannequin(turret, -0.45, 0.14, -0.45, xrayCrewMat, 0.9));
    registerXray(addBustleAmmoRack(turret, -1.05, 0.35, 0, 7, 2, xrayAmmoMat));

    gunPivot = new THREE.Group();
    gunPivot.position.set(1.05, 0.44, 0);
    const mantlet = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.52), darkMetal), 'gun');
    const howitzerBarrel = registerMesh(
      new THREE.Mesh(
        createTurnedBarrel(
          isPaladin ? 3.8 : 4.15,
          0.105,
          0.078,
          0.42,
          0.15,
          isPaladin ? 'double_baffle' : 'slotted_spg'
        ),
        gunMetal
      ),
      'gun'
    );
    howitzerBarrel.castShadow = true;
    gunPivot.add(mantlet, howitzerBarrel);

    const spgBreech = registerXray(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.36), xrayBreechMat));
    spgBreech.position.set(-0.52, 0, 0);
    gunPivot.add(spgBreech);

    gunPivot.rotation.z = 0.08;
    turret.add(gunPivot);

    const cupola = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.2, 12), armorMat), 'turret');
    cupola.position.set(0.15, 0.92, 0.48);
    const roofGun = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.85, 8), gunMetal), 'gun');
    roofGun.rotation.z = Math.PI / 2;
    roofGun.position.set(0.45, 1.08, 0.48);
    const directSight = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), opticMat), 'turret');
    directSight.position.set(0.68, 0.92, -0.45);
    turret.add(cupola, roofGun, directSight);

    const rearDoors = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 1.2), darkMetal), 'turret');
    rearDoors.position.set(-1.56, 0.42, 0);
    // Twin hydraulic recoil recuperator cylinders under main mantlet + side bustle rack
    for (const rz of [-0.22, 0.22]) {
      const recup = registerMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.65, 10), darkMetal), 'gun');
      recup.rotation.z = Math.PI / 2;
      recup.position.set(0.42, -0.14, rz);
      gunPivot.add(recup);
    }
    const stowRack = registerMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 1.42), darkMetal), 'turret');
    stowRack.position.set(-1.52, 0.72, 0);
    turret.add(rearDoors, stowRack);

    group.add(turret);
  }

  const setInspectionMode = (mode: InspectionMode) => {
    for (const node of xrayNodes) {
      node.visible = mode === 'xray';
    }
    for (const entry of taggedMeshes) {
      if (mode === 'exterior') {
        entry.mesh.material = entry.origMat;
      } else if (mode === 'xray') {
        entry.mesh.material = entry.zone === 'track' || entry.zone === 'gun' ? ghostDarkMat : ghostArmorMat;
      } else {
        entry.mesh.material = heatmapMats[entry.zone];
      }
    }
  };

  return { group, turret, gunPivot, radars, rotors, textures, materials, interactableMeshes, setInspectionMode };
}

