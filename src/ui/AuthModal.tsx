import React, { useEffect, useState } from 'react';
import { Shield, LogIn, UserPlus, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { COMMANDER_AVATARS } from '../data/avatars';
import { CommanderAvatarBadge } from './CommanderAvatar';
import { calculateLevelFromXp } from '../security/security';

interface AuthModalProps {
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose }) => {
  const {
    firebaseUser,
    profile,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    updateCommanderProfile,
    signOutCommander,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [callsign, setCallsign] = useState(profile?.displayName || '');
  const [selectedAvatar, setSelectedAvatar] = useState(profile?.avatarId || 'tank_ace');
  const [busy, setBusy] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.displayName) setCallsign(profile.displayName);
    if (profile?.avatarId) setSelectedAvatar(profile.avatarId);
  }, [profile]);

  const xpInfo = calculateLevelFromXp(profile?.xp ?? 0);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    setLocalMsg(null);
    const ok = await signInWithEmail(email, password);
    setBusy(false);
    if (ok) onClose();
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setLocalMsg('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    setLocalMsg(null);
    const ok = await registerWithEmail(
      email,
      password,
      callsign || 'Commander',
      selectedAvatar
    );
    setBusy(false);
    if (ok) onClose();
  };

  const handleGoogle = async () => {
    setBusy(true);
    setLocalMsg(null);
    const ok = await signInWithGoogle();
    setBusy(false);
    if (ok) onClose();
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setLocalMsg(null);
    const ok = await updateCommanderProfile({
      displayName: callsign.trim() || undefined,
      avatarId: selectedAvatar,
    });
    setBusy(false);
    if (ok) {
      setLocalMsg('Commander callsign & portrait saved.');
    }
  };

  const renderAvatarPicker = () => (
    <div>
      <label className="text-[10px] text-zinc-400 font-bold block uppercase mb-1.5">
        COMMANDER PORTRAIT (WAR THUNDER ROSTER)
      </label>
      <div className="grid grid-cols-4 gap-2">
        {COMMANDER_AVATARS.map((av) => {
          const active = selectedAvatar === av.id;
          return (
            <button
              key={av.id}
              type="button"
              onClick={() => setSelectedAvatar(av.id)}
              title={`${av.label} (${av.branch})`}
              className={`p-1.5 rounded border text-center flex flex-col items-center gap-1 cursor-pointer transition-all ${
                active
                  ? 'border-amber-400 bg-amber-950/40 ring-1 ring-amber-400/70'
                  : 'border-zinc-800 bg-zinc-900/90 hover:border-zinc-600'
              }`}
            >
              <CommanderAvatarBadge avatarId={av.id} size="sm" />
              <span className="text-[9px] font-bold text-zinc-200 truncate w-full">
                {av.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 font-sans text-zinc-100 select-none overflow-y-auto">
      <div className="w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-tactical font-bold tracking-wider uppercase">
              COMMANDER DOSSIER & AUTHENTICATION
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[85vh] overflow-y-auto">
          {authError && (
            <div className="p-2.5 rounded bg-red-950/70 border border-red-700 text-red-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {localMsg && (
            <div className="p-2.5 rounded bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{localMsg}</span>
            </div>
          )}

          {firebaseUser ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center gap-3.5 text-xs">
                <CommanderAvatarBadge
                  avatarId={selectedAvatar}
                  size="lg"
                  level={profile?.playerLevel ?? xpInfo.level}
                  role={profile?.role === 'user' ? 'player' : profile?.role}
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-zinc-100 text-sm truncate">
                      {profile?.displayName || firebaseUser.email}
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-300 font-mono text-[10px] uppercase font-bold">
                      {profile?.role || 'user'}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono truncate">{firebaseUser.email}</div>
                  <div className="flex items-center gap-3 text-[11px] font-mono pt-0.5">
                    <span className="text-amber-300 font-bold">LVL {profile?.playerLevel ?? xpInfo.level}</span>
                    <span className="text-cyan-300 font-bold">ELO {profile?.eloRating ?? 1200}</span>
                    <span className="text-emerald-400">{profile?.wins ?? 0}W</span>
                    <span className="text-red-400">{profile?.losses ?? 0}L</span>
                  </div>
                  <div className="pt-1 space-y-0.5">
                    <div className="flex justify-between text-[9px] font-mono text-zinc-400">
                      <span>COMMANDER XP ({profile?.xp ?? 0})</span>
                      <span>{xpInfo.currentLevelXp} / {xpInfo.nextLevelXp} ({xpInfo.progressPct}%)</span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-950 border border-zinc-800 rounded overflow-hidden">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${xpInfo.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-3">
                <div>
                  <label className="text-[10px] text-zinc-400 font-bold block uppercase mb-1">
                    Commander Callsign / Username
                  </label>
                  <input
                    type="text"
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value)}
                    placeholder={profile?.displayName || 'Callsign'}
                    maxLength={24}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-100"
                  />
                </div>

                {renderAvatarPicker()}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-black text-xs rounded uppercase tracking-wider cursor-pointer"
                >
                  {busy ? 'SAVING DOSSIER...' : 'SAVE CALLSIGN & PORTRAIT'}
                </button>
              </form>

              <button
                type="button"
                onClick={async () => {
                  await signOutCommander();
                  onClose();
                }}
                className="w-full py-2 bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-200 font-bold text-xs rounded cursor-pointer"
              >
                SIGN OUT
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1.5 bg-zinc-900 p-1 rounded border border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    clearAuthError();
                    setLocalMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-tactical font-bold cursor-pointer ${
                    tab === 'login' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" /> SIGN IN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    clearAuthError();
                    setLocalMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-tactical font-bold cursor-pointer ${
                    tab === 'register' ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" /> REGISTER
                </button>
              </div>

              <form onSubmit={tab === 'login' ? handleLogin : handleRegister} className="space-y-3">
                {tab === 'register' && (
                  <>
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold block mb-1">CALLSIGN</label>
                      <input
                        type="text"
                        value={callsign}
                        onChange={(e) => setCallsign(e.target.value)}
                        placeholder="e.g. Vanguard-01"
                        maxLength={24}
                        required
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-100"
                      />
                    </div>
                    {renderAvatarPicker()}
                  </>
                )}

                <div>
                  <label className="text-[10px] text-zinc-400 font-bold block mb-1">EMAIL ADDRESS</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="commander@domain.com"
                    required
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-100"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-zinc-400 font-bold block mb-1">PASSWORD</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    required
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full py-2.5 font-tactical font-bold text-xs tracking-wider uppercase rounded cursor-pointer disabled:opacity-50 ${
                    tab === 'login'
                      ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                  }`}
                >
                  {busy
                    ? 'AUTHENTICATING...'
                    : tab === 'login'
                    ? 'SIGN IN WITH EMAIL'
                    : 'CREATE COMMANDER ACCOUNT'}
                </button>
              </form>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-zinc-800" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase">
                  <span className="bg-zinc-950 px-2 text-zinc-500 font-mono">OR</span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 font-tactical font-bold text-xs rounded cursor-pointer transition-colors"
              >
                CONTINUE WITH GOOGLE OAUTH
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
