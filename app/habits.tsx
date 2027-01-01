import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  EmptyStateCard,
  GradientBackground,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import { createHabit, getWeekDates, toggleHabitForDate, toISODateString } from '@/domain';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';

export default function HabitsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';
  const todayStr = toISODateString();
  const weekDates = getWeekDates(todayStr);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');

  const { data } = useQuery({
    queryKey: ['habits', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      const [habits, completions] = await Promise.all([
        store.habits.listByUser(userId),
        store.habitCompletions.listByUser(userId),
      ]);
      return { habits, completions };
    },
  });

  const habits = data?.habits ?? [];
  const completions = data?.completions ?? [];

  const handleToggle = async (habitId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await toggleHabitForDate(store, userId, habitId, todayStr);
    await queryClient.invalidateQueries({ queryKey: ['habits'] });
    await queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  const handleAdd = async () => {
    if (!title.trim() || !userId) return;
    const store = await getDataStore();
    await createHabit(store, userId, { title: title.trim() });
    setTitle('');
    setModalOpen(false);
    await queryClient.invalidateQueries({ queryKey: ['habits'] });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Habits"
            subtitle="Tap to keep your streak"
            connectivity={connectivity}
          />

          {habits.length === 0 ? (
            <EmptyStateCard
              title="No habits tracked yet"
              description="Add recurring daily habits like Wake at 06:30, Read 20 pages, or Sleep by 23:00."
              actionLabel="Add habit"
              onAction={() => setModalOpen(true)}
            />
          ) : (
            habits.map((h) => {
              const habitComps = new Set(
                completions.filter((c) => c.habit_id === h.id).map((c) => c.completed_date)
              );
              const dots = weekDates.map((d) => (habitComps.has(d) ? '●' : '○')).join('');
              const doneToday = habitComps.has(todayStr);
              return (
                <TactileRow
                  key={h.id}
                  title={h.title}
                  subtitle={`Streak: ${h.current_streak} (best ${h.best_streak})`}
                  rightText={dots}
                  variant={doneToday ? 'green' : 'amber'}
                  completed={doneToday}
                  onPress={() => void handleToggle(h.id)}
                />
              );
            })
          )}

          <View style={styles.rowBtns}>
            <TactileButton label="Add habit" onPress={() => setModalOpen(true)} variant="primary" style={styles.half} />
            <TactileButton label="Back" onPress={() => router.back()} variant="white" style={styles.half} />
          </View>
        </ScrollView>

        <Modal visible={modalOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalWrap}>
              <TactileCard variant="white">
                <Text style={styles.modalTitle}>New Habit</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Habit title (e.g. Read 20 pages)"
                  placeholderTextColor={Colors.inkMuted}
                  style={styles.input}
                />
                <View style={styles.rowBtns}>
                  <TactileButton label="Cancel" onPress={() => setModalOpen(false)} variant="white" style={styles.half} />
                  <TactileButton label="Save" onPress={() => void handleAdd()} variant="primary" style={styles.half} />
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
  rowBtns: { flexDirection: 'row', gap: 8 },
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
