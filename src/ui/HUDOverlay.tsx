// Tactical RTS HUD Overlay: Top Tickets Bar, Support Abilities, Minimap, Selected Unit Card & Reinforcements Dock

import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/GameEngine';
import { UNIT_DEFINITIONS, UnitDef } from '../data/units';
import { FACTIONS, SupportAbilityDef } from '../data/factions';
import { UnitEntity } from '../entities/UnitEntity';
import { Crosshair, Bomb, Radar, Plane, Shield, AlertTriangle, Radio, Box, LocateFixed, MessageSquare, ShieldAlert, Send } from 'lucide-react';
import { ArmoryModelId, mapUnitDefIdToArmoryModel } from '../three/VehicleModels3D';
import { useAuth } from '../contexts/AuthContext';
import type { ChatMessagePayload } from '../multiplayer/roomProtocol';

interface HUDOverlayProps {
  engine: GameEngine;
  onlineRoomCode?: string | null;
  chatMessages?: ChatMessagePayload[];
  onSendChat?: (text: string) => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onOpenAdmin?: () => void;
  onInspectArmoryModel?: (modelId: ArmoryModelId) => void;
}

export const HUDOverlay: React.FC<HUDOverlayProps> = ({
  engine,
  onlineRoomCode,
  chatMessages = [],
  onSendChat,
  onOpenSettings,
  onOpenTutorial,
  onOpenAdmin,
  onInspectArmoryModel
}) => {
  const { profile } = useAuth();
  const [, setTick] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [showChat, setShowChat] = useState(false);
  const [showAdminDrawer, setShowAdminDrawer] = useState(false);
  const [localChat, setLocalChat] = useState<ChatMessagePayload[]>([
    {
      id: 'init-hq',
      sender: 'HQ-ACTUAL',
      faction: 'HQ',
      text: 'Tactical frequency active. Press [C] anytime for battle comms.',
      timestamp: Date.now(),
    },
  ]);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isMinimapDraggingRef = useRef(false);

  const isAdminOrMod = profile?.role === 'admin' || profile?.role === 'moderator';

  useEffect(() => {
    engine.onHudUpdate = () => {
      setTick(t => (t + 1) % 10000);
    };
    return () => {
      engine.onHudUpdate = undefined;
    };
  }, [engine]);

  // Toggle In-Game Comms Chat on [C] key when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowChat((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Minimap rendering
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mw = canvas.width;
    const mh = canvas.height;
    const worldW = engine.currentMap.width;
    const worldH = engine.currentMap.height;
    const scaleX = mw / worldW;
    const scaleY = mh / worldH;

    ctx.fillStyle = '#0d100d';
    ctx.fillRect(0, 0, mw, mh);

    // Draw forest & building terrain signatures on radar
    for (const obs of engine.currentMap.obstacles) {
      if (obs.type === 'tree_cluster') {
        ctx.fillStyle = 'rgba(22, 101, 52, 0.55)';
        ctx.fillRect((obs.x - obs.width / 2) * scaleX, (obs.y - obs.height / 2) * scaleY, Math.max(3, obs.width * scaleX), Math.max(3, obs.height * scaleY));
      } else if (obs.type === 'building') {
        ctx.fillStyle = 'rgba(113, 113, 122, 0.7)';
        ctx.fillRect((obs.x - obs.width / 2) * scaleX, (obs.y - obs.height / 2) * scaleY, Math.max(2, obs.width * scaleX), Math.max(2, obs.height * scaleY));
      }
    }

    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.5;
    for (const r of engine.currentMap.roads) {
      if (r.points.length > 1) {
        ctx.beginPath();
        ctx.moveTo(r.points[0].x * scaleX, r.points[0].y * scaleY);
        for (let i = 1; i < r.points.length; i++) {
          ctx.lineTo(r.points[i].x * scaleX, r.points[i].y * scaleY);
        }
        ctx.stroke();
      }
    }

    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 4;
    for (const riv of engine.currentMap.rivers) {
      ctx.beginPath();
      ctx.moveTo(riv.points[0].x * scaleX, riv.points[0].y * scaleY);
      for (let i = 1; i < riv.points.length; i++) {
        ctx.lineTo(riv.points[i].x * scaleX, riv.points[i].y * scaleY);
      }
      ctx.stroke();

      for (const b of riv.bridges) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect((b.x - b.width / 2) * scaleX, (b.y - b.height / 2) * scaleY, Math.max(4, b.width * scaleX), Math.max(3, b.height * scaleY));
      }
    }

    for (const obj of engine.objectives) {
      ctx.fillStyle = obj.currentOwner === 'AFU' ? '#3b82f6' : obj.currentOwner === 'RAF' ? '#dc2626' : '#a1a1aa';
      ctx.beginPath();
      ctx.arc(obj.x * scaleX, obj.y * scaleY, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const uav of engine.reconUAVs) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(uav.x * scaleX, uav.y * scaleY, uav.radius * scaleX, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const u of engine.units) {
      if (u.damageState === 'destroyed') continue;
      ctx.fillStyle = u.isSelected ? '#22c55e' : u.faction === 'AFU' ? '#60a5fa' : '#f87171';
      ctx.fillRect(u.x * scaleX - 1.5, u.y * scaleY - 1.5, 3, 3);
    }

    if (engine.activeDrone) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(engine.activeDrone.x * scaleX, engine.activeDrone.y * scaleY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const ad of engine.aiDrones) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(ad.x * scaleX, ad.y * scaleY, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const camLeft = (engine.camera.x - engine.camera.viewportWidth / 2 / engine.camera.zoom) * scaleX;
    const camTop = (engine.camera.y - engine.camera.viewportHeight / 2 / engine.camera.zoom) * scaleY;
    const camW = (engine.camera.viewportWidth / engine.camera.zoom) * scaleX;
    const camH = (engine.camera.viewportHeight / engine.camera.zoom) * scaleY;

    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(camLeft, camTop, camW, camH);
  });

  const minimapClientToWorld = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(engine.currentMap.width, ((clientX - rect.left) / rect.width) * engine.currentMap.width));
    const y = Math.max(0, Math.min(engine.currentMap.height, ((clientY - rect.top) / rect.height) * engine.currentMap.height));
    return { x, y };
  };

  const handleMinimapMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = minimapClientToWorld(e.clientX, e.clientY);
    if (!pos) return;
    if (e.button === 2) {
      e.preventDefault();
      engine.issueMoveOrder(pos.x, pos.y, e.shiftKey);
      return;
    }
    if (e.button === 0) {
      isMinimapDraggingRef.current = true;
      engine.camera.setCenter(pos.x, pos.y, false);
    }
  };

  const handleMinimapMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isMinimapDraggingRef.current) return;
    const pos = minimapClientToWorld(e.clientX, e.clientY);
    if (pos) engine.camera.setCenter(pos.x, pos.y, false);
  };

  const handleMinimapMouseUp = () => {
    isMinimapDraggingRef.current = false;
  };

  const selectedUnits = engine.units.filter(u => u.isSelected && u.faction === engine.playerFaction && u.damageState !== 'destroyed');
  const primarySelected =
    selectedUnits.length > 0
      ? selectedUnits.reduce((best, cur) => (cur.def.cost > best.def.cost ? cur : best))
      : null;
  const inspectedEnemy = engine.inspectedEnemyUnitId
    ? engine.units.find(u => u.id === engine.inspectedEnemyUnitId && u.damageState !== 'destroyed') || null
    : null;
  const displayUnit: UnitEntity | null = primarySelected || inspectedEnemy;
  const isEnemyPreview = !primarySelected && Boolean(inspectedEnemy);

  const playerRosterIds =
    engine.playerFaction === 'AFU'
      ? ['afu_rifle_squad', 'afu_at_team', 'afu_m2_bradley', 'afu_t64bv', 'afu_gepard', 'afu_paladin']
      : ['raf_rifle_squad', 'raf_at_team', 'raf_bmp2', 'raf_t80bvm', 'raf_tunguska', 'raf_msta'];

  const supportAbilities = FACTIONS[engine.playerFaction].supportAbilities;

  const matchSeconds = Math.max(0, engine.ticketState.matchDurationSeconds - engine.ticketState.matchElapsedSeconds);
  const mins = Math.floor(matchSeconds / 60);
  const secs = Math.floor(matchSeconds % 60);
  const timeFormatted = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

  const renderAbilityIcon = (iconName: string) => {
    switch (iconName) {
      case 'crosshair':
        return <Crosshair className="w-4 h-4" />;
      case 'bomb':
        return <Bomb className="w-4 h-4" />;
      case 'radar':
        return <Radar className="w-4 h-4" />;
      case 'plane':
        return <Plane className="w-4 h-4" />;
      default:
        return <Shield className="w-4 h-4" />;
    }
  };

  if (engine.viewMode === 'drone' && engine.activeDrone) {
    return (
      <div className="fixed inset-0 pointer-events-none select-none z-10 font-mono text-zinc-100 flex flex-col justify-between p-4">
        <header className="flex justify-between items-center pointer-events-auto">
          <div className="hud-panel border-emerald-800/70 px-3 py-1.5 rounded flex items-center space-x-2 text-xs">
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-tactical font-bold text-emerald-400 tracking-wider">5.8GHz FPV TELEMETRY LINK · PG-7VL ARMED</span>
          </div>

          <button
            onClick={() => engine.setViewMode('tactical')}
            className="hud-chamfer px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-tactical font-bold cursor-pointer transition-transform active:scale-95"
          >
            EXIT TO TACTICAL [ESC / F]
          </button>
        </header>

        <footer className="text-center pb-2">
          <div className="inline-block hud-panel px-4 py-1.5 rounded text-xs text-amber-300 font-bold">
            WASD: FLY/PITCH · Q/E: STRAFE · SPACE / LEFT CLICK: DIVE STRIKE · SHIFT/CTRL: ALTITUDE
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 pointer-events-none select-none z-10 font-sans text-zinc-100 flex flex-col justify-between">
      {/* ================= TOP BAR STATUS CLUSTER ================= */}
      <header className="p-3 flex items-start justify-between gap-2">
        {/* Left: Sector & Resources */}
        <div className="pointer-events-auto hud-panel p-2.5 rounded flex items-center space-x-4">
          <div className="border-r border-zinc-800 pr-3">
            <span className="text-[10px] font-tactical text-zinc-400 block tracking-widest font-bold">
              {engine.isOnlineMatch && onlineRoomCode ? `ONLINE ROOM ${onlineRoomCode}` : 'SKIRMISH SECTOR'}
            </span>
            <span className="text-xs font-tactical font-bold text-amber-400 truncate max-w-[180px] block">{engine.currentMap.name}</span>
          </div>

          <div className="flex items-center space-x-3 text-xs">
            <div>
              <span className="text-[10px] text-zinc-400 block font-bold">COMMAND POINTS</span>
              <span className="text-sm font-bold text-emerald-400 tabular-nums">
                {Math.floor(engine.playerEconomy.commandPoints)}{' '}
                <span className="text-[10px] text-zinc-400 font-normal">CP (+{engine.playerEconomy.incomeRatePerSec}/s)</span>
              </span>
            </div>

            <div className="border-l border-zinc-800 pl-3">
              <span className="text-[10px] text-zinc-400 block font-bold">POPULATION</span>
              <span className="text-sm font-bold text-zinc-200 tabular-nums">
                {engine.playerEconomy.currentPopulation} / {engine.playerEconomy.maxPopulation}
              </span>
            </div>
          </div>
        </div>

        {/* Center: War Thunder Segmented Ticket Bleed Bar + [A][B][C] Capture Diamonds */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          <div className="hud-panel px-4 py-1.5 rounded flex items-center gap-3">
            {/* AFU Blue Ticket Segment */}
            <div className="flex items-center gap-2">
              <div className="text-right">
                <span className="text-[9px] font-tactical text-blue-400 font-bold block tracking-wider">AFU</span>
                <span data-testid="afu-tickets" className="text-sm font-mono font-bold text-blue-400 tabular-nums leading-none">
                  {Math.max(0, Math.ceil(engine.ticketState.AFU))}
                </span>
              </div>
              <div className="w-24 sm:w-28 h-2.5 bg-zinc-900 border border-zinc-700 rounded-sm overflow-hidden flex justify-end">
                <div
                  className="h-full bg-blue-500 transition-[width]"
                  style={{
                    width: `${Math.max(0, Math.min(100, (engine.ticketState.AFU / Math.max(1, engine.matchRules.startingTickets)) * 100))}%`
                  }}
                />
              </div>
            </div>

            <div className="text-center px-2 border-x border-zinc-800">
              <span className="text-[8px] font-tactical text-zinc-500 font-bold block leading-none">TIME</span>
              <span className="text-sm font-mono font-bold text-zinc-200 tracking-wider tabular-nums">{timeFormatted}</span>
            </div>

            {/* RAF Red Ticket Segment */}
            <div className="flex items-center gap-2">
              <div className="w-24 sm:w-28 h-2.5 bg-zinc-900 border border-zinc-700 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-[width]"
                  style={{
                    width: `${Math.max(0, Math.min(100, (engine.ticketState.RAF / Math.max(1, engine.matchRules.startingTickets)) * 100))}%`
                  }}
                />
              </div>
              <div className="text-left">
                <span className="text-[9px] font-tactical text-red-400 font-bold block tracking-wider">RAF</span>
                <span data-testid="raf-tickets" className="text-sm font-mono font-bold text-red-400 tabular-nums leading-none">
                  {Math.max(0, Math.ceil(engine.ticketState.RAF))}
                </span>
              </div>
            </div>
          </div>

          {/* War Thunder Objective Capture Diamonds [A] [B] [C] */}
          <div className="flex items-center gap-3">
            {engine.objectives.map((obj, idx) => {
              const letter = obj.codeName ? obj.codeName[0].toUpperCase() : String.fromCharCode(65 + idx);
              const diamondColor =
                obj.currentOwner === 'AFU'
                  ? 'bg-blue-600/90 border-blue-300 text-white'
                  : obj.currentOwner === 'RAF'
                  ? 'bg-red-600/90 border-red-300 text-white'
                  : 'bg-zinc-900/95 border-zinc-500 text-zinc-200';
              const capPercent = Math.min(100, Math.abs(obj.captureProgress));
              return (
                <button
                  key={obj.id}
                  type="button"
                  onClick={() => engine.camera.setCenter(obj.x, obj.y, false)}
                  title={`${obj.name} (${obj.currentOwner}) — Click to pan`}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group"
                >
                  <div
                    className={`relative w-6 h-6 rotate-45 border-2 flex items-center justify-center shadow transition-transform group-hover:scale-110 ${diamondColor} ${
                      obj.isContested ? 'ring-2 ring-amber-400' : ''
                    }`}
                  >
                    <span className="-rotate-45 text-[10px] font-tactical font-bold">{letter}</span>
                  </div>
                  {capPercent > 1 && capPercent < 100 && (
                    <div className="w-7 h-1 bg-zinc-900 rounded-full overflow-hidden border border-zinc-700 mt-0.5">
                      <div
                        className={`h-full ${obj.captureProgress > 0 ? 'bg-blue-400' : 'bg-red-400'}`}
                        style={{ width: `${capPercent}%` }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Quick Utilities */}
        <div className="pointer-events-auto flex items-center space-x-2">
          {engine.activeDrone && engine.viewMode === 'tactical' && (
            <button
              onClick={() => engine.setViewMode('drone')}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold rounded shadow border border-amber-300 cursor-pointer"
            >
              PILOT FPV [F]
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-2 rounded border text-xs font-bold cursor-pointer ${
              showChat
                ? 'bg-emerald-700 border-emerald-500 text-white'
                : 'bg-zinc-900/95 hover:bg-zinc-800 border-zinc-700 text-emerald-300'
            }`}
            title="Toggle Tactical Battle Comms [C]"
          >
            <MessageSquare className="w-3.5 h-3.5" /> COMMS [C] (
            {engine.isOnlineMatch ? chatMessages.length : localChat.length})
          </button>

          {isAdminOrMod && (
            <button
              type="button"
              onClick={() => setShowAdminDrawer((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-2 rounded border text-xs font-bold cursor-pointer ${
                showAdminDrawer
                  ? 'bg-red-700 border-red-400 text-white'
                  : 'bg-red-950/90 hover:bg-red-900 border-red-700 text-red-200'
              }`}
              title="Open In-Game Admin / Mod Command Panel"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> ADMIN
            </button>
          )}

          <button
            onClick={onOpenTutorial}
            className="p-2 bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white rounded cursor-pointer text-xs"
          >
            MANUAL
          </button>
          <button
            onClick={onOpenSettings}
            className="p-2 bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white rounded cursor-pointer text-xs"
          >
            SETTINGS
          </button>
          <button
            onClick={() => engine.setMatchState('paused')}
            className="p-2 bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white rounded cursor-pointer text-xs"
          >
            PAUSE
          </button>
        </div>
      </header>

      {/* War Thunder Live Top-Right Kill-Feed */}
      {engine.killFeed.length > 0 && (
        <div className="self-end mr-3 flex flex-col items-end gap-1 pointer-events-none">
          {engine.killFeed.map((kf) => (
            <div
              key={kf.id}
              className="bg-zinc-950/90 border border-zinc-800 px-2.5 py-1 rounded text-[10px] flex items-center gap-1.5 shadow"
            >
              <span className={kf.attackerFaction === 'AFU' ? 'text-blue-400 font-bold' : 'text-red-400 font-bold'}>
                {kf.attackerName}
              </span>
              <span className="text-zinc-500 text-[9px]">[{kf.weaponName}]</span>
              <span className="text-zinc-400">▸</span>
              <span className={kf.victimFaction === 'AFU' ? 'text-blue-300 font-bold' : 'text-red-300 font-bold'}>
                {kf.victimName}
              </span>
              {kf.isAmmoExplosion && (
                <span className="px-1 py-0.2 bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[8px] font-black rounded">
                  AMMO
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* In-Game Admin / Mod Command Drawer */}
      {isAdminOrMod && showAdminDrawer && (
        <div className="self-end mr-3 pointer-events-auto w-72 bg-zinc-950/95 border border-red-700/70 rounded p-2.5 shadow-2xl text-xs space-y-2">
          <div className="flex justify-between items-center border-b border-zinc-800 pb-1">
            <span className="text-[10px] font-black text-red-400 flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" /> COMMAND MODERATION ({profile?.role?.toUpperCase()})
            </span>
            <button
              type="button"
              onClick={() => setShowAdminDrawer(false)}
              className="text-zinc-400 hover:text-white cursor-pointer text-[10px]"
            >
              CLOSE
            </button>
          </div>
          {onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full py-1.5 bg-red-600 hover:bg-red-500 text-white font-black text-[11px] rounded cursor-pointer"
            >
              OPEN FULL USER & LOG CONSOLE
            </button>
          )}
          {!engine.isOnlineMatch && (
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-zinc-800 text-[10px]">
              <button
                type="button"
                onClick={() => engine.adminGrantCp(500)}
                className="py-1 px-2 bg-zinc-900 hover:bg-zinc-800 border border-emerald-700/60 text-emerald-300 font-bold rounded cursor-pointer"
              >
                +500 CP
              </button>
              <button
                type="button"
                onClick={() => engine.adminAdjustTickets(engine.aiFaction, -25)}
                className="py-1 px-2 bg-zinc-900 hover:bg-zinc-800 border border-amber-700/60 text-amber-300 font-bold rounded cursor-pointer"
              >
                -25 ENEMY TKT
              </button>
              <button
                type="button"
                onClick={() => engine.adminAdjustTickets(engine.playerFaction, 25)}
                className="py-1 px-2 bg-zinc-900 hover:bg-zinc-800 border border-blue-700/60 text-blue-300 font-bold rounded cursor-pointer"
              >
                +25 ALLY TKT
              </button>
              <button
                type="button"
                onClick={() => engine.adminCaptureObjectives(engine.playerFaction)}
                className="py-1 px-2 bg-zinc-900 hover:bg-zinc-800 border border-cyan-700/60 text-cyan-300 font-bold rounded cursor-pointer"
              >
                CAP ALL ZONES
              </button>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Battle Comms Chat Drawer (Works in BOTH Online PvP & Offline Skirmish) */}
      {showChat && (
        <div
          data-testid="comms-chat-drawer"
          className="self-end mr-3 pointer-events-auto w-76 bg-zinc-950/95 border border-zinc-800 rounded p-2.5 shadow-2xl text-xs"
        >
          <div className="flex justify-between items-center border-b border-zinc-800 pb-1 mb-1.5">
            <span className="text-[10px] font-black text-emerald-400">
              {engine.isOnlineMatch && onlineRoomCode
                ? `PVP SQUAD COMMS · ${onlineRoomCode}`
                : 'TACTICAL RADIO COMMS'}
            </span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="text-zinc-400 hover:text-white cursor-pointer text-[10px]"
            >
              CLOSE
            </button>
          </div>
          <div className="h-32 overflow-y-auto space-y-1 mb-2 text-[11px]">
            {(engine.isOnlineMatch ? chatMessages : localChat).map((m) => (
              <div key={m.id}>
                <b
                  className={
                    m.faction === 'AFU'
                      ? 'text-blue-400'
                      : m.faction === 'RAF'
                      ? 'text-red-400'
                      : 'text-amber-400'
                  }
                >
                  [{m.sender}]:
                </b>{' '}
                <span className="text-zinc-200">{m.text}</span>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = chatInput.trim();
              if (!clean) return;
              if (engine.isOnlineMatch && onSendChat) {
                onSendChat(clean);
              } else {
                const senderName = profile?.displayName || `${engine.playerFaction} CMDR`;
                setLocalChat((prev) => [
                  ...prev.slice(-30),
                  {
                    id: `loc-${Date.now()}`,
                    sender: senderName,
                    faction: engine.playerFaction,
                    text: clean,
                    timestamp: Date.now(),
                  },
                ]);
              }
              setChatInput('');
            }}
            className="flex gap-1"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setShowChat(false);
                  e.currentTarget.blur();
                }
              }}
              placeholder={engine.isOnlineMatch ? 'Squad message...' : 'Broadcast radio log...'}
              className="flex-1 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-[11px] text-zinc-100"
            />
            <button
              type="submit"
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black rounded text-[10px] flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-2.5 h-2.5" /> TX
            </button>
          </form>
        </div>
      )}

      {/* Pending Support or Attack-Move Targeting Banner */}
      {engine.pendingSupportAbility && (
        <div className="self-center pointer-events-auto bg-amber-950/95 border border-amber-500 text-amber-200 px-4 py-1.5 rounded shadow-xl flex items-center space-x-3 text-xs">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <span className="font-bold">
            SELECT TARGET COORDINATES FOR {engine.pendingSupportAbility.name.toUpperCase()} (LEFT CLICK MAP · RIGHT CLICK / ESC TO CANCEL)
          </span>
          <button
            onClick={() => engine.cancelPendingAbility()}
            className="px-2 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            CANCEL
          </button>
        </div>
      )}

      {!engine.pendingSupportAbility && engine.isAttackMoveMode && (
        <div className="self-center pointer-events-auto bg-red-950/95 border border-red-500 text-red-200 px-4 py-1.5 rounded shadow-xl flex items-center space-x-3 text-xs">
          <Crosshair className="w-4 h-4 text-red-400" />
          <span className="font-bold">
            ATTACK-MOVE DESTINATION ACTIVE — LEFT CLICK TARGET ZONE (RIGHT CLICK / ESC TO CANCEL)
          </span>
          <button
            onClick={() => engine.toggleAttackMoveMode()}
            className="px-2 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            CANCEL
          </button>
        </div>
      )}

      {/* ================= BOTTOM COMMAND & MINIMAP DOCK ================= */}
      <footer className="p-3 flex items-end justify-between space-x-3">
        {/* Left: Selected / Inspected Unit Card, Control Groups & Direct Commands */}
        <div className="pointer-events-auto hud-panel p-3 rounded w-80 min-h-[168px] flex flex-col justify-between">
          {/* Quick Control Groups & Select-All Strip */}
          <div className="flex items-center justify-between gap-1 border-b border-zinc-800/80 pb-1.5 mb-1.5 text-[9px] font-mono">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((g) => {
                const count = (engine.controlGroups[g] || []).filter((id) =>
                  engine.units.some((u) => u.id === id && u.damageState !== 'destroyed')
                ).length;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => (count > 0 ? engine.selectControlGroup(g) : engine.assignControlGroup(g))}
                    title={count > 0 ? `Select Group ${g} (Ctrl+${g} to overwrite)` : `Assign selected to Group ${g} (Ctrl+${g})`}
                    className={`px-1.5 py-0.5 rounded border font-bold cursor-pointer ${
                      count > 0
                        ? 'bg-emerald-950/70 border-emerald-600 text-emerald-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {g}{count > 0 ? `:${count}` : ''}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => engine.selectAllPlayerUnits()}
                className="px-1.5 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-bold cursor-pointer"
                title="Select all live combat units (Ctrl+A)"
              >
                ALL
              </button>
              <button
                type="button"
                onClick={() => engine.centerCameraOnForce()}
                className="p-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 cursor-pointer"
                title="Center camera on selected unit or FOB (H)"
              >
                <LocateFixed className="w-3 h-3" />
              </button>
            </div>
          </div>

          {displayUnit ? (
            <div>
              <div className="flex justify-between items-start border-b border-zinc-800 pb-1.5 mb-1.5">
                <div>
                  <span className="text-[10px] font-tactical text-zinc-400 font-bold uppercase">
                    {isEnemyPreview ? `HOSTILE RECON · ${displayUnit.faction}` : `${displayUnit.def.category} · ${displayUnit.faction}`}
                    {selectedUnits.length > 1 ? ` (${selectedUnits.length} SELECTED)` : ''}
                  </span>
                  <h4 className="text-sm font-tactical font-bold text-zinc-100">{displayUnit.def.name}</h4>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded uppercase ${
                      displayUnit.damageState === 'operational'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : displayUnit.damageState === 'damaged'
                        ? 'bg-amber-950 text-amber-400 border border-amber-800'
                        : 'bg-red-950 text-red-400 border border-red-800'
                    }`}
                  >
                    {displayUnit.damageState.replace('_', ' ')}
                  </span>
                  {onInspectArmoryModel && displayUnit.def.category !== 'infantry' && (
                    <button
                      type="button"
                      onClick={() => onInspectArmoryModel(mapUnitDefIdToArmoryModel(displayUnit.defId))}
                      className="flex items-center gap-1 text-[9px] font-tactical font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      <Box className="w-2.5 h-2.5" /> 3D MODEL
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 mb-2 text-[11px]">
                <div className="flex justify-between text-zinc-400">
                  <span className="font-tactical">HULL VITALITY</span>
                  <span className="font-mono tabular-nums font-bold text-zinc-200">
                    {displayUnit.health} / {displayUnit.maxHealth}
                    {displayUnit.def.hasERA ? ` · ERA ${displayUnit.eraTilesRemaining}` : ''}
                  </span>
                </div>
                <div className="w-full bg-zinc-800 h-1.5 rounded overflow-hidden">
                  <div
                    className={`h-full transition-[width] ${
                      displayUnit.health / displayUnit.maxHealth > 0.5
                        ? 'bg-emerald-500'
                        : displayUnit.health / displayUnit.maxHealth > 0.25
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${(displayUnit.health / displayUnit.maxHealth) * 100}%` }}
                  />
                </div>

                {/* Reactive ERA Brick Strip Visual */}
                {displayUnit.def.hasERA && (
                  <div className="flex items-center gap-0.5 pt-0.5" title="Explosive Reactive Armor Blocks">
                    {Array.from({ length: displayUnit.def.eraTilesMax ?? 10 }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 flex-1 rounded-[1px] ${
                          idx < displayUnit.eraTilesRemaining ? 'bg-cyan-400/90' : 'bg-zinc-800'
                        }`}
                      />
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1 text-[9px] text-zinc-400 text-center pt-1 border-t border-zinc-800/60">
                  <div>
                    FRONT: <b className="text-zinc-200">{displayUnit.def.armor.front}</b>
                  </div>
                  <div>
                    SIDE: <b className="text-zinc-200">{displayUnit.def.armor.side}</b>
                  </div>
                  <div>
                    REAR: <b className="text-zinc-200">{displayUnit.def.armor.rear}</b>
                  </div>
                  <div>
                    TOP: <b className="text-zinc-200">{displayUnit.def.armor.top}</b>
                  </div>
                </div>

                {/* War Thunder Subsystem / Crew Status Chips */}
                <div className="grid grid-cols-4 gap-1 text-[9px] text-center pt-1 border-t border-zinc-800/60">
                  <span
                    className={`py-0.5 rounded border font-bold ${
                      displayUnit.subsystems.engine
                        ? 'bg-zinc-900 border-zinc-800 text-emerald-400'
                        : 'bg-red-950/80 border-red-600 text-red-300'
                    }`}
                  >
                    ENG {displayUnit.subsystems.engine ? 'OK' : 'DMG'}
                  </span>
                  <span
                    className={`py-0.5 rounded border font-bold ${
                      displayUnit.subsystems.tracks
                        ? 'bg-zinc-900 border-zinc-800 text-emerald-400'
                        : 'bg-red-950/80 border-red-600 text-red-300'
                    }`}
                  >
                    TRK {displayUnit.subsystems.tracks ? 'OK' : 'DMG'}
                  </span>
                  <span
                    className={`py-0.5 rounded border font-bold ${
                      displayUnit.subsystems.turret
                        ? 'bg-zinc-900 border-zinc-800 text-emerald-400'
                        : 'bg-amber-950/80 border-amber-600 text-amber-300'
                    }`}
                  >
                    GUN {displayUnit.subsystems.turret ? 'OK' : 'DMG'}
                  </span>
                  <span
                    className={`py-0.5 rounded border font-bold ${
                      displayUnit.subsystems.optics
                        ? 'bg-zinc-900 border-zinc-800 text-emerald-400'
                        : 'bg-amber-950/80 border-amber-600 text-amber-300'
                    }`}
                  >
                    OPT {displayUnit.subsystems.optics ? 'OK' : 'DMG'}
                  </span>
                </div>

                {/* Primary Weapon Ammo & Reload Progress Bar */}
                {displayUnit.weapons[0] && (
                  <div className="space-y-0.5 pt-0.5">
                    <div className="flex justify-between text-[10px] text-zinc-400">
                      <span className="truncate max-w-[165px]">{displayUnit.weapons[0].def.name}</span>
                      <span className="tabular-nums text-zinc-300">
                        {displayUnit.weapons[0].cooldownRemaining > 0
                          ? `RELOAD ${displayUnit.weapons[0].cooldownRemaining.toFixed(1)}s`
                          : `READY · ${displayUnit.weapons[0].ammoRemaining}`}
                      </span>
                    </div>
                    <div className="w-full bg-zinc-800 h-1 rounded overflow-hidden">
                      <div
                        className={`h-full ${displayUnit.weapons[0].cooldownRemaining > 0 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                        style={{
                          width: `${
                            displayUnit.weapons[0].cooldownRemaining <= 0
                              ? 100
                              : Math.max(
                                  4,
                                  (1 -
                                    displayUnit.weapons[0].cooldownRemaining /
                                      Math.max(0.1, displayUnit.weapons[0].def.reloadTime)) *
                                    100
                                )
                          }%`
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {!isEnemyPreview && (
                <div className="flex space-x-1 text-[10px]">
                  <button
                    onClick={() => engine.toggleAttackMoveMode()}
                    className={`flex-1 py-1 font-bold rounded cursor-pointer ${
                      engine.isAttackMoveMode
                        ? 'bg-red-600 text-white'
                        : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                    }`}
                  >
                    ATK [Q]
                  </button>
                  <button
                    onClick={() => engine.orderSelectedStop()}
                    className="flex-1 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded cursor-pointer"
                  >
                    STOP [S]
                  </button>
                  <button
                    onClick={() => engine.orderSelectedSmoke()}
                    disabled={displayUnit.smokeCooldown > 0}
                    className="flex-1 py-1 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 font-bold rounded cursor-pointer"
                  >
                    {displayUnit.smokeCooldown > 0 ? `SMK ${Math.ceil(displayUnit.smokeCooldown)}s` : 'SMK [X]'}
                  </button>
                  {displayUnit.def.category === 'infantry' && (
                    <button
                      onClick={() => engine.orderSelectedEntrench()}
                      className={`flex-1 py-1 font-bold rounded cursor-pointer ${
                        displayUnit.isEntrenched
                          ? 'bg-emerald-700 text-white'
                          : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                      }`}
                    >
                      {displayUnit.isEntrenched ? 'DUG IN' : 'DIG [E]'}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col justify-center items-center text-zinc-500 text-xs py-5 text-center">
              <span className="font-bold">NO UNIT SELECTED</span>
              <span className="text-[10px] text-zinc-500 mt-1">Drag to select · Ctrl+1..5 Group · Right-click Move/Attack</span>
            </div>
          )}
        </div>

        {/* Center: Support Abilities & Reinforcements Deployment Tray */}
        <div className="pointer-events-auto hud-panel p-2 rounded flex flex-col space-y-2">
          {/* Support Strikes Row */}
          <div className="flex items-center space-x-1.5 border-b border-zinc-800 pb-2">
            {supportAbilities.map((ab: SupportAbilityDef) => {
              const cd = Math.ceil(engine.abilityCooldowns[ab.id] || 0);
              const affordable = engine.playerEconomy.commandPoints >= ab.cost && cd === 0;
              const isSelectedTarget = engine.pendingSupportAbility?.id === ab.id;

              return (
                <button
                  key={ab.id}
                  onClick={() => engine.activateSupportAbility(ab)}
                  disabled={!affordable}
                  title={ab.description}
                  className={`flex-1 px-2.5 py-1.5 rounded border text-left flex items-center justify-between space-x-2 text-[10px] transition-colors cursor-pointer ${
                    isSelectedTarget
                      ? 'bg-amber-600 text-zinc-950 border-amber-300 font-black'
                      : affordable
                      ? ab.type === 'fpv_drone'
                        ? 'bg-amber-950/60 hover:bg-amber-900/70 border-amber-600 text-amber-200 font-bold'
                        : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200 font-bold'
                      : 'bg-zinc-950/60 border-zinc-900 text-zinc-600 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center space-x-1.5 truncate">
                    {renderAbilityIcon(ab.icon)}
                    <span className="truncate font-tactical">{ab.name}</span>
                  </div>
                  <span className="tabular-nums shrink-0 font-mono">
                    {cd > 0 ? `${cd}s` : `${ab.cost}CP`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Unit Call-in Grid */}
          <div className="grid grid-cols-6 gap-1.5">
            {playerRosterIds.map(defId => {
              const def: UnitDef | undefined = UNIT_DEFINITIONS[defId];
              if (!def) return null;
              const affordable =
                engine.playerEconomy.commandPoints >= def.cost &&
                engine.playerEconomy.currentPopulation + def.populationCost <= engine.playerEconomy.maxPopulation;

              return (
                <button
                  key={def.id}
                  onClick={() => engine.purchaseAndDeployUnit(def.id)}
                  disabled={!affordable}
                  className={`h-16 w-[118px] p-1.5 rounded border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    affordable
                      ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200'
                      : 'bg-zinc-950/60 border-zinc-900 text-zinc-600 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <span className="text-[8px] font-tactical uppercase tracking-wider block text-zinc-400">{def.category}</span>
                    <span className="text-[10.5px] font-bold leading-tight block truncate">{def.name}</span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] font-mono tabular-nums">
                    <span className="text-emerald-400 font-bold">{def.cost} CP</span>
                    <span className="text-zinc-400">{def.populationCost}P</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: War Thunder Ballistic Hit-Cam Card + Interactive Tactical Minimap */}
        <div className="flex flex-col items-end gap-2">
          {engine.latestHitCam && (
            <div className="pointer-events-auto w-[232px] hud-panel border-amber-500/60 p-2 rounded text-[10px] space-y-1.5">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-1">
                <span className="font-tactical font-bold text-amber-400 tracking-wider">BALLISTIC HIT-CAM</span>
                <span className="px-1 py-0.2 rounded bg-zinc-900 border border-zinc-700 text-[9px] font-mono font-bold uppercase text-zinc-300">
                  {engine.latestHitCam.hitAspect}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {/* Inline Armor Penetration Vector Silhouette SVG */}
                <svg viewBox="0 0 64 40" className="w-14 h-9 shrink-0 bg-zinc-950/90 border border-zinc-800 rounded">
                  {/* Top-down armored hull outline */}
                  <rect x="20" y="9" width="24" height="22" rx="2" fill="#27272a" stroke="#52525b" strokeWidth="1.2" />
                  <circle cx="32" cy="20" r="6" fill="#3f3f46" stroke="#71717a" strokeWidth="1" />
                  <line x1="38" y1="20" x2="50" y2="20" stroke="#94a3b8" strokeWidth="2" />
                  {/* Impact Vector Indicator */}
                  {engine.latestHitCam.hitAspect === 'front' && (
                    <path d="M 59 20 L 45 20 M 45 20 L 49 17 M 45 20 L 49 23" stroke="#ef4444" strokeWidth="2" fill="none" />
                  )}
                  {engine.latestHitCam.hitAspect === 'rear' && (
                    <path d="M 5 20 L 19 20 M 19 20 L 15 17 M 19 20 L 15 23" stroke="#ef4444" strokeWidth="2" fill="none" />
                  )}
                  {engine.latestHitCam.hitAspect === 'side' && (
                    <path d="M 32 1 L 32 9 M 32 9 L 29 5 M 32 9 L 35 5" stroke="#f59e0b" strokeWidth="2" fill="none" />
                  )}
                  {engine.latestHitCam.hitAspect === 'top' && (
                    <circle cx="32" cy="20" r="8" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="3 2" fill="none" />
                  )}
                </svg>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-zinc-200 truncate">
                      {engine.latestHitCam.targetName}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-red-400">-{engine.latestHitCam.damage}</span>
                  </div>
                  <div
                    className={`mt-1 text-[9px] font-tactical font-bold tracking-wide px-1 py-0.5 rounded text-center border ${
                      engine.latestHitCam.outcome === 'AMMUNITION EXPLODED' ||
                      engine.latestHitCam.outcome === 'TARGET DESTROYED'
                        ? 'bg-red-950/90 border-red-500 text-red-300'
                        : engine.latestHitCam.outcome === 'CRITICAL HIT' || engine.latestHitCam.outcome === 'PENETRATED'
                        ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300'
                        : 'bg-amber-950/80 border-amber-500 text-amber-300'
                    }`}
                  >
                    {engine.latestHitCam.outcome}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between text-[9px] font-mono text-zinc-400">
                <span>
                  PEN {engine.latestHitCam.effectivePen}/{engine.latestHitCam.armorMm}mm
                </span>
                {engine.latestHitCam.damagedSubsystem && (
                  <span className="text-amber-300 font-bold uppercase">
                    MOD: {engine.latestHitCam.damagedSubsystem}
                  </span>
                )}
              </div>
              <div className="w-full bg-zinc-800 h-1 rounded overflow-hidden">
                <div
                  className="h-full bg-red-500"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (engine.latestHitCam.remainingHealth / Math.max(1, engine.latestHitCam.maxHealth)) * 100)
                    )}%`
                  }}
                />
              </div>
            </div>
          )}

          <div className="pointer-events-auto hud-panel p-1.5 rounded">
            <div className="text-[9px] font-tactical text-zinc-400 font-bold px-1 pb-1 flex justify-between items-center">
              <span>SATELLITE RADAR</span>
              <span className="text-emerald-400 font-mono">{engine.isOnlineMatch ? 'PVP LINK' : 'LMB PAN · RMB MOVE'}</span>
            </div>
            <canvas
              ref={minimapCanvasRef}
              width={200}
              height={150}
              onMouseDown={handleMinimapMouseDown}
              onMouseMove={handleMinimapMouseMove}
              onMouseUp={handleMinimapMouseUp}
              onMouseLeave={handleMinimapMouseUp}
              onContextMenu={(e) => e.preventDefault()}
              className="rounded border border-zinc-800 cursor-crosshair bg-black"
            />
          </div>
        </div>
      </footer>
    </div>
  );
};
