import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { auditLogs, commanderLoadouts, matches, users } from './schema.ts';
import {
  calculateEloDelta,
  calculateLevelFromXp,
  calculateRankTier,
  calculateXpForMatch,
  isBootstrapAdminEmail,
  normalizeRole,
  sanitizeAvatarId,
  sanitizeCommanderName,
  sanitizeFaction,
  sanitizePlainText,
  sanitizeRoomCodeStrict,
  sanitizeScenarioId,
} from '../security/security.ts';
import type { AuditSeverity, UserRole } from '../security/security.ts';

export type DbUserRecord = typeof users.$inferSelect;

export async function getUserByUid(uid: string): Promise<DbUserRecord | null> {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed (getUserByUid):', error);
    return null;
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
): Promise<{ user: DbUserRecord; isNewUser: boolean }> {
  try {
    const cleanEmail = sanitizePlainText(email, 160).toLowerCase() || 'commander@soulgate.local';
    const fallbackName = cleanEmail.split('@')[0] || 'Commander';
    const cleanName = sanitizeCommanderName(displayName, fallbackName);
    const bootstrapAdmin = isBootstrapAdminEmail(cleanEmail);

    const existing = await getUserByUid(uid);
    if (!existing) {
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email: cleanEmail,
          displayName: cleanName,
          role: bootstrapAdmin ? 'admin' : 'user',
          lastLoginAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: cleanEmail,
            lastLoginAt: new Date(),
            ...(bootstrapAdmin ? { role: 'admin' } : {}),
          },
        })
        .returning();
      return { user: inserted[0], isNewUser: true };
    }

    const nextRole: UserRole = bootstrapAdmin ? 'admin' : normalizeRole(existing.role);
    const updated = await db
      .update(users)
      .set({
        email: cleanEmail,
        role: nextRole,
        lastLoginAt: new Date(),
        ...(displayName && existing.displayName === 'Commander' ? { displayName: cleanName } : {}),
      })
      .where(eq(users.uid, uid))
      .returning();

    return { user: updated[0] ?? existing, isNewUser: false };
  } catch (error) {
    console.error('Database query failed (getOrCreateUser):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName?: string; avatarId?: string }
): Promise<DbUserRecord | null> {
  try {
    const patch: Partial<typeof users.$inferInsert> = {};
    if (typeof updates.displayName === 'string' && updates.displayName.trim().length >= 2) {
      patch.displayName = sanitizeCommanderName(updates.displayName, 'Commander');
    }
    if (typeof updates.avatarId === 'string') {
      patch.avatarId = sanitizeAvatarId(updates.avatarId, 'tank_ace');
    }
    if (Object.keys(patch).length === 0) {
      return await getUserByUid(uid);
    }
    const updated = await db
      .update(users)
      .set(patch)
      .where(eq(users.uid, uid))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database query failed (updateUserProfile):', error);
    throw new Error('Failed to update profile.', { cause: error });
  }
}

export async function updateUserCallsign(uid: string, rawCallsign: string): Promise<DbUserRecord | null> {
  return updateUserProfile(uid, { displayName: rawCallsign });
}

export async function getLeaderboard(params: {
  limit?: number;
  search?: string;
} = {}) {
  try {
    const limit = Math.min(50, Math.max(1, params.limit ?? 25));
    const search = sanitizePlainText(params.search, 40);

    const rows = await db
      .select({
        uid: users.uid,
        displayName: users.displayName,
        avatarId: users.avatarId,
        xp: users.xp,
        playerLevel: users.playerLevel,
        role: users.role,
        eloRating: users.eloRating,
        wins: users.wins,
        losses: users.losses,
        isBanned: users.isBanned,
      })
      .from(users)
      .where(
        search
          ? and(eq(users.isBanned, false), ilike(users.displayName, `%${search}%`))
          : eq(users.isBanned, false)
      )
      .orderBy(desc(users.eloRating), desc(users.xp), desc(users.wins))
      .limit(limit);

    return rows.map((row) => ({
      ...row,
      rankTier: calculateRankTier(row.eloRating),
      winRate:
        row.wins + row.losses > 0
          ? Math.round((row.wins / (row.wins + row.losses)) * 100)
          : 0,
    }));
  } catch (error) {
    console.error('Database query failed (getLeaderboard):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getRecentMatches(params: {
  limit?: number;
  mode?: 'all' | 'online' | 'skirmish';
  playerUid?: string;
} = {}) {
  try {
    const limit = Math.min(40, Math.max(1, params.limit ?? 15));
    const conditions = [];
    if (params.mode === 'online' || params.mode === 'skirmish') {
      conditions.push(eq(matches.mode, params.mode));
    }
    if (params.playerUid) {
      conditions.push(eq(matches.playerUid, params.playerUid));
    }

    const baseQuery = db
      .select({
        id: matches.id,
        roomCode: matches.roomCode,
        scenarioId: matches.scenarioId,
        mode: matches.mode,
        winnerFaction: matches.winnerFaction,
        playerFaction: matches.playerFaction,
        didWin: matches.didWin,
        eloDelta: matches.eloDelta,
        xpDelta: matches.xpDelta,
        durationSeconds: matches.durationSeconds,
        unitsDestroyed: matches.unitsDestroyed,
        unitsLost: matches.unitsLost,
        totalDamageDealt: matches.totalDamageDealt,
        createdAt: matches.createdAt,
        commanderName: users.displayName,
        commanderAvatarId: users.avatarId,
        commanderLevel: users.playerLevel,
        commanderElo: users.eloRating,
      })
      .from(matches)
      .leftJoin(users, eq(matches.playerUid, users.uid));

    const rows =
      conditions.length > 0
        ? await baseQuery
            .where(and(...conditions))
            .orderBy(desc(matches.createdAt))
            .limit(limit)
        : await baseQuery.orderBy(desc(matches.createdAt)).limit(limit);

    return rows;
  } catch (error) {
    console.error('Database query failed (getRecentMatches):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordMatchResult(params: {
  roomCode: string;
  scenarioId: string;
  mode: 'online' | 'skirmish';
  winnerFaction: 'AFU' | 'RAF' | 'DRAW';
  playerFaction: 'AFU' | 'RAF';
  durationSeconds: number;
  playerUid?: string;
  didWin?: boolean;
  unitsDestroyed: number;
  unitsLost: number;
  totalDamageDealt: number;
}) {
  try {
    const safeRoom = sanitizeRoomCodeStrict(params.roomCode) || 'SKIRMISH';
    const safeScenario = sanitizeScenarioId(params.scenarioId);
    const safeMode: 'online' | 'skirmish' = params.mode === 'online' ? 'online' : 'skirmish';
    const safePlayerFaction = sanitizeFaction(params.playerFaction);
    const safeDuration = Math.max(0, Math.min(14400, Math.round(params.durationSeconds)));
    const safeDestroyed = Math.max(0, Math.min(5000, Math.round(params.unitsDestroyed)));
    const safeLost = Math.max(0, Math.min(5000, Math.round(params.unitsLost)));
    const safeDamage = Math.max(0, Math.min(50_000_000, Math.round(params.totalDamageDealt)));

    const eloDelta =
      params.playerUid && typeof params.didWin === 'boolean'
        ? calculateEloDelta({
            didWin: params.didWin,
            mode: safeMode,
            durationSeconds: safeDuration,
            unitsDestroyed: safeDestroyed,
          })
        : 0;

    const xpDelta =
      params.playerUid && typeof params.didWin === 'boolean'
        ? calculateXpForMatch({
            didWin: params.didWin,
            mode: safeMode,
            durationSeconds: safeDuration,
            unitsDestroyed: safeDestroyed,
          })
        : 0;

    const inserted = await db
      .insert(matches)
      .values({
        roomCode: safeRoom,
        scenarioId: safeScenario,
        mode: safeMode,
        winnerFaction: params.winnerFaction,
        playerFaction: safePlayerFaction,
        didWin: typeof params.didWin === 'boolean' ? params.didWin : null,
        eloDelta,
        xpDelta,
        durationSeconds: safeDuration,
        playerUid: params.playerUid ?? null,
        unitsDestroyed: safeDestroyed,
        unitsLost: safeLost,
        totalDamageDealt: safeDamage,
      })
      .returning();

    let updatedUser: DbUserRecord | null = null;
    if (params.playerUid && typeof params.didWin === 'boolean') {
      const current = await getUserByUid(params.playerUid);
      const nextXp = Math.max(0, (current?.xp ?? 0) + xpDelta);
      const nextLevel = calculateLevelFromXp(nextXp).level;
      const [u] = await db
        .update(users)
        .set({
          eloRating: sql`GREATEST(800, ${users.eloRating} + ${eloDelta})`,
          xp: nextXp,
          playerLevel: nextLevel,
          wins: params.didWin ? sql`${users.wins} + 1` : users.wins,
          losses: params.didWin ? users.losses : sql`${users.losses} + 1`,
        })
        .where(eq(users.uid, params.playerUid))
        .returning();
      updatedUser = u ?? null;
    }

    return { match: inserted[0], updatedUser };
  } catch (error) {
    console.error('Database query failed (recordMatchResult):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserLoadouts(uid: string) {
  try {
    return await db
      .select({
        id: commanderLoadouts.id,
        name: commanderLoadouts.name,
        preferredFaction: commanderLoadouts.preferredFaction,
        preferredScenario: commanderLoadouts.preferredScenario,
        notes: commanderLoadouts.notes,
        createdAt: commanderLoadouts.createdAt,
      })
      .from(commanderLoadouts)
      .innerJoin(users, eq(commanderLoadouts.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(commanderLoadouts.createdAt))
      .limit(20);
  } catch (error) {
    console.error('Database query failed (getUserLoadouts):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function saveUserLoadout(params: {
  uid: string;
  email: string;
  displayName?: string;
  name: string;
  preferredFaction: string;
  preferredScenario: string;
  notes: string;
}) {
  try {
    const { user } = await getOrCreateUser(params.uid, params.email, params.displayName);
    const inserted = await db
      .insert(commanderLoadouts)
      .values({
        userId: user.id,
        name: sanitizePlainText(params.name, 48) || 'Tactical Preset',
        preferredFaction: sanitizeFaction(params.preferredFaction),
        preferredScenario: sanitizeScenarioId(params.preferredScenario),
        notes: sanitizePlainText(params.notes, 300),
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database query failed (saveUserLoadout):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function logAuditEvent(params: {
  actorUid?: string | null;
  actorEmail?: string | null;
  action: string;
  severity?: AuditSeverity;
  targetUid?: string | null;
  ipAddress?: string | null;
  details?: string;
}) {
  try {
    await db.insert(auditLogs).values({
      actorUid: params.actorUid ? sanitizePlainText(params.actorUid, 128) : null,
      actorEmail: params.actorEmail ? sanitizePlainText(params.actorEmail, 160) : null,
      action: sanitizePlainText(params.action, 64) || 'UNKNOWN_EVENT',
      severity:
        params.severity === 'security' || params.severity === 'warn' ? params.severity : 'info',
      targetUid: params.targetUid ? sanitizePlainText(params.targetUid, 128) : null,
      ipAddress: params.ipAddress ? sanitizePlainText(params.ipAddress, 64) : null,
      details: sanitizePlainText(params.details, 400),
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

export async function getAuditLogs(params: {
  limit?: number;
  severity?: 'all' | AuditSeverity;
  search?: string;
} = {}) {
  try {
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));
    const conditions = [];
    if (params.severity && params.severity !== 'all') {
      conditions.push(eq(auditLogs.severity, params.severity));
    }
    const search = sanitizePlainText(params.search, 60);
    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        or(
          ilike(auditLogs.action, pattern),
          ilike(auditLogs.actorEmail, pattern),
          ilike(auditLogs.details, pattern)
        )
      );
    }

    const baseQuery = db.select().from(auditLogs);
    return conditions.length > 0
      ? await baseQuery.where(and(...conditions)).orderBy(desc(auditLogs.createdAt)).limit(limit)
      : await baseQuery.orderBy(desc(auditLogs.createdAt)).limit(limit);
  } catch (error) {
    console.error('Database query failed (getAuditLogs):', error);
    throw new Error('Failed to fetch audit logs.', { cause: error });
  }
}

export async function listAllUsers(params: { limit?: number; search?: string } = {}) {
  try {
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));
    const search = sanitizePlainText(params.search, 48);
    const baseQuery = db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        avatarId: users.avatarId,
        xp: users.xp,
        playerLevel: users.playerLevel,
        role: users.role,
        isBanned: users.isBanned,
        banReason: users.banReason,
        eloRating: users.eloRating,
        wins: users.wins,
        losses: users.losses,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users);

    return search
      ? await baseQuery
          .where(
            or(
              ilike(users.displayName, `%${search}%`),
              ilike(users.email, `%${search}%`),
              ilike(users.uid, `%${search}%`)
            )
          )
          .orderBy(desc(users.lastLoginAt))
          .limit(limit)
      : await baseQuery.orderBy(desc(users.lastLoginAt)).limit(limit);
  } catch (error) {
    console.error('Database query failed (listAllUsers):', error);
    throw new Error('Failed to list users.', { cause: error });
  }
}

export async function adminUpdateUserData(
  targetUid: string,
  updates: {
    displayName?: string;
    avatarId?: string;
    eloRating?: number;
    xp?: number;
    playerLevel?: number;
    wins?: number;
    losses?: number;
    role?: UserRole;
    isBanned?: boolean;
    banReason?: string | null;
  }
) {
  const patch: Partial<typeof users.$inferInsert> = {};
  if (typeof updates.displayName === 'string' && updates.displayName.trim().length >= 2) {
    patch.displayName = sanitizeCommanderName(updates.displayName, 'Commander');
  }
  if (typeof updates.avatarId === 'string') {
    patch.avatarId = sanitizeAvatarId(updates.avatarId, 'tank_ace');
  }
  if (typeof updates.eloRating === 'number' && Number.isFinite(updates.eloRating)) {
    patch.eloRating = Math.max(0, Math.min(9999, Math.round(updates.eloRating)));
  }
  if (typeof updates.xp === 'number' && Number.isFinite(updates.xp)) {
    const cleanXp = Math.max(0, Math.min(10_000_000, Math.round(updates.xp)));
    patch.xp = cleanXp;
    patch.playerLevel = calculateLevelFromXp(cleanXp).level;
  } else if (typeof updates.playerLevel === 'number' && Number.isFinite(updates.playerLevel)) {
    patch.playerLevel = Math.max(1, Math.min(100, Math.round(updates.playerLevel)));
  }
  if (typeof updates.wins === 'number' && Number.isFinite(updates.wins)) {
    patch.wins = Math.max(0, Math.min(99999, Math.round(updates.wins)));
  }
  if (typeof updates.losses === 'number' && Number.isFinite(updates.losses)) {
    patch.losses = Math.max(0, Math.min(99999, Math.round(updates.losses)));
  }
  if (updates.role !== undefined) {
    patch.role = normalizeRole(updates.role);
  }
  if (typeof updates.isBanned === 'boolean') {
    patch.isBanned = updates.isBanned;
    patch.banReason = updates.isBanned
      ? sanitizePlainText(updates.banReason, 200) || 'Policy violation'
      : null;
  }

  if (Object.keys(patch).length === 0) {
    return await getUserByUid(targetUid);
  }

  const updated = await db
    .update(users)
    .set(patch)
    .where(eq(users.uid, targetUid))
    .returning();
  return updated[0] ?? null;
}

export async function deleteMatchRecord(matchId: number): Promise<boolean> {
  const deleted = await db
    .delete(matches)
    .where(eq(matches.id, matchId))
    .returning({ id: matches.id });
  return deleted.length > 0;
}

export async function setUserRole(targetUid: string, role: UserRole) {
  const safeRole = normalizeRole(role);
  const updated = await db
    .update(users)
    .set({ role: safeRole })
    .where(eq(users.uid, targetUid))
    .returning();
  return updated[0] ?? null;
}

export async function setUserBanStatus(
  targetUid: string,
  isBanned: boolean,
  banReason?: string | null
) {
  const updated = await db
    .update(users)
    .set({
      isBanned,
      banReason: isBanned ? sanitizePlainText(banReason, 200) || 'Policy violation' : null,
    })
    .where(eq(users.uid, targetUid))
    .returning();
  return updated[0] ?? null;
}

export async function getAdminOverviewStats() {
  try {
    const [[userTotals], [bannedTotals], [matchTotals], [logTotals], [securityTotals]] =
      await Promise.all([
        db.select({ total: count() }).from(users),
        db.select({ total: count() }).from(users).where(eq(users.isBanned, true)),
        db.select({ total: count() }).from(matches),
        db.select({ total: count() }).from(auditLogs),
        db.select({ total: count() }).from(auditLogs).where(eq(auditLogs.severity, 'security')),
      ]);

    const securityCount = Number(securityTotals?.total ?? 0);
    return {
      totalUsers: Number(userTotals?.total ?? 0),
      bannedUsers: Number(bannedTotals?.total ?? 0),
      totalMatches: Number(matchTotals?.total ?? 0),
      totalLogs: Number(logTotals?.total ?? 0),
      securityAlerts: securityCount,
      securityEvents: securityCount,
    };
  } catch (error) {
    console.error('Database query failed (getAdminOverviewStats):', error);
    return {
      totalUsers: 0,
      bannedUsers: 0,
      totalMatches: 0,
      totalLogs: 0,
      securityAlerts: 0,
      securityEvents: 0,
    };
  }
}
