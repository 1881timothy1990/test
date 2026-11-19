# SOULGATE: EASTERN FRONT — ASSET CREDITS & LICENSING

## 1. Visual & Graphic Art
- **Procedural 2D Battlefield Sprites & Tactical Silhouettes**: Original mathematical vector definitions and Canvas2D procedural geometry authored for this game. No third-party or ripped game assets were used.
- **Topographical Map Layouts**: Fictionalized tactical scenarios (Eastern Industrial Belt, Southern River and Steppe, Northern Woodland Border) created specifically for this simulation.
- **UI & HUD Emblems**: Custom inline SVG military insignia, tactical reticles, and Betaflight/INAV analog drone OSD telemetry overlays.

## 2. Audio Engine
- **Sound Synthesis**: 100% original, client-side synthesized procedural audio using the HTML5 Web Audio API (`AudioContext`, `OscillatorNode`, `BiquadFilterNode`, `GainNode`, and buffer-generated noise transients).
  - Gunfire: Bandpass-filtered high-speed noise transients.
  - Autocannon: Low-frequency sawtooth oscillator coupled with lowpass punch filter.
  - Tank Cannon: Sub-bass 40Hz sine wave thump with exponential decay and blast resonance.
  - Explosions: Multi-stage triangle wave rumblers and noise envelopes.
  - FPV Quadcopter Motor: Dual high-RPM sawtooth and triangle oscillators with dynamic pitch modulation based on flight speed and throttle.
  - Video Noise / Static Glitch: Highpass-filtered white noise bursts.
- **Zero External Audio Files**: No external copyrighted audio samples, game rips, or proprietary sound files are present in the project.

## 3. Libraries & Runtimes
- **Phaser 4.2.1**: Distributed under the MIT License (Richard Davey / Photon Storm Ltd).
- **React & ReactDOM**: Distributed under the MIT License (Meta Platforms, Inc.).
- **Tailwind CSS**: Distributed under the MIT License (Tailwind Labs, Inc.).
- **TypeScript**: Distributed under the Apache 2.0 License (Microsoft Corporation).
- **Vite**: Distributed under the MIT License (Evan You & Vite Contributors).
