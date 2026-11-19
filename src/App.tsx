// Soulgate: Eastern Front - Main Game Shell Architecture

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine, MatchState, AARStats, OnlineOrderPayload } from './game/GameEngine';
import { TitleScreen } from './ui/TitleScreen';
import { HUDOverlay } from './ui/HUDOverlay';
import { PauseModal, SettingsModal, TutorialModal, VictoryModal } from './ui/Modals';
import { FactionId } from './data/units';
import { AIDifficulty } from './data/missions';
import { GameSettings, loadGameSettings, saveGameSettings } from './utils/storage';
import { audioManager } from './audio/AudioManager';
import { useAuth } from './contexts/AuthContext';
import { multiplayerClient } from './multiplayer/MultiplayerClient';
import type { ChatMessagePayload, RoomSummary, RoomVisibility } from './multiplayer/roomProtocol';
import { ArmoryModal } from './three/ArmoryModal';
import type { ArmoryModelId } from './three/Armory3DViewer';
import { TheaterMapsModal } from './maps/TheaterMapsModal';
import { AuthModal } from './ui/AuthModal';
import { AdminModModal } from './ui/AdminModModal';
import { calculateXpForMatch } from './security/security';

export const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const { getToken, firebaseUser, profile, refreshProfile } = useAuth();

  const [matchState, setMatchState] = useState<MatchState>('title');
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [showArmory, setShowArmory] = useState<boolean>(false);
  const [showMaps, setShowMaps] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showAdminModal, setShowAdminModal] = useState<boolean>(false);
  const [armoryModel, setArmoryModel] = useState<ArmoryModelId>('t64bv');
  const [aarStats, setAarStats] = useState<AARStats | null>(null);
  const [lastXpEarned, setLastXpEarned] = useState<number | null>(null);
  const [settings, setSettings] = useState<GameSettings>(loadGameSettings);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('industrial_belt');

  // Google Maps Demo Key Quota Banner State (Case A Quota Defense)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);

  // Online Multiplayer State
  const [mpConnected, setMpConnected] = useState<boolean>(false);
  const [mpLatencyMs, setMpLatencyMs] = useState<number | null>(null);
  const [mpClientId, setMpClientId] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomSummary | null>(null);
  const [roomChat, setRoomChat] = useState<ChatMessagePayload[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);

  const closeAllMenus = useCallback(() => {
    setShowSettings(false);
    setShowTutorial(false);
    setShowArmory(false);
    setShowMaps(false);
    setShowAuthModal(false);
    setShowAdminModal(false);
  }, []);

  // Listen for global Maps quota/auth failure event
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Persist AAR Match Results to Cloud SQL when match concludes
  const recordMatchToCloudSql = useCallback(
    async (stats: AARStats, roomCode: string, scenarioId: string, isOnline: boolean) => {
      const [minsStr, secsStr] = stats.matchDurationFormatted.split(':');
      const durationSeconds = (Number(minsStr) || 0) * 60 + (Number(secsStr) || 0);
      const didWin = stats.winner === stats.playerFaction;
      const estimatedXp = calculateXpForMatch({
        didWin,
        mode: isOnline ? 'online' : 'skirmish',
        durationSeconds,
        unitsDestroyed: stats.unitsDestroyed,
      });
      setLastXpEarned(estimatedXp);

      try {
        const token = await getToken();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch('/api/matches', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            roomCode,
            scenarioId,
            mode: isOnline ? 'online' : 'skirmish',
            winnerFaction: stats.winner || 'DRAW',
            playerFaction: stats.playerFaction,
            durationSeconds,
            didWin,
            unitsDestroyed: stats.unitsDestroyed,
            unitsLost: stats.unitsLost,
            totalDamageDealt: Math.round(stats.totalDamageDealt),
          }),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (typeof data?.match?.xpDelta === 'number') {
            setLastXpEarned(data.match.xpDelta);
          }
          if (token) {
            await refreshProfile();
          }
        }
      } catch {
        // Non-blocking persistence failure
      }
    },
    [getToken, refreshProfile]
  );

  const recordMatchRef = useRef(recordMatchToCloudSql);
  useEffect(() => {
    recordMatchRef.current = recordMatchToCloudSql;
  }, [recordMatchToCloudSql]);

  // Initialize Canvas, GameEngine & Multiplayer Socket once for app lifetime
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas);
    engineRef.current = engine;

    engine.onStateChange = (state) => {
      setMatchState(state);
    };

    engine.onMatchEnd = (stats) => {
      setAarStats(stats);
      setMatchState('gameover');
      const roomCode = multiplayerClient.currentRoom?.code || 'SKIRMISH';
      recordMatchRef.current(stats, roomCode, engine.currentMap.id, engine.isOnlineMatch);
    };

    engine.onLocalOrder = (order: OnlineOrderPayload) => {
      multiplayerClient.sendOrder(order);
    };

    engine.start();

    // Check ?autostart=1 support
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('autostart') === '1') {
      closeAllMenus();
      engine.initMatch('AFU', 'industrial_belt', 'normal', false);
      setMatchState('playing');
    }

    // Connect Online Multiplayer WebSocket
    multiplayerClient.events = {
      onConnectionChange: (connected) => {
        setMpConnected(connected);
        if (!connected) setMpLatencyMs(null);
      },
      onPingUpdate: (latencyMs) => setMpLatencyMs(latencyMs),
      onWelcome: (clientId, rooms) => {
        setMpClientId(clientId);
        setPublicRooms(rooms);
      },
      onRoomList: (rooms) => setPublicRooms(rooms),
      onRoomJoined: (room) => {
        setActiveRoom(room);
        setRoomChat([]);
        setMpError(null);
      },
      onRoomState: (room) => setActiveRoom(room),
      onRoomLeft: (reason) => {
        setActiveRoom(null);
        setRoomChat([]);
        if (reason) setMpError(reason);
      },
      onChat: (message) => {
        setRoomChat((prev) => [...prev.slice(-40), message]);
      },
      onError: (message) => setMpError(message),
      onMatchStart: (room, scenarioId) => {
        closeAllMenus();
        setLastXpEarned(null);
        setActiveRoom(room);
        const me = room.players.find((p) => p.clientId === multiplayerClient.clientId);
        const myFaction: FactionId = me?.faction === 'RAF' ? 'RAF' : 'AFU';
        engine.initMatch(myFaction, scenarioId, 'normal', true);
        setMatchState('playing');
      },
      onRemoteOrder: (order) => {
        engine.applyRemoteOrder(order);
      },
    };
    multiplayerClient.connect();

    return () => {
      engine.stop();
      multiplayerClient.disconnect();
    };
  }, [closeAllMenus]);

  // Global key bindings: Mute
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyM') {
        const nextMute = !settings.isMuted;
        const updated = { ...settings, isMuted: nextMute };
        saveGameSettings(updated);
        setSettings(updated);
        audioManager.setVolumes(
          updated.masterVolume,
          updated.sfxVolume,
          updated.droneVolume,
          updated.ambientVolume,
          nextMute
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [settings]);

  // Suspend background 2D canvas rendering when heavyweight modals cover the screen for higher FPS
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.isRenderSuspended =
        showArmory || showMaps || showAuthModal || showAdminModal || showSettings || showTutorial;
    }
  }, [showArmory, showMaps, showAuthModal, showAdminModal, showSettings, showTutorial]);

  const handleStartMatch = (faction: FactionId, scenarioId: string, difficulty: AIDifficulty) => {
    closeAllMenus();
    setLastXpEarned(null);
    if (engineRef.current) {
      engineRef.current.initMatch(faction, scenarioId, difficulty, false);
      setMatchState('playing');
    }
  };

  const handleResume = () => {
    if (engineRef.current) {
      engineRef.current.setMatchState('playing');
      setMatchState('playing');
    }
  };

  const handleRestart = () => {
    closeAllMenus();
    setLastXpEarned(null);
    if (engineRef.current) {
      engineRef.current.initMatch(
        engineRef.current.playerFaction,
        engineRef.current.currentMap.id,
        engineRef.current.difficulty,
        engineRef.current.isOnlineMatch
      );
      setMatchState('playing');
    }
  };

  const handleExitToTitle = () => {
    closeAllMenus();
    if (engineRef.current) {
      engineRef.current.setMatchState('title');
      setMatchState('title');
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black select-none">
      {/* Case A Google Maps Quota Banner */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* 60fps Tactical & Drone Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="absolute inset-0 w-full h-full block cursor-default"
      />

      {/* Title Screen & Online Lobby Overlay */}
      {matchState === 'title' && (
        <TitleScreen
          onStartMatch={handleStartMatch}
          onOpenSettings={() => setShowSettings(true)}
          onOpenTutorial={() => setShowTutorial(true)}
          onOpenArmory={() => setShowArmory(true)}
          onOpenMaps={() => setShowMaps(true)}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenAdmin={() => setShowAdminModal(true)}
          mpConnected={mpConnected}
          mpLatencyMs={mpLatencyMs}
          mpClientId={mpClientId}
          publicRooms={publicRooms}
          activeRoom={activeRoom}
          roomChat={roomChat}
          mpError={mpError}
          onRefreshRooms={() => multiplayerClient.refreshRooms()}
          onCreateRoom={async (callsign, faction, scenarioId, visibility: RoomVisibility) => {
            const token = await getToken();
            multiplayerClient.createRoom({
              callsign,
              faction,
              scenarioId,
              visibility,
              avatarId: profile?.avatarId ?? null,
              uid: firebaseUser?.uid ?? null,
              idToken: token,
            });
          }}
          onJoinRoom={async (roomCode, callsign) => {
            const token = await getToken();
            multiplayerClient.joinRoom({
              roomCode,
              callsign,
              avatarId: profile?.avatarId ?? null,
              uid: firebaseUser?.uid ?? null,
              idToken: token,
            });
          }}
          onLeaveRoom={() => multiplayerClient.leaveRoom()}
          onToggleReady={() => multiplayerClient.toggleReady()}
          onStartOnlineMatch={() => multiplayerClient.startMatch()}
          onKickPlayer={(targetClientId) => multiplayerClient.kickPlayer(targetClientId)}
          onUpdateRoomConfig={(scenarioId, hostFaction) =>
            multiplayerClient.updateRoomConfig({ scenarioId, hostFaction })
          }
          onSendRoomChat={(text) => multiplayerClient.sendChat(text)}
          selectedScenarioId={selectedScenarioId}
          onChangeScenarioId={setSelectedScenarioId}
        />
      )}

      {/* In-Game Tactical HUD Overlay */}
      {matchState === 'playing' && engineRef.current && (
        <HUDOverlay
          engine={engineRef.current}
          onlineRoomCode={engineRef.current.isOnlineMatch ? activeRoom?.code ?? 'ONLINE' : null}
          chatMessages={engineRef.current.isOnlineMatch ? roomChat : []}
          onSendChat={(text) => multiplayerClient.sendChat(text)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenTutorial={() => setShowTutorial(true)}
          onOpenAdmin={() => setShowAdminModal(true)}
          onInspectArmoryModel={(modelId) => {
            setArmoryModel(modelId);
            setShowArmory(true);
          }}
        />
      )}

      {/* In-Game Pause Modal */}
      {matchState === 'paused' && (
        <PauseModal
          isOnlineMatch={Boolean(engineRef.current?.isOnlineMatch)}
          onResume={handleResume}
          onRestart={handleRestart}
          onOpenSettings={() => setShowSettings(true)}
          onOpenMaps={() => setShowMaps(true)}
          onOpenArmory={() => setShowArmory(true)}
          onExitToTitle={handleExitToTitle}
        />
      )}

      {/* After Action Report Victory/Defeat Modal */}
      {matchState === 'gameover' && aarStats && (
        <VictoryModal
          stats={aarStats}
          xpEarned={lastXpEarned}
          playerLevel={profile?.playerLevel ?? null}
          isOnline={Boolean(engineRef.current?.isOnlineMatch)}
          onPlayAgain={handleRestart}
          onExitToTitle={handleExitToTitle}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={setSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Tutorial / Tactical Field Manual Modal */}
      {showTutorial && <TutorialModal onClose={() => setShowTutorial(false)} />}

      {/* Standalone Broken Arrow-Style 360° 3D Armory Showroom */}
      {showArmory && (
        <ArmoryModal initialModel={armoryModel} onClose={() => setShowArmory(false)} />
      )}

      {/* Standalone Google Maps Platform Theater Operations */}
      {showMaps && (
        <TheaterMapsModal
          selectedScenarioId={selectedScenarioId}
          onSelectScenario={(id) => setSelectedScenarioId(id)}
          onDeployScenario={(scenarioId) => {
            closeAllMenus();
            setSelectedScenarioId(scenarioId);
            setLastXpEarned(null);
            if (engineRef.current && matchState !== 'playing') {
              engineRef.current.initMatch('AFU', scenarioId, 'normal', false);
              setMatchState('playing');
            } else if (engineRef.current && !engineRef.current.isOnlineMatch) {
              engineRef.current.initMatch(
                engineRef.current.playerFaction,
                scenarioId,
                engineRef.current.difficulty,
                false
              );
              setMatchState('playing');
            }
          }}
          onClose={() => setShowMaps(false)}
        />
      )}

      {/* Auth Login / Registration Modal */}
      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}

      {/* Admin & Moderator Console Modal */}
      {showAdminModal && <AdminModModal onClose={() => setShowAdminModal(false)} />}
    </div>
  );
};

export default App;
