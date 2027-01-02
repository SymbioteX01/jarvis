import 'react-native-get-random-values';
import {
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GradientBackground } from '@/components';
import {
  reconcileReminders,
  requestNotificationPermissions,
} from '@/notifications/notificationEngine';
import { speakAsJarvis } from '@/ai';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { runSyncCycle } from '@/sync/syncEngine';
import { Colors } from '@/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function AuthAndSyncGate() {
  const { session, isHydrated, hydrate } = useAuthStore();
  const { setStatus, setSyncStats } = useConnectivityStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const boot = async () => {
      try {
        await getDataStore();
      } catch (err) {
        console.warn('Local store init warning:', err);
      }
      if (active) {
        await hydrate();
      }
    };
    void boot();
    return () => {
      active = false;
    };
  }, [hydrate]);

  // Monitor web connectivity transitions
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    setStatus(navigator.onLine ? 'ONLINE' : 'OFFLINE');
    const onOnline = () => {
      setStatus('ONLINE');
      if (session && !session.isOfflineLocalAccount) {
        void runSyncCycle(session.userId);
      }
    };
    const onOffline = () => setStatus('OFFLINE');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [session, setStatus]);

  // Request notification permissions, reconcile offline reminders, & sync stats on session restore
  useEffect(() => {
    if (!session) return;
    void requestNotificationPermissions();
    void reconcileReminders(session.userId);
    void getDataStore().then(async (store) => {
      const meta = await store.getSyncMetadata(session.userId);
      setSyncStats({
        lastSyncedAt: meta.last_successful_sync_at,
        pendingSyncCount: meta.pending_count,
        lastSyncError: meta.last_error,
      });
    });
  }, [session, setSyncStats]);

  // Web/PWA due-reminder dispatcher (checks every 15s while app is open)
  useEffect(() => {
    if (Platform.OS !== 'web' || !session) return;
    const timer = setInterval(() => {
      void getDataStore().then(async (store) => {
        const reminders = await store.reminders.listByUser(session.userId);
        const nowMs = Date.now();
        for (const r of reminders) {
          if (r.status === 'scheduled' || r.status === 'snoozed') {
            const dueMs = new Date(r.trigger_at).getTime() - r.lead_minutes * 60_000;
            if (dueMs <= nowMs && nowMs - dueMs < 120_000) {
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                new Notification(`JARVIS: ${r.title}`, { body: r.body || 'Reminder due now' });
              }
              speakAsJarvis(`Reminder, sir: ${r.title}`);
              await store.reminders.upsert({
                ...r,
                status: 'delivered',
                updated_at: new Date().toISOString(),
                version: r.version + 1,
              });
            }
          }
        }
      });
    }, 15_000);
    return () => clearInterval(timer);
  }, [session]);

  // Auth route guard
  useEffect(() => {
    if (!isHydrated) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isHydrated, session, segments, router]);

  if (!isHydrated) {
    return (
      <GradientBackground>
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={Colors.purple} />
        </View>
      </GradientBackground>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });

  if (!fontsLoaded && !fontError && Platform.OS !== 'web') {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={Colors.purple} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <AuthAndSyncGate />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bgTop,
  },
});
