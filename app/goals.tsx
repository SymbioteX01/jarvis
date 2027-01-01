import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  EmptyStateCard,
  GradientBackground,
  ProgressBar,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import { createGoal, getGoalPercentage, logGoalProgress } from '@/domain';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';
import { GoalCategory, GoalType } from '@/types';

export default function GoalsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session, profile } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('10');
  const [unit, setUnit] = useState('problems');
  const [goalType, setGoalType] = useState<GoalType>('weekly');
  const [category, setCategory] = useState<GoalCategory>('programming');

  const { data: goals = [] } = useQuery({
    queryKey: ['goals', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      return store.goals.listByUser(userId);
    },
  });

  const handleAdd = async () => {
    if (!title.trim() || !userId) return;
    const store = await getDataStore();
    await createGoal(store, userId, {
      title: title.trim(),
      goal_type: goalType,
      category,
      target_value: Math.max(1, Number(target) || 1),
      unit: unit.trim() || 'units',
    });
    setTitle('');
    setModalOpen(false);
    await queryClient.invalidateQueries({ queryKey: ['goals'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleIncrement = async (goalId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await logGoalProgress(store, userId, goalId, 1);
    await queryClient.invalidateQueries({ queryKey: ['goals'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Goals"
            subtitle={`${profile?.streak_days ?? 0}-day streak • Level ${profile?.level ?? 1}`}
            connectivity={connectivity}
          />

          {goals.length === 0 ? (
            <EmptyStateCard
              title="No goals yet"
              description="Set daily, weekly, monthly, or milestone-based goals across academics, coding, health, or projects."
              actionLabel="New goal"
              onAction={() => setModalOpen(true)}
            />
          ) : (
            goals.map((g) => (
              <TactileCard key={g.id} variant="white">
                <TactileRow
                  title={g.title}
                  subtitle={`${g.goal_type} • ${g.category} • ${g.current_value}/${g.target_value} ${g.unit}`}
                  rightText="+1"
                  variant={g.is_completed ? 'green' : 'amber'}
                  onPress={() => void handleIncrement(g.id)}
                />
                <ProgressBar label={`${g.streak_count} streak`} percentage={getGoalPercentage(g)} />
              </TactileCard>
            ))
          )}

          <View style={styles.rowBtns}>
            <TactileButton label="New goal" onPress={() => setModalOpen(true)} variant="primary" style={styles.half} />
            <TactileButton label="Back" onPress={() => router.back()} variant="white" style={styles.half} />
          </View>
        </ScrollView>

        <Modal visible={modalOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalWrap}>
              <TactileCard variant="white">
                <Text style={styles.modalTitle}>New Goal</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Goal title (e.g. Solve 150 problems)"
                  placeholderTextColor={Colors.inkMuted}
                  style={styles.input}
                />
                <View style={styles.rowBtns}>
                  <TextInput value={target} onChangeText={setTarget} placeholder="Target" keyboardType="numeric" style={[styles.input, styles.half]} />
                  <TextInput value={unit} onChangeText={setUnit} placeholder="Unit" style={[styles.input, styles.half]} />
                </View>
                <View style={styles.rowBtns}>
                  {(['daily', 'weekly', 'monthly'] as GoalType[]).map((t) => (
                    <TactileButton
                      key={t}
                      label={t}
                      onPress={() => setGoalType(t)}
                      variant={goalType === t ? 'purple' : 'white'}
                      style={styles.half}
                    />
                  ))}
                </View>
                <View style={styles.rowBtns}>
                  {(['academic', 'programming', 'health'] as GoalCategory[]).map((c) => (
                    <TactileButton
                      key={c}
                      label={c}
                      onPress={() => setCategory(c)}
                      variant={category === c ? 'secondary' : 'white'}
                      style={styles.half}
                    />
                  ))}
                </View>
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
