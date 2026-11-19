// Modal Windows: Pause, Settings, Tutorial Manual & After Action Report (AAR)

import React from 'react';
import { GameEngine, AARStats } from '../game/GameEngine';
import { GameSettings, saveGameSettings, GraphicsQuality, BloodIntensity } from '../utils/storage';
import { audioManager } from '../audio/AudioManager';

interface PauseModalProps {
  isOnlineMatch?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onOpenMaps?: () => void;
  onOpenArmory?: () => void;
  onExitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  isOnlineMatch = false,
  onResume,
  onRestart,
  onOpenSettings,
  onOpenMaps,
  onOpenArmory,
  onExitToTitle
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-none select-none font-sans">
      <div className="hud-panel p-6 rounded-lg w-96 text-center space-y-4">
        <div className="border-b border-zinc-800 pb-3">
          <h2 className="font-tactical text-xl font-bold text-amber-500 uppercase tracking-widest">TACTICAL PAUSE</h2>
          <span className="text-xs font-mono text-zinc-500">
            {isOnlineMatch ? 'ONLINE PVP SESSION' : 'BATTLEFIELD SIMULATION FROZEN'}
          </span>
        </div>

        <div className="space-y-2.5">
          <button
            onClick={onResume}
            className="hud-chamfer w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-tactical font-bold text-sm cursor-pointer transition-colors"
          >
            RESUME COMBAT [ESC]
          </button>
          {!isOnlineMatch && (
            <button
              onClick={onRestart}
              className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs rounded border border-zinc-700 cursor-pointer"
            >
              RESTART MISSION
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            {onOpenMaps && (
              <button
                onClick={onOpenMaps}
                className="py-2 bg-blue-950/70 hover:bg-blue-900 text-blue-200 font-bold text-xs rounded border border-blue-700/70 cursor-pointer"
              >
                THEATER MAPS
              </button>
            )}
            {onOpenArmory && (
              <button
                onClick={onOpenArmory}
                className="py-2 bg-amber-950/70 hover:bg-amber-900 text-amber-200 font-bold text-xs rounded border border-amber-700/70 cursor-pointer"
              >
                3D ARMORY
              </button>
            )}
          </div>
          <button
            onClick={onOpenSettings}
            className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs rounded border border-zinc-700 cursor-pointer"
          >
            SETTINGS
          </button>
          <button
            onClick={onExitToTitle}
            className="w-full py-2 bg-red-950/60 hover:bg-red-900 text-red-300 font-bold text-xs rounded border border-red-800 cursor-pointer"
          >
            SURRENDER TO TITLE
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (newSettings: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onClose
}) => {
  const handleChange = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    const updated = { ...settings, [key]: val };
    saveGameSettings(updated);
    onUpdateSettings(updated);
    audioManager.setVolumes(
      updated.masterVolume,
      updated.sfxVolume,
      updated.droneVolume,
      updated.ambientVolume,
      updated.isMuted
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-none select-none font-sans text-zinc-200">
      <div className="hud-panel p-6 rounded-lg w-[460px] max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
          <h2 className="font-tactical text-base font-bold text-zinc-100 uppercase tracking-wider">TACTICAL SETTINGS</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current stroke-2 fill-none">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Audio Sliders */}
        <div className="space-y-3">
          <span className="text-xs font-bold text-amber-500 block">AUDIO ENGINE (WEB AUDIO)</span>

          <div className="flex justify-between items-center text-xs">
            <span>MASTER VOLUME</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.isMuted ? 0 : settings.masterVolume}
              onChange={e => handleChange('masterVolume', parseFloat(e.target.value))}
              className="w-40 cursor-pointer accent-amber-500"
            />
          </div>

          <div className="flex justify-between items-center text-xs">
            <span>WEAPONS & COMBAT SFX</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.sfxVolume}
              onChange={e => handleChange('sfxVolume', parseFloat(e.target.value))}
              className="w-40 cursor-pointer accent-amber-500"
            />
          </div>

          <div className="flex justify-between items-center text-xs">
            <span>FPV DRONE MOTOR AUDIO</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.droneVolume}
              onChange={e => handleChange('droneVolume', parseFloat(e.target.value))}
              className="w-40 cursor-pointer accent-amber-500"
            />
          </div>

          <div className="flex justify-between items-center text-xs">
            <span>BATTLEFIELD AMBIENCE</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.ambientVolume}
              onChange={e => handleChange('ambientVolume', parseFloat(e.target.value))}
              className="w-40 cursor-pointer accent-amber-500"
            />
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <span>MUTE ALL AUDIO [M]</span>
            <input
              type="checkbox"
              checked={settings.isMuted}
              onChange={e => handleChange('isMuted', e.target.checked)}
              className="cursor-pointer accent-amber-500 h-4 w-4"
            />
          </div>
        </div>

        {/* Graphics Presets */}
        <div className="space-y-2 border-t border-zinc-800 pt-3">
          <span className="text-xs font-bold text-amber-500 block">GRAPHICS PRESET</span>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {(['performance', 'balanced', 'quality'] as GraphicsQuality[]).map(q => (
              <button
                key={q}
                onClick={() => handleChange('graphicsQuality', q)}
                className={`py-1.5 rounded border font-bold capitalize cursor-pointer transition-colors ${
                  settings.graphicsQuality === q
                    ? 'border-amber-500 bg-amber-950/40 text-amber-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Content Intensity / Blood */}
        <div className="space-y-2 border-t border-zinc-800 pt-3">
          <span className="text-xs font-bold text-amber-500 block">CASUALTY & BLOOD INTENSITY</span>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {(['disabled', 'moderate', 'realistic'] as BloodIntensity[]).map(b => (
              <button
                key={b}
                onClick={() => handleChange('bloodIntensity', b)}
                className={`py-1.5 rounded border font-bold capitalize cursor-pointer transition-colors ${
                  settings.bloodIntensity === b
                    ? 'border-red-500 bg-red-950/40 text-red-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        {/* FPV Controls */}
        <div className="space-y-2 border-t border-zinc-800 pt-3 text-xs">
          <span className="text-xs font-bold text-amber-500 block">FPV DRONE FLIGHT PREFERENCES</span>
          <div className="flex justify-between items-center">
            <span>INVERT DRONE PITCH (Y-AXIS)</span>
            <input
              type="checkbox"
              checked={settings.invertDroneY}
              onChange={e => handleChange('invertDroneY', e.target.checked)}
              className="cursor-pointer accent-amber-500 h-4 w-4"
            />
          </div>
          <div className="flex justify-between items-center pt-1">
            <span>CAMERA SHAKE IMPULSE</span>
            <input
              type="checkbox"
              checked={settings.cameraShake}
              onChange={e => handleChange('cameraShake', e.target.checked)}
              className="cursor-pointer accent-amber-500 h-4 w-4"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-800">
          <button
            onClick={onClose}
            className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs rounded cursor-pointer"
          >
            CONFIRM & CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};

interface TutorialModalProps {
  onClose: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 backdrop-none select-none font-sans text-zinc-200">
      <div className="hud-panel p-6 rounded-lg w-[540px] max-h-[85vh] overflow-y-auto space-y-4">
        <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
          <h2 className="font-tactical text-base font-bold text-amber-500 uppercase tracking-wider">TACTICAL FIELD MANUAL</h2>
          <button
            onClick={onClose}
            aria-label="Close tutorial manual"
            className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current stroke-2 fill-none">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="space-y-3.5 text-xs text-zinc-300">
          <div>
            <h4 className="font-bold text-zinc-100 text-sm mb-1">1. TACTICAL MOVEMENT & RTS COMMANDS</h4>
            <p className="text-zinc-400">
              Left-click to select units or drag a green box for squads (<b>Ctrl+A</b> selects all forces). Right-click terrain to move or right-click an enemy unit to focus fire. Press <b>[Q]</b> + Left-click for <b>Attack-Move</b>, assign squads with <b>Ctrl+1..5</b> (press <b>1..5</b> to select, double-tap to center), press <b>[H]</b> to center camera, or drag/right-click the minimap. Vehicles move <b>35% faster on paved roads</b>; rivers require bridges or pontoon crossings.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-zinc-100 text-sm mb-1">2. DIRECTIONAL ARMOR DYNAMICS</h4>
            <p className="text-zinc-400">
              Modern MBTs feature heavy frontal reactive armor capable of withstanding heavy cannon fire. Maneuver light IFVs and anti-tank teams to strike <b>vulnerable rear armor</b> (-30% rating) or deploy FPV drones for <b>roof top-attacks</b> (-60% rating).
            </p>
          </div>

          <div>
            <h4 className="font-bold text-zinc-100 text-sm mb-1">3. FPV DRONE PILOTING & STRIKES</h4>
            <p className="text-zinc-400">
              Deploy the FPV Strike Quad from the reinforcements dock (150 CP). Press <b>[F]</b> to enter pilot view. Use <b>WASD</b> for pitch/roll steering, <b>Space / Left Click</b> to initiate a high-speed dive onto enemy armor roofs.
            </p>
            <p className="text-amber-400/90 mt-1">
              Counterplay: Watch out for enemy Mobile Air Defense (Gepard/Tunguska) or Electronic Warfare jammers. When close, your video signal drops into analog noise!
            </p>
          </div>

          <div>
            <h4 className="font-bold text-zinc-100 text-sm mb-1">4. OBJECTIVES & VICTORY TICKETS</h4>
            <p className="text-zinc-400">
              Move units into capture zones (Alpha, Bravo, Charlie) to raise your faction's flag. Holding the majority of control points drains the opponent's ticket pool. Reduce the enemy tickets to zero to claim victory!
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-800">
          <button
            onClick={onClose}
            className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs rounded cursor-pointer"
          >
            DISMISS MANUAL
          </button>
        </div>
      </div>
    </div>
  );
};

interface VictoryModalProps {
  stats: AARStats;
  xpEarned?: number | null;
  playerLevel?: number | null;
  isOnline?: boolean;
  onPlayAgain: () => void;
  onExitToTitle: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  stats,
  xpEarned,
  playerLevel,
  isOnline = false,
  onPlayAgain,
  onExitToTitle
}) => {
  const isVictory = stats.winner === stats.playerFaction;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/85 backdrop-none select-none font-sans text-zinc-200">
      <div className="hud-panel p-6 rounded-lg w-[460px] text-center space-y-5">
        <div className="border-b border-zinc-800 pb-3">
          <span className="text-[11px] font-tactical font-bold text-zinc-500 uppercase tracking-widest block">
            {isOnline ? 'ONLINE PVP AFTER ACTION REPORT' : 'SKIRMISH AFTER ACTION REPORT'}
          </span>
          <h2 className={`font-tactical text-2xl font-bold tracking-widest uppercase mt-1 ${isVictory ? 'text-emerald-400' : 'text-red-500'}`}>
            {isVictory ? 'SECTOR SECURED · VICTORY' : 'MISSION FAILED · DEFEAT'}
          </h2>
          <span className="text-xs font-mono text-zinc-400">COMBAT DURATION: {stats.matchDurationFormatted}</span>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 text-left text-xs bg-zinc-900/70 p-3 rounded border border-zinc-800">
          <div>
            <span className="text-[10px] font-tactical text-zinc-500 block">HOSTILE ASSETS DESTROYED</span>
            <span className="text-base font-mono font-bold text-emerald-400 tabular-nums">{stats.unitsDestroyed}</span>
          </div>

          <div>
            <span className="text-[10px] font-tactical text-zinc-500 block">FRIENDLY CASUALTIES</span>
            <span className="text-base font-mono font-bold text-red-400 tabular-nums">{stats.unitsLost}</span>
          </div>

          <div>
            <span className="text-[10px] font-tactical text-zinc-500 block">FPV DRONE STRIKES LANDED</span>
            <span className="text-base font-mono font-bold text-amber-400 tabular-nums">{stats.droneStrikesSuccessful}</span>
          </div>

          <div>
            <span className="text-[10px] font-tactical text-zinc-500 block">OBJECTIVES CONTROLLED</span>
            <span className="text-base font-mono font-bold text-blue-400 tabular-nums">{stats.objectivesHeld}</span>
          </div>
        </div>

        {(typeof xpEarned === 'number' || typeof playerLevel === 'number') && (
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded bg-amber-950/30 border border-amber-600/40 text-xs font-mono">
            <span className="text-amber-300 font-bold">
              COMMANDER LEVEL {playerLevel ?? 1}
            </span>
            {typeof xpEarned === 'number' && (
              <span className="text-emerald-300 font-black">+{xpEarned} XP EARNED</span>
            )}
          </div>
        )}

        <div className="space-y-2 pt-2">
          <button
            data-start="true"
            onClick={onPlayAgain}
            className="hud-chamfer w-full py-3 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-tactical font-bold text-sm cursor-pointer transition-colors shadow-lg"
          >
            PLAY AGAIN [ENTER]
          </button>
          <button
            onClick={onExitToTitle}
            className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs rounded border border-zinc-700 cursor-pointer"
          >
            RETURN TO TITLE SCREEN
          </button>
        </div>
      </div>
    </div>
  );
};
