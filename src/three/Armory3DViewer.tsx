import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  RotateCw,
  Pause,
  Play,
  Shield,
  Crosshair,
  Box,
  Eye,
  Compass,
  Layers,
  Zap,
  EyeOff,
  Palette,
  Upload,
  RotateCcw,
} from 'lucide-react';
import {
  ARMORY_SPECS,
  ArmoryModelId,
  ArmorZone,
  BuiltVehicle3D,
  CamoStyle,
  InspectionMode,
  buildVehicleModel3D,
} from './VehicleModels3D';
import {
  GLB_MODEL_REGISTRY,
  disposeBuiltVehicle,
  loadGLBVehicleModel,
} from './GLBModelLoader';
import {
  THREAT_ROUNDS,
  ProtectionAnalysisResult,
  evaluateArmorProtectionAnalysis,
} from '../systems/CombatSystem';
import { audioManager } from '../audio/AudioManager';

export type { ArmoryModelId, InspectionMode, CamoStyle };

type CameraPreset = 'three_quarter' | 'side' | 'top' | 'rear' | 'low';
type CamoSelection = 'standard' | CamoStyle;
type ModelSourceMode = 'glb' | 'procedural';

const CAMO_OPTIONS: Array<{ id: CamoSelection; label: string; swatch: string }> = [
  { id: 'standard', label: 'FACTORY', swatch: '#5c6649' },
  { id: 'mm14', label: 'MM-14', swatch: '#727858' },
  { id: 'nato3', label: 'NATO-3', swatch: '#3f5034' },
  { id: 'steppe', label: 'STEPPE', swatch: '#8e8261' },
  { id: 'olive', label: 'OLIVE', swatch: '#404b2f' },
  { id: 'urban', label: 'URBAN', swatch: '#535862' },
  { id: 'desert', label: 'DESERT', swatch: '#b4986a' },
];

const CAMERA_PRESET_POS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  three_quarter: { pos: [5.4, 2.75, 5.1], target: [0, 0.9, 0] },
  side: { pos: [0.05, 1.85, 6.4], target: [0, 0.9, 0] },
  top: { pos: [0.01, 7.8, 0.3], target: [0, 0.4, 0] },
  rear: { pos: [-5.7, 2.5, 2.5], target: [0, 0.9, 0] },
  low: { pos: [4.6, 1.05, 3.7], target: [0, 1.0, 0] },
};

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHangarFloorTextures(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#151922';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  for (let i = 0; i < 2000; i++) {
    const x = (i * 197) % 512;
    const y = (i * 313) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.62)';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.arc(256, 256, 234, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
  ctx.lineWidth = 2;
  for (let a = 0; a < 36; a++) {
    const rad = (a * Math.PI * 2) / 36;
    const r1 = 212;
    const r2 = a % 3 === 0 ? 226 : 220;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(rad) * r1, 256 + Math.sin(rad) * r1);
    ctx.lineTo(256 + Math.cos(rad) * r2, 256 + Math.sin(rad) * r2);
    ctx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(c);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = Math.min(8, maxAnisotropy);

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 100 + ((i * 53) % 55);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect((i * 151) % 256, (i * 227) % 256, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = Math.min(4, maxAnisotropy);

  return { colorMap, bumpMap };
}

function afterDraw(gl: WebGLRenderingContext | WebGL2RenderingContext, fn: () => void): number {
  if ('fenceSync' in gl) {
    const gl2 = gl as WebGL2RenderingContext;
    const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) {
      gl2.flush();
      const poll = () => {
        const res = gl2.clientWaitSync(sync, 0, 0);
        if (res === gl2.TIMEOUT_EXPIRED) {
          setTimeout(poll, 5);
        } else {
          gl2.deleteSync(sync);
          fn();
        }
      };
      return window.setTimeout(poll, 75);
    }
  }
  return window.setTimeout(fn, 75);
}

export const Armory3DViewer: React.FC<{ initialModel?: ArmoryModelId }> = ({
  initialModel = 't64bv',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedModel, setSelectedModel] = useState<ArmoryModelId>(initialModel);
  const [selectedCamo, setSelectedCamo] = useState<CamoSelection>('standard');
  const [modelSource, setModelSource] = useState<ModelSourceMode>('glb');
  const [customGlbUrls, setCustomGlbUrls] = useState<Partial<Record<ArmoryModelId, { url: string; name: string }>>>({});
  const [glbLoadingPct, setGlbLoadingPct] = useState<number | null>(null);
  const [glbStatusNote, setGlbStatusNote] = useState<string | null>(null);

  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [inspectionMode, setInspectionMode] = useState<InspectionMode>('exterior');
  const [selectedRoundId, setSelectedRoundId] = useState<string>(THREAT_ROUNDS[0].id);
  const [distanceM, setDistanceM] = useState<number>(500);
  const [protectionHit, setProtectionHit] = useState<ProtectionAnalysisResult | null>(null);
  const [turretYawDeg, setTurretYawDeg] = useState<number>(0);
  const [gunElevDeg, setGunElevDeg] = useState<number>(4);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('three_quarter');
  const [hudHidden, setHudHidden] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const autoRotateRef = useRef(autoRotate);
  const inspectionModeRef = useRef<InspectionMode>(inspectionMode);
  const selectedRoundIdRef = useRef<string>(selectedRoundId);
  const distanceMRef = useRef<number>(distanceM);
  const turretYawRef = useRef(0);
  const gunElevRef = useRef((4 * Math.PI) / 180);
  const desiredCamPosRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);

  const builtRef = useRef<BuiltVehicle3D | null>(null);
  const vehicleSlotRef = useRef<THREE.Group | null>(null);
  const maxAnisoRef = useRef<number>(4);
  const sceneReadyRef = useRef<boolean>(false);
  const renderNowRef = useRef<(() => void) | null>(null);
  const fireTestShotFnRef = useRef<(() => void) | null>(null);
  const clearProbeFnRef = useRef<(() => void) | null>(null);
  const customGlbUrlsRef = useRef(customGlbUrls);

  useEffect(() => {
    customGlbUrlsRef.current = customGlbUrls;
  }, [customGlbUrls]);

  // Revoke any user-uploaded Blob URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(customGlbUrlsRef.current).forEach((entry) => {
        if (entry?.url?.startsWith('blob:')) {
          URL.revokeObjectURL(entry.url);
        }
      });
    };
  }, []);

  useEffect(() => {
    setSelectedModel(initialModel);
    setProtectionHit(null);
  }, [initialModel]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    selectedRoundIdRef.current = selectedRoundId;
  }, [selectedRoundId]);

  useEffect(() => {
    distanceMRef.current = distanceM;
  }, [distanceM]);

  useEffect(() => {
    turretYawRef.current = (turretYawDeg * Math.PI) / 180;
  }, [turretYawDeg]);

  useEffect(() => {
    gunElevRef.current = (gunElevDeg * Math.PI) / 180;
  }, [gunElevDeg]);

  useEffect(() => {
    inspectionModeRef.current = inspectionMode;
    builtRef.current?.setInspectionMode(inspectionMode);
    renderNowRef.current?.();
  }, [inspectionMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyH') {
        setHudHidden((v) => !v);
      } else if (e.code === 'KeyR') {
        setAutoRotate((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const applyCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    const p = CAMERA_PRESET_POS[preset];
    desiredCamPosRef.current = new THREE.Vector3(...p.pos);
    desiredTargetRef.current = new THREE.Vector3(...p.target);
  };

  // Single-Mount Persistent WebGL Scene Lifecycle (Prevents black-screen context loss on switches)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const rect = container.getBoundingClientRect();
    const initW = Math.max(320, Math.round(rect.width || container.clientWidth || 720));
    const initH = Math.max(260, Math.round(rect.height || container.clientHeight || 420));

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false });
      } catch {
        setContextLost(true);
        return;
      }
    }

    const gl = renderer.getContext();
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.setClearColor(0x0b1018, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1018);
    scene.fog = new THREE.FogExp2(0x0b1018, 0.028);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 100);
    camera.position.set(5.4, 2.75, 5.1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.2;
    controls.maxDistance = 12.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.set(0, 0.9, 0);
    controls.addEventListener('start', () => {
      desiredCamPosRef.current = null;
      desiredTargetRef.current = null;
    });

    // Reliable Dual-Tone Tactical Studio Lighting (No RectAreaLight driver blackouts)
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x292524, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.55);
    keyLight.position.set(6, 9, 5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -5;
      keyLight.shadow.camera.right = 5;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 24;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.95);
    fillLight.position.set(3, 3.2, -6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-6, 4.5, -5);
    scene.add(rimLight);

    // Overhead Steel Gantry
    const gantryGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1e242e,
      roughness: 0.48,
      metalness: 0.78,
    });
    const fixtureMat = new THREE.MeshBasicMaterial({ color: 0xffedd5 });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 0.24), steelMat);
    beam.position.set(0, 5.4, -1.6);
    const beam2 = beam.clone();
    beam2.position.set(0, 5.4, 1.6);
    gantryGroup.add(beam, beam2);
    for (const bx of [-2.0, 0, 2.0]) {
      for (const bz of [-1.6, 1.6]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.18), fixtureMat);
        lamp.position.set(bx, 5.31, bz);
        gantryGroup.add(lamp);
      }
    }
    scene.add(gantryGroup);

    // Turntable Pad & Grid
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    maxAnisoRef.current = maxAniso;
    const { colorMap: floorColorMap, bumpMap: floorBumpMap } = createHangarFloorTextures(maxAniso);

    const grid = new THREE.GridHelper(22, 30, 0xd97706, 0x1b222c);
    grid.position.y = 0.004;
    scene.add(grid);

    const padGeo = new THREE.CircleGeometry(3.7, 64);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorColorMap,
      bumpMap: floorBumpMap,
      bumpScale: 0.02,
      roughness: 0.84,
      metalness: 0.16,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.01;
    pad.receiveShadow = true;
    scene.add(pad);

    const ringGeo = new THREE.RingGeometry(3.56, 3.72, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x78350f,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.72,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.015;
    scene.add(ringMesh);

    const shadowTex = createSoftShadowTexture();
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(5.9, 4.5),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.025;
    scene.add(shadowDisc);

    // Floating Hangar Dust Motes
    const dustCount = isSoftwareGl ? 45 : 150;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (((i * 73) % 100) / 100 - 0.5) * 11;
      dustPos[i * 3 + 1] = 0.25 + ((i * 41) % 100) / 22;
      dustPos[i * 3 + 2] = (((i * 113) % 100) / 100 - 0.5) * 11;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.032,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Dedicated Vehicle Turntable Slot
    const vehicleSlot = new THREE.Group();
    scene.add(vehicleSlot);
    vehicleSlotRef.current = vehicleSlot;

    // Ballistic Protection Probe Meshes
    const probeSphereMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const probeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 14), probeSphereMat);
    probeSphere.visible = false;
    scene.add(probeSphere);

    const laserLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const laserLineMat = new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.88 });
    const laserLine = new THREE.Line(laserLineGeo, laserLineMat);
    laserLine.visible = false;
    scene.add(laserLine);

    // 3D Modeled Sabot / APFSDS + ATGM Projectile Assembly
    const shotGroup = new THREE.Group();
    shotGroup.visible = false;

    const apfsdsRig = new THREE.Group();
    const dartMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.9,
    });
    const sabotPetalMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.72,
    });
    const tracerGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const dartRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.68, 12), dartMat);
    dartRod.rotation.x = Math.PI / 2;
    const dartNose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 12), dartMat);
    dartNose.rotation.x = Math.PI / 2;
    dartNose.position.z = 0.41;
    const tracerTail = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), tracerGlowMat);
    tracerTail.position.z = -0.36;
    apfsdsRig.add(dartRod, dartNose, tracerTail);

    for (let f = 0; f < 2; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.085, 0.13), dartMat);
      fin.position.z = -0.27;
      fin.rotation.z = (f * Math.PI) / 2;
      apfsdsRig.add(fin);
    }

    const sabotPetals: THREE.Mesh[] = [];
    for (let p = 0; p < 3; p++) {
      const ang = (p * Math.PI * 2) / 3;
      const petalGeo = new THREE.CylinderGeometry(0.052, 0.046, 0.3, 8, 1, false, ang - 0.85, 1.7);
      petalGeo.rotateX(Math.PI / 2);
      const petal = new THREE.Mesh(petalGeo, sabotPetalMat);
      petal.userData.ang = ang;
      apfsdsRig.add(petal);
      sabotPetals.push(petal);
    }
    shotGroup.add(apfsdsRig);

    const atgmRig = new THREE.Group();
    const atgmBodyMat = new THREE.MeshStandardMaterial({
      color: 0x4b5539,
      roughness: 0.45,
      metalness: 0.4,
    });
    const plumeMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const atgmBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.64, 14), atgmBodyMat);
    atgmBody.rotation.x = Math.PI / 2;
    const atgmNose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 14), atgmBodyMat);
    atgmNose.rotation.x = Math.PI / 2;
    atgmNose.position.z = 0.41;
    const atgmProbe = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.22, 8), dartMat);
    atgmProbe.rotation.x = Math.PI / 2;
    atgmProbe.position.z = 0.56;
    const atgmPlume = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.34, 10), plumeMat);
    atgmPlume.rotation.x = -Math.PI / 2;
    atgmPlume.position.z = -0.49;
    atgmRig.add(atgmBody, atgmNose, atgmProbe, atgmPlume);
    for (let f = 0; f < 2; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.22, 0.14), sabotPetalMat);
      fin.position.z = -0.24;
      fin.rotation.z = (f * Math.PI) / 2 + Math.PI / 4;
      atgmRig.add(fin);
    }
    shotGroup.add(atgmRig);
    scene.add(shotGroup);

    const impactRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const impactRing = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.18, 20), impactRingMat);
    impactRing.visible = false;
    scene.add(impactRing);

    // Pre-allocated Spall / Spark Impact Burst (Zero GC in render loop)
    const SPALL_COUNT = 16;
    const spallGeo = new THREE.BufferGeometry();
    const spallPositions = new Float32Array(SPALL_COUNT * 3);
    const spallVel = Array.from({ length: SPALL_COUNT }, (_, idx) => {
      const phi = (idx / SPALL_COUNT) * Math.PI * 2;
      const spread = 0.45 + (idx % 4) * 0.25;
      return new THREE.Vector3(Math.cos(phi) * spread, 0.35 + (idx % 3) * 0.3, Math.sin(phi) * spread);
    });
    spallGeo.setAttribute('position', new THREE.BufferAttribute(spallPositions, 3));
    const spallMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.085,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const spallPoints = new THREE.Points(spallGeo, spallMat);
    spallPoints.visible = false;
    scene.add(spallPoints);

    // Pre-allocated raycasting helpers
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const hitNormalWorld = new THREE.Vector3();
    const normalMatrix = new THREE.Matrix3();
    const rayDir = new THREE.Vector3();
    const laserOrigin = new THREE.Vector3();
    const shotStart = new THREE.Vector3();
    const shotEnd = new THREE.Vector3();
    let hasValidAim = false;
    let shotAnimProgress = -1;
    let impactFlashTimer = -1;
    let lastProbeTime = 0;
    let lastAnalysis: ProtectionAnalysisResult | null = null;

    clearProbeFnRef.current = () => {
      hasValidAim = false;
      probeSphere.visible = false;
      laserLine.visible = false;
      shotGroup.visible = false;
      impactRing.visible = false;
      spallPoints.visible = false;
      shotAnimProgress = -1;
      impactFlashTimer = -1;
    };

    const runProtectionProbe = (clientX: number, clientY: number, triggerShot: boolean) => {
      const activeBuilt = builtRef.current;
      if (!activeBuilt || activeBuilt.interactableMeshes.length === 0) return;

      const curRect = renderer.domElement.getBoundingClientRect();
      if (curRect.width <= 0 || curRect.height <= 0) return;
      pointerNdc.x = ((clientX - curRect.left) / curRect.width) * 2 - 1;
      pointerNdc.y = -((clientY - curRect.top) / curRect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(activeBuilt.interactableMeshes, false);
      if (hits.length === 0) {
        hasValidAim = false;
        probeSphere.visible = false;
        laserLine.visible = false;
        return;
      }

      const hit = hits[0];
      const mesh = hit.object as THREE.Mesh;
      const zone: ArmorZone = (mesh.userData?.armorZone as ArmorZone) || 'hull';
      const nominalMm = Number(mesh.userData?.nominalMm || 120);

      if (hit.face) {
        normalMatrix.getNormalMatrix(mesh.matrixWorld);
        hitNormalWorld.copy(hit.face.normal).applyMatrix3(normalMatrix).normalize();
      } else {
        hitNormalWorld.set(0, 1, 0);
      }

      rayDir.copy(raycaster.ray.direction).normalize();
      const cosIncidence = Math.min(1, Math.max(0.01, Math.abs(rayDir.dot(hitNormalWorld))));
      const impactAngleDeg = (Math.acos(cosIncidence) * 180) / Math.PI;

      const round =
        THREAT_ROUNDS.find((r) => r.id === selectedRoundIdRef.current) ?? THREAT_ROUNDS[0];
      const result = evaluateArmorProtectionAnalysis(
        nominalMm,
        impactAngleDeg,
        zone,
        round,
        distanceMRef.current
      );
      lastAnalysis = result;

      hasValidAim = true;
      probeSphere.position.copy(hit.point);
      probeSphereMat.color.set(result.color);
      probeSphere.visible = true;

      laserOrigin.copy(hit.point).addScaledVector(rayDir, -4.4);
      const posAttr = laserLineGeo.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, laserOrigin.x, laserOrigin.y, laserOrigin.z);
      posAttr.setXYZ(1, hit.point.x, hit.point.y, hit.point.z);
      posAttr.needsUpdate = true;
      laserLineMat.color.set(result.color);
      laserLine.visible = true;

      setProtectionHit(result);

      if (triggerShot) {
        const isAtgm = round.isHEAT || round.id === 'tow2b' || round.id === 'pg7vl';
        apfsdsRig.visible = !isAtgm;
        atgmRig.visible = isAtgm;
        for (const p of sabotPetals) {
          p.position.set(0, 0, 0.05);
          p.rotation.set(0, 0, 0);
        }

        shotStart.copy(laserOrigin);
        shotEnd.copy(hit.point);
        shotAnimProgress = 0;
        impactFlashTimer = -1;
        tracerGlowMat.color.set(result.color);
        impactRingMat.color.set(result.color);
        spallMat.color.set(result.verdict === 'ricochet' ? 0x38bdf8 : 0xfbbf24);
        shotGroup.position.copy(shotStart);
        shotGroup.lookAt(shotEnd);
        shotGroup.visible = true;
        audioManager.init();
        audioManager.playTankCannonFire();
        window.setTimeout(() => {
          if (result.verdict === 'ricochet' || result.verdict === 'non_pen') {
            audioManager.playRicochet();
          } else if (result.zone === 'era') {
            audioManager.playERABlast();
          } else {
            audioManager.playExplosion('light');
          }
        }, 280);
      }
    };

    fireTestShotFnRef.current = () => {
      if (!hasValidAim) {
        const curRect = renderer.domElement.getBoundingClientRect();
        runProtectionProbe(curRect.left + curRect.width * 0.5, curRect.top + curRect.height * 0.52, true);
      } else {
        const round =
          THREAT_ROUNDS.find((r) => r.id === selectedRoundIdRef.current) ?? THREAT_ROUNDS[0];
        const isAtgm = round.isHEAT || round.id === 'tow2b' || round.id === 'pg7vl';
        apfsdsRig.visible = !isAtgm;
        atgmRig.visible = isAtgm;
        for (const p of sabotPetals) {
          p.position.set(0, 0, 0.05);
          p.rotation.set(0, 0, 0);
        }

        shotStart.copy(laserOrigin);
        shotEnd.copy(probeSphere.position);
        shotAnimProgress = 0;
        impactFlashTimer = -1;
        tracerGlowMat.color.set(lastAnalysis?.color || '#fef08a');
        impactRingMat.color.set(lastAnalysis?.color || '#fef08a');
        shotGroup.position.copy(shotStart);
        shotGroup.lookAt(shotEnd);
        shotGroup.visible = true;
        audioManager.init();
        audioManager.playTankCannonFire();
      }
    };

    let pointerDownPos = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (inspectionModeRef.current !== 'armor') {
        if (probeSphere.visible) {
          probeSphere.visible = false;
          laserLine.visible = false;
        }
        return;
      }
      const now = performance.now();
      if (now - lastProbeTime < 65) return;
      lastProbeTime = now;
      runProtectionProbe(e.clientX, e.clientY, false);
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved < 5 && (inspectionModeRef.current === 'armor' || inspectionModeRef.current === 'exterior')) {
        runProtectionProbe(e.clientX, e.clientY, true);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    let fenceTimerId = 0;
    let disposed = false;
    let lastTs = performance.now();

    const stepAndRender = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTs) / 1000, 0.08);
      lastTs = now;

      const activeBuilt = builtRef.current;
      if (autoRotateRef.current) {
        vehicleSlot.rotation.y += dt * 0.34;
        pad.rotation.z -= dt * 0.34;
      }
      if (activeBuilt) {
        if (activeBuilt.turret) {
          activeBuilt.turret.rotation.y = THREE.MathUtils.damp(
            activeBuilt.turret.rotation.y,
            turretYawRef.current,
            8,
            dt
          );
        }
        if (activeBuilt.gunPivot) {
          activeBuilt.gunPivot.rotation.z = THREE.MathUtils.damp(
            activeBuilt.gunPivot.rotation.z,
            gunElevRef.current,
            8,
            dt
          );
        }
        for (const rad of activeBuilt.radars) {
          rad.rotation.y += dt * 2.8;
        }
        for (const r of activeBuilt.rotors) {
          r.rotation.y += dt * 28;
        }
      }

      if (desiredCamPosRef.current && desiredTargetRef.current) {
        const dampAlpha = 1 - Math.exp(-8 * dt);
        camera.position.lerp(desiredCamPosRef.current, dampAlpha);
        controls.target.lerp(desiredTargetRef.current, dampAlpha);
        if (camera.position.distanceTo(desiredCamPosRef.current) < 0.02) {
          camera.position.copy(desiredCamPosRef.current);
          controls.target.copy(desiredTargetRef.current);
          desiredCamPosRef.current = null;
          desiredTargetRef.current = null;
        }
      }

      if (shotAnimProgress >= 0) {
        shotAnimProgress += dt * 2.2;
        if (shotAnimProgress >= 1) {
          shotAnimProgress = -1;
          shotGroup.visible = false;
          impactFlashTimer = 0;
          impactRing.position.copy(shotEnd);
          impactRing.lookAt(shotStart);
          impactRing.scale.setScalar(1);
          impactRingMat.opacity = 0.95;
          impactRing.visible = true;

          const sAttr = spallGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < SPALL_COUNT; i++) {
            sAttr.setXYZ(i, shotEnd.x, shotEnd.y, shotEnd.z);
          }
          sAttr.needsUpdate = true;
          spallMat.opacity = 1;
          spallPoints.visible = true;
        } else {
          shotGroup.position.lerpVectors(shotStart, shotEnd, shotAnimProgress);
          shotGroup.lookAt(shotEnd);

          if (apfsdsRig.visible) {
            const sepT = Math.max(0, shotAnimProgress - 0.16) / 0.84;
            for (const p of sabotPetals) {
              const ang = Number(p.userData.ang || 0);
              const radial = sepT * 0.64;
              p.position.set(Math.sin(ang) * radial, Math.cos(ang) * radial, 0.05 - sepT * 0.45);
              p.rotation.x = sepT * 1.15 * Math.cos(ang);
              p.rotation.y = -sepT * 1.15 * Math.sin(ang);
            }
          }
        }
      }

      if (impactFlashTimer >= 0) {
        impactFlashTimer += dt * 3.1;
        if (impactFlashTimer >= 1) {
          impactFlashTimer = -1;
          impactRing.visible = false;
          spallPoints.visible = false;
        } else {
          impactRing.scale.setScalar(1 + impactFlashTimer * 3.6);
          impactRingMat.opacity = Math.max(0, 0.95 * (1 - impactFlashTimer));
          const sAttr = spallGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < SPALL_COUNT; i++) {
            const v = spallVel[i];
            sAttr.setXYZ(
              i,
              shotEnd.x + v.x * impactFlashTimer * 0.9,
              shotEnd.y + v.y * impactFlashTimer * 0.9 - impactFlashTimer * impactFlashTimer * 0.35,
              shotEnd.z + v.z * impactFlashTimer * 0.9
            );
          }
          sAttr.needsUpdate = true;
          spallMat.opacity = Math.max(0, 1 - impactFlashTimer);
        }
      }

      dustPoints.rotation.y += dt * 0.025;
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        fenceTimerId = afterDraw(gl, stepAndRender);
      } else {
        rafId = requestAnimationFrame(stepAndRender);
      }
    };

    const ro = new ResizeObserver(() => {
      if (!container || disposed) return;
      const r = container.getBoundingClientRect();
      const w = Math.round(r.width || container.clientWidth);
      const h = Math.round(r.height || container.clientHeight);
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    sceneReadyRef.current = true;
    renderNowRef.current = () => {
      if (!disposed) {
        controls.update();
        renderer.render(scene, camera);
      }
    };
    stepAndRender();

    return () => {
      sceneReadyRef.current = false;
      renderNowRef.current = null;
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(fenceTimerId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      if (builtRef.current) {
        vehicleSlot.remove(builtRef.current.group);
        disposeBuiltVehicle(builtRef.current);
        builtRef.current = null;
      }

      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine || (obj as THREE.Points).isPoints) {
          const m = obj as THREE.Mesh;
          if (m.geometry) disposedGeos.add(m.geometry);
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => disposedMats.add(mat));
          } else if (m.material) {
            disposedMats.add(m.material);
          }
        }
      });
      disposedGeos.forEach((g) => g.dispose());
      disposedMats.forEach((m) => m.dispose());
      floorColorMap.dispose();
      floorBumpMap.dispose();
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      vehicleSlotRef.current = null;
      fireTestShotFnRef.current = null;
      clearProbeFnRef.current = null;
    };
  }, []);

  // Swap Vehicle Mesh on Slot Without Tearing Down WebGL Context
  useEffect(() => {
    const slot = vehicleSlotRef.current;
    if (!slot || !sceneReadyRef.current) return;

    const controller = new AbortController();
    clearProbeFnRef.current?.();
    setGlbStatusNote(null);

    const spec = ARMORY_SPECS[selectedModel];
    const camoArg = selectedCamo === 'standard' ? undefined : selectedCamo;

    const mountVehicle = (nextBuilt: BuiltVehicle3D) => {
      if (controller.signal.aborted) {
        disposeBuiltVehicle(nextBuilt);
        return;
      }
      if (builtRef.current) {
        slot.remove(builtRef.current.group);
        disposeBuiltVehicle(builtRef.current);
      }
      builtRef.current = nextBuilt;
      slot.add(nextBuilt.group);
      nextBuilt.setInspectionMode(inspectionModeRef.current);
      renderNowRef.current?.();
    };

    // Always mount crisp procedural model immediately so screen is never empty/black while GLB streams
    const instantProcedural = buildVehicleModel3D(selectedModel, maxAnisoRef.current, camoArg);
    mountVehicle(instantProcedural);

    const customEntry = customGlbUrls[selectedModel];
    const registryEntry = GLB_MODEL_REGISTRY[selectedModel];
    const targetGlbUrl = customEntry?.url ?? registryEntry.url;

    if (modelSource === 'glb' && targetGlbUrl) {
      setGlbLoadingPct(1);
      loadGLBVehicleModel(targetGlbUrl, spec, selectedCamo, {
        maxAnisotropy: maxAnisoRef.current,
        onProgress: (pct) => {
          if (!controller.signal.aborted) setGlbLoadingPct(pct);
        },
        signal: controller.signal,
      })
        .then((glbBuilt) => {
          if (controller.signal.aborted) {
            disposeBuiltVehicle(glbBuilt);
            return;
          }
          setGlbLoadingPct(null);
          mountVehicle(glbBuilt);
        })
        .catch((err) => {
          if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
            return;
          }
          setGlbLoadingPct(null);
          setGlbStatusNote('GLB failed to load — showing Tactical 3D fallback');
        });
    } else {
      setGlbLoadingPct(null);
    }

    return () => {
      controller.abort();
      setGlbLoadingPct(null);
    };
  }, [selectedModel, selectedCamo, modelSource, customGlbUrls]);

  const handleGlbFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
      setGlbStatusNote('Please select a valid .glb or .gltf file');
      return;
    }

    const oldUrl = customGlbUrls[selectedModel]?.url;
    if (oldUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(oldUrl);
    }

    const blobUrl = URL.createObjectURL(file);
    setCustomGlbUrls((prev) => ({
      ...prev,
      [selectedModel]: { url: blobUrl, name: file.name },
    }));
    setModelSource('glb');
    setProtectionHit(null);
  };

  const resetCustomGlb = () => {
    const oldUrl = customGlbUrls[selectedModel]?.url;
    if (oldUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(oldUrl);
    }
    setCustomGlbUrls((prev) => {
      const next = { ...prev };
      delete next[selectedModel];
      return next;
    });
    setGlbStatusNote(null);
  };

  const spec = ARMORY_SPECS[selectedModel];
  const activeRound = THREAT_ROUNDS.find((r) => r.id === selectedRoundId) ?? THREAT_ROUNDS[0];
  const hasAnyGlbForSlot = Boolean(customGlbUrls[selectedModel] || GLB_MODEL_REGISTRY[selectedModel].url);
  const customGlb = customGlbUrls[selectedModel];
  const activeGlbLabel = customGlb
    ? `Custom: ${customGlb.name}`
    : GLB_MODEL_REGISTRY[selectedModel].url
    ? GLB_MODEL_REGISTRY[selectedModel].label
    : 'Tactical 3D (No default .GLB)';

  const renderCapabilityBar = (label: string, score: number, colorClass: string) => (
    <div key={label} className="space-y-0.5">
      <div className="flex justify-between text-[10px] font-mono">
        <span className="text-zinc-400 uppercase">{label}</span>
        <span className="text-zinc-200 font-bold tabular-nums">{score}</span>
      </div>
      <div className="w-full h-1.5 bg-zinc-800 rounded-sm overflow-hidden">
        <div className={`h-full ${colorClass}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full gap-2 text-zinc-100">
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        onChange={handleGlbFileChange}
        className="hidden"
      />

      {/* Top Showroom Bar: Vehicle Deck Switcher + Inspection + GLB Model Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {(Object.keys(ARMORY_SPECS) as ArmoryModelId[]).map((id) => {
            const item = ARMORY_SPECS[id];
            const active = selectedModel === id;
            const badgeColor =
              item.faction === 'AFU'
                ? 'text-blue-400'
                : item.faction === 'RAF'
                ? 'text-red-400'
                : 'text-amber-400';
            const hasGlb = Boolean(customGlbUrls[id] || GLB_MODEL_REGISTRY[id].url);
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSelectedModel(id);
                  setTurretYawDeg(0);
                  setGunElevDeg(id === 'paladin' || id === 'msta' ? 8 : 4);
                  setProtectionHit(null);
                  audioManager.playUIClick();
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                <span className={`text-[9px] font-black font-mono ${badgeColor}`}>{item.faction}</span>
                <span className="font-tactical">{item.name}</span>
                {hasGlb && (
                  <span className="text-[8px] px-1 py-0.2 rounded bg-cyan-500/15 text-cyan-300 font-mono">
                    GLB
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* War Thunder 3-Way Inspection Switch */}
          <div className="inline-flex rounded border border-zinc-700 bg-zinc-900 overflow-hidden">
            {(
              [
                { id: 'exterior', label: 'EXTERIOR', icon: <Box className="w-3 h-3" /> },
                { id: 'armor', label: 'ARMOR', icon: <Layers className="w-3 h-3" /> },
                { id: 'xray', label: 'X-RAY', icon: <Eye className="w-3 h-3" /> },
              ] as { id: InspectionMode; label: string; icon: React.ReactNode }[]
            ).map((modeBtn) => {
              const active = inspectionMode === modeBtn.id;
              const activeStyle =
                modeBtn.id === 'armor'
                  ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400'
                  : modeBtn.id === 'xray'
                  ? 'bg-cyan-500/25 text-cyan-300 border-cyan-400'
                  : 'bg-amber-500/25 text-amber-200 border-amber-400';
              return (
                <button
                  key={modeBtn.id}
                  type="button"
                  onClick={() => setInspectionMode(modeBtn.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold cursor-pointer border-r last:border-r-0 border-zinc-800 transition-colors ${
                    active ? activeStyle : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {modeBtn.icon}
                  <span>{modeBtn.label}</span>
                </button>
              );
            })}
          </div>

          {/* Model Source Switcher (GLB vs Tactical 3D + Custom Import) */}
          <div className="inline-flex rounded border border-zinc-700 bg-zinc-900 overflow-hidden">
            <button
              type="button"
              data-testid="armory-source-glb"
              disabled={!hasAnyGlbForSlot}
              onClick={() => setModelSource('glb')}
              className={`px-2 py-1 text-[10px] font-black font-mono cursor-pointer border-r border-zinc-800 transition-colors ${
                modelSource === 'glb' && hasAnyGlbForSlot
                  ? 'bg-cyan-500/25 text-cyan-200'
                  : hasAnyGlbForSlot
                  ? 'text-zinc-400 hover:text-zinc-200'
                  : 'text-zinc-600 cursor-not-allowed'
              }`}
            >
              REAL .GLB
            </button>
            <button
              type="button"
              data-testid="armory-source-procedural"
              onClick={() => setModelSource('procedural')}
              className={`px-2 py-1 text-[10px] font-black font-mono cursor-pointer transition-colors ${
                modelSource === 'procedural' || !hasAnyGlbForSlot
                  ? 'bg-amber-500/25 text-amber-200'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              TACTICAL 3D
            </button>
          </div>

          <button
            type="button"
            data-testid="armory-import-glb"
            onClick={() => fileInputRef.current?.click()}
            title="Upload local .GLB / .GLTF to replace this vehicle model"
            className="flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-black font-mono border bg-zinc-900 border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            <span>+ .GLB</span>
          </button>

          {customGlb && (
            <button
              type="button"
              onClick={resetCustomGlb}
              title="Restore default model for this platform"
              className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold border bg-zinc-900 border-rose-500/40 text-rose-300 hover:bg-rose-500/15 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>RESET</span>
            </button>
          )}

          {/* Dedicated 360° Turntable Start/Stop Toggle */}
          <button
            type="button"
            data-testid="armory-spin-toggle"
            onClick={() => setAutoRotate((v) => !v)}
            title="Start/Pause 360° Showroom Turntable Rotation [R]"
            className={`flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-black border cursor-pointer transition-colors ${
              autoRotate
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-amber-400'
            }`}
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <RotateCw
              className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`}
              style={{ animationDuration: '4s' }}
            />
            <span>{autoRotate ? '360° SPIN: ON' : '360° SPIN: PAUSED'}</span>
          </button>

          <button
            type="button"
            onClick={() => setHudHidden((v) => !v)}
            title="Toggle Showroom HUD [H]"
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold border bg-zinc-900 border-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>[H]</span>
          </button>
        </div>
      </div>

      {/* Main Broken Arrow-Style 3D Showroom Viewport */}
      <div className="relative flex-1 min-h-[340px] rounded-lg border border-zinc-800 bg-[#0b1018] overflow-hidden">
        <div ref={mountRef} data-testid="armory-webgl" className="absolute inset-0 w-full h-full" />

        {contextLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/90 text-center p-4 z-10">
            <Box className="w-8 h-8 text-amber-500 mb-2" />
            <div className="text-sm font-bold text-zinc-200">WebGL 3D Context Unavailable</div>
            <div className="text-xs text-zinc-400 mt-1">
              Hardware acceleration is inactive in this browser session.
            </div>
          </div>
        )}

        {glbLoadingPct !== null && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 pointer-events-none z-10 px-3 py-1 rounded bg-zinc-950/92 border border-cyan-500/50 text-[10px] font-mono text-cyan-300 shadow-lg flex items-center gap-2">
            <span>STREAMING 2K .GLB MODEL</span>
            <span className="font-black tabular-nums">{glbLoadingPct}%</span>
          </div>
        )}

        {glbStatusNote && (
          <div className="absolute top-10 left-1/2 -translate-x-1/2 pointer-events-none z-10 px-2.5 py-0.5 rounded bg-amber-950/95 border border-amber-500/50 text-[10px] font-mono text-amber-200">
            {glbStatusNote}
          </div>
        )}

        {!hudHidden && (
          <>
            {/* Top-Left Classification & Active Model Source Tag */}
            <div className="absolute top-2.5 left-3 pointer-events-none flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-amber-500 text-zinc-950 text-[10px] font-black font-mono tracking-wider">
                {spec.costCp} CP
              </span>
              <span className="px-2 py-0.5 rounded bg-zinc-950/92 border border-zinc-700 text-cyan-300 text-[10px] font-black font-mono">
                {spec.categoryLabel}
              </span>
              <span className="px-2 py-0.5 rounded bg-zinc-950/92 border border-zinc-700 text-zinc-200 text-[10px] font-bold">
                {spec.battleRating} · {spec.rank}
              </span>
              <span className="px-2 py-0.5 rounded bg-zinc-950/92 border border-cyan-500/35 text-cyan-200 text-[10px] font-mono">
                {modelSource === 'glb' && hasAnyGlbForSlot ? activeGlbLabel : 'Procedural Tactical 3D'}
              </span>
            </div>

            {/* Top-Right Camera Angle Presets + Camo Swatch Strip */}
            <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'three_quarter', label: '3/4' },
                    { id: 'side', label: 'SIDE' },
                    { id: 'top', label: 'TOP' },
                    { id: 'rear', label: 'REAR' },
                    { id: 'low', label: 'LOW' },
                  ] as { id: CameraPreset; label: string }[]
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyCameraPreset(p.id)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      cameraPreset === p.id
                        ? 'bg-amber-500 text-zinc-950 border-amber-300'
                        : 'bg-zinc-950/92 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {selectedModel !== 'fpv_drone' && (
                <div className="flex items-center gap-1 bg-zinc-950/92 border border-zinc-800 rounded px-2 py-1">
                  <Palette className="w-3 h-3 text-amber-400 mr-0.5" />
                  {CAMO_OPTIONS.map((c) => {
                    const active = selectedCamo === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCamo(c.id)}
                        title={`Livery: ${c.label}`}
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-xs border border-black/50"
                          style={{ backgroundColor: c.swatch }}
                        />
                        <span className="hidden lg:inline">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {inspectionMode === 'armor' && (
              <div className="absolute bottom-2.5 left-2.5 pointer-events-none bg-zinc-950/92 border border-emerald-500/40 rounded px-2.5 py-1.5 text-[10px] space-y-1 shadow-xl">
                <div className="font-black text-emerald-300 tracking-wider uppercase font-tactical">
                  RHA ARMOR HEATMAP · HOVER OR CLICK TO SHOOT
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-zinc-200">
                  <span className="flex items-center gap-1">
                    <span
                      className={`w-2 h-2 rounded-sm inline-block ${
                        spec.isLightHull ? 'bg-[#84cc16]' : 'bg-[#ef4444]'
                      }`}
                    />
                    {spec.isLightHull ? 'Light Turret' : 'Heavy Turret'}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-[#ec4899] inline-block" /> ERA
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-[#f97316] inline-block" /> Mantlet
                  </span>
                  <span className="flex items-center gap-1">
                    <span
                      className={`w-2 h-2 rounded-sm inline-block ${
                        spec.isLightHull ? 'bg-[#22c55e]' : 'bg-[#eab308]'
                      }`}
                    />
                    {spec.isLightHull ? 'Light Hull' : 'Glacis'}
                  </span>
                </div>
              </div>
            )}

            {inspectionMode === 'xray' && (
              <div className="absolute bottom-2.5 left-2.5 pointer-events-none bg-zinc-950/92 border border-cyan-500/40 rounded px-2.5 py-1.5 text-[10px] space-y-1 shadow-xl">
                <div className="font-black text-cyan-300 tracking-wider uppercase font-tactical">
                  X-RAY INTERNAL MODULES
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-zinc-200">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-[#22c55e] inline-block" /> Crew
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-[#ef4444] inline-block" /> Ammo Rack
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-[#f59e0b] inline-block" /> Engine
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-[#38bdf8] inline-block" /> Gun Breech
                  </span>
                </div>
              </div>
            )}

            {/* Detailed Ballistic Penetration Verdict Card */}
            {protectionHit && (
              <div
                data-testid="armory-pen-card"
                className="absolute bottom-2.5 right-2.5 pointer-events-none px-3 py-2 rounded border bg-zinc-950/95 shadow-xl text-[10px] font-mono space-y-0.5 max-w-[360px]"
                style={{ borderColor: protectionHit.color }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="uppercase text-zinc-400">
                    {protectionHit.zone} · {protectionHit.impactAngleDeg}° OBLIQUITY
                  </span>
                  <span className="font-black uppercase" style={{ color: protectionHit.color }}>
                    {protectionHit.verdict.replace('_', '-')}
                  </span>
                </div>
                <div className="text-zinc-200 flex items-center justify-between gap-3">
                  <span>
                    RHA {protectionHit.nominalArmorMm}mm → LOS {protectionHit.effectiveLosMm}mm
                    {protectionHit.eraBonusMm > 0 ? ` (+${protectionHit.eraBonusMm} ERA)` : ''}
                  </span>
                  <span className="text-amber-300">
                    PEN {protectionHit.shellPenMm}mm @ {protectionHit.distanceM}m
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[9px]">
                  <span style={{ color: protectionHit.color }} className="font-bold">
                    {protectionHit.summary}
                  </span>
                  <span className="text-zinc-400 shrink-0">SPALL: {protectionHit.spallRisk}</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {!hudHidden && (
        <div className="space-y-1.5">
          {/* Unified Ballistic Ammo Pen & Turret Traverse Bar */}
          <div className="flex flex-wrap items-center gap-3 bg-zinc-900/95 border border-zinc-800 rounded-lg px-3 py-1.5 text-[11px]">
            <div className="flex items-center gap-2 flex-wrap">
              <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <select
                aria-label="Threat ammunition"
                value={selectedRoundId}
                onChange={(e) => setSelectedRoundId(e.target.value)}
                className="bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[10px] font-mono text-zinc-200"
              >
                {THREAT_ROUNDS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label} ({r.penetrationMm}mm {r.caliber})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5 min-w-[140px]">
                <span className="text-zinc-400 font-bold text-[10px] shrink-0">RANGE</span>
                <input
                  aria-label="Engagement distance meters"
                  type="range"
                  min={0}
                  max={3000}
                  step={100}
                  value={distanceM}
                  onChange={(e) => setDistanceM(Number(e.target.value))}
                  className="w-24 accent-emerald-400 cursor-pointer"
                />
                <span className="tabular-nums font-mono text-emerald-300 text-[10px] w-11 text-right">
                  {distanceM}m
                </span>
              </div>

              <button
                type="button"
                data-testid="armory-test-shot"
                onClick={() => fireTestShotFnRef.current?.()}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-[10px] cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3 h-3" /> TEST SHOT ({activeRound.isHEAT ? 'ATGM' : 'SABOT'})
              </button>
            </div>

            {spec.hasTurret && (
              <>
                <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                  <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-zinc-400 font-bold shrink-0 text-[10px]">TURRET</span>
                  <input
                    aria-label="Turret azimuth degrees"
                    type="range"
                    min={-180}
                    max={180}
                    value={turretYawDeg}
                    onChange={(e) => setTurretYawDeg(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <span className="tabular-nums font-mono text-amber-300 w-9 text-right text-[10px]">
                    {turretYawDeg}°
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                  <Crosshair className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="text-zinc-400 font-bold shrink-0 text-[10px]">GUN</span>
                  <input
                    aria-label="Gun elevation degrees"
                    type="range"
                    min={-5}
                    max={42}
                    value={gunElevDeg}
                    onChange={(e) => setGunElevDeg(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <span className="tabular-nums font-mono text-cyan-300 w-8 text-right text-[10px]">
                    {gunElevDeg}°
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Compact Bottom Telemetry Deck */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-zinc-900/95 border border-zinc-800 rounded-lg px-3 py-2 text-[11px]">
            <div className="md:col-span-3 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-amber-400 uppercase">{spec.categoryLabel}</span>
                <span className="text-[10px] font-mono font-bold text-zinc-300">{spec.costCp} CP</span>
              </div>
              <div className="text-sm font-black font-tactical text-zinc-100 leading-tight">{spec.name}</div>
              <div className="text-[10px] text-zinc-400">{spec.role}</div>
            </div>

            <div className="md:col-span-3 border-t md:border-t-0 md:border-l border-zinc-800 pt-1.5 md:pt-0 md:pl-3 space-y-0.5">
              <div className="text-[9px] text-emerald-400 font-bold uppercase">ARMOR</div>
              <div className="text-[10px] text-zinc-200 leading-snug">{spec.armorFront}</div>
              <div className="text-[9px] text-zinc-400 truncate">{spec.era}</div>
            </div>

            <div className="md:col-span-2 border-t md:border-t-0 md:border-l border-zinc-800 pt-1.5 md:pt-0 md:pl-3 space-y-0.5">
              <div className="text-[9px] text-rose-400 font-bold uppercase">ARMAMENT</div>
              <div className="text-[10px] text-zinc-200 leading-snug">{spec.weapon}</div>
              <div className="text-[9px] text-cyan-300 truncate">{spec.reloadSummary}</div>
            </div>

            <div className="md:col-span-2 border-t md:border-t-0 md:border-l border-zinc-800 pt-1.5 md:pt-0 md:pl-3 space-y-0.5">
              <div className="text-[9px] text-sky-400 font-bold uppercase">MOBILITY & OPTICS</div>
              <div className="text-[10px] text-zinc-200 leading-snug">{spec.speed}</div>
              <div className="text-[9px] text-zinc-400 truncate">{spec.opticsRange}</div>
            </div>

            <div className="md:col-span-2 border-t md:border-t-0 md:border-l border-zinc-800 pt-1.5 md:pt-0 md:pl-3 grid grid-cols-2 gap-x-2 gap-y-1 content-center">
              {renderCapabilityBar('Fire', spec.firepowerScore, 'bg-rose-500')}
              {renderCapabilityBar('Armor', spec.armorScore, 'bg-emerald-500')}
              {renderCapabilityBar('Speed', spec.mobilityScore, 'bg-amber-400')}
              {renderCapabilityBar('Optics', spec.opticsScore, 'bg-cyan-400')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
