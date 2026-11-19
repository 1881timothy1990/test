import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getClientIp, optionalAuth, requireAuth, requireRole } from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  adminUpdateUserData,
  deleteMatchRecord,
  getAdminOverviewStats,
  getAuditLogs,
  getLeaderboard,
  getRecentMatches,
  getUserByUid,
  getUserLoadouts,
  listAllUsers,
  logAuditEvent,
  recordMatchResult,
  saveUserLoadout,
  setUserBanStatus,
  setUserRole,
  updateUserProfile,
} from './src/db/users.ts';
import {
  canStartRoomMatch,
  createRoomState,
  generateRoomCode,
  joinRoomState,
  kickRoomPlayer,
  sanitizeCallsign,
  updateRoomConfig,
} from './src/multiplayer/roomProtocol.ts';
import type { ChatMessagePayload, FactionCode, RoomSummary } from './src/multiplayer/roomProtocol.ts';
import {
  canModerateRole,
  normalizeRole,
  sanitizeAvatarId,
  sanitizeCommanderName,
  sanitizeFaction,
  sanitizePlainText,
  sanitizeRoomCodeStrict,
  sanitizeScenarioId,
  scanObjectForSuspiciousInput,
  SlidingWindowRateLimiter,
} from './src/security/security.ts';
import type { AuditSeverity, UserRole } from './src/security/security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Iframe-safe HTTP security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-XSS-Protection', '0');
    next();
  });

  const apiReadLimiter = new SlidingWindowRateLimiter(120, 60_000);
  const apiWriteLimiter = new SlidingWindowRateLimiter(30, 60_000);
  const wsPacketLimiter = new SlidingWindowRateLimiter(55, 1_000);

  // Security Guard & Rate Limiter for /api/*
  app.use('/api', async (req, res, next) => {
    const ip = getClientIp(req);
    const limiter = req.method === 'GET' ? apiReadLimiter : apiWriteLimiter;
    const rate = limiter.check(`${req.method}:${ip}`);
    if (!rate.allowed) {
      await logAuditEvent({
        action: 'HTTP_RATE_LIMIT_EXCEEDED',
        severity: 'security',
        ipAddress: ip,
        details: `Rate limit hit on ${req.method} ${req.path}`,
      });
      return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }

    if (
      scanObjectForSuspiciousInput(req.query) ||
      scanObjectForSuspiciousInput(req.body) ||
      scanObjectForSuspiciousInput(req.params)
    ) {
      await logAuditEvent({
        action: 'INJECTION_PROBE_BLOCKED',
        severity: 'security',
        ipAddress: ip,
        details: `Suspicious input pattern blocked on ${req.method} ${req.path}`,
      });
      return res.status(400).json({ error: 'Invalid characters detected in request.' });
    }

    next();
  });

  // Public system health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'soulgate-eastern-front',
      mapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
    });
  });

  // --- Cloud SQL + Firebase Auth & Commander Profile Routes ---
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const dbUser = req.dbUser;
      if (!uid || !dbUser) {
        return res.status(401).json({ error: 'Unauthorized: Missing commander record' });
      }
      const [loadouts, recentMatches] = await Promise.all([
        getUserLoadouts(uid),
        getRecentMatches({ limit: 8, playerUid: uid }),
      ]);
      res.json({ user: dbUser, loadouts, recentMatches });
    } catch {
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });
      const rawName = req.body?.displayName;
      const rawAvatar = req.body?.avatarId;

      const patch: { displayName?: string; avatarId?: string } = {};
      if (rawName !== undefined) {
        if (typeof rawName !== 'string' || rawName.trim().length < 2) {
          return res.status(400).json({ error: 'Callsign must be at least 2 characters.' });
        }
        patch.displayName = sanitizeCommanderName(rawName, 'Commander');
      }
      if (rawAvatar !== undefined) {
        patch.avatarId = sanitizeAvatarId(rawAvatar, 'tank_ace');
      }
      if (!patch.displayName && !patch.avatarId) {
        return res.status(400).json({ error: 'No valid profile fields provided.' });
      }

      const updated = await updateUserProfile(uid, patch);
      await logAuditEvent({
        actorUid: uid,
        actorEmail: req.dbUser?.email,
        action: 'PROFILE_UPDATED',
        severity: 'info',
        ipAddress: getClientIp(req),
        details: `Updated profile (${patch.displayName ? `callsign="${patch.displayName}" ` : ''}${patch.avatarId ? `avatar="${patch.avatarId}"` : ''})`,
      });
      res.json({ user: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  // Record explicit authentication lifecycle events (login, register, logout, failed login)
  app.post('/api/auth/event', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const { eventType, method, email, details } = req.body ?? {};
      const allowedTypes = new Set(['LOGIN', 'REGISTER', 'LOGOUT', 'AUTH_FAILED']);
      const safeType = typeof eventType === 'string' && allowedTypes.has(eventType) ? eventType : 'LOGIN';
      const severity: AuditSeverity = safeType === 'AUTH_FAILED' ? 'warn' : 'info';

      await logAuditEvent({
        actorUid: req.user?.uid ?? null,
        actorEmail: req.dbUser?.email || (typeof email === 'string' ? sanitizePlainText(email, 160) : null),
        action: `AUTH_${safeType}`,
        severity,
        ipAddress: getClientIp(req),
        details: sanitizePlainText(
          `${method ? `[${String(method)}] ` : ''}${details || safeType}`,
          240
        ),
      });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to record auth event' });
    }
  });

  app.post('/api/loadouts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const dbUser = req.dbUser;
      if (!uid || !dbUser) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      const { name, preferredFaction, preferredScenario, notes } = req.body ?? {};
      if (!name || !preferredFaction || !preferredScenario) {
        return res.status(400).json({ error: 'Missing required loadout fields' });
      }
      const created = await saveUserLoadout({
        uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        name: String(name),
        preferredFaction: String(preferredFaction),
        preferredScenario: String(preferredScenario),
        notes: String(notes || ''),
      });
      res.status(201).json({ loadout: created });
    } catch {
      res.status(500).json({ error: 'Failed to save loadout' });
    }
  });

  app.get('/api/leaderboard', async (req, res) => {
    try {
      const modeParam = req.query.mode;
      const mode: 'all' | 'online' | 'skirmish' =
        modeParam === 'online' || modeParam === 'skirmish' ? modeParam : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search : '';

      const [leaders, recentMatches] = await Promise.all([
        getLeaderboard({ limit: 25, search }),
        getRecentMatches({ limit: 15, mode }),
      ]);
      res.json({ leaders, recentMatches, onlineRooms: getPublicRooms() });
    } catch {
      res.status(500).json({
        error: 'Failed to fetch leaderboard',
        leaders: [],
        recentMatches: [],
        onlineRooms: getPublicRooms(),
      });
    }
  });

  app.post('/api/matches', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const {
        roomCode = 'SKIRMISH',
        scenarioId = 'industrial_belt',
        mode = 'skirmish',
        winnerFaction = 'DRAW',
        playerFaction = 'AFU',
        durationSeconds = 0,
        didWin,
        unitsDestroyed = 0,
        unitsLost = 0,
        totalDamageDealt = 0,
      } = req.body ?? {};

      const validWinner =
        winnerFaction === 'AFU' || winnerFaction === 'RAF' || winnerFaction === 'DRAW'
          ? winnerFaction
          : 'DRAW';
      const validMode: 'online' | 'skirmish' = mode === 'online' ? 'online' : 'skirmish';
      const clampNonNeg = (v: unknown, max: number) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : 0;
      };

      const playerUid = req.user?.uid;
      const safeDuration = clampNonNeg(durationSeconds, 14400);
      const result = await recordMatchResult({
        roomCode: String(roomCode),
        scenarioId: String(scenarioId),
        mode: validMode,
        winnerFaction: validWinner,
        playerFaction: sanitizeFaction(playerFaction),
        durationSeconds: safeDuration,
        playerUid,
        didWin: typeof didWin === 'boolean' ? didWin : undefined,
        unitsDestroyed: clampNonNeg(unitsDestroyed, 5000),
        unitsLost: clampNonNeg(unitsLost, 5000),
        totalDamageDealt: clampNonNeg(totalDamageDealt, 50_000_000),
      });

      await logAuditEvent({
        actorUid: playerUid ?? null,
        actorEmail: req.dbUser?.email ?? null,
        action: validMode === 'online' ? 'MATCH_PVP_RECORDED' : 'MATCH_SKIRMISH_RECORDED',
        severity: 'info',
        ipAddress: getClientIp(req),
        details: `Room ${result.match.roomCode} (${result.match.scenarioId}) winner=${validWinner}, duration=${safeDuration}s, xp=+${result.match.xpDelta}`,
      });

      res.status(201).json({ match: result.match, user: result.updatedUser });
    } catch {
      res.status(500).json({ error: 'Failed to record match' });
    }
  });

  // --- Admin & Moderator Console Routes (Verified RBAC) ---
  app.get(
    '/api/admin/overview',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (_req, res) => {
      try {
        const stats = await getAdminOverviewStats();
        res.json({
          stats: {
            ...stats,
            activeRooms: rooms.size,
            connectedSockets: clients.size,
          },
        });
      } catch {
        res.status(500).json({ error: 'Failed to load admin overview' });
      }
    }
  );

  app.get(
    '/api/admin/users',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (req, res) => {
      try {
        const search = typeof req.query.search === 'string' ? req.query.search : '';
        const userList = await listAllUsers({ limit: 60, search });
        res.json({ users: userList });
      } catch {
        res.status(500).json({ error: 'Failed to fetch user directory' });
      }
    }
  );

  app.get(
    '/api/admin/logs',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (req, res) => {
      try {
        const sev = req.query.severity;
        const severity: 'all' | AuditSeverity =
          sev === 'info' || sev === 'warn' || sev === 'security' ? sev : 'all';
        const search = typeof req.query.search === 'string' ? req.query.search : '';
        const logs = await getAuditLogs({ limit: 80, severity, search });
        res.json({ logs });
      } catch {
        res.status(500).json({ error: 'Failed to load audit logs' });
      }
    }
  );

  app.post(
    '/api/admin/users/:uid/ban',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (req: AuthRequest, res) => {
      try {
        const targetUid = sanitizePlainText(req.params.uid, 128);
        const actor = req.dbUser!;
        if (!targetUid || targetUid === actor.uid) {
          return res.status(400).json({ error: 'Cannot ban yourself.' });
        }
        const targetUser = await getUserByUid(targetUid);
        if (!targetUser) {
          return res.status(404).json({ error: 'Target commander not found.' });
        }
        if (!canModerateRole(normalizeRole(actor.role), normalizeRole(targetUser.role))) {
          return res.status(403).json({ error: 'Insufficient clearance to moderate this account.' });
        }

        const isBanned = Boolean(req.body?.isBanned);
        const banReason = sanitizePlainText(req.body?.reason, 200);
        const updated = await setUserBanStatus(targetUid, isBanned, banReason);

        if (isBanned) {
          disconnectBannedUidFromWs(targetUid);
        }

        await logAuditEvent({
          actorUid: actor.uid,
          actorEmail: actor.email,
          action: isBanned ? 'ADMIN_USER_BANNED' : 'ADMIN_USER_UNBANNED',
          severity: 'security',
          targetUid,
          ipAddress: getClientIp(req),
          details: `${isBanned ? 'Banned' : 'Unbanned'} ${targetUser.email}${banReason ? ` (${banReason})` : ''}`,
        });

        res.json({ user: updated });
      } catch {
        res.status(500).json({ error: 'Failed to update ban status' });
      }
    }
  );

  app.post(
    '/api/admin/users/:uid/role',
    requireAuth,
    requireRole(['admin']),
    async (req: AuthRequest, res) => {
      try {
        const targetUid = sanitizePlainText(req.params.uid, 128);
        const actor = req.dbUser!;
        const nextRole: UserRole = normalizeRole(req.body?.role);
        if (!targetUid || targetUid === actor.uid) {
          return res.status(400).json({ error: 'Cannot modify your own role.' });
        }
        const targetUser = await getUserByUid(targetUid);
        if (!targetUser) {
          return res.status(404).json({ error: 'Target commander not found.' });
        }
        const updated = await setUserRole(targetUid, nextRole);
        await logAuditEvent({
          actorUid: actor.uid,
          actorEmail: actor.email,
          action: 'ADMIN_ROLE_CHANGED',
          severity: 'security',
          targetUid,
          ipAddress: getClientIp(req),
          details: `Changed ${targetUser.email} role to ${nextRole}`,
        });
        res.json({ user: updated });
      } catch {
        res.status(500).json({ error: 'Failed to update user role' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:uid',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (req: AuthRequest, res) => {
      try {
        const targetUid = sanitizePlainText(req.params.uid, 128);
        const actor = req.dbUser!;
        const actorRole = normalizeRole(actor.role);
        const targetUser = await getUserByUid(targetUid);
        if (!targetUser) {
          return res.status(404).json({ error: 'Target commander not found.' });
        }
        const targetRole = normalizeRole(targetUser.role);
        if (targetUid !== actor.uid && actorRole !== 'admin' && !canModerateRole(actorRole, targetRole)) {
          return res.status(403).json({ error: 'Insufficient clearance to edit this commander.' });
        }

        const body = req.body ?? {};
        if (body.role !== undefined && actorRole !== 'admin') {
          return res.status(403).json({ error: 'Only administrators can change roles.' });
        }
        if (body.role !== undefined && targetUid === actor.uid) {
          return res.status(400).json({ error: 'Cannot change your own role.' });
        }

        const updated = await adminUpdateUserData(targetUid, {
          displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
          avatarId: typeof body.avatarId === 'string' ? body.avatarId : undefined,
          eloRating: typeof body.eloRating === 'number' ? body.eloRating : undefined,
          xp: typeof body.xp === 'number' ? body.xp : undefined,
          playerLevel: typeof body.playerLevel === 'number' ? body.playerLevel : undefined,
          wins: typeof body.wins === 'number' ? body.wins : undefined,
          losses: typeof body.losses === 'number' ? body.losses : undefined,
          role: actorRole === 'admin' && body.role !== undefined ? normalizeRole(body.role) : undefined,
          isBanned: typeof body.isBanned === 'boolean' && targetUid !== actor.uid ? body.isBanned : undefined,
          banReason: typeof body.banReason === 'string' ? body.banReason : undefined,
        });

        if (body.isBanned === true && targetUid !== actor.uid) {
          disconnectBannedUidFromWs(targetUid);
        }

        await logAuditEvent({
          actorUid: actor.uid,
          actorEmail: actor.email,
          action: 'ADMIN_USER_DATA_EDITED',
          severity: 'security',
          targetUid,
          ipAddress: getClientIp(req),
          details: `Edited ${targetUser.email} (${Object.keys(body).join(', ')})`,
        });

        res.json({ user: updated });
      } catch {
        res.status(500).json({ error: 'Failed to update commander record' });
      }
    }
  );

  app.get(
    '/api/admin/matches',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (_req, res) => {
      try {
        const recentMatches = await getRecentMatches({ limit: 40, mode: 'all' });
        res.json({ matches: recentMatches });
      } catch {
        res.status(500).json({ error: 'Failed to load match logs' });
      }
    }
  );

  app.delete(
    '/api/admin/matches/:id',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (req: AuthRequest, res) => {
      try {
        const matchId = Number(req.params.id);
        if (!Number.isInteger(matchId) || matchId <= 0) {
          return res.status(400).json({ error: 'Invalid match ID' });
        }
        const deleted = await deleteMatchRecord(matchId);
        if (!deleted) {
          return res.status(404).json({ error: 'Match record not found' });
        }
        await logAuditEvent({
          actorUid: req.dbUser?.uid,
          actorEmail: req.dbUser?.email,
          action: 'ADMIN_MATCH_DELETED',
          severity: 'warn',
          ipAddress: getClientIp(req),
          details: `Deleted match record #${matchId}`,
        });
        res.json({ ok: true });
      } catch {
        res.status(500).json({ error: 'Failed to delete match record' });
      }
    }
  );

  app.get(
    '/api/admin/rooms',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (_req, res) => {
      res.json({ rooms: Array.from(rooms.values()) });
    }
  );

  app.post(
    '/api/admin/rooms/:code/close',
    requireAuth,
    requireRole(['moderator', 'admin']),
    async (req: AuthRequest, res) => {
      const code = sanitizeRoomCodeStrict(req.params.code);
      const room = rooms.get(code);
      if (!room) {
        return res.status(404).json({ error: 'Room not found' });
      }
      forceCloseRoom(code, 'Closed by command moderator.');
      await logAuditEvent({
        actorUid: req.dbUser?.uid,
        actorEmail: req.dbUser?.email,
        action: 'ADMIN_ROOM_CLOSED',
        severity: 'warn',
        ipAddress: getClientIp(req),
        details: `Force closed PvP room ${code}`,
      });
      res.json({ ok: true });
    }
  );

  // --- Multiplayer In-Memory Room Registry ---
  interface LiveClient {
    id: string;
    ws: WebSocket;
    roomCode: string | null;
    callsign: string;
    uid: string | null;
    eloRating: number;
    avatarId: string;
    playerLevel: number;
    ip: string;
  }

  const rooms = new Map<string, RoomSummary>();
  const clients = new Map<string, LiveClient>();

  function getPublicRooms(): RoomSummary[] {
    return Array.from(rooms.values())
      .filter((r) => r.status === 'lobby' && r.visibility !== 'private')
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);
  }

  function sendJson(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastLobbyList() {
    const publicRooms = getPublicRooms();
    for (const c of clients.values()) {
      sendJson(c.ws, { type: 'room_list', rooms: publicRooms });
    }
  }

  function broadcastToRoom(roomCode: string, payload: unknown, excludeClientId?: string) {
    for (const c of clients.values()) {
      if (c.roomCode === roomCode && c.id !== excludeClientId) {
        sendJson(c.ws, payload);
      }
    }
  }

  function forceCloseRoom(code: string, reason: string) {
    const room = rooms.get(code);
    if (!room) return;
    for (const c of clients.values()) {
      if (c.roomCode === code) {
        c.roomCode = null;
        sendJson(c.ws, { type: 'room_left', reason });
        sendJson(c.ws, { type: 'error', message: reason });
      }
    }
    rooms.delete(code);
    broadcastLobbyList();
  }

  function disconnectBannedUidFromWs(bannedUid: string) {
    for (const c of clients.values()) {
      if (c.uid === bannedUid) {
        removeClientFromRoom(c);
        sendJson(c.ws, { type: 'error', message: 'Your account has been suspended.' });
        c.ws.close();
      }
    }
  }

  function removeClientFromRoom(client: LiveClient) {
    if (!client.roomCode) return;
    const code = client.roomCode;
    const room = rooms.get(code);
    client.roomCode = null;
    if (!room) return;

    const remaining = room.players.filter((p) => p.clientId !== client.id);
    if (remaining.length === 0) {
      rooms.delete(code);
    } else {
      remaining[0] = { ...remaining[0], isHost: true };
      const updated: RoomSummary = {
        ...room,
        players: remaining,
        playerCount: remaining.length,
        hostCallsign: remaining[0].callsign,
      };
      rooms.set(code, updated);
      broadcastToRoom(code, { type: 'room_state', room: updated });
      broadcastToRoom(code, {
        type: 'chat',
        message: {
          id: `sys-${Date.now()}`,
          sender: 'HQ',
          faction: 'HQ',
          text: `${client.callsign} left the sector.`,
          timestamp: Date.now(),
        } satisfies ChatMessagePayload,
      });
    }
    broadcastLobbyList();
  }

  // --- Attach Vite Middleware (Dev) or Static Dist (Prod) ---
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/api/*', (_req, res) => {
      res.status(404).json({ error: 'API route not found' });
    });
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const mpWss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  async function resolveWsIdentity(msg: Record<string, unknown>, client: LiveClient) {
    const idToken = typeof msg.idToken === 'string' ? msg.idToken : null;
    if (idToken) {
      try {
        const decoded = await adminAuth.verifyIdToken(idToken);
        const dbUser = await getUserByUid(decoded.uid);
        if (dbUser?.isBanned) {
          return { banned: true, reason: dbUser.banReason || 'Account suspended' };
        }
        client.uid = decoded.uid;
        client.eloRating = dbUser?.eloRating ?? 1200;
        client.avatarId = dbUser?.avatarId ?? sanitizeAvatarId(msg.avatarId, 'tank_ace');
        client.playerLevel = dbUser?.playerLevel ?? 1;
        return { banned: false };
      } catch {
        // Invalid token falls back to guest
      }
    }
    if (typeof msg.uid === 'string' && msg.uid.length > 0 && msg.uid.length <= 128) {
      const dbUser = await getUserByUid(msg.uid);
      if (dbUser?.isBanned) {
        return { banned: true, reason: dbUser.banReason || 'Account suspended' };
      }
      client.uid = msg.uid;
      client.eloRating = dbUser?.eloRating ?? 1200;
      client.avatarId = dbUser?.avatarId ?? sanitizeAvatarId(msg.avatarId, 'tank_ace');
      client.playerLevel = dbUser?.playerLevel ?? 1;
    } else if (msg.avatarId !== undefined) {
      client.avatarId = sanitizeAvatarId(msg.avatarId, 'tank_ace');
    }
    return { banned: false };
  }

  mpWss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const clientId = `cmdr-${Math.random().toString(36).slice(2, 10)}`;
    const fwd = req.headers['x-forwarded-for'];
    const ip =
      typeof fwd === 'string'
        ? fwd.split(',')[0].trim().slice(0, 64)
        : (req.socket?.remoteAddress || 'unknown').slice(0, 64);

    const client: LiveClient = {
      id: clientId,
      ws,
      roomCode: null,
      callsign: `Cmdr-${clientId.slice(-4).toUpperCase()}`,
      uid: null,
      eloRating: 1200,
      avatarId: 'tank_ace',
      playerLevel: 1,
      ip,
    };
    clients.set(clientId, client);

    sendJson(ws, {
      type: 'welcome',
      clientId,
      rooms: getPublicRooms(),
    });

    ws.on('message', async (raw) => {
      try {
        const rate = wsPacketLimiter.check(clientId);
        if (!rate.allowed) {
          sendJson(ws, { type: 'error', message: 'Command rate limit exceeded.' });
          return;
        }

        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        if (scanObjectForSuspiciousInput(msg)) {
          await logAuditEvent({
            actorUid: client.uid,
            action: 'WS_INJECTION_PROBE_BLOCKED',
            severity: 'security',
            ipAddress: client.ip,
            details: `Blocked suspicious WS payload from ${client.callsign}`,
          });
          sendJson(ws, { type: 'error', message: 'Invalid characters in transmission.' });
          return;
        }

        const type = msg.type;

        if (type === 'ping') {
          sendJson(ws, { type: 'pong', ts: typeof msg.ts === 'number' ? msg.ts : Date.now() });
          return;
        }

        if (type === 'list_rooms') {
          sendJson(ws, { type: 'room_list', rooms: getPublicRooms() });
          return;
        }

        if (type === 'create_room') {
          const identity = await resolveWsIdentity(msg, client);
          if (identity.banned) {
            sendJson(ws, { type: 'error', message: `Access denied: ${identity.reason}` });
            return;
          }

          removeClientFromRoom(client);
          const code = generateRoomCode(new Set(rooms.keys()));
          const callsign = sanitizeCallsign(msg.callsign as string | undefined);
          client.callsign = callsign;
          const faction: FactionCode = sanitizeFaction(msg.faction);
          const scenarioId = sanitizeScenarioId(msg.scenarioId);
          const visibility = msg.visibility === 'private' ? 'private' : 'public';

          const room = createRoomState({
            code,
            hostClientId: client.id,
            hostCallsign: callsign,
            hostUid: client.uid,
            hostFaction: faction,
            scenarioId,
            hostElo: client.eloRating,
            hostAvatarId: client.avatarId,
            hostLevel: client.playerLevel,
            visibility,
          });
          rooms.set(code, room);
          client.roomCode = code;

          sendJson(ws, { type: 'room_joined', room, assignedFaction: faction });
          broadcastLobbyList();
          await logAuditEvent({
            actorUid: client.uid,
            action: 'PVP_ROOM_CREATED',
            severity: 'info',
            ipAddress: client.ip,
            details: `Room ${code} (${scenarioId}, ${visibility}) created by ${callsign}`,
          });
          return;
        }

        if (type === 'join_room') {
          const identity = await resolveWsIdentity(msg, client);
          if (identity.banned) {
            sendJson(ws, { type: 'error', message: `Access denied: ${identity.reason}` });
            return;
          }

          const rawCode = sanitizeRoomCodeStrict(msg.roomCode);
          const room = rooms.get(rawCode);
          if (!room) {
            sendJson(ws, { type: 'error', message: `Sector room "${rawCode}" not found.` });
            return;
          }
          const callsign = sanitizeCallsign(msg.callsign as string | undefined);
          client.callsign = callsign;

          const joined = joinRoomState(
            room,
            client.id,
            callsign,
            client.uid,
            client.eloRating,
            client.avatarId,
            client.playerLevel
          );
          if (!joined.ok) {
            sendJson(ws, { type: 'error', message: joined.error });
            return;
          }
          if (client.roomCode && client.roomCode !== rawCode) {
            removeClientFromRoom(client);
          }
          rooms.set(rawCode, joined.room);
          client.roomCode = rawCode;

          sendJson(ws, {
            type: 'room_joined',
            room: joined.room,
            assignedFaction: joined.assignedFaction,
          });
          broadcastToRoom(rawCode, { type: 'room_state', room: joined.room }, client.id);
          broadcastToRoom(rawCode, {
            type: 'chat',
            message: {
              id: `sys-${Date.now()}`,
              sender: 'HQ',
              faction: 'HQ',
              text: `${callsign} joined sector ${rawCode} commanding ${joined.assignedFaction}.`,
              timestamp: Date.now(),
            } satisfies ChatMessagePayload,
          });
          broadcastLobbyList();
          return;
        }

        if (type === 'leave_room') {
          removeClientFromRoom(client);
          sendJson(ws, { type: 'room_left' });
          return;
        }

        if (type === 'kick_player' && client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const targetId = String(msg.targetClientId || '');
          const result = kickRoomPlayer(room, client.id, targetId);
          if (!result.ok) {
            sendJson(ws, { type: 'error', message: result.error });
            return;
          }
          rooms.set(room.code, result.room);
          const targetClient = clients.get(targetId);
          if (targetClient) {
            targetClient.roomCode = null;
            sendJson(targetClient.ws, {
              type: 'room_left',
              reason: 'Removed from sector room by host.',
            });
            sendJson(targetClient.ws, {
              type: 'error',
              message: 'You were removed from the sector room by the host.',
            });
          }
          broadcastToRoom(room.code, { type: 'room_state', room: result.room });
          broadcastToRoom(room.code, {
            type: 'chat',
            message: {
              id: `sys-${Date.now()}`,
              sender: 'HQ',
              faction: 'HQ',
              text: `${result.kicked.callsign} was dismissed from the room.`,
              timestamp: Date.now(),
            } satisfies ChatMessagePayload,
          });
          broadcastLobbyList();
          return;
        }

        if (type === 'update_room_config' && client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const result = updateRoomConfig(room, client.id, {
            scenarioId:
              typeof msg.scenarioId === 'string' ? sanitizeScenarioId(msg.scenarioId) : undefined,
            hostFaction:
              msg.hostFaction === 'AFU' || msg.hostFaction === 'RAF' ? msg.hostFaction : undefined,
            visibility:
              msg.visibility === 'public' || msg.visibility === 'private'
                ? msg.visibility
                : undefined,
          });
          if (!result.ok) {
            sendJson(ws, { type: 'error', message: result.error });
            return;
          }
          rooms.set(room.code, result.room);
          broadcastToRoom(room.code, { type: 'room_state', room: result.room });
          broadcastLobbyList();
          return;
        }

        if (type === 'toggle_ready' && client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const updatedPlayers = room.players.map((p) =>
            p.clientId === client.id ? { ...p, ready: !p.ready } : p
          );
          const updated = { ...room, players: updatedPlayers };
          rooms.set(room.code, updated);
          broadcastToRoom(room.code, { type: 'room_state', room: updated });
          return;
        }

        if (type === 'start_match' && client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const check = canStartRoomMatch(room, client.id);
          if (!check.ok) {
            sendJson(ws, { type: 'error', message: check.reason });
            return;
          }
          const updated: RoomSummary = { ...room, status: 'playing' };
          rooms.set(room.code, updated);
          broadcastToRoom(room.code, {
            type: 'match_start',
            room: updated,
            scenarioId: updated.scenarioId,
          });
          broadcastLobbyList();
          await logAuditEvent({
            actorUid: client.uid,
            action: 'PVP_MATCH_STARTED',
            severity: 'info',
            ipAddress: client.ip,
            details: `Match launched in room ${room.code} (${room.scenarioId})`,
          });
          return;
        }

        if (type === 'chat' && client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const player = room.players.find((p) => p.clientId === client.id);
          const text = sanitizePlainText(msg.text, 240);
          if (!text) return;
          const payload: ChatMessagePayload = {
            id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: client.callsign,
            faction: player?.faction ?? 'HQ',
            text,
            timestamp: Date.now(),
          };
          broadcastToRoom(room.code, { type: 'chat', message: payload });
          return;
        }

        if (type === 'order' && client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (!room || room.status !== 'playing') return;
          const senderPlayer = room.players.find((p) => p.clientId === client.id);
          if (!senderPlayer) return;
          const rawOrder = msg.order;
          if (!rawOrder || typeof rawOrder !== 'object' || Array.isArray(rawOrder)) return;
          const orderObj = rawOrder as Record<string, unknown>;
          const allowedOrderTypes = new Set([
            'deploy_unit',
            'move_units',
            'stop_units',
            'deploy_smoke',
            'entrench_units',
            'support_ability',
          ]);
          if (typeof orderObj.type !== 'string' || !allowedOrderTypes.has(orderObj.type)) {
            return;
          }

          const verifiedOrder = {
            ...orderObj,
            faction: senderPlayer.faction,
          };
          broadcastToRoom(
            client.roomCode,
            {
              type: 'remote_order',
              fromClientId: client.id,
              order: verifiedOrder,
            },
            client.id
          );
          return;
        }
      } catch {
        // Ignore malformed packets cleanly
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
      clients.delete(clientId);
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/ws/multiplayer') {
      mpWss.handleUpgrade(request, socket, head, (ws) => {
        mpWss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Soulgate: Eastern Front server listening on http://0.0.0.0:${PORT} (${isProduction ? 'prod' : 'dev'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
