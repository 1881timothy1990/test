// FPV Drone Simulation: Flight Dynamics, Battery, Signal Attenuation & Strike Logic

import { clamp, distance } from '../utils/geometry';

export interface DroneFlightState {
  x: number;
  y: number;
  altitude: number; // in meters (10m to 120m)
  heading: number; // radians
  pitch: number; // degrees (-45 to +75, positive = looking down)
  speed: number; // px/sec (equivalent to ~40-150 km/h)
  batterySecondsRemaining: number;
  maxBatterySeconds: number;
  batteryVoltage: number; // 4S LiPo: 16.8V max down to 13.2V empty
  rssiPercent: number; // 0 to 100%
  rssiDbm: number; // -40 dBm (strong) to -95 dBm (loss of signal)
  isArmed: boolean;
  isDiving: boolean;
  isSignalLost: boolean;
  isDestroyed: boolean;
}

export interface EWJammerEmitter {
  x: number;
  y: number;
  range: number; // jamming radius
  jammingStrength: number; // 0 to 1
}

export function createInitialDroneState(
  startX: number,
  startY: number,
  targetHeading: number,
  maxBatterySeconds: number = 60
): DroneFlightState {
  return {
    x: startX,
    y: startY,
    altitude: 45,
    heading: targetHeading,
    pitch: 20, // tilted 20 deg down by default
    speed: 120,
    batterySecondsRemaining: maxBatterySeconds,
    maxBatterySeconds,
    batteryVoltage: 16.8,
    rssiPercent: 100,
    rssiDbm: -45,
    isArmed: true,
    isDiving: false,
    isSignalLost: false,
    isDestroyed: false
  };
}

export function updateDronePhysics(
  state: DroneFlightState,
  dt: number,
  inputs: {
    throttle: number; // -1 to 1 (backward / forward)
    yaw: number; // -1 to 1 (turn left / right)
    strafe: number; // -1 to 1 (slide left / right)
    altitudeDelta: number; // -1 to 1 (down / up)
    diveIntent: boolean;
  },
  homeBaseX: number,
  homeBaseY: number,
  jammers: EWJammerEmitter[] = []
): DroneFlightState {
  if (state.isDestroyed || state.isSignalLost) {
    return { ...state };
  }

  // Battery drain (dt seconds)
  const remainingBattery = Math.max(0, state.batterySecondsRemaining - dt);
  const batteryRatio = remainingBattery / state.maxBatterySeconds;
  // LiPo voltage curve: 16.8V (full) to 13.5V (nominal empty)
  const batteryVoltage = parseFloat((13.5 + batteryRatio * 3.3).toFixed(1));

  if (remainingBattery <= 0) {
    return {
      ...state,
      batterySecondsRemaining: 0,
      batteryVoltage: 13.2,
      isSignalLost: true,
      isDestroyed: true
    };
  }

  // Diving modifier
  const isDiving = inputs.diveIntent;
  let targetSpeed = 110 + inputs.throttle * 50;
  if (isDiving) {
    targetSpeed = 190; // high speed dive
  }

  // Update speed smoothly
  const speed = clamp(state.speed + (targetSpeed - state.speed) * Math.min(1, dt * 4), 30, 220);

  // Update heading and pitch
  const turnRate = 2.4; // rad/sec
  const heading = state.heading + inputs.yaw * turnRate * dt;

  let targetPitch = 15;
  if (isDiving) {
    targetPitch = 65; // looking steeply down at target
  } else if (inputs.throttle > 0.1) {
    targetPitch = 30;
  }
  const pitch = state.pitch + (targetPitch - state.pitch) * Math.min(1, dt * 5);

  // Altitude update
  let targetAltitude = state.altitude + inputs.altitudeDelta * 20 * dt;
  if (isDiving) {
    targetAltitude -= 25 * dt;
  }
  const altitude = clamp(targetAltitude, 2, 120);

  // Position displacement
  // Forward vector
  const forwardX = Math.cos(heading);
  const forwardY = Math.sin(heading);
  // Strafe vector (perpendicular)
  const strafeX = -Math.sin(heading);
  const strafeY = Math.cos(heading);

  const moveX = (forwardX * speed + strafeX * inputs.strafe * 60) * dt;
  const moveY = (forwardY * speed + strafeY * inputs.strafe * 60) * dt;

  const newX = state.x + moveX;
  const newY = state.y + moveY;

  // Signal calculations (Distance attenuation + EW jamming)
  const distFromBase = distance(newX, newY, homeBaseX, homeBaseY);
  // Base distance attenuation: 100% at 0m, drops down to ~40% at 2000m
  let baseRssi = Math.max(20, 100 - (distFromBase / 2200) * 60);

  // Check proximity to active EW jammers
  for (const jammer of jammers) {
    const distToJammer = distance(newX, newY, jammer.x, jammer.y);
    if (distToJammer < jammer.range) {
      const jammerFactor = (1 - distToJammer / jammer.range) * jammer.jammingStrength;
      baseRssi = Math.max(0, baseRssi - jammerFactor * 85);
    }
  }

  const rssiPercent = Math.round(clamp(baseRssi, 0, 100));
  // dBm scale: 100% -> -45 dBm, 0% -> -95 dBm
  const rssiDbm = Math.round(-95 + (rssiPercent / 100) * 50);

  const isSignalLost = rssiPercent <= 4;

  // Proximity to ground during steep dive triggers detonation if altitude <= 3
  const isDestroyed = isSignalLost || (isDiving && altitude <= 3);

  return {
    ...state,
    x: newX,
    y: newY,
    altitude,
    heading,
    pitch,
    speed,
    batterySecondsRemaining: remainingBattery,
    batteryVoltage,
    rssiPercent,
    rssiDbm,
    isArmed: true,
    isDiving,
    isSignalLost,
    isDestroyed
  };
}

export function isStrikeEligible(
  drone: DroneFlightState,
  targetX: number,
  targetY: number,
  strikeRadius: number = 45
): boolean {
  if (drone.isDestroyed || drone.isSignalLost || drone.altitude > 25) {
    return false;
  }
  const dist = distance(drone.x, drone.y, targetX, targetY);
  return dist <= strikeRadius;
}
