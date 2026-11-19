import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { UserRole } from '../security/security';

export interface CommanderProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  avatarId: string;
  xp: number;
  playerLevel: number;
  role: UserRole;
  isBanned: boolean;
  banReason?: string | null;
  eloRating: number;
  wins: number;
  losses: number;
}

export interface CommanderLoadout {
  id: number;
  name: string;
  preferredFaction: string;
  preferredScenario: string;
  notes: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: CommanderProfile | null;
  loadouts: CommanderLoadout[];
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  getToken: () => Promise<string | null>;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (
    email: string,
    password: string,
    callsign: string,
    avatarId?: string
  ) => Promise<boolean>;
  updateCommanderProfile: (updates: { displayName?: string; avatarId?: string }) => Promise<boolean>;
  updateCallsign: (callsign: string) => Promise<boolean>;
  signOutCommander: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  firebaseUser: null,
  profile: null,
  loadouts: [],
  authLoading: false,
  authError: null,
  clearAuthError: () => {},
  getToken: async () => null,
  signInWithGoogle: async () => false,
  signInWithEmail: async () => false,
  registerWithEmail: async () => false,
  updateCommanderProfile: async () => false,
  updateCallsign: async () => false,
  signOutCommander: async () => {},
  refreshProfile: async () => {},
});

async function recordAuthEvent(
  eventType: 'LOGIN' | 'REGISTER' | 'LOGOUT' | 'AUTH_FAILED',
  method: string,
  details: string,
  token?: string | null,
  email?: string
) {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    await fetch('/api/auth/event', {
      method: 'POST',
      headers,
      body: JSON.stringify({ eventType, method, email, details }),
    });
  } catch {
    // Non-blocking audit call
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CommanderProfile | null>(null);
  const [loadouts, setLoadouts] = useState<CommanderLoadout[]>([]);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncWithBackend = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setLoadouts([]);
      return;
    }
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/me', {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to sync commander profile');
      }
      const data = await res.json();
      setProfile(data.user ?? null);
      setLoadouts(data.loadouts ?? []);
      setAuthError(null);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Profile sync error');
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await syncWithBackend(user);
      setAuthLoading(false);
    });
    return () => unsub();
  }, [syncWithBackend]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const token = await cred.user.getIdToken();
      await syncWithBackend(cred.user);
      await recordAuthEvent('LOGIN', 'google', 'Google OAuth sign-in', token, cred.user.email ?? undefined);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed';
      setAuthError(msg);
      await recordAuthEvent('AUTH_FAILED', 'google', msg);
      return false;
    }
  }, [syncWithBackend]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const token = await cred.user.getIdToken();
        await syncWithBackend(cred.user);
        await recordAuthEvent('LOGIN', 'password', 'Email/Password sign-in', token, email.trim());
        return true;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Sign-in failed';
        setAuthError(msg);
        await recordAuthEvent('AUTH_FAILED', 'password', msg, null, email.trim());
        return false;
      }
    },
    [syncWithBackend]
  );

  const registerWithEmail = useCallback(
    async (
      email: string,
      password: string,
      callsign: string,
      avatarId?: string
    ): Promise<boolean> => {
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanCallsign = callsign.trim().slice(0, 24) || 'Commander';
        await updateProfile(cred.user, { displayName: cleanCallsign });
        const token = await cred.user.getIdToken(true);
        await syncWithBackend(cred.user);
        await fetch('/api/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            displayName: cleanCallsign,
            ...(avatarId ? { avatarId } : {}),
          }),
        }).catch(() => {});
        await syncWithBackend(cred.user);
        await recordAuthEvent(
          'REGISTER',
          'password',
          `New commander registered as ${cleanCallsign}`,
          token,
          email.trim()
        );
        return true;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        setAuthError(msg);
        await recordAuthEvent('AUTH_FAILED', 'register', msg, null, email.trim());
        return false;
      }
    },
    [syncWithBackend]
  );

  const updateCommanderProfile = useCallback(
    async (updates: { displayName?: string; avatarId?: string }): Promise<boolean> => {
      if (!firebaseUser) return false;
      setAuthError(null);
      try {
        const token = await firebaseUser.getIdToken();
        const res = await fetch('/api/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(updates),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to update commander profile');
        }
        if (data.user) {
          setProfile(data.user);
        }
        return true;
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : 'Update failed');
        return false;
      }
    },
    [firebaseUser]
  );

  const updateCallsign = useCallback(
    async (callsign: string): Promise<boolean> => {
      return updateCommanderProfile({ displayName: callsign });
    },
    [updateCommanderProfile]
  );

  const signOutCommander = useCallback(async () => {
    const token = firebaseUser ? await firebaseUser.getIdToken().catch(() => null) : null;
    const email = firebaseUser?.email ?? undefined;
    await recordAuthEvent('LOGOUT', 'session', 'Commander signed out', token, email);
    await signOut(auth);
    setProfile(null);
    setLoadouts([]);
  }, [firebaseUser]);

  const getToken = useCallback(async () => {
    if (!firebaseUser) return null;
    return firebaseUser.getIdToken();
  }, [firebaseUser]);

  const refreshProfile = useCallback(async () => {
    await syncWithBackend(firebaseUser);
  }, [firebaseUser, syncWithBackend]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loadouts,
        authLoading,
        authError,
        clearAuthError: () => setAuthError(null),
        getToken,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        updateCommanderProfile,
        updateCallsign,
        signOutCommander,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
