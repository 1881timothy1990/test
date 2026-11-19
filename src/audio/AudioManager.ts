// Procedural Web Audio Engine for Soulgate: Eastern Front
// Generates authentic synthesized military combat audio without external assets

export class AudioManager {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;

  // Persistent drone motor oscillator
  private droneOsc: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneMotorGain: GainNode | null = null;
  private droneNoiseNode: AudioBufferSourceNode | null = null;
  private droneNoiseGain: GainNode | null = null;

  // Active explosion / sound limit counters to avoid mix overload
  private activeSoundCount: number = 0;
  private maxConcurrentSounds: number = 24;

  private ambientStarted: boolean = false;
  private unlockBound: boolean = false;

  constructor() {
    // AudioContext will be initialized on first user gesture
  }

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => {
          if (!this.ambientStarted) {
            this.ambientStarted = true;
            this.startAmbientRumble();
          }
        }).catch(() => {});
      } else if (!this.ambientStarted) {
        this.ambientStarted = true;
        this.startAmbientRumble();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master bus
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.8, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // SFX bus
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      // Drone bus
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
      this.droneGain.connect(this.masterGain);

      // Ambient bus
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(0.4, this.ctx.currentTime);
      this.ambientGain.connect(this.masterGain);

      if (this.ctx.state === 'running') {
        this.ambientStarted = true;
        this.startAmbientRumble();
      } else if (!this.unlockBound && typeof window !== 'undefined') {
        this.unlockBound = true;
        const unlock = () => {
          if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().then(() => {
              if (!this.ambientStarted) {
                this.ambientStarted = true;
                this.startAmbientRumble();
              }
            }).catch(() => {});
          }
          window.removeEventListener('pointerdown', unlock);
          window.removeEventListener('keydown', unlock);
        };
        window.addEventListener('pointerdown', unlock, { passive: true });
        window.addEventListener('keydown', unlock, { passive: true });
      }
    } catch {
      // Audio not supported in environment
    }
  }

  public setVolumes(master: number, sfx: number, drone: number, ambient: number, muted: boolean): void {
    this.isMuted = muted;
    if (!this.ctx || !this.masterGain) return;

    const t = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(muted ? 0 : Math.max(0, Math.min(1, master)), t);
    if (this.sfxGain) this.sfxGain.gain.setValueAtTime(Math.max(0, Math.min(1, sfx)), t);
    if (this.droneGain) this.droneGain.gain.setValueAtTime(Math.max(0, Math.min(1, drone)), t);
    if (this.ambientGain) this.ambientGain.gain.setValueAtTime(Math.max(0, Math.min(1, ambient)), t);
  }

  // ===================== WEAPON SOUNDS =====================

  public playRifleFire(): void {
    if (!this.ctx || this.isMuted || this.activeSoundCount > this.maxConcurrentSounds) return;
    this.activeSoundCount++;

    const t = this.ctx.currentTime;
    // Fast white noise crack
    const bufferSize = this.ctx.sampleRate * 0.12;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400 + Math.random() * 400, t);
    filter.Q.setValueAtTime(2.5, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain!);

    noise.start(t);
    noise.onended = () => {
      this.activeSoundCount--;
      noise.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  public playAutocannonFire(): void {
    if (!this.ctx || this.isMuted || this.activeSoundCount > this.maxConcurrentSounds) return;
    this.activeSoundCount++;

    const t = this.ctx.currentTime;
    // Low punch oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.18);

    // Punch transient noise
    const bufferSize = this.ctx.sampleRate * 0.15;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.65, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(gain);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain!);

    osc.start(t);
    noise.start(t);
    osc.stop(t + 0.19);
    noise.stop(t + 0.19);

    osc.onended = () => {
      this.activeSoundCount--;
      osc.disconnect();
      noise.disconnect();
      gain.disconnect();
    };
  }

  public playTankCannonFire(): void {
    if (!this.ctx || this.isMuted) return;
    this.activeSoundCount++;

    const t = this.ctx.currentTime;

    // Sub-bass thump (40Hz)
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(80, t);
    subOsc.frequency.exponentialRampToValueAtTime(32, t + 0.5);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.9, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);

    // Blast noise crack
    const bufLen = this.ctx.sampleRate * 0.45;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.2));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(1200, t);
    noiseFilter.frequency.exponentialRampToValueAtTime(150, t + 0.4);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.85, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

    subOsc.connect(subGain);
    subGain.connect(this.sfxGain!);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.sfxGain!);

    // Mechanical breech block metallic clink (+90ms after ignition)
    const clinkOsc = this.ctx.createOscillator();
    clinkOsc.type = 'triangle';
    clinkOsc.frequency.setValueAtTime(1650, t + 0.09);
    clinkOsc.frequency.exponentialRampToValueAtTime(620, t + 0.16);
    const clinkGain = this.ctx.createGain();
    clinkGain.gain.setValueAtTime(0.0001, t);
    clinkGain.gain.setValueAtTime(0.18, t + 0.09);
    clinkGain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    clinkOsc.connect(clinkGain);
    clinkGain.connect(this.sfxGain!);

    subOsc.start(t);
    noise.start(t);
    clinkOsc.start(t + 0.09);
    subOsc.stop(t + 0.6);
    noise.stop(t + 0.6);
    clinkOsc.stop(t + 0.18);

    subOsc.onended = () => {
      this.activeSoundCount--;
      subOsc.disconnect();
      subGain.disconnect();
      noise.disconnect();
      noiseFilter.disconnect();
      noiseGain.disconnect();
      clinkOsc.disconnect();
      clinkGain.disconnect();
    };
  }

  public playRicochet(): void {
    if (!this.ctx || this.isMuted || this.activeSoundCount > this.maxConcurrentSounds) return;
    this.activeSoundCount++;

    const t = this.ctx.currentTime;
    // High metallic ping with downward chirp
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2400 + Math.random() * 800, t);
    osc.frequency.exponentialRampToValueAtTime(750, t + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(gain);
    gain.connect(this.sfxGain!);

    osc.start(t);
    osc.stop(t + 0.19);
    osc.onended = () => {
      this.activeSoundCount--;
      osc.disconnect();
      gain.disconnect();
    };
  }

  public playERABlast(): void {
    if (!this.ctx || this.isMuted) return;
    this.activeSoundCount++;

    const t = this.ctx.currentTime;
    // Violent reactive metallic slam + bang
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.22);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.75, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    // Sharp blast noise
    const bufLen = this.ctx.sampleRate * 0.2;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.15));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(400, t);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.8, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(oscGain);
    oscGain.connect(this.sfxGain!);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.sfxGain!);

    osc.start(t);
    noise.start(t);
    osc.stop(t + 0.26);
    noise.stop(t + 0.26);

    osc.onended = () => {
      this.activeSoundCount--;
      osc.disconnect();
      oscGain.disconnect();
      noise.disconnect();
      filter.disconnect();
      noiseGain.disconnect();
    };
  }

  // ===================== EXPLOSIONS =====================

  public playExplosion(intensity: 'light' | 'medium' | 'heavy' = 'medium'): void {
    if (!this.ctx || this.isMuted) return;
    this.activeSoundCount++;

    const t = this.ctx.currentTime;
    const duration = intensity === 'heavy' ? 0.9 : intensity === 'medium' ? 0.6 : 0.35;
    const volume = intensity === 'heavy' ? 0.95 : intensity === 'medium' ? 0.75 : 0.5;

    // Sub rumble
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(intensity === 'heavy' ? 65 : 90, t);
    osc.frequency.exponentialRampToValueAtTime(25, t + duration);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(volume, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    // Rumble noise
    const bufLen = this.ctx.sampleRate * duration;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.exponentialRampToValueAtTime(90, t + duration);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(volume * 0.9, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(oscGain);
    oscGain.connect(this.sfxGain!);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.sfxGain!);

    // High-energy armor shrapnel crackle on heavy impacts
    let crackleNoise: AudioBufferSourceNode | null = null;
    let crackleFilter: BiquadFilterNode | null = null;
    let crackleGain: GainNode | null = null;
    if (intensity === 'heavy') {
      const cLen = Math.floor(this.ctx.sampleRate * 0.45);
      const cBuf = this.ctx.createBuffer(1, cLen, this.ctx.sampleRate);
      const cd = cBuf.getChannelData(0);
      for (let i = 0; i < cLen; i++) {
        cd[i] = Math.random() > 0.92 ? (Math.random() * 2 - 1) * Math.exp(-i / (cLen * 0.45)) : 0;
      }
      crackleNoise = this.ctx.createBufferSource();
      crackleNoise.buffer = cBuf;
      crackleFilter = this.ctx.createBiquadFilter();
      crackleFilter.type = 'bandpass';
      crackleFilter.frequency.setValueAtTime(2200, t);
      crackleGain = this.ctx.createGain();
      crackleGain.gain.setValueAtTime(0.45, t + 0.04);
      crackleGain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      crackleNoise.connect(crackleFilter);
      crackleFilter.connect(crackleGain);
      crackleGain.connect(this.sfxGain!);
      crackleNoise.start(t + 0.04);
      crackleNoise.stop(t + 0.49);
    }

    osc.start(t);
    noise.start(t);
    osc.stop(t + duration + 0.05);
    noise.stop(t + duration + 0.05);

    osc.onended = () => {
      this.activeSoundCount--;
      osc.disconnect();
      oscGain.disconnect();
      noise.disconnect();
      filter.disconnect();
      noiseGain.disconnect();
      crackleNoise?.disconnect();
      crackleFilter?.disconnect();
      crackleGain?.disconnect();
    };
  }

  // ===================== FPV DRONE MOTOR SOUND =====================

  public startDroneMotor(): void {
    if (!this.ctx || this.droneOsc) return;

    try {
      const t = this.ctx.currentTime;
      // High-RPM brushless motor whine
      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = 'sawtooth';
      this.droneOsc.frequency.setValueAtTime(520, t);

      // Second harmonic oscillator for realistic multi-rotor timbre
      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = 'triangle';
      this.droneOsc2.frequency.setValueAtTime(1040, t);

      this.droneMotorGain = this.ctx.createGain();
      this.droneMotorGain.gain.setValueAtTime(0.25, t);

      this.droneOsc.connect(this.droneMotorGain);
      this.droneOsc2.connect(this.droneMotorGain);
      this.droneMotorGain.connect(this.droneGain!);

      this.droneOsc.start();
      this.droneOsc2.start();
    } catch {
      // ignore
    }
  }

  public updateDroneMotor(speedRatio: number, isDiving: boolean): void {
    if (!this.ctx || !this.droneOsc || !this.droneOsc2 || !this.droneMotorGain) return;
    const t = this.ctx.currentTime;
    
    // Dynamic pitch modulation (520Hz at idle up to 880Hz at full throttle, >1100Hz when diving)
    const baseFreq = isDiving ? 980 : 480 + speedRatio * 320;
    this.droneOsc.frequency.setTargetAtTime(baseFreq, t, 0.06);
    this.droneOsc2.frequency.setTargetAtTime(baseFreq * 2, t, 0.06);

    const targetGain = isDiving ? 0.45 : 0.22 + speedRatio * 0.15;
    this.droneMotorGain.gain.setTargetAtTime(targetGain, t, 0.08);
  }

  public stopDroneMotor(): void {
    if (this.droneOsc) {
      try {
        this.droneOsc.stop();
        this.droneOsc.disconnect();
      } catch {}
      this.droneOsc = null;
    }
    if (this.droneOsc2) {
      try {
        this.droneOsc2.stop();
        this.droneOsc2.disconnect();
      } catch {}
      this.droneOsc2 = null;
    }
    if (this.droneMotorGain) {
      this.droneMotorGain.disconnect();
      this.droneMotorGain = null;
    }
  }

  public playStaticGlitch(): void {
    if (!this.ctx || this.isMuted) return;
    const t = this.ctx.currentTime;

    const bufLen = this.ctx.sampleRate * 0.35;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * (Math.random() > 0.4 ? 1 : 0);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1500, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.droneGain || this.masterGain!);

    noise.start(t);
    noise.stop(t + 0.35);
  }

  // ===================== UI AUDIO =====================

  public playUIClick(): void {
    if (!this.ctx || this.isMuted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(400, t + 0.05);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playOrderConfirm(): void {
    if (!this.ctx || this.isMuted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, t);
    osc.frequency.setValueAtTime(800, t + 0.04);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(t);
    osc.stop(t + 0.11);
  }

  // ===================== AMBIENCE =====================

  private startAmbientRumble(): void {
    if (!this.ctx || !this.ambientGain) return;
    try {
      // Low rumble filter
      const t = this.ctx.currentTime;
      const bufLen = this.ctx.sampleRate * 2.0;
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        d[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(85, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, t);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambientGain);

      noise.start();
    } catch {}
  }
}

export const audioManager = new AudioManager();
