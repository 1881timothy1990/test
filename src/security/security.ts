// Security, Input Sanitization, Rate Limiting, RBAC & Rank/ELO Calculation Utilities

export type UserRole = 'user' | 'moderator' | 'admin';
export type AuditSeverity = 'info' | 'warn' | 'security';

const ADMIN_BOOTSTRAP_EMAILS = new Set([
  'enesardagokmen@gmail.com',
]);

export function isBootstrapAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ADMIN_BOOTSTRAP_EMAILS.has(email.trim().toLowerCase());
}

export function normalizeRole(raw: unknown): UserRole {
  if (raw === 'admin' || raw === 'moderator' || raw === 'user') return raw;
  return 'user';
}

export function canModerateRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (actorRole === 'admin') return targetRole !== 'admin';
  if (actorRole === 'moderator') return targetRole === 'user';
  return false;
}

/**
 * Strips control characters, HTML tags, angle brackets, and excess whitespace to prevent XSS/control injection.
 */
export function sanitizePlainText(raw: unknown, maxLen = 120): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>`]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Strict display callsign sanitizer (alphanumeric, space, underscore, dot, hyphen).
 */
export function sanitizeCommanderName(raw: unknown, fallback = 'Commander'): string {
  const cleaned = sanitizePlainText(raw, 32).replace(/[^a-zA-Z0-9 _.-]/g, '').trim();
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function sanitizeRoomCodeStrict(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

const VALID_SCENARIOS = new Set(['industrial_belt', 'southern_river', 'woodland_border']);

export function sanitizeScenarioId(raw: unknown): 'industrial_belt' | 'southern_river' | 'woodland_border' {
  if (typeof raw === 'string' && VALID_SCENARIOS.has(raw)) {
    return raw as 'industrial_belt' | 'southern_river' | 'woodland_border';
  }
  return 'industrial_belt';
}

export function sanitizeFaction(raw: unknown): 'AFU' | 'RAF' {
  return raw === 'RAF' ? 'RAF' : 'AFU';
}

const SUSPICIOUS_PATTERNS: RegExp[] = [
  /(\bunion\s+select\b|\bdrop\s+table\b|\bdelete\s+from\b|\binsert\s+into\b|\balter\s+table\b)/i,
  /(--\s*$|;\s*drop\b|;\s*shutdown\b|'\s+or\s+'1'\s*=\s*'1|"\s+or\s+"1"\s*=\s*"1)/i,
  /(<\s*script\b|javascript:|onerror\s*=|onload\s*=)/i,
  /(\.\.[/\\]){2,}/,
];

/**
 * Detects common SQL injection, XSS, and path-traversal probes so requests can be rejected and audit-logged.
 */
export function isSuspiciousInput(value: unknown): boolean {
  if (typeof value !== 'string' || value.length === 0) return false;
  return SUSPICIOUS_PATTERNS.some((re) => re.test(value));
}

export function scanObjectForSuspiciousInput(obj: unknown, depth = 0): boolean {
  if (depth > 4 || obj === null || obj === undefined) return false;
  if (typeof obj === 'string') return isSuspiciousInput(obj);
  if (Array.isArray(obj)) {
    return obj.slice(0, 50).some((item) => scanObjectForSuspiciousInput(item, depth + 1));
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (isSuspiciousInput(k) || scanObjectForSuspiciousInput(v, depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Sliding-window in-memory rate limiter for HTTP and WebSocket flood protection.
 */
export class SlidingWindowRateLimiter {
  private buckets = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = Math.max(1, maxRequests);
    this.windowMs = Math.max(250, windowMs);
  }

  public check(key: string, nowMs = Date.now()): { allowed: boolean; remaining: number } {
    const cutoff = nowMs - this.windowMs;
    const prev = this.buckets.get(key);
    const active = prev ? prev.filter((ts) => ts > cutoff) : [];

    if (active.length >= this.maxRequests) {
      this.buckets.set(key, active);
      return { allowed: false, remaining: 0 };
    }

    active.push(nowMs);
    this.buckets.set(key, active);

    // Prevent unbounded memory growth across many unique keys
    if (this.buckets.size > 4000) {
      for (const [k, timestamps] of this.buckets.entries()) {
        if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
          this.buckets.delete(k);
        }
      }
    }

    return { allowed: true, remaining: Math.max(0, this.maxRequests - active.length) };
  }
}

export interface RankTierInfo {
  code: string;
  label: string;
  color: string;
  minElo: number;
}

const RANK_TIERS: RankTierInfo[] = [
  { code: 'MARSHAL', label: 'Theater Marshal', color: '#f59e0b', minElo: 1800 },
  { code: 'GENERAL', label: 'Army General', color: '#a855f7', minElo: 1600 },
  { code: 'COLONEL', label: 'Brigade Colonel', color: '#06b6d4', minElo: 1450 },
  { code: 'MAJOR', label: 'Tactical Major', color: '#10b981', minElo: 1320 },
  { code: 'CAPTAIN', label: 'Company Captain', color: '#3b82f6', minElo: 1200 },
  { code: 'LIEUTENANT', label: 'Field Lieutenant', color: '#94a3b8', minElo: 1050 },
  { code: 'CADET', label: 'Frontline Cadet', color: '#71717a', minElo: 0 },
];

export function calculateRankTier(eloRating: number): RankTierInfo {
  const safeElo = Number.isFinite(eloRating) ? eloRating : 1200;
  for (const tier of RANK_TIERS) {
    if (safeElo >= tier.minElo) return tier;
  }
  return RANK_TIERS[RANK_TIERS.length - 1];
}

export const VALID_AVATAR_IDS = new Set([
  'tank_ace',
  'drone_operator',
  'artillery_cmdr',
  'ifv_hunter',
  'air_defense',
  'recon_scout',
  'sof_operator',
  'theater_marshal',
]);

export function sanitizeAvatarId(raw: unknown, fallback = 'tank_ace'): string {
  if (typeof raw === 'string' && VALID_AVATAR_IDS.has(raw)) {
    return raw;
  }
  return fallback;
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let level = 1;
  let threshold = 0;
  while (level < 100) {
    const step = 120 + (level - 1) * 60;
    if (safeXp < threshold + step) {
      const currentLevelXp = safeXp - threshold;
      return {
        level,
        currentLevelXp,
        nextLevelXp: step,
        progressPct: Math.min(100, Math.round((currentLevelXp / step) * 100)),
      };
    }
    threshold += step;
    level++;
  }
  return { level: 100, currentLevelXp: 100, nextLevelXp: 100, progressPct: 100 };
}

export function calculateXpForMatch(params: {
  didWin: boolean;
  mode: 'online' | 'skirmish';
  durationSeconds: number;
  unitsDestroyed: number;
}): number {
  if (params.durationSeconds < 10) return 10;
  const base = params.mode === 'online' ? (params.didWin ? 150 : 65) : (params.didWin ? 90 : 35);
  const killXp = Math.min(120, Math.max(0, Math.round(params.unitsDestroyed)) * 12);
  const enduranceXp = Math.min(50, Math.floor(params.durationSeconds / 25) * 5);
  return base + killXp + enduranceXp;
}

export function calculateEloDelta(params: {
  didWin: boolean;
  mode: 'online' | 'skirmish';
  durationSeconds: number;
  unitsDestroyed: number;
}): number {
  // Minimum 20s battle duration prevents instant-quit ELO farming
  if (params.durationSeconds < 20) {
    return 0;
  }
  if (params.mode === 'online') {
    const perfBonus = Math.min(8, Math.floor(params.unitsDestroyed / 3));
    return params.didWin ? 26 + perfBonus : -18;
  }
  const skirmishBonus = Math.min(4, Math.floor(params.unitsDestroyed / 4));
  return params.didWin ? 12 + skirmishBonus : -8;
}
