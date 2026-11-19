# Soulgate: Eastern Front
### High-Performance Browser RTS · Combined Arms · FPV Drone Warfare · Mature Battlefield Simulation

## Overview
**Soulgate: Eastern Front** is an original, high-performance 2D real-time tactical military strategy game set in fictionalized Eastern European combat theaters. Players command combined-arms battlegroups (infantry squads, armored fighting vehicles, main battle tanks, mobile air defense, and self-propelled artillery) and deploy player-piloted kamikaze FPV strike drones to breach hardened adversary lines.

## Key Features
- **Combined-Arms Combat**: Mechanized rifle squads, anti-tank teams (NLAW, Stugna-P, Kornet), Bradley IFVs, BMP-2Ms, T-64BV/T-80BVM/T-90M Main Battle Tanks, Gepard & Tunguska air defense, and 152mm/155mm artillery howitzers.
- **Directional Armor Mechanics**: Realistic damage resolution accounting for Front, Side, Rear (-30%), and Roof/Top (-60%) armor profiles.
- **Player-Piloted FPV Drone Warfare**: Seamlessly switch between the top-down tactical battlefield and a full-bleed first-person quadcopter cockpit with analog scanlines, telemetry OSD (voltage, altitude, speed, RSSI), high-speed dive attacks, and electronic warfare counterplay.
- **3 Playable Scenarios**:
  - *Eastern Industrial Belt* (Avdiivka-Pokrovsk axis): Railway hubs, coke plants, slag heaps, and trench lines.
  - *Southern River and Steppe* (Kherson-Zaporizhzhia): Broad river crossings, contested bridgeheads, and open flanking plains.
  - *Northern Woodland Border* (Sumy-Kursk): Dense pine stands, logging roads, and lethal forest chokepoints.
- **Playable Factions**: Armed Forces of Ukraine (AFU) and Russian Armed Forces (RAF) with distinct units, vehicle silhouettes, and combat doctrines.
- **Tactical AI Opponent**: Easy, Normal, and Hard difficulties with combined-arms coordination, objective-capturing pushes, and loitering munition counter-attacks.
- **Procedural Web Audio Engine**: Authentic synthesized sound effects (tank cannons, supersonic bullet cracks, autocannons, artillery rumbles, drone rotor whine, radio static) with zero external assets.
- **Fast Unit Tests**: Decoupled game systems verified via `tsx --test`.

## Controls
- **Tactical RTS Mode**:
  - `WASD` / `Arrow Keys` / Middle Mouse Drag: Pan camera
  - Mouse Wheel: Zoom in / out (0.55x to 1.6x)
  - Left Click / Drag Box: Select individual or group units (Hold `Shift` to add/remove)
  - Right Click: Move to location / Attack target
  - `S`: Stop selected units
  - `F`: Toggle FPV Drone Pilot View
  - `Space` / `Enter`: Start Match / Confirm
  - `Esc` / `P`: Pause Match
  - `M`: Toggle Audio Mute
- **FPV Drone Pilot Mode**:
  - `WASD`: Pitch, roll, forward throttle, and reverse
  - `Q` / `E`: Lateral strafe left / right
  - `Shift` / `Ctrl`: Increase / decrease altitude
  - `Space` or Left Click: Initiate terminal high-speed dive
  - `Esc` or `F`: Exit drone camera and return to tactical view

## Quickstart & Commands
```bash
# Install dependencies
npm install

# Start local Vite development server
npm run dev

# Run unit tests
npm test

# Build production bundle
npm run build
```
