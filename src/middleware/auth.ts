import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser, logAuditEvent } from '../db/users.ts';
import type { DbUserRecord } from '../db/users.ts';
import { normalizeRole } from '../security/security.ts';
import type { UserRole } from '../security/security.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUserRecord;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;

    const email = decodedToken.email || 'commander@soulgate.local';
    const displayName = (decodedToken.name as string | undefined) || undefined;
    const { user: dbUser } = await getOrCreateUser(decodedToken.uid, email, displayName);
    req.dbUser = dbUser;

    if (dbUser.isBanned) {
      await logAuditEvent({
        actorUid: dbUser.uid,
        actorEmail: dbUser.email,
        action: 'BANNED_ACCESS_BLOCKED',
        severity: 'security',
        ipAddress: getClientIp(req),
        details: `Blocked banned account from ${req.method} ${req.path}`,
      });
      return res.status(403).json({
        error: `Account suspended${dbUser.banReason ? `: ${dbUser.banReason}` : '.'}`,
        banned: true,
      });
    }

    next();
  } catch (error) {
    await logAuditEvent({
      action: 'AUTH_INVALID_TOKEN',
      severity: 'security',
      ipAddress: getClientIp(req),
      details: `Rejected invalid token on ${req.method} ${req.path}`,
    });
    return res.status(401).json({
      error: 'Unauthorized: Invalid or expired session token',
      details: error instanceof Error ? undefined : undefined,
    });
  }
};

export const requireRole = (allowedRoles: UserRole[]) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const dbUser = req.dbUser;
    if (!dbUser) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const role = normalizeRole(dbUser.role);
    if (!allowedRoles.includes(role)) {
      await logAuditEvent({
        actorUid: dbUser.uid,
        actorEmail: dbUser.email,
        action: 'UNAUTHORIZED_PRIVILEGED_ACCESS',
        severity: 'security',
        ipAddress: getClientIp(req),
        details: `Role "${role}" attempted ${req.method} ${req.path}`,
      });
      return res.status(403).json({ error: 'Forbidden: Insufficient command clearance' });
    }
    next();
  };
};

export const optionalAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split('Bearer ')[1];
    try {
      const decodedToken = await adminAuth.verifyIdToken(token);
      req.user = decodedToken;
      const { user: dbUser } = await getOrCreateUser(
        decodedToken.uid,
        decodedToken.email || 'commander@soulgate.local',
        (decodedToken.name as string | undefined) || undefined
      );
      req.dbUser = dbUser;
      if (dbUser.isBanned) {
        return res.status(403).json({ error: 'Account suspended', banned: true });
      }
    } catch {
      req.user = undefined;
      req.dbUser = undefined;
    }
  }
  next();
};
