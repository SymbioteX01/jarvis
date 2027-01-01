import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { v4 as uuidv4 } from 'uuid';
import { getDataStore } from '@/repositories';
import { Profile, UserPreferences } from '@/types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

const CACHED_SESSION_KEY = 'jarvis_cached_session_v1';

export interface CachedUserSession {
  userId: string;
  email: string;
  fullName: string;
  isOfflineLocalAccount: boolean;
  lastAuthenticatedAt: string;
}

async function saveCachedSession(session: CachedUserSession | null): Promise<void> {
  const serialized = session ? JSON.stringify(session) : null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      if (serialized) localStorage.setItem(CACHED_SESSION_KEY, serialized);
      else localStorage.removeItem(CACHED_SESSION_KEY);
    }
    return;
  }
  try {
    if (serialized) await SecureStore.setItemAsync(CACHED_SESSION_KEY, serialized);
    else await SecureStore.deleteItemAsync(CACHED_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function loadCachedSession(): Promise<CachedUserSession | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(CACHED_SESSION_KEY)
          : null
        : await SecureStore.getItemAsync(CACHED_SESSION_KEY);
    return raw ? (JSON.parse(raw) as CachedUserSession) : null;
  } catch {
    return null;
  }
}

export async function ensureProfileAndPreferences(
  userId: string,
  email: string,
  fullName: string
): Promise<{ profile: Profile; preferences: UserPreferences }> {
  const store = await getDataStore();
  const now = new Date().toISOString();

  let profile = await store.profiles.getById(userId, userId);
  if (!profile) {
    profile = await store.profiles.upsert({
      id: userId,
      user_id: userId,
      full_name: fullName || email.split('@')[0] || 'Scholar',
      email,
      college_name: '',
      semester: '',
      xp: 0,
      level: 1,
      streak_days: 0,
      coins: 0,
      version: 1,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    });
  }

  const prefsList = await store.preferences.listByUser(userId);
  let preferences = prefsList[0] ?? null;
  if (!preferences) {
    const detectedTz =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        : 'UTC';
    preferences = await store.preferences.upsert({
      id: uuidv4(),
      user_id: userId,
      timezone: detectedTz,
      preferred_language: 'en',
      theme: 'jarvis-light',
      wake_time: '06:30',
      sleep_time: '23:00',
      daily_available_hours: 8,
      quiet_hours_start: '23:00',
      quiet_hours_end: '06:30',
      notifications_enabled: true,
      daily_briefing_time: '07:30',
      evening_review_time: '21:00',
      default_reminder_lead_minutes: 10,
      ai_require_approval: true,
      offline_retention_days: 30,
      auto_sync: true,
      version: 1,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    });
  }

  return { profile, preferences };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string
): Promise<{ session: CachedUserSession; requiresEmailConfirmation: boolean }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Cloud authentication requires Supabase configuration in .env (EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_ANON_KEY). You can use Offline Local Workspace to test locally without a server.'
    );
  }

  const { data, error } = await client.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { full_name: fullName.trim() } },
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Registration failed: no user returned.');

  const cached: CachedUserSession = {
    userId: data.user.id,
    email: data.user.email ?? email.trim().toLowerCase(),
    fullName: fullName.trim(),
    isOfflineLocalAccount: false,
    lastAuthenticatedAt: new Date().toISOString(),
  };

  if (data.session) {
    await saveCachedSession(cached);
    await ensureProfileAndPreferences(cached.userId, cached.email, cached.fullName);
  }

  return {
    session: cached,
    requiresEmailConfirmation: !data.session,
  };
}

export async function signInWithEmail(email: string, password: string): Promise<CachedUserSession> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Cloud login is unavailable because Supabase is not configured. Configure .env or continue with a previously authenticated offline session.'
    );
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Login failed: no user returned.');

  const fullName =
    (data.user.user_metadata?.full_name as string | undefined) ??
    data.user.email?.split('@')[0] ??
    'User';

  const cached: CachedUserSession = {
    userId: data.user.id,
    email: data.user.email ?? email.trim().toLowerCase(),
    fullName,
    isOfflineLocalAccount: false,
    lastAuthenticatedAt: new Date().toISOString(),
  };
  await saveCachedSession(cached);
  await ensureProfileAndPreferences(cached.userId, cached.email, cached.fullName);
  return cached;
}

/**
 * Allows solo developers or offline-first evaluation without a Supabase server,
 * clearly marked as local-only (never pretends to be cloud-authenticated).
 */
export async function startLocalOfflineWorkspace(fullName: string): Promise<CachedUserSession> {
  const localId = '00000000-0000-4000-8000-000000000001';
  const cached: CachedUserSession = {
    userId: localId,
    email: 'local@jarvis.offline',
    fullName: fullName.trim() || 'Local User',
    isOfflineLocalAccount: true,
    lastAuthenticatedAt: new Date().toISOString(),
  };
  await saveCachedSession(cached);
  await ensureProfileAndPreferences(cached.userId, cached.email, cached.fullName);
  return cached;
}

export async function sendPasswordRecovery(email: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Password recovery requires an active Supabase connection.');
  }
  const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase());
  if (error) throw new Error(error.message);
}

export async function signOut(): Promise<void> {
  const client = getSupabaseClient();
  if (client && isSupabaseConfigured()) {
    try {
      await client.auth.signOut();
    } catch {
      // Proceed to clear local session cache even when offline
    }
  }
  await saveCachedSession(null);
}
