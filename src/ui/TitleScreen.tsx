// Title Screen, Skirmish, Upgraded Online PvP Lobby & Cloud SQL Rankings for Soulgate: Eastern Front

import React, { useState, useEffect, useCallback } from 'react';
import { FactionId, FACTIONS } from '../data/factions';
import { MAP_SCENARIOS } from '../data/maps';
import { AIDifficulty, DIFFICULTY_PRESETS } from '../data/missions';
import { audioManager } from '../audio/AudioManager';
import { useAuth } from '../contexts/AuthContext';
import type { ChatMessagePayload, RoomSummary, RoomVisibility } from '../multiplayer/roomProtocol';
import { CommanderAvatarBadge } from './CommanderAvatar';
import { calculateLevelFromXp } from '../security/security';
import {
  Users,
  Swords,
  Shield,
  ShieldAlert,
  Trophy,
  Box,
  Map as MapIcon,
  LogIn,
  LogOut,
  Radio,
  Send,
  RefreshCw,
  UserX,
  Lock,
  Globe,
  Search,
} from 'lucide-react';
import heroKeyArtUrl from '../assets/images/eastern_front_keyart_1795053203287.jpg';

interface RankTierObj {
  code: string;
  label: string;
  color: string;
  minElo: number;
}

interface LeaderboardRow {
  uid: string;
  displayName: string;
  avatarId?: string;
  xp?: number;
  playerLevel?: number;
  role?: string;
  eloRating: number;
  wins: number;
  losses: number;
  winRate: number;
  rankTier: RankTierObj | string;
}

interface RecentMatchRow {
  id: number;
  roomCode: string;
  scenarioId: string;
  mode: string;
  winnerFaction: string;
  playerFaction: string;
  durationSeconds: number;
  eloDelta: number;
  commanderName: string | null;
  unitsDestroyed: number;
  unitsLost: number;
  createdAt: string;
}

interface TitleScreenProps {
  onStartMatch: (faction: FactionId, scenarioId: string, difficulty: AIDifficulty) => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onOpenArmory: () => void;
  onOpenMaps: () => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  // Online Multiplayer Props
  mpConnected: boolean;
  mpLatencyMs: number | null;
  mpClientId: string | null;
  publicRooms: RoomSummary[];
  activeRoom: RoomSummary | null;
  roomChat: ChatMessagePayload[];
  mpError: string | null;
  onRefreshRooms: () => void;
  onCreateRoom: (
    callsign: string,
    faction: FactionId,
    scenarioId: string,
    visibility: RoomVisibility
  ) => void;
  onJoinRoom: (roomCode: string, callsign: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onStartOnlineMatch: () => void;
  onKickPlayer: (targetClientId: string) => void;
  onUpdateRoomConfig: (scenarioId?: string, hostFaction?: FactionId) => void;
  onSendRoomChat: (text: string) => void;
  selectedScenarioId: string;
  onChangeScenarioId: (scenarioId: string) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartMatch,
  onOpenSettings,
  onOpenTutorial,
  onOpenArmory,
  onOpenMaps,
  onOpenAuth,
  onOpenAdmin,
  mpConnected,
  mpLatencyMs,
  mpClientId,
  publicRooms,
  activeRoom,
  roomChat,
  mpError,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onStartOnlineMatch,
  onKickPlayer,
  onUpdateRoomConfig,
  onSendRoomChat,
  selectedScenarioId,
  onChangeScenarioId,
}) => {
  const { profile, firebaseUser, signOutCommander } = useAuth();

  const [modeTab, setModeTab] = useState<'skirmish' | 'online' | 'leaderboard'>('skirmish');
  const [selectedFaction, setSelectedFaction] = useState<FactionId>('AFU');
  const [selectedDifficulty, setSelectedDifficulty] = useState<AIDifficulty>('normal');
  const [callsign, setCallsign] = useState<string>('Vanguard-01');
  const [roomVisibility, setRoomVisibility] = useState<RoomVisibility>('public');
  const [joinCode, setJoinCode] = useState<string>('');
  const [chatInput, setChatInput] = useState<string>('');
  const [leaders, setLeaders] = useState<LeaderboardRow[]>([]);
  const [recentMatches, setRecentMatches] = useState<RecentMatchRow[]>([]);
  const [leaderSearch, setLeaderSearch] = useState<string>('');
  const [leaderMode, setLeaderMode] = useState<'all' | 'online' | 'skirmish'>('all');
  const [leaderLoading, setLeaderLoading] = useState<boolean>(false);
  const [keyArtFailed, setKeyArtFailed] = useState<boolean>(false);

  useEffect(() => {
    if (profile?.displayName) {
      setCallsign(profile.displayName);
    }
  }, [profile]);

  const fetchLeaderboard = useCallback(async () => {
    setLeaderLoading(true);
    try {
      const res = await fetch(
        `/api/leaderboard?mode=${encodeURIComponent(leaderMode)}&search=${encodeURIComponent(leaderSearch)}`
      );
      const data = await res.json();
      setLeaders(Array.isArray(data.leaders) ? data.leaders : []);
      setRecentMatches(Array.isArray(data.recentMatches) ? data.recentMatches : []);
    } catch {
      // ignore offline leaderboard errors
    } finally {
      setLeaderLoading(false);
    }
  }, [leaderMode, leaderSearch]);

  useEffect(() => {
    if (modeTab === 'leaderboard') {
      fetchLeaderboard();
    }
  }, [modeTab, fetchLeaderboard]);

  // Enter / Space starts Skirmish cleanly when not typing in inputs
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return;
      if (modeTab === 'skirmish' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        audioManager.playUIClick();
        onStartMatch(selectedFaction, selectedScenarioId, selectedDifficulty);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modeTab, selectedFaction, selectedScenarioId, selectedDifficulty, onStartMatch]);

  const scenario = MAP_SCENARIOS[selectedScenarioId] ?? MAP_SCENARIOS['industrial_belt'];
  const faction = FACTIONS[selectedFaction];
  const isHost = Boolean(activeRoom?.players.find((p) => p.clientId === mpClientId)?.isHost);
  const canOpenAdmin = profile?.role === 'admin' || profile?.role === 'moderator';

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-zinc-950/65 font-sans text-zinc-100 select-none overflow-y-auto p-4 md:p-8">
      {/* Painted Key Art Backdrop + Atmospheric Vignette Scrim */}
      {!keyArtFailed && (
        <img
          src={heroKeyArtUrl}
          alt="Soulgate Eastern Front armored column advancing across dawn steppe"
          referrerPolicy="no-referrer"
          onError={() => setKeyArtFailed(true)}
          className="fixed inset-0 w-full h-full object-cover object-center opacity-55 pointer-events-none select-none"
        />
      )}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-gradient-to-b from-black/80 via-zinc-950/45 to-black/92 pointer-events-none"
      />

      {/* Top Bar: Theater Maps, 3D Armory, Admin/Mod Console & Auth */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 max-w-6xl mx-auto w-full">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenArmory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded hud-panel hover:border-amber-500/70 text-amber-300 text-xs font-tactical font-bold cursor-pointer transition-colors"
          >
            <Box className="w-3.5 h-3.5" /> 3D ARMORY
          </button>
          <button
            type="button"
            onClick={onOpenMaps}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded hud-panel hover:border-blue-500/70 text-blue-300 text-xs font-tactical font-bold cursor-pointer transition-colors"
          >
            <MapIcon className="w-3.5 h-3.5" /> THEATER MAPS
          </button>
          {canOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded hud-panel border-red-700/70 hover:border-red-500 text-red-300 text-xs font-tactical font-bold cursor-pointer transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> ADMIN / MOD
            </button>
          )}
        </div>

        {/* Commander Auth & Settings */}
        <div className="flex flex-wrap items-center gap-2">
          {firebaseUser ? (
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded hud-panel border-emerald-700/60 text-xs">
              <button
                type="button"
                onClick={onOpenAuth}
                className="flex items-center gap-2.5 hover:text-amber-300 cursor-pointer text-left"
                title="Manage Commander Profile, Callsign & Portrait"
              >
                <CommanderAvatarBadge
                  avatarId={profile?.avatarId}
                  size="xs"
                  level={profile?.playerLevel ?? calculateLevelFromXp(profile?.xp ?? 0).level}
                  role={profile?.role === 'user' ? 'player' : profile?.role}
                />
                <div className="leading-tight">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-zinc-100">
                      {profile?.displayName || firebaseUser.displayName || 'Commander'}
                    </span>
                    <span className="text-amber-400 font-mono font-bold tabular-nums">
                      ELO {profile?.eloRating ?? 1200}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[9px] font-mono text-zinc-400 mt-0.5">
                    <span>LVL {profile?.playerLevel ?? calculateLevelFromXp(profile?.xp ?? 0).level}</span>
                    <div className="w-16 h-1 bg-zinc-900 rounded overflow-hidden">
                      <div
                        className="h-full bg-amber-400"
                        style={{
                          width: `${calculateLevelFromXp(profile?.xp ?? 0).progressPct}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={signOutCommander}
                className="ml-1 text-zinc-400 hover:text-red-300 cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="open-auth-btn"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded hud-panel hover:border-amber-500/60 text-zinc-200 text-xs font-tactical font-bold cursor-pointer transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 text-amber-400" /> SIGN IN / REGISTER
            </button>
          )}
          <button
            type="button"
            onClick={onOpenTutorial}
            className="px-3 py-1.5 hud-panel hover:border-zinc-500 text-zinc-300 text-xs rounded font-tactical font-bold cursor-pointer transition-colors"
          >
            MANUAL
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3 py-1.5 hud-panel hover:border-zinc-500 text-zinc-300 text-xs rounded font-tactical font-bold cursor-pointer transition-colors"
          >
            SETTINGS
          </button>
        </div>
      </div>

      {/* Header Emblem & Title */}
      <div className="relative z-10 flex flex-col items-center text-center my-3">
        <svg viewBox="0 0 120 48" className="h-9 w-24 mb-1.5 text-amber-500 fill-current drop-shadow">
          <path
            d="M 60 2 L 75 14 L 115 14 L 110 24 L 75 24 L 70 46 L 50 46 L 45 24 L 10 24 L 5 14 L 45 14 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          />
          <polygon points="60,8 70,18 50,18" />
          <circle cx="60" cy="30" r="3" />
        </svg>

        <h1 className="font-tactical text-4xl md:text-6xl font-bold tracking-[0.14em] text-zinc-50 uppercase drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
          SOULGATE
        </h1>
        <div className="flex items-center space-x-3 mt-1.5">
          <div className="h-px w-12 bg-amber-500/75" />
          <span className="font-tactical text-xs md:text-sm font-bold tracking-[0.28em] text-amber-400 uppercase drop-shadow">
            EASTERN FRONT · COMBINED ARMS & ONLINE RTS
          </span>
          <div className="h-px w-12 bg-amber-500/75" />
        </div>

        {/* Mode Switcher Tabs */}
        <div className="flex items-center gap-1.5 mt-4 hud-panel p-1 rounded-lg">
          <button
            type="button"
            onClick={() => {
              audioManager.playUIClick();
              setModeTab('skirmish');
            }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-tactical font-bold tracking-wider cursor-pointer transition-colors ${
              modeTab === 'skirmish'
                ? 'bg-amber-500 text-zinc-950 shadow'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Swords className="w-3.5 h-3.5" /> SKIRMISH VS AI
          </button>
          <button
            type="button"
            onClick={() => {
              audioManager.playUIClick();
              setModeTab('online');
              onRefreshRooms();
            }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-tactical font-bold tracking-wider cursor-pointer transition-colors ${
              modeTab === 'online'
                ? 'bg-emerald-500 text-zinc-950 shadow'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> ONLINE PVP
          </button>
          <button
            type="button"
            onClick={() => {
              audioManager.playUIClick();
              setModeTab('leaderboard');
            }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-tactical font-bold tracking-wider cursor-pointer transition-colors ${
              modeTab === 'leaderboard'
                ? 'bg-cyan-500 text-zinc-950 shadow'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> RANKINGS
          </button>
        </div>
      </div>

      {/* Mode 1: Skirmish */}
      {modeTab === 'skirmish' && (
        <div className="relative z-10 max-w-5xl mx-auto w-full my-2 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="hud-panel p-4 rounded-lg flex flex-col justify-between">
            <div>
              <div className="text-[11px] font-tactical font-bold text-zinc-400 tracking-wider mb-2.5 flex items-center justify-between">
                <span>1. PLAYABLE FACTION</span>
                <span className="text-amber-500">FORCE</span>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFaction('AFU');
                    audioManager.playUIClick();
                  }}
                  className={`w-full p-3 rounded border text-left cursor-pointer transition-all ${
                    selectedFaction === 'AFU'
                      ? 'border-blue-500 bg-blue-950/50 text-blue-100 ring-1 ring-blue-500'
                      : 'border-zinc-800 bg-zinc-950/90 hover:bg-zinc-900 text-zinc-400'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-tactical font-bold text-sm text-blue-400">
                      ARMED FORCES OF UKRAINE
                    </span>
                    <span className="text-[10px] font-mono bg-blue-900/60 text-blue-200 px-1.5 py-0.5 rounded font-bold">
                      AFU
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    Bradley IFVs, T-64BV Kontakt-1 armor, Gepard SPAAG, and precision 5.8GHz FPV strike drone networks.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFaction('RAF');
                    audioManager.playUIClick();
                  }}
                  className={`w-full p-3 rounded border text-left cursor-pointer transition-all ${
                    selectedFaction === 'RAF'
                      ? 'border-red-500 bg-red-950/50 text-red-100 ring-1 ring-red-500'
                      : 'border-zinc-800 bg-zinc-950/90 hover:bg-zinc-900 text-zinc-400'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-tactical font-bold text-sm text-red-400">
                      RUSSIAN ARMED FORCES
                    </span>
                    <span className="text-[10px] font-mono bg-red-900/60 text-red-200 px-1.5 py-0.5 rounded font-bold">
                      RAF
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    Gas-turbine T-80BVM Relikt armor, BMP-2 ATGM carriers, Tunguska AD, and massed 152mm Msta-S salvos.
                  </p>
                </button>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-zinc-800/80 text-[11px] text-zinc-400">
              Selected Force: <span className="font-semibold text-zinc-200">{faction.name}</span>
            </div>
          </div>

          <div className="hud-panel p-4 rounded-lg flex flex-col justify-between">
            <div>
              <div className="text-[11px] font-tactical font-bold text-zinc-400 tracking-wider mb-2.5 flex items-center justify-between">
                <span>2. THEATER OF OPERATIONS</span>
                <span className="text-amber-500">SECTOR</span>
              </div>

              <div className="space-y-2">
                {Object.values(MAP_SCENARIOS).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      onChangeScenarioId(sc.id);
                      audioManager.playUIClick();
                    }}
                    className={`w-full p-2.5 rounded border text-left cursor-pointer transition-all ${
                      selectedScenarioId === sc.id
                        ? 'border-amber-500 bg-amber-950/40 text-amber-100 ring-1 ring-amber-500'
                        : 'border-zinc-800 bg-zinc-950/90 hover:bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    <div className="font-tactical font-bold text-xs text-zinc-100">{sc.name}</div>
                    <div className="text-[10px] font-mono text-amber-400/90 mt-0.5">{sc.region}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-zinc-800/80 text-[11px] text-zinc-400 leading-snug">
              <span className="text-[10px] font-tactical text-zinc-500 block mb-0.5">
                THEATER BRIEFING
              </span>
              {scenario.description}
            </div>
          </div>

          <div className="hud-panel p-4 rounded-lg flex flex-col justify-between">
            <div>
              <div className="text-[11px] font-tactical font-bold text-zinc-400 tracking-wider mb-2.5 flex items-center justify-between">
                <span>3. AI TACTICAL LEVEL</span>
                <span className="text-amber-500">DOCTRINE</span>
              </div>

              <div className="space-y-2">
                {(['easy', 'normal', 'hard'] as AIDifficulty[]).map((diffKey) => {
                  const diff = DIFFICULTY_PRESETS[diffKey];
                  return (
                    <button
                      key={diff.id}
                      type="button"
                      onClick={() => {
                        setSelectedDifficulty(diff.id);
                        audioManager.playUIClick();
                      }}
                      className={`w-full p-2.5 rounded border text-left cursor-pointer transition-all ${
                        selectedDifficulty === diff.id
                          ? 'border-emerald-500 bg-emerald-950/40 text-emerald-100 ring-1 ring-emerald-500'
                          : 'border-zinc-800 bg-zinc-950/90 hover:bg-zinc-900 text-zinc-400'
                      }`}
                    >
                      <span className="font-tactical font-bold text-xs block text-zinc-100">
                        {diff.name}
                      </span>
                      <span className="text-[10px] text-zinc-400 block leading-tight mt-0.5">
                        {diff.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-zinc-800/80">
              <button
                data-start="true"
                onClick={() => {
                  audioManager.playUIClick();
                  onStartMatch(selectedFaction, selectedScenarioId, selectedDifficulty);
                }}
                className="hud-chamfer w-full py-3.5 bg-gradient-to-r from-amber-500 via-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-zinc-950 font-tactical font-bold text-base tracking-[0.12em] uppercase shadow-[0_0_24px_rgba(245,158,11,0.35)] cursor-pointer transition-all active:scale-[0.98]"
              >
                COMMENCE BATTLE [ENTER]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Upgraded Online PvP Lobby */}
      {modeTab === 'online' && (
        <div className="relative z-10 max-w-5xl mx-auto w-full my-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-zinc-900/95 border border-zinc-800 p-4 rounded-lg flex flex-col justify-between shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <span className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" /> MULTIPLAYER COMMAND LINK
              </span>
              <div className="flex items-center gap-2 text-[10px] font-mono font-bold">
                {mpConnected && mpLatencyMs !== null && (
                  <span
                    className={
                      mpLatencyMs < 80
                        ? 'text-emerald-400'
                        : mpLatencyMs < 180
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }
                  >
                    {mpLatencyMs}ms
                  </span>
                )}
                <span className={mpConnected ? 'text-emerald-400' : 'text-amber-400'}>
                  {mpConnected ? 'WS CONNECTED' : 'CONNECTING...'}
                </span>
              </div>
            </div>

            {mpError && (
              <div className="p-2 rounded bg-red-950/70 border border-red-700 text-red-200 text-xs">
                {mpError}
              </div>
            )}

            {!activeRoom ? (
              <>
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[10px] text-zinc-400 font-bold block mb-1">
                      COMMANDER CALLSIGN
                    </label>
                    <input
                      type="text"
                      value={callsign}
                      onChange={(e) => setCallsign(e.target.value)}
                      maxLength={24}
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded text-xs text-zinc-100"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold block mb-1">
                        HOST FACTION
                      </label>
                      <select
                        value={selectedFaction}
                        onChange={(e) => setSelectedFaction(e.target.value as FactionId)}
                        className="w-full px-2 py-2 bg-zinc-950 border border-zinc-700 rounded text-xs text-zinc-100"
                      >
                        <option value="AFU">AFU (Ukraine)</option>
                        <option value="RAF">RAF (Russia)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold block mb-1">THEATER</label>
                      <select
                        value={selectedScenarioId}
                        onChange={(e) => onChangeScenarioId(e.target.value)}
                        className="w-full px-2 py-2 bg-zinc-950 border border-zinc-700 rounded text-xs text-zinc-100"
                      >
                        {Object.values(MAP_SCENARIOS).map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold block mb-1">
                        VISIBILITY
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomVisibility((v) => (v === 'public' ? 'private' : 'public'))
                        }
                        className="w-full px-2 py-2 bg-zinc-950 border border-zinc-700 hover:border-amber-500 rounded text-xs text-zinc-100 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {roomVisibility === 'public' ? (
                          <>
                            <Globe className="w-3.5 h-3.5 text-emerald-400" /> PUBLIC
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5 text-amber-400" /> PRIVATE
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onCreateRoom(callsign, selectedFaction, selectedScenarioId, roomVisibility)
                    }
                    className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded uppercase tracking-wider cursor-pointer"
                  >
                    CREATE ONLINE ROOM
                  </button>
                </div>

                <div className="pt-3 border-t border-zinc-800 space-y-2">
                  <label className="text-[10px] text-zinc-400 font-bold block">
                    JOIN BY ROOM CODE
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="e.g. A7K9P2"
                      maxLength={8}
                      className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-700 rounded text-xs text-zinc-100 uppercase tracking-widest"
                    />
                    <button
                      type="button"
                      onClick={() => joinCode.trim() && onJoinRoom(joinCode.trim(), callsign)}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs rounded cursor-pointer"
                    >
                      JOIN
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-zinc-950 border border-emerald-700/60 p-3 rounded">
                  <div>
                    <span className="text-[10px] text-zinc-400 block">
                      ACTIVE ROOM ({(activeRoom.visibility || 'public').toUpperCase()})
                    </span>
                    <span className="text-xl font-black tracking-widest text-amber-400">
                      {activeRoom.code}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-zinc-400 block">SECTOR</span>
                    {isHost ? (
                      <select
                        value={activeRoom.scenarioId}
                        onChange={(e) => onUpdateRoomConfig(e.target.value)}
                        className="px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-bold text-zinc-200"
                      >
                        {Object.values(MAP_SCENARIOS).map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs font-bold text-zinc-200">
                        {MAP_SCENARIOS[activeRoom.scenarioId]?.name || activeRoom.scenarioId}
                      </span>
                    )}
                  </div>
                </div>

                {isHost && (
                  <div className="flex items-center justify-between px-3 py-1.5 rounded bg-zinc-950 border border-zinc-800 text-[11px]">
                    <span className="text-zinc-400 font-bold">SWAP FACTIONS:</span>
                    <div className="flex gap-1.5">
                      {(['AFU', 'RAF'] as FactionId[]).map((fac) => {
                        const myFac = activeRoom.players.find((p) => p.isHost)?.faction;
                        return (
                          <button
                            key={fac}
                            type="button"
                            onClick={() => onUpdateRoomConfig(undefined, fac)}
                            className={`px-2 py-0.5 rounded font-black text-[10px] cursor-pointer ${
                              myFac === fac
                                ? fac === 'AFU'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-red-600 text-white'
                                : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            HOST: {fac}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {activeRoom.players.map((p) => (
                    <div
                      key={p.clientId}
                      className="flex items-center justify-between px-3 py-2 rounded bg-zinc-950 border border-zinc-800 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <CommanderAvatarBadge
                          avatarId={p.avatarId}
                          size="xs"
                          level={p.playerLevel ?? 1}
                        />
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                            p.faction === 'AFU'
                              ? 'bg-blue-900 text-blue-200'
                              : 'bg-red-900 text-red-200'
                          }`}
                        >
                          {p.faction}
                        </span>
                        <span className="font-bold text-zinc-100">{p.callsign}</span>
                        <span className="text-[10px] font-mono text-cyan-300">ELO {p.eloRating}</span>
                        {p.isHost && <span className="text-[10px] text-amber-400">(HOST)</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold ${
                            p.ready ? 'text-emerald-400' : 'text-zinc-500'
                          }`}
                        >
                          {p.ready ? 'READY' : 'STANDBY'}
                        </span>
                        {isHost && !p.isHost && (
                          <button
                            type="button"
                            onClick={() => onKickPlayer(p.clientId)}
                            title="Kick Player"
                            className="p-1 rounded bg-red-950/70 hover:bg-red-900 text-red-300 cursor-pointer"
                          >
                            <UserX className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {activeRoom.players.length < 2 && (
                    <div className="px-3 py-2 rounded border border-dashed border-zinc-700 text-[11px] text-zinc-400 text-center">
                      Share room code <b className="text-amber-300">{activeRoom.code}</b> with opponent commander...
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onToggleReady}
                    className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold rounded cursor-pointer"
                  >
                    TOGGLE READY
                  </button>
                  {isHost && (
                    <button
                      type="button"
                      disabled={activeRoom.players.length < 2}
                      onClick={onStartOnlineMatch}
                      className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 font-black text-xs rounded uppercase cursor-pointer"
                    >
                      LAUNCH PVP
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="px-3 py-2 bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-200 text-xs font-bold rounded cursor-pointer"
                  >
                    LEAVE
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-zinc-900/95 border border-zinc-800 p-4 rounded-lg flex flex-col justify-between shadow-xl">
            {!activeRoom ? (
              <>
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-2">
                  <span className="text-xs font-black text-amber-400">OPEN BATTLEFIELD ROOMS</span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    className="flex items-center gap-1 text-[10px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> REFRESH
                  </button>
                </div>

                <div className="flex-1 space-y-2 max-h-60 overflow-y-auto">
                  {publicRooms.length === 0 ? (
                    <div className="text-xs text-zinc-500 py-10 text-center">
                      No open PvP rooms right now. Create one on the left to host a live match!
                    </div>
                  ) : (
                    publicRooms.map((r) => (
                      <div
                        key={r.code}
                        className="flex items-center justify-between p-2.5 rounded bg-zinc-950 border border-zinc-800 text-xs"
                      >
                        <div>
                          <div className="font-bold text-amber-300">
                            {r.code} · {r.hostCallsign}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {MAP_SCENARIOS[r.scenarioId]?.name || r.scenarioId} ({r.playerCount}/2)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJoinRoom(r.code, callsign)}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-zinc-950 font-black rounded text-[11px] cursor-pointer"
                        >
                          JOIN
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-black text-amber-400 border-b border-zinc-800 pb-2 mb-2">
                  SECTOR SQUAD COMMS ({activeRoom.code})
                </div>
                <div className="flex-1 bg-zinc-950 border border-zinc-800 rounded p-2.5 h-52 overflow-y-auto space-y-1.5 text-xs">
                  {roomChat.length === 0 ? (
                    <div className="text-zinc-500 text-[11px]">No transmissions yet.</div>
                  ) : (
                    roomChat.map((c) => (
                      <div key={c.id}>
                        <span
                          className={`font-bold ${
                            c.faction === 'AFU'
                              ? 'text-blue-400'
                              : c.faction === 'RAF'
                              ? 'text-red-400'
                              : 'text-amber-400'
                          }`}
                        >
                          [{c.sender}]:
                        </span>{' '}
                        <span className="text-zinc-200">{c.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!chatInput.trim()) return;
                    onSendRoomChat(chatInput.trim());
                    setChatInput('');
                  }}
                  className="flex gap-2 mt-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Transmit tactical message..."
                    className="flex-1 px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded text-xs text-zinc-100"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs rounded flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> SEND
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Mode 3: Upgraded Cloud SQL Rankings & Recent Matches */}
      {modeTab === 'leaderboard' && (
        <div className="relative z-10 max-w-5xl mx-auto w-full my-2 grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 bg-zinc-900/95 border border-zinc-800 p-4 rounded-lg shadow-xl flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
              <span className="text-xs font-black text-cyan-400 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" /> EASTERN FRONT COMMANDER RANKINGS
              </span>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3 h-3 text-zinc-500 absolute left-2 top-2" />
                  <input
                    type="text"
                    value={leaderSearch}
                    onChange={(e) => setLeaderSearch(e.target.value)}
                    placeholder="Search callsign..."
                    className="pl-6 pr-2 py-1 bg-zinc-950 border border-zinc-700 rounded text-[11px] text-zinc-100 w-36"
                  />
                </div>
                <button
                  type="button"
                  onClick={fetchLeaderboard}
                  className="text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  {leaderLoading ? 'SYNCING...' : 'REFRESH'}
                </button>
              </div>
            </div>

            {leaders.length === 0 ? (
              <div className="text-xs text-zinc-400 py-8 text-center">
                Sign in and complete matches to record verified ELO rankings to Cloud SQL.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {leaders.map((row, idx) => {
                  const tierCode = typeof row.rankTier === 'string' ? row.rankTier : row.rankTier?.code || 'CADET';
                  const tierColor = typeof row.rankTier === 'object' && row.rankTier?.color ? row.rankTier.color : '#f59e0b';
                  const tierLabel = typeof row.rankTier === 'object' && row.rankTier?.label ? row.rankTier.label : tierCode;
                  return (
                    <div
                      key={row.uid}
                      className="flex items-center justify-between px-3 py-2 rounded bg-zinc-950 border border-zinc-800 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-amber-400 font-black w-5">#{idx + 1}</span>
                        <CommanderAvatarBadge
                          avatarId={row.avatarId}
                          size="xs"
                          level={row.playerLevel ?? 1}
                          role={row.role === 'admin' || row.role === 'moderator' ? row.role : 'player'}
                        />
                        <span
                          title={tierLabel}
                          style={{ color: tierColor, borderColor: `${tierColor}55` }}
                          className="px-1.5 py-0.5 rounded bg-zinc-900 border text-[9px] font-mono font-bold"
                        >
                          {tierCode}
                        </span>
                        <span className="font-bold text-zinc-100 truncate">{row.displayName}</span>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums text-[11px]">
                        <span className="text-zinc-400 font-mono">{row.winRate}% WR</span>
                        <span className="text-emerald-400 font-bold">{row.wins}W</span>
                        <span className="text-red-400 font-bold">{row.losses}L</span>
                        <span className="text-cyan-300 font-black">ELO {row.eloRating}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Verified Matches */}
          <div className="lg:col-span-2 bg-zinc-900/95 border border-zinc-800 p-4 rounded-lg shadow-xl flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <span className="text-xs font-black text-amber-400">RECENT MATCHES</span>
              <div className="flex gap-1">
                {(['all', 'online', 'skirmish'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setLeaderMode(m)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold cursor-pointer ${
                      leaderMode === m ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-950 text-zinc-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {recentMatches.length === 0 ? (
                <div className="text-xs text-zinc-500 text-center py-8">No recorded matches yet.</div>
              ) : (
                recentMatches.map((m) => (
                  <div
                    key={m.id}
                    className="p-2 rounded bg-zinc-950 border border-zinc-800 text-[11px] space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-zinc-200 truncate">
                        {m.commanderName || 'Guest Commander'}
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          m.eloDelta > 0
                            ? 'text-emerald-400'
                            : m.eloDelta < 0
                            ? 'text-red-400'
                            : 'text-zinc-400'
                        }`}
                      >
                        {m.eloDelta > 0 ? `+${m.eloDelta}` : m.eloDelta} ELO
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                      <span>
                        {m.mode.toUpperCase()} · {MAP_SCENARIOS[m.scenarioId]?.name || m.scenarioId}
                      </span>
                      <span>
                        Winner: <b className="text-amber-300">{m.winnerFaction}</b>
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Control Hint Footer */}
      <footer className="relative z-10 text-center text-xs font-mono text-zinc-400 py-1.5">
        <span>
          WASD / Middle Drag Pan Camera · Left Drag Select · Right Click Move/Attack · F FPV Drone · Space Dive · Esc Pause
        </span>
      </footer>
    </div>
  );
};
