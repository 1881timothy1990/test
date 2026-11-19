import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldAlert,
  Users,
  ScrollText,
  Radio,
  X,
  RefreshCw,
  Ban,
  CheckCircle2,
  Trash2,
  Edit3,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { RoomSummary } from '../multiplayer/roomProtocol';
import type { UserRole } from '../security/security';
import { COMMANDER_AVATARS } from '../data/avatars';
import { CommanderAvatarBadge } from './CommanderAvatar';

interface AdminModModalProps {
  onClose: () => void;
}

interface AdminOverview {
  totalUsers: number;
  bannedUsers: number;
  totalMatches: number;
  totalLogs: number;
  securityEvents: number;
  activeRooms: number;
  connectedSockets: number;
}

interface AdminUserRow {
  uid: string;
  email: string;
  displayName: string;
  avatarId?: string;
  xp?: number;
  playerLevel?: number;
  role: UserRole;
  isBanned: boolean;
  banReason?: string | null;
  eloRating: number;
  wins: number;
  losses: number;
  lastLoginAt?: string | null;
}

interface AuditLogRow {
  id: number;
  actorUid?: string | null;
  actorEmail?: string | null;
  action: string;
  severity: 'info' | 'warn' | 'security';
  targetUid?: string | null;
  ipAddress?: string | null;
  details: string;
  createdAt: string;
}

interface AdminMatchRow {
  id: number;
  roomCode: string;
  scenarioId: string;
  mode: string;
  winnerFaction: string;
  playerFaction: string;
  eloDelta: number;
  xpDelta?: number;
  durationSeconds: number;
  unitsDestroyed: number;
  unitsLost: number;
  commanderName?: string | null;
  createdAt: string;
}

export const AdminModModal: React.FC<AdminModModalProps> = ({ onClose }) => {
  const { profile, getToken, refreshProfile } = useAuth();
  const [tab, setTab] = useState<'logs' | 'users' | 'matches' | 'rooms'>('logs');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [matchRows, setMatchRows] = useState<AdminMatchRow[]>([]);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [severityFilter, setSeverityFilter] = useState<'all' | 'info' | 'warn' | 'security'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Full inline user data editor state
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    displayName: string;
    avatarId: string;
    eloRating: number;
    xp: number;
    wins: number;
    losses: number;
    role: UserRole;
    banReason: string;
  }>({
    displayName: '',
    avatarId: 'tank_ace',
    eloRating: 1200,
    xp: 0,
    wins: 0,
    losses: 0,
    role: 'user',
    banReason: '',
  });

  const isAdmin = profile?.role === 'admin';

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication required');
      const headers = { Authorization: `Bearer ${token}` };

      const [ovRes, logsRes, usersRes, matchesRes, roomsRes] = await Promise.all([
        fetch('/api/admin/overview', { headers }),
        fetch(
          `/api/admin/logs?severity=${encodeURIComponent(severityFilter)}&search=${encodeURIComponent(searchQuery)}`,
          { headers }
        ),
        fetch(`/api/admin/users?search=${encodeURIComponent(searchQuery)}`, { headers }),
        fetch('/api/admin/matches', { headers }),
        fetch('/api/admin/rooms', { headers }),
      ]);

      if (!ovRes.ok) {
        const b = await ovRes.json().catch(() => ({}));
        throw new Error(b.error || 'Insufficient clearance for Command Moderation');
      }

      const [ovData, logsData, usersData, matchesData, roomsData] = await Promise.all([
        ovRes.json(),
        logsRes.json(),
        usersRes.json(),
        matchesRes.json(),
        roomsRes.json(),
      ]);

      setOverview(ovData.stats ?? null);
      setLogs(Array.isArray(logsData.logs) ? logsData.logs : []);
      setUsers(Array.isArray(usersData.users) ? usersData.users : []);
      setMatchRows(Array.isArray(matchesData.matches) ? matchesData.matches : []);
      setRooms(Array.isArray(roomsData.rooms) ? roomsData.rooms : []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load console data');
    } finally {
      setLoading(false);
    }
  }, [getToken, severityFilter, searchQuery]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const startEditUser = (u: AdminUserRow) => {
    setEditingUid(u.uid);
    setEditForm({
      displayName: u.displayName,
      avatarId: u.avatarId || 'tank_ace',
      eloRating: u.eloRating,
      xp: u.xp ?? 0,
      wins: u.wins,
      losses: u.losses,
      role: u.role,
      banReason: u.banReason || '',
    });
  };

  const handleSaveUserEdit = async (target: AdminUserRow) => {
    try {
      const token = await getToken();
      if (!token) return;
      const payload: Record<string, unknown> = {
        displayName: editForm.displayName,
        avatarId: editForm.avatarId,
        eloRating: Number(editForm.eloRating),
        xp: Number(editForm.xp),
        wins: Number(editForm.wins),
        losses: Number(editForm.losses),
        banReason: editForm.banReason,
      };
      if (isAdmin && target.uid !== profile?.uid) {
        payload.role = editForm.role;
      }
      const res = await fetch(`/api/admin/users/${encodeURIComponent(target.uid)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.error || 'Failed to save user changes');
      }
      setEditingUid(null);
      await fetchAll();
      if (target.uid === profile?.uid) {
        await refreshProfile();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to edit commander data');
    }
  };

  const handleToggleBan = async (target: AdminUserRow) => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`/api/admin/users/${encodeURIComponent(target.uid)}/ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isBanned: !target.isBanned,
          reason: !target.isBanned ? 'Suspended by command moderator' : '',
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.error || 'Action denied');
      }
      await fetchAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update ban');
    }
  };

  const handleRoleChange = async (target: AdminUserRow, nextRole: UserRole) => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`/api/admin/users/${encodeURIComponent(target.uid)}/role`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.error || 'Role update failed');
      }
      await fetchAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to change role');
    }
  };

  const handleDeleteMatch = async (matchId: number) => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`/api/admin/matches/${matchId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.error || 'Failed to delete match');
      }
      await fetchAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete match failed');
    }
  };

  const handleCloseRoom = async (code: string) => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`/api/admin/rooms/${encodeURIComponent(code)}/close`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.error || 'Failed to close room');
      }
      await fetchAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Room close failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 md:p-6 font-sans text-zinc-100 select-none">
      <div className="w-full max-w-6xl h-[90vh] bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-red-400" />
            <div>
              <h2 className="text-sm font-tactical font-bold tracking-wider uppercase">
                ADMIN & MODERATOR COMMAND CONSOLE
              </h2>
              <p className="text-[10px] text-zinc-400 font-mono">
                Verified Clearance: <span className="text-amber-400 uppercase font-bold">{profile?.role}</span> ·{' '}
                {profile?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchAll}
              disabled={loading}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> REFRESH
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-bold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> CLOSE
            </button>
          </div>
        </div>

        {/* KPI Bar */}
        {overview && (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 px-4 py-2.5 bg-zinc-950 border-b border-zinc-800 text-xs">
            <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
              <span className="text-[9px] text-zinc-500 font-mono block">COMMANDERS</span>
              <span className="text-sm font-black text-zinc-100 tabular-nums">{overview.totalUsers}</span>
            </div>
            <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
              <span className="text-[9px] text-zinc-500 font-mono block">SUSPENDED</span>
              <span className="text-sm font-black text-red-400 tabular-nums">{overview.bannedUsers}</span>
            </div>
            <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
              <span className="text-[9px] text-zinc-500 font-mono block">MATCHES</span>
              <span className="text-sm font-black text-cyan-400 tabular-nums">{overview.totalMatches}</span>
            </div>
            <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
              <span className="text-[9px] text-zinc-500 font-mono block">AUDIT LOGS</span>
              <span className="text-sm font-black text-zinc-200 tabular-nums">{overview.totalLogs}</span>
            </div>
            <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
              <span className="text-[9px] text-zinc-500 font-mono block">SEC ALERTS</span>
              <span className="text-sm font-black text-amber-400 tabular-nums">{overview.securityEvents}</span>
            </div>
            <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
              <span className="text-[9px] text-zinc-500 font-mono block">LIVE SOCKETS / ROOMS</span>
              <span className="text-sm font-black text-emerald-400 tabular-nums">
                {overview.connectedSockets} / {overview.activeRooms}
              </span>
            </div>
          </div>
        )}

        {/* Navigation & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-zinc-800 bg-zinc-900/60">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('logs')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-tactical font-bold cursor-pointer ${
                tab === 'logs' ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" /> AUDIT LOGS ({logs.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-tactical font-bold cursor-pointer ${
                tab === 'users' ? 'bg-cyan-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> COMMANDERS & DATA ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('matches')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-tactical font-bold cursor-pointer ${
                tab === 'matches' ? 'bg-purple-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" /> MATCH LOGS ({matchRows.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('rooms')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-tactical font-bold cursor-pointer ${
                tab === 'rooms' ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
            >
              <Radio className="w-3.5 h-3.5" /> LIVE PVP ROOMS ({rooms.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {tab === 'logs' && (
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'all' | 'info' | 'warn' | 'security')}
                className="px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-200"
              >
                <option value="all">ALL SEVERITIES</option>
                <option value="info">INFO</option>
                <option value="warn">WARN</option>
                <option value="security">SECURITY</option>
              </select>
            )}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search email, action, callsign..."
              className="w-56 px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="mx-4 mt-3 p-2.5 rounded bg-red-950/70 border border-red-700 text-red-200 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2">
          {tab === 'logs' && (
            <div className="space-y-1.5">
              {logs.length === 0 ? (
                <div className="text-xs text-zinc-500 text-center py-10">No audit entries matched filter.</div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-zinc-900/90 border border-zinc-800 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black uppercase ${
                          log.severity === 'security'
                            ? 'bg-red-950 text-red-300 border border-red-700'
                            : log.severity === 'warn'
                            ? 'bg-amber-950 text-amber-300 border border-amber-700'
                            : 'bg-zinc-800 text-cyan-300 border border-zinc-700'
                        }`}
                      >
                        {log.severity}
                      </span>
                      <span className="font-mono font-bold text-amber-300">{log.action}</span>
                      <span className="text-zinc-200 truncate">{log.details}</span>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] font-mono text-zinc-400 shrink-0">
                      <span>{log.actorEmail || log.actorUid || 'anonymous'}</span>
                      {log.ipAddress && <span>{log.ipAddress}</span>}
                      <span>{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'users' && (
            <div className="space-y-2">
              {users.map((u) => {
                const isSelf = u.uid === profile?.uid;
                const isEditing = editingUid === u.uid;
                const canEditTarget = isSelf || isAdmin || u.role === 'user';
                return (
                  <div
                    key={u.uid}
                    className="px-3 py-2.5 rounded bg-zinc-900/90 border border-zinc-800 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CommanderAvatarBadge
                          avatarId={u.avatarId}
                          size="sm"
                          level={u.playerLevel ?? 1}
                          role={u.role === 'user' ? 'player' : u.role}
                        />
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-zinc-100 truncate">{u.displayName}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black uppercase ${
                                u.role === 'admin'
                                  ? 'bg-red-500/20 text-red-300 border border-red-500/50'
                                  : u.role === 'moderator'
                                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {u.role}
                            </span>
                            {u.isBanned && (
                              <span className="px-1.5 py-0.5 rounded bg-red-950 text-red-300 border border-red-700 text-[9px] font-mono font-bold">
                                BANNED
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-400 font-mono truncate">
                            {u.email} · LVL {u.playerLevel ?? 1} ({u.xp ?? 0} XP) · ELO {u.eloRating} · {u.wins}W / {u.losses}L
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {canEditTarget && (
                          <button
                            type="button"
                            onClick={() => (isEditing ? setEditingUid(null) : startEditUser(u))}
                            className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-amber-300 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> {isEditing ? 'CLOSE EDIT' : 'EDIT DATA'}
                          </button>
                        )}

                        {isAdmin && !isSelf && (
                          <select
                            aria-label={`Role for ${u.displayName}`}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                            className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-[11px] font-mono text-zinc-200"
                          >
                            <option value="user">user</option>
                            <option value="moderator">moderator</option>
                            <option value="admin">admin</option>
                          </select>
                        )}

                        {!isSelf && u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleToggleBan(u)}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                              u.isBanned
                                ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300 hover:bg-emerald-900'
                                : 'bg-red-950/70 border-red-700 text-red-300 hover:bg-red-900'
                            }`}
                          >
                            {u.isBanned ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" /> UNBAN
                              </>
                            ) : (
                              <>
                                <Ban className="w-3 h-3" /> BAN
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="pt-2.5 mt-2 border-t border-zinc-800 grid grid-cols-2 sm:grid-cols-6 gap-2 bg-zinc-950 p-2.5 rounded">
                        <div>
                          <label className="text-[9px] font-mono text-zinc-500 block mb-0.5">CALLSIGN</label>
                          <input
                            type="text"
                            value={editForm.displayName}
                            onChange={(e) => setEditForm((f) => ({ ...f, displayName: e.target.value }))}
                            className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-mono text-zinc-500 block mb-0.5">AVATAR</label>
                          <select
                            value={editForm.avatarId}
                            onChange={(e) => setEditForm((f) => ({ ...f, avatarId: e.target.value }))}
                            className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100"
                          >
                            {COMMANDER_AVATARS.map((av) => (
                              <option key={av.id} value={av.id}>
                                {av.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[9px] font-mono text-zinc-500 block mb-0.5">ELO RATING</label>
                          <input
                            type="number"
                            value={editForm.eloRating}
                            onChange={(e) => setEditForm((f) => ({ ...f, eloRating: Number(e.target.value) }))}
                            className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-mono text-zinc-500 block mb-0.5">TOTAL XP</label>
                          <input
                            type="number"
                            min={0}
                            value={editForm.xp}
                            onChange={(e) => setEditForm((f) => ({ ...f, xp: Number(e.target.value) }))}
                            className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-mono text-zinc-500 block mb-0.5">WINS / LOSSES</label>
                          <div className="flex gap-1">
                            <input
                              type="number"
                              min={0}
                              value={editForm.wins}
                              onChange={(e) => setEditForm((f) => ({ ...f, wins: Number(e.target.value) }))}
                              className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-emerald-300"
                            />
                            <input
                              type="number"
                              min={0}
                              value={editForm.losses}
                              onChange={(e) => setEditForm((f) => ({ ...f, losses: Number(e.target.value) }))}
                              className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs text-red-300"
                            />
                          </div>
                        </div>
                        <div className="flex items-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleSaveUserEdit(u)}
                            className="w-full py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-[11px] rounded cursor-pointer"
                          >
                            APPLY CHANGES
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'matches' && (
            <div className="space-y-1.5">
              {matchRows.length === 0 ? (
                <div className="text-xs text-zinc-500 text-center py-10">No recorded match logs found.</div>
              ) : (
                matchRows.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-zinc-900/90 border border-zinc-800 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono font-bold text-zinc-400">#{m.id}</span>
                      <span className="font-bold text-zinc-100">{m.commanderName || 'Guest Commander'}</span>
                      <span className="px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-700 font-mono text-[10px] uppercase text-amber-300">
                        {m.mode} · {m.roomCode}
                      </span>
                      <span className="text-zinc-400 font-mono text-[11px]">
                        {m.scenarioId} · Winner: <b className="text-emerald-300">{m.winnerFaction}</b> · {m.durationSeconds}s
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-cyan-300">{m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta} ELO</span>
                      {typeof m.xpDelta === 'number' && <span className="text-amber-300">+{m.xpDelta} XP</span>}
                      <button
                        type="button"
                        onClick={() => handleDeleteMatch(m.id)}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-red-950/70 hover:bg-red-900 border border-red-700 text-red-300 text-[10px] font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> DELETE
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'rooms' && (
            <div className="space-y-2">
              {rooms.length === 0 ? (
                <div className="text-xs text-zinc-500 text-center py-10">No active PvP rooms right now.</div>
              ) : (
                rooms.map((r) => (
                  <div
                    key={r.code}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded bg-zinc-900/90 border border-zinc-800 text-xs"
                  >
                    <div>
                      <div className="font-bold text-amber-300">
                        {r.code} · {r.hostCallsign} ({r.status.toUpperCase()} · {(r.visibility || 'public').toUpperCase()})
                      </div>
                      <div className="text-[11px] text-zinc-400 font-mono">
                        Map: {r.scenarioId} · Players: {r.players.map((p) => `${p.callsign} [${p.faction}]`).join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCloseRoom(r.code)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-red-950/70 hover:bg-red-900 border border-red-700 text-red-300 text-[11px] font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> FORCE CLOSE
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
