export type FactionCode = 'AFU' | 'RAF';
export type RoomVisibility = 'public' | 'private';

export interface RoomParticipant {
  clientId: string;
  callsign: string;
  uid?: string | null;
  faction: FactionCode;
  ready: boolean;
  isHost: boolean;
  eloRating?: number;
  avatarId?: string;
  playerLevel?: number;
}

export interface RoomSummary {
  code: string;
  scenarioId: string;
  status: 'lobby' | 'playing' | 'ended';
  hostCallsign: string;
  playerCount: number;
  players: RoomParticipant[];
  createdAt: number;
  visibility?: RoomVisibility;
}

export interface ChatMessagePayload {
  id: string;
  sender: string;
  faction: FactionCode | 'HQ';
  text: string;
  timestamp: number;
}

export function generateRoomCode(existingCodes: Set<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `SG${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export function sanitizeCallsign(raw: string | undefined | null): string {
  const cleaned = (raw ?? '').trim().replace(/[^a-zA-Z0-9 _.-]/g, '').slice(0, 24);
  return cleaned.length > 0 ? cleaned : `Cmdr-${Math.floor(100 + Math.random() * 900)}`;
}

export function createRoomState(params: {
  code: string;
  hostClientId: string;
  hostCallsign: string;
  hostUid?: string | null;
  hostFaction: FactionCode;
  scenarioId: string;
  hostElo?: number;
  hostAvatarId?: string;
  hostLevel?: number;
  visibility?: 'public' | 'private';
}): RoomSummary {
  return {
    code: params.code,
    scenarioId: params.scenarioId,
    status: 'lobby',
    hostCallsign: sanitizeCallsign(params.hostCallsign),
    playerCount: 1,
    createdAt: Date.now(),
    visibility: params.visibility === 'private' ? 'private' : 'public',
    players: [
      {
        clientId: params.hostClientId,
        callsign: sanitizeCallsign(params.hostCallsign),
        uid: params.hostUid ?? null,
        faction: params.hostFaction,
        ready: true,
        isHost: true,
        eloRating: params.hostElo ?? 1200,
        avatarId: params.hostAvatarId ?? 'tank_ace',
        playerLevel: params.hostLevel ?? 1,
      },
    ],
  };
}

export function joinRoomState(
  room: RoomSummary,
  guestClientId: string,
  guestCallsign: string,
  guestUid?: string | null,
  guestElo?: number,
  guestAvatarId?: string,
  guestLevel?: number
): { ok: true; room: RoomSummary; assignedFaction: FactionCode } | { ok: false; error: string } {
  if (room.status !== 'lobby') {
    return { ok: false, error: 'Match already in progress in this sector.' };
  }
  if (room.players.some((p) => p.clientId === guestClientId)) {
    const existing = room.players.find((p) => p.clientId === guestClientId)!;
    return { ok: true, room, assignedFaction: existing.faction };
  }
  if (room.players.length >= 2) {
    return { ok: false, error: 'Tactical room is full (2/2 commanders).' };
  }
  const hostFaction = room.players[0]?.faction ?? 'AFU';
  const assignedFaction: FactionCode = hostFaction === 'AFU' ? 'RAF' : 'AFU';
  const updatedPlayers: RoomParticipant[] = [
    ...room.players,
    {
      clientId: guestClientId,
      callsign: sanitizeCallsign(guestCallsign),
      uid: guestUid ?? null,
      faction: assignedFaction,
      ready: true,
      isHost: false,
      eloRating: guestElo ?? 1200,
      avatarId: guestAvatarId ?? 'ifv_hunter',
      playerLevel: guestLevel ?? 1,
    },
  ];
  return {
    ok: true,
    assignedFaction,
    room: {
      ...room,
      players: updatedPlayers,
      playerCount: updatedPlayers.length,
    },
  };
}

export function kickRoomPlayer(
  room: RoomSummary,
  requesterClientId: string,
  targetClientId: string
): { ok: true; room: RoomSummary; kicked: RoomParticipant } | { ok: false; error: string } {
  const host = room.players.find((p) => p.isHost);
  if (!host || host.clientId !== requesterClientId) {
    return { ok: false, error: 'Only the room host can remove commanders.' };
  }
  if (targetClientId === requesterClientId) {
    return { ok: false, error: 'Host cannot kick self.' };
  }
  const target = room.players.find((p) => p.clientId === targetClientId);
  if (!target) {
    return { ok: false, error: 'Commander not found in this room.' };
  }
  const remaining = room.players.filter((p) => p.clientId !== targetClientId);
  return {
    ok: true,
    kicked: target,
    room: {
      ...room,
      players: remaining,
      playerCount: remaining.length,
    },
  };
}

export function updateRoomConfig(
  room: RoomSummary,
  requesterClientId: string,
  updates: { scenarioId?: string; hostFaction?: FactionCode; visibility?: 'public' | 'private' }
): { ok: true; room: RoomSummary } | { ok: false; error: string } {
  if (room.status !== 'lobby') {
    return { ok: false, error: 'Cannot modify room settings after launch.' };
  }
  const host = room.players.find((p) => p.isHost);
  if (!host || host.clientId !== requesterClientId) {
    return { ok: false, error: 'Only the room host can modify sector settings.' };
  }
  const nextHostFaction = updates.hostFaction ?? host.faction;
  const nextGuestFaction: FactionCode = nextHostFaction === 'AFU' ? 'RAF' : 'AFU';

  const updatedPlayers = room.players.map((p) =>
    p.isHost ? { ...p, faction: nextHostFaction } : { ...p, faction: nextGuestFaction }
  );

  return {
    ok: true,
    room: {
      ...room,
      scenarioId: updates.scenarioId ?? room.scenarioId,
      visibility: updates.visibility ?? room.visibility,
      players: updatedPlayers,
    },
  };
}

export function canStartRoomMatch(
  room: RoomSummary,
  requesterClientId: string
): { ok: true } | { ok: false; reason: string } {
  const host = room.players.find((p) => p.isHost);
  if (!host || host.clientId !== requesterClientId) {
    return { ok: false, reason: 'Only the room host can launch the battle.' };
  }
  if (room.players.length < 2) {
    return { ok: false, reason: 'Waiting for an opponent commander to join.' };
  }
  if (room.players.some((p) => !p.ready)) {
    return { ok: false, reason: 'All commanders must confirm READY status.' };
  }
  return { ok: true };
}
