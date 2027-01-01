import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  GradientBackground,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { runSyncCycle } from '@/sync/syncEngine';
import { Colors, FontFamilies, Radii } from '@/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { session, profile, preferences, logout, setProfile, setPreferences } = useAuthStore();
  const {
    status: connectivity,
    manualOfflineMode,
    setManualOfflineMode,
    lastSyncedAt,
    pendingSyncCount,
  } = useConnectivityStore();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [college, setCollege] = useState(profile?.college_name ?? '');
  const [timezone, setTimezone] = useState(preferences?.timezone ?? 'UTC');
  const [quietStart, setQuietStart] = useState(preferences?.quiet_hours_start ?? '23:00');
  const [quietEnd, setQuietEnd] = useState(preferences?.quiet_hours_end ?? '06:30');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSaveSettings = async () => {
    if (!session) return;
    const store = await getDataStore();
    const now = new Date().toISOString();
    if (profile) {
      const updatedProf = await store.profiles.upsert({
        ...profile,
        full_name: fullName.trim() || profile.full_name,
        college_name: college.trim(),
        updated_at: now,
        version: profile.version + 1,
      });
      setProfile(updatedProf);
    }
    if (preferences) {
      const updatedPrefs = await store.preferences.upsert({
        ...preferences,
        timezone: timezone.trim() || 'UTC',
        quiet_hours_start: quietStart.trim(),
        quiet_hours_end: quietEnd.trim(),
        updated_at: now,
        version: preferences.version + 1,
      });
      setPreferences(updatedPrefs);
    }
    setStatusMsg('Settings saved locally.');
  };

  const handleManualSync = async () => {
    if (!session) return;
    const res = await runSyncCycle(session.userId);
    setStatusMsg(
      res.errors.length === 0
        ? `Sync complete: pushed ${res.pushed}, pulled ${res.pulled}.`
        : `Sync notice: ${res.errors[0]}`
    );
  };

  const handleExport = async () => {
    if (!session) return;
    const store = await getDataStore();
    const data = await store.exportUserData(session.userId);
    const json = JSON.stringify(data, null, 2);
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jarvis-backup-${session.userId.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Downloaded JSON backup.');
    } else {
      setStatusMsg(`Export ready (${json.length} bytes).`);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Settings"
            subtitle={profile?.full_name || session?.email || 'Account'}
            connectivity={connectivity}
          />

          <TactileCard variant="white">
            <Text style={styles.cardTitle}>Profile & Preferences</Text>
            <Text style={styles.label}>Full Name</Text>
            <TextInput value={fullName} onChangeText={setFullName} style={styles.input} />
            <Text style={styles.label}>College / Organization</Text>
            <TextInput value={college} onChangeText={setCollege} style={styles.input} />
            <Text style={styles.label}>Timezone</Text>
            <TextInput value={timezone} onChangeText={setTimezone} style={styles.input} />
            <View style={styles.rowBtns}>
              <View style={styles.half}>
                <Text style={styles.label}>Quiet Start</Text>
                <TextInput value={quietStart} onChangeText={setQuietStart} style={styles.input} />
              </View>
              <View style={styles.half}>
                <Text style={styles.label}>Quiet End</Text>
                <TextInput value={quietEnd} onChangeText={setQuietEnd} style={styles.input} />
              </View>
            </View>
            <TactileButton label="Save Settings" onPress={() => void handleSaveSettings()} variant="primary" />
            {statusMsg && <Text style={styles.ok}>{statusMsg}</Text>}
          </TactileCard>

          <TactileRow
            title={manualOfflineMode ? 'Manual Offline Mode: ON' : 'Manual Offline Mode: OFF'}
            subtitle="Tap to toggle forced offline mode"
            rightText={manualOfflineMode ? 'Go Online' : 'Go Offline'}
            variant="amber"
            onPress={() => setManualOfflineMode(!manualOfflineMode)}
          />

          <TactileRow
            title="Cloud Synchronization"
            subtitle={`Pending ops: ${pendingSyncCount} • Last sync: ${lastSyncedAt ? lastSyncedAt.slice(0, 16) : 'Never'}`}
            rightText="Sync Now"
            variant="blue"
            onPress={() => void handleManualSync()}
          />

          <TactileRow
            title="Export Personal Data (JSON)"
            subtitle="Download all tasks, timetables, goals & memory"
            rightText="Export"
            variant="green"
            onPress={() => void handleExport()}
          />

          <View style={styles.rowBtns}>
            <TactileButton label="Sign Out" onPress={() => void logout()} variant="danger" style={styles.half} />
            <TactileButton label="Back" onPress={() => router.back()} variant="white" style={styles.half} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 14, gap: 10, paddingBottom: 24 },
  cardTitle: { fontFamily: FontFamilies.black, fontWeight: '900', fontSize: 16, color: Colors.ink },
  label: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 12, color: Colors.inkMuted },
  input: {
    height: 44,
    backgroundColor: Colors.white,
    borderWidth: 3,
    borderColor: Colors.purple,
    borderRadius: Radii.button,
    paddingHorizontal: 12,
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 14,
    color: Colors.ink,
  },
  rowBtns: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  ok: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 13, color: Colors.success },
});
