import * as THREE from 'three';
import { GLTFLoader, type GLTFParser } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type {
  ArmoryModelId,
  ArmoryVehicleSpec,
  ArmorZone,
  BuiltVehicle3D,
  CamoStyle,
  InspectionMode,
} from './VehicleModels3D';

export interface GLBRegistryEntry {
  url: string | null;
  label: string;
  sourceTag: string;
  yawOffsetRad?: number;
}

export const GLB_MODEL_REGISTRY: Record<ArmoryModelId, GLBRegistryEntry> = {
  t64bv: {
    url: '/models/t64bv.glb',
    label: 'T-64BV (Donbas 2K GLB)',
    sourceTag: 'GitHub Release 1.0',
    yawOffsetRad: Math.PI,
  },
  bradley: {
    url: '/models/bradley.glb',
    label: 'M2A3 Bradley (2K GLB)',
    sourceTag: 'GitHub Release 1.0',
    yawOffsetRad: Math.PI,
  },
  gepard: {
    url: '/models/gepard.glb',
    label: 'Flakpanzer Gepard 1A2 (2K GLB)',
    sourceTag: 'GitHub Release 1.0',
    yawOffsetRad: 0,
  },
  paladin: {
    url: '/models/paladin.glb',
    label: 'M109 Paladin (2K GLB)',
    sourceTag: 'GitHub Release 1.0',
    yawOffsetRad: 0,
  },
  t80bvm: {
    url: '/models/t80bvm.glb',
    label: 'T-80BVM Obr. 2022 (2K GLB)',
    sourceTag: 'GitHub Release 1.0',
    yawOffsetRad: 0,
  },
  bmp2m: {
    url: '/models/bmp2.glb',
    label: 'BMP-2M Berezhok (2K GLB)',
    sourceTag: 'GitHub Release 1.0',
    yawOffsetRad: Math.PI,
  },
  tunguska: {
    url: '/models/tunguska.glb',
    label: '2K22 Tunguska-M1 (2K GLB)',
    sourceTag: 'GitHub Release 1.0',
    yawOffsetRad: 0,
  },
  fpv_drone: {
    url: '/models/fpv_drone.glb',
    label: 'FPV Strike Quad (2K GLB)',
    sourceTag: 'GitHub Release 1.0',
    yawOffsetRad: 0,
  },
  msta: {
    url: null,
    label: 'Tactical 3D (Upload .GLB Supported)',
    sourceTag: 'Procedural 3D',
    yawOffsetRad: 0,
  },
};

const CAMO_TINTS: Record<CamoStyle, number> = {
  mm14: 0xc8cfa8,
  nato3: 0x9cb38a,
  steppe: 0xdccda4,
  olive: 0xaab78a,
  urban: 0xbac2cc,
  desert: 0xe6cda0,
  carbon: 0x3f4654,
};

let sharedLoader: GLTFLoader | null = null;

function getSharedGLTFLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  THREE.Cache.enabled = true;

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);

  // Convert legacy KHR_materials_pbrSpecularGlossiness (used by Gepard 1A2 GLB) into standard PBR
  loader.register((parser: GLTFParser) => ({
    name: 'KHR_materials_pbrSpecularGlossiness',
    getMaterialType(materialIndex: number) {
      const def = parser.json.materials?.[materialIndex];
      if (def?.extensions?.KHR_materials_pbrSpecularGlossiness) {
        return THREE.MeshStandardMaterial;
      }
      return null;
    },
    extendMaterialParams(materialIndex: number, materialParams: Record<string, unknown>) {
      const def = parser.json.materials?.[materialIndex];
      const ext = def?.extensions?.KHR_materials_pbrSpecularGlossiness;
      if (!ext) return Promise.resolve();

      const pending: Promise<unknown>[] = [];
      const df = Array.isArray(ext.diffuseFactor) ? ext.diffuseFactor : [1, 1, 1, 1];
      materialParams.color = new THREE.Color().setRGB(df[0], df[1], df[2], THREE.SRGBColorSpace);
      if (df[3] !== undefined && df[3] < 1) {
        materialParams.opacity = df[3];
        materialParams.transparent = true;
      }

      const gloss = typeof ext.glossinessFactor === 'number' ? ext.glossinessFactor : 0.35;
      materialParams.roughness = THREE.MathUtils.clamp(1 - gloss, 0.28, 0.9);
      materialParams.metalness = 0.25;

      if (ext.diffuseTexture) {
        pending.push(
          parser.assignTexture(materialParams, 'map', ext.diffuseTexture, THREE.SRGBColorSpace)
        );
      }
      return Promise.all(pending).then(() => undefined);
    },
  }));

  sharedLoader = loader;
  return loader;
}

function classifyMeshArmor(
  mesh: THREE.Mesh,
  spec: ArmoryVehicleSpec,
  normBox: THREE.Box3
): { zone: ArmorZone; nominalMm: number } {
  const name = `${mesh.name} ${mesh.parent?.name || ''}`.toLowerCase();
  const center = new THREE.Vector3();
  new THREE.Box3().setFromObject(mesh).getCenter(center);
  const relY = (center.y - normBox.min.y) / Math.max(0.01, normBox.max.y - normBox.min.y);

  if (spec.id === 'fpv_drone') {
    if (/prop|rotor|blade/.test(name)) return { zone: 'track', nominalMm: 4 };
    if (/rpg|warhead|pg7|bomb|ammo/.test(name)) return { zone: 'gun', nominalMm: 22 };
    return { zone: 'hull', nominalMm: 8 };
  }

  if (/track|tread|wheel|tire|suspension|roadwheel|sprocket|idler/.test(name) || relY < 0.26) {
    return { zone: 'track', nominalMm: spec.isLightHull ? 28 : 48 };
  }

  if (/era|kontakt|relikt|brat|reactive|brick|cage|slat/.test(name)) {
    return { zone: 'era', nominalMm: spec.id === 't80bvm' ? 190 : 140 };
  }

  if (/barrel|cannon|gun|mantlet|muzzle|stvol|autocannon|2a42|2a46|m126/.test(name)) {
    return { zone: 'gun', nominalMm: spec.isLightHull ? 65 : 220 };
  }

  if (/turret|bashnya|tower|cupola|radar|dish|launcher|pod|optics|sight/.test(name) || relY > 0.56) {
    return {
      zone: 'turret',
      nominalMm: spec.isLightHull ? 52 : spec.id === 't80bvm' ? 460 : 390,
    };
  }

  return {
    zone: 'hull',
    nominalMm: spec.isLightHull ? 58 : spec.id === 't80bvm' ? 420 : 340,
  };
}

function buildXRayCoreModuleGroup(spec: ArmoryVehicleSpec): THREE.Group {
  const xrayGroup = new THREE.Group();
  xrayGroup.visible = false;
  xrayGroup.renderOrder = 1;

  const makeMat = (color: number, emissive: number) =>
    new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: 0.5,
      roughness: 0.35,
      metalness: 0.25,
      transparent: true,
      opacity: 0.94,
      depthTest: true,
    });

  const crewMat = makeMat(0x22c55e, 0x14532d); // Crew
  const ammoMat = makeMat(0xef4444, 0x7f1d1d); // Ammo carousel / ready rack
  const engineMat = makeMat(0xf59e0b, 0x78350f); // Powerpack
  const breechMat = makeMat(0x38bdf8, 0x075985); // FCS / Optics / Breech

  if (spec.id === 'fpv_drone') {
    const warhead = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.78, 12), ammoMat);
    warhead.rotation.z = Math.PI / 2;
    warhead.position.set(0.06, 0.22, 0);
    const lipo = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), crewMat);
    lipo.position.set(-0.06, 0.44, 0);
    const fcBoard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), breechMat);
    fcBoard.position.set(0.02, 0.34, 0);
    xrayGroup.add(warhead, lipo, fcBoard);
    return xrayGroup;
  }

  if (spec.id === 'paladin' || spec.id === 'msta') {
    const driver = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), crewMat);
    driver.position.set(1.25, 0.72, -0.45);
    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.56, 0.9), engineMat);
    engine.position.set(1.15, 0.72, 0.42);
    const gunner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.42), crewMat);
    gunner.position.set(-0.1, 1.32, -0.45);
    const loaderCrew = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.42), crewMat);
    loaderCrew.position.set(-0.3, 1.32, 0.45);
    const ammoRack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 1.25), ammoMat);
    ammoRack.position.set(-1.35, 1.25, 0);
    const breech = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, 0.38), breechMat);
    breech.position.set(0.35, 1.4, 0);
    xrayGroup.add(driver, engine, gunner, loaderCrew, ammoRack, breech);
    return xrayGroup;
  }

  if (spec.id === 'bradley' || spec.id === 'bmp2m') {
    const driver = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.45), crewMat);
    driver.position.set(1.05, 0.68, -0.45);
    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.54, 0.84), engineMat);
    engine.position.set(1.0, 0.68, 0.42);
    const gunner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.4), crewMat);
    gunner.position.set(-0.1, 1.05, -0.32);
    const cmdr = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.4), crewMat);
    cmdr.position.set(-0.1, 1.05, 0.32);
    const ammoRack = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.44, 1.1), ammoMat);
    ammoRack.position.set(-1.05, 0.74, 0);
    const breech = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 0.28), breechMat);
    breech.position.set(0.35, 1.25, 0);
    xrayGroup.add(driver, engine, gunner, cmdr, ammoRack, breech);
    return xrayGroup;
  }

  const driver = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.48), crewMat);
  driver.position.set(1.18, 0.64, 0);
  const gunner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.42), crewMat);
  gunner.position.set(0.05, 1.04, -0.36);
  const cmdr = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.42), crewMat);
  cmdr.position.set(-0.1, 1.08, 0.36);

  const ammoRack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.34, 16),
    ammoMat
  );
  ammoRack.position.set(-0.05, 0.58, 0);

  const engine = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.05), engineMat);
  engine.position.set(-1.25, 0.68, 0);

  const breech = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.34), breechMat);
  breech.position.set(0.45, 1.12, 0);

  xrayGroup.add(driver, gunner, cmdr, ammoRack, engine, breech);
  return xrayGroup;
}

export async function loadGLBVehicleModel(
  url: string,
  spec: ArmoryVehicleSpec,
  camo: CamoStyle | 'standard',
  options?: {
    maxAnisotropy?: number;
    onProgress?: (pct: number) => void;
    signal?: AbortSignal;
  }
): Promise<BuiltVehicle3D> {
  const loader = getSharedGLTFLoader();

  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    if (options?.signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    let aborted = false;
    const onAbort = () => {
      aborted = true;
      reject(new DOMException('Aborted', 'AbortError'));
    };
    options?.signal?.addEventListener('abort', onAbort, { once: true });

    loader.load(
      url,
      (loaded) => {
        options?.signal?.removeEventListener('abort', onAbort);
        if (aborted) return;
        resolve(loaded as unknown as { scene: THREE.Group });
      },
      (evt) => {
        if (evt.total > 0) {
          options?.onProgress?.(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      (err) => {
        options?.signal?.removeEventListener('abort', onAbort);
        if (aborted) return;
        reject(err);
      }
    );
  });

  const root = new THREE.Group();
  const modelScene = gltf.scene;

  // Determine natural bounding box & align forward along +X (matching Armory camera presets)
  modelScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(modelScene);
  const rawSize = rawBox.getSize(new THREE.Vector3());

  if (rawSize.z > rawSize.x * 1.12) {
    modelScene.rotation.y = Math.PI / 2;
  }
  const yawCal = GLB_MODEL_REGISTRY[spec.id]?.yawOffsetRad ?? 0;
  if (yawCal !== 0) {
    modelScene.rotation.y += yawCal;
  }
  modelScene.updateMatrixWorld(true);

  const rotBox = new THREE.Box3().setFromObject(modelScene);
  const rotSize = rotBox.getSize(new THREE.Vector3());
  const rotCenter = rotBox.getCenter(new THREE.Vector3());

  const targetFootprint =
    spec.id === 'fpv_drone'
      ? 1.95
      : spec.id === 'bradley' || spec.id === 'bmp2m' || spec.id === 'gepard' || spec.id === 'tunguska'
      ? 4.25
      : 4.85;

  const maxHoriz = Math.max(rotSize.x, rotSize.z, 0.01);
  const scaleFactor = targetFootprint / maxHoriz;

  modelScene.scale.multiplyScalar(scaleFactor);
  modelScene.position.set(
    -rotCenter.x * scaleFactor,
    -rotBox.min.y * scaleFactor + 0.03,
    -rotCenter.z * scaleFactor
  );
  modelScene.updateMatrixWorld(true);
  root.add(modelScene);

  const normBox = new THREE.Box3().setFromObject(modelScene);
  const xrayModules = buildXRayCoreModuleGroup(spec);
  root.add(xrayModules);

  let turretPivot: THREE.Group | null = null;
  let gunPivot: THREE.Group | null = null;
  const radars: THREE.Object3D[] = [];
  const rotors: THREE.Object3D[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const interactableMeshes: THREE.Mesh[] = [];
  const trackedMeshes: Array<{
    mesh: THREE.Mesh;
    origMat: THREE.Material | THREE.Material[];
    zone: ArmorZone;
  }> = [];

  const zoneColors: Record<ArmorZone, number> = {
    turret: spec.isLightHull ? 0x84cc16 : 0xef4444,
    era: 0xec4899,
    gun: 0xf97316,
    hull: spec.isLightHull ? 0x22c55e : 0xeab308,
    track: 0x475569,
  };

  const armorMatCache: Partial<Record<ArmorZone, THREE.MeshStandardMaterial>> = {};
  const xrayShellMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.16,
    roughness: 0.35,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  materials.push(xrayShellMat);

  const maxAniso = options?.maxAnisotropy ?? 4;

  modelScene.traverse((obj) => {
    const lowName = (obj.name || '').toLowerCase();

    if (!turretPivot && /turret|bashnya|tower|m109_turret/.test(lowName)) {
      turretPivot = obj as THREE.Group;
    }
    if (!gunPivot && /cannon_m126|cannonbase|barrel|gun|stvol/.test(lowName)) {
      gunPivot = obj as THREE.Group;
    }
    if (/radar|dish/.test(lowName)) {
      radars.push(obj);
    }
    if (/prop|rotor|blade/.test(lowName)) {
      rotors.push(obj);
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const { zone, nominalMm } = classifyMeshArmor(mesh, spec, normBox);
      mesh.userData.armorZone = zone;
      mesh.userData.nominalMm = nominalMm;
      interactableMeshes.push(mesh);

      const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const clonedMats = origMats.map((m) => {
        if (!m) return new THREE.MeshStandardMaterial({ color: 0x64748b });
        const c = m.clone();
        const std = c as THREE.MeshStandardMaterial;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.anisotropy = Math.min(8, maxAniso);
          textures.push(std.map);
        }
        if (std.normalMap) textures.push(std.normalMap);
        if (std.roughnessMap) textures.push(std.roughnessMap);
        if (std.metalnessMap) textures.push(std.metalnessMap);

        // Apply subtle selected tactical livery tint on painted armor parts when non-factory camo chosen
        if (camo !== 'standard' && zone !== 'track' && std.color) {
          std.color.multiply(new THREE.Color(CAMO_TINTS[camo as keyof typeof CAMO_TINTS] ?? 0xffffff));
        }
        if (typeof std.envMapIntensity === 'number') {
          std.envMapIntensity = 1.05;
        }
        materials.push(c);
        return c;
      });

      mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
      trackedMeshes.push({ mesh, origMat: mesh.material, zone });
    }
  });

  const setInspectionMode = (mode: InspectionMode) => {
    xrayModules.visible = mode === 'xray';

    for (const entry of trackedMeshes) {
      if (mode === 'exterior') {
        entry.mesh.material = entry.origMat;
        entry.mesh.renderOrder = 0;
      } else if (mode === 'armor') {
        let aMat = armorMatCache[entry.zone];
        if (!aMat) {
          aMat = new THREE.MeshStandardMaterial({
            color: zoneColors[entry.zone],
            roughness: 0.45,
            metalness: 0.25,
          });
          armorMatCache[entry.zone] = aMat;
          materials.push(aMat);
        }
        entry.mesh.material = aMat;
        entry.mesh.renderOrder = 0;
      } else {
        entry.mesh.material = xrayShellMat;
        entry.mesh.renderOrder = 2;
      }
    }
  };

  return {
    group: root,
    turret: turretPivot,
    gunPivot,
    radars,
    rotors,
    materials,
    textures,
    interactableMeshes,
    setInspectionMode,
  };
}

export function disposeBuiltVehicle(built: BuiltVehicle3D | null): void {
  if (!built) return;
  try {
    built.setInspectionMode('exterior');
  } catch {
    // ignore
  }
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>(built.materials);
  built.group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine || (obj as THREE.Points).isPoints) {
      const m = obj as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => mats.add(mat));
      } else if (m.material) {
        mats.add(m.material);
      }
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  built.textures.forEach((t) => t.dispose());
}

