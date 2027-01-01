import { create } from 'zustand';
import {
  CachedUserSession,
  ensureProfileAndPreferences,
  loadCachedSession,
  sendPasswordRecovery,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  startLocalOfflineWorkspace,
} from '@/services/authService';
import { getSupabaseClient } from '@/services/supabaseClient';
import { Profile, UserPreferences } from '@/types';

interface AuthState {
  session: CachedUserSession | null;
  profile: Profile | null;
  preferences: UserPreferences | null;
  isHydrated: boolean;
  isLoading: boolean;
  error: string | null;

  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<{ requiresEmailConfirmation: boolean }>;
  recoverPassword: (email: string) => Promise<void>;
  continueOfflineLocal: (fullName: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setProfile: (profile: Profile) => void;
  setPreferences: (prefs: UserPreferences) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  profile: null,
  preferences: null,
  isHydrated: false,
  isLoading: false,
  error: null,

  hydrate: async () => {
    set({ isLoading: true, error: null });
    try {
      const client = getSupabaseClient();
      if (client) {
        try {
          const { data } = await client.auth.getSession();
          if (data.session?.user) {
            const u = data.session.user;
            const fullName =
              (u.user_metadata?.full_name as string | undefined) ?? u.email?.split('@')[0] ?? 'User';
            const cached: CachedUserSession = {
              userId: u.id,
              email: u.email ?? '',
              fullName,
              isOfflineLocalAccount: false,
              lastAuthenticatedAt: new Date().toISOString(),
            };
            const { profile, preferences } = await ensureProfileAndPreferences(
              cached.userId,
              cached.email,
              cached.fullName
            );
            set({ session: cached, profile, preferences, isHydrated: true, isLoading: false });
            return;
          }
        } catch {
          // Offline or network error: fall back to cached local session
        }
      }

      const cached = await loadCachedSession();
      if (cached) {
        const { profile, preferences } = await ensureProfileAndPreferences(
          cached.userId,
          cached.email,
          cached.fullName
        );
        set({ session: cached, profile, preferences, isHydrated: true, isLoading: false });
        return;
      }

      set({ session: null, profile: null, preferences: null, isHydrated: true, isLoading: false });
    } catch (err) {
      set({
        isHydrated: true,
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to restore session',
      });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const session = await signInWithEmail(email, password);
      const { profile, preferences } = await ensureProfileAndPreferences(
        session.userId,
        session.email,
        session.fullName
      );
      set({ session, profile, preferences, isLoading: false });
    } catch (err) {
      set({ isLoading: false, error: err instanceof Error ? err.message : 'Login failed' });
      throw err;
    }
  },

  register: async (email, password, fullName) => {
    set({ isLoading: true, error: null });
    try {
      const res = await signUpWithEmail(email, password, fullName);
      if (!res.requiresEmailConfirmation) {
        const { profile, preferences } = await ensureProfileAndPreferences(
          res.session.userId,
          res.session.email,
          res.session.fullName
        );
        set({ session: res.session, profile, preferences, isLoading: false });
      } else {
        set({ isLoading: false });
      }
      return { requiresEmailConfirmation: res.requiresEmailConfirmation };
    } catch (err) {
      set({ isLoading: false, error: err instanceof Error ? err.message : 'Registration failed' });
      throw err;
    }
  },

  recoverPassword: async (email) => {
    set({ isLoading: true, error: null });
    try {
      await sendPasswordRecovery(email);
      set({ isLoading: false });
    } catch (err) {
      set({ isLoading: false, error: err instanceof Error ? err.message : 'Recovery failed' });
      throw err;
    }
  },

  continueOfflineLocal: async (fullName) => {
    set({ isLoading: true, error: null });
    try {
      const session = await startLocalOfflineWorkspace(fullName);
      const { profile, preferences } = await ensureProfileAndPreferences(
        session.userId,
        session.email,
        session.fullName
      );
      set({ session, profile, preferences, isLoading: false });
    } catch (err) {
      set({ isLoading: false, error: err instanceof Error ? err.message : 'Failed to start offline workspace' });
    }
  },

  logout: async () => {
    set({ isLoading: true });
    await signOut();
    set({ session: null, profile: null, preferences: null, isLoading: false, error: null });
  },

  refreshProfile: async () => {
    const s = get().session;
    if (!s) return;
    const { profile, preferences } = await ensureProfileAndPreferences(s.userId, s.email, s.fullName);
    set({ profile, preferences });
  },

  setProfile: (profile) => set({ profile }),
  setPreferences: (preferences) => set({ preferences }),
}));
