import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  EmptyStateCard,
  GradientBackground,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import { toISODateString } from '@/domain';
import {
  completeReminder,
  createAndScheduleReminder,
  requestNotificationPermissions,
  scheduleTestNotification,
  snoozeReminder,
} from '@/notifications/notificationEngine';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';

export default function RemindersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session, preferences } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [timeHHMM, setTimeHHMM] = useState('18:00');
  const [permNote, setPermNote] = useState<string | null>(null);

  const { data: reminders = [] } = useQuery({
    queryKey: ['reminders', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      return store.reminders.listByUser(userId);
    },
  });

  const handleEnablePerms = async () => {
    const res = await requestNotificationPermissions();
    setPermNote(res.platformNote);
  };

  const handleTestNotification = async () => {
    if (!userId) return;
    const store = await getDataStore();
    await requestNotificationPermissions();
    await scheduleTestNotification(store, userId);
    setPermNote('Test reminder scheduled — it will fire in 5 seconds (even offline on Android/iOS).');
    await queryClient.invalidateQueries({ queryKey: ['reminders'] });
  };

  const handleCreate = async () => {
    if (!title.trim() || !userId) return;
    const store = await getDataStore();
    await createAndScheduleReminder(store, userId, {
      title: title.trim(),
      trigger_at: `${toISODateString()}T${timeHHMM}:00`,
      lead_minutes: preferences?.default_reminder_lead_minutes ?? 10,
    });
    setTitle('');
    setModalOpen(false);
    await queryClient.invalidateQueries({ queryKey: ['reminders'] });
  };

  const handleSnooze = async (id: string, mins: number) => {
    if (!userId) return;
    const store = await getDataStore();
    await snoozeReminder(store, userId, id, mins);
    await queryClient.invalidateQueries({ queryKey: ['reminders'] });
  };

  const handleComplete = async (id: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await completeReminder(store, userId, id);
    await queryClient.invalidateQueries({ queryKey: ['reminders'] });
  };

  const upcoming = reminders.filter((r) => r.status === 'scheduled' || r.status === 'snoozed');
  const missed = reminders.filter((r) => r.status === 'missed');
  const completed = reminders.filter((r) => r.status === 'completed');

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Reminders"
            subtitle={`Quiet ${preferences?.quiet_hours_start ?? '23:00'} to ${preferences?.quiet_hours_end ?? '06:30'}`}
            connectivity={connectivity}
          />

          <TactileCard variant="blue">
            <Text style={styles.noteTitle}>
              {Platform.OS === 'web'
                ? 'Browser Notification Notice'
                : 'Offline Native Notifications'}
            </Text>
            <Text style={styles.noteSub}>
              {permNote ??
                (Platform.OS === 'web'
                  ? 'Web reminders work while the browser is open. Guaranteed offline background delivery requires Android/iOS.'
                  : 'Scheduled local reminders are stored on-device and fire even without internet.')}
            </Text>
            <View style={styles.rowBtns}>
              <TactileButton label="Enable Permissions" onPress={() => void handleEnablePerms()} variant="secondary" style={styles.half} />
              <TactileButton label="Test Alert (5s)" onPress={() => void handleTestNotification()} variant="primary" style={styles.half} />
            </View>
          </TactileCard>

          {reminders.length === 0 && (
            <EmptyStateCard
              title="No reminders scheduled"
              description="Create a reminder here or ask JARVIS to remind you about any deadline."
              actionLabel="New reminder"
              onAction={() => setModalOpen(true)}
            />
          )}

          {upcoming.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Upcoming & Snoozed</Text>
              {upcoming.map((r) => (
                <TactileRow
                  key={r.id}
                  title={r.title}
                  subtitle={`${r.status} • ${r.trigger_at.slice(0, 16).replace('T', ' ')}`}
                  rightAction={
                    <View style={styles.rowBtns}>
                      <TactileButton label="Snooze 10m" onPress={() => void handleSnooze(r.id, 10)} variant="secondary" />
                      <TactileButton label="Done" onPress={() => void handleComplete(r.id)} variant="primary" />
                    </View>
                  }
                  variant="amber"
                />
              ))}
            </View>
          )}

          {missed.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Missed</Text>
              {missed.map((r) => (
                <TactileRow
                  key={r.id}
                  title={r.title}
                  subtitle={r.trigger_at.slice(0, 16).replace('T', ' ')}
                  rightText="Snooze 1h"
                  variant="pink"
                  onPress={() => void handleSnooze(r.id, 60)}
                />
              ))}
            </View>
          )}

          {completed.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Completed</Text>
              {completed.slice(0, 5).map((r) => (
                <TactileRow key={r.id} title={r.title} subtitle="Completed" variant="green" completed />
              ))}
            </View>
          )}

          <View style={styles.rowBtns}>
            <TactileButton label="New reminder" onPress={() => setModalOpen(true)} variant="primary" style={styles.half} />
            <TactileButton label="Back" onPress={() => router.back()} variant="white" style={styles.half} />
          </View>
        </ScrollView>

        <Modal visible={modalOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalWrap}>
              <TactileCard variant="white">
                <Text style={styles.modalTitle}>New Reminder (Today)</Text>
                <TextInput value={title} onChangeText={setTitle} placeholder="Reminder title" style={styles.input} />
                <TextInput value={timeHHMM} onChangeText={setTimeHHMM} placeholder="Time HH:MM" style={styles.input} />
                <View style={styles.rowBtns}>
                  <TactileButton label="Cancel" onPress={() => setModalOpen(false)} variant="white" style={styles.half} />
                  <TactileButton label="Schedule" onPress={() => void handleCreate()} variant="primary" style={styles.half} />
                </View>
              </TactileCard>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 14, gap: 10, paddingBottom: 24 },
  noteTitle: { fontFamily: FontFamilies.black, fontWeight: '900', fontSize: 15, color: Colors.ink },
  noteSub: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 12, color: Colors.inkMuted },
  section: { gap: 8 },
  sectionTitle: { fontFamily: FontFamilies.extraBold, fontWeight: '800', fontSize: 17, color: Colors.ink },
  rowBtns: { flexDirection: 'row', gap: 6 },
  half: { flex: 1 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(35,26,74,0.45)', justifyContent: 'center', padding: 16 },
  modalWrap: { maxWidth: 420, width: '100%', alignSelf: 'center' },
  modalTitle: { fontFamily: FontFamilies.black, fontWeight: '900', fontSize: 18, color: Colors.ink },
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
});
