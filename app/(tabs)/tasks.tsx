import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  EmptyStateCard,
  GradientBackground,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import {
  completeTask,
  createTask,
  isTaskOverdue,
  reopenTask,
  toISODateString,
} from '@/domain';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';
import { TaskPriority } from '@/types';

export default function TasksScreen() {
  const queryClient = useQueryClient();
  const { session } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';
  const todayStr = toISODateString();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [minutes, setMinutes] = useState('30');
  const [undoTaskId, setUndoTaskId] = useState<string | null>(null);

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      return store.tasks.listByUser(userId);
    },
  });

  const grouped = useMemo(() => {
    const overdue = tasks.filter((t) => isTaskOverdue(t, todayStr));
    const today = tasks.filter(
      (t) =>
        t.status !== 'completed' &&
        t.status !== 'skipped' &&
        !isTaskOverdue(t, todayStr) &&
        (t.scheduled_date === todayStr || !t.scheduled_date)
    );
    const upcoming = tasks.filter(
      (t) =>
        t.status !== 'completed' &&
        t.status !== 'skipped' &&
        t.scheduled_date &&
        t.scheduled_date > todayStr
    );
    const completed = tasks.filter((t) => t.status === 'completed');
    return { overdue, today, upcoming, completed };
  }, [tasks, todayStr]);

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleAdd = async () => {
    if (!title.trim() || !userId) return;
    const store = await getDataStore();
    await createTask(store, userId, {
      title: title.trim(),
      priority,
      estimated_minutes: Math.max(5, Number(minutes) || 30),
      scheduled_date: todayStr,
    });
    setTitle('');
    setModalOpen(false);
    await invalidateAll();
  };

  const handleComplete = async (taskId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await completeTask(store, userId, taskId);
    setUndoTaskId(taskId);
    setTimeout(() => setUndoTaskId((cur) => (cur === taskId ? null : cur)), 5000);
    await useAuthStore.getState().refreshProfile();
    await invalidateAll();
  };

  const handleUndo = async (taskId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await reopenTask(store, userId, taskId);
    setUndoTaskId(null);
    await invalidateAll();
  };

  const handleDelete = async (taskId: string, taskTitle: string) => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && !window.confirm(`Delete "${taskTitle}"?`)) return;
      const store = await getDataStore();
      await store.tasks.softDelete(userId, taskId);
      await invalidateAll();
      return;
    }
    Alert.alert('Delete task', `Delete "${taskTitle}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const store = await getDataStore();
          await store.tasks.softDelete(userId, taskId);
          await invalidateAll();
        },
      },
    ]);
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Tasks"
            subtitle="Saved locally • Syncs automatically"
            connectivity={connectivity}
          />

          {undoTaskId && (
            <TactileRow
              title="Task completed (+XP)"
              subtitle="Tap to undo within 5 seconds"
              rightText="Undo"
              variant="green"
              onPress={() => void handleUndo(undoTaskId)}
            />
          )}

          {tasks.length === 0 && (
            <EmptyStateCard
              title="No tasks yet"
              description="Create your first task or ask JARVIS in natural language."
              actionLabel="Add task"
              onAction={() => setModalOpen(true)}
            />
          )}

          {grouped.overdue.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Overdue</Text>
              {grouped.overdue.map((t) => (
                <TactileRow
                  key={t.id}
                  title={t.title}
                  subtitle={`${t.priority} • ${t.scheduled_date ?? 'Overdue'}`}
                  rightText="Done"
                  variant="pink"
                  onPress={() => void handleComplete(t.id)}
                />
              ))}
            </View>
          )}

          {grouped.today.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Today</Text>
              {grouped.today.map((t) => (
                <TactileRow
                  key={t.id}
                  title={t.title}
                  subtitle={`${t.priority} • ${t.estimated_minutes} min`}
                  rightAction={
                    <View style={styles.rowActions}>
                      <TactileButton label="Done" onPress={() => void handleComplete(t.id)} variant="primary" />
                      <TactileButton label="Del" onPress={() => void handleDelete(t.id, t.title)} variant="danger" />
                    </View>
                  }
                  variant="amber"
                />
              ))}
            </View>
          )}

          {grouped.upcoming.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Upcoming</Text>
              {grouped.upcoming.map((t) => (
                <TactileRow
                  key={t.id}
                  title={t.title}
                  subtitle={`${t.priority} • ${t.scheduled_date}`}
                  rightText="Done"
                  variant="blue"
                  onPress={() => void handleComplete(t.id)}
                />
              ))}
            </View>
          )}

          {grouped.completed.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Completed</Text>
              {grouped.completed.slice(0, 5).map((t) => (
                <TactileRow
                  key={t.id}
                  title={t.title}
                  subtitle="Completed"
                  rightText="Undo"
                  variant="green"
                  completed
                  onPress={() => void handleUndo(t.id)}
                />
              ))}
            </View>
          )}

          <TactileButton label="Add task" onPress={() => setModalOpen(true)} variant="primary" />
        </ScrollView>

        <Modal visible={modalOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalWrap}>
              <TactileCard variant="white">
                <Text style={styles.modalTitle}>New Task</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Task title"
                  placeholderTextColor={Colors.inkMuted}
                  style={styles.input}
                />
                <View style={styles.rowActions}>
                  {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => (
                    <TactileButton
                      key={p}
                      label={p}
                      onPress={() => setPriority(p)}
                      variant={priority === p ? 'purple' : 'white'}
                      style={styles.flexBtn}
                    />
                  ))}
                </View>
                <TextInput
                  value={minutes}
                  onChangeText={setMinutes}
                  placeholder="Duration (minutes)"
                  keyboardType="numeric"
                  style={styles.input}
                />
                <View style={styles.rowActions}>
                  <TactileButton label="Cancel" onPress={() => setModalOpen(false)} variant="white" style={styles.flexBtn} />
                  <TactileButton label="Create" onPress={() => void handleAdd()} variant="primary" style={styles.flexBtn} />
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
  section: { gap: 8 },
  sectionTitle: { fontFamily: FontFamilies.extraBold, fontWeight: '800', fontSize: 17, color: Colors.ink },
  rowActions: { flexDirection: 'row', gap: 6 },
  flexBtn: { flex: 1 },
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
