// Persistent User Settings & Preferences Storage

export type GraphicsQuality = 'performance' | 'balanced' | 'quality';
export type BloodIntensity = 'disabled' | 'moderate' | 'realistic';

export interface GameSettings {
  masterVolume: number; // 0 to 1
  sfxVolume: number;
  droneVolume: number;
  ambientVolume: number;
  isMuted: boolean;
  graphicsQuality: GraphicsQuality;
  bloodIntensity: BloodIntensity;
  cameraShake: boolean;
  invertDroneY: boolean;
  droneSensitivity: number; // 0.5 to 2.0
  tutorialCompleted: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  sfxVolume: 0.85,
  droneVolume: 0.9,
  ambientVolume: 0.6,
  isMuted: false,
  graphicsQuality: 'balanced',
  bloodIntensity: 'realistic',
  cameraShake: true,
  invertDroneY: false,
  droneSensitivity: 1.0,
  tutorialCompleted: false
};

const STORAGE_KEY = 'soulgate_ef_settings_v2';

export function loadGameSettings(): GameSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore localstorage quota errors
  }
}
