import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  CurrentQuestCard,
  EmptyStateCard,
  GradientBackground,
  ProgressBar,
  StatPill,
  TactileButton,
  TactileCard,
  TactileNotificationBanner,
  TactileRow,
} from '@/components';
import {
  completeTask,
  createTask,
  formatHumanDate,
  getGoalPercentage,
  getGreetingForHour,
  parseHHMM,
  toggleEventCompletion,
  toISODateString,
} from '@/domain';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';

export default function TodayDashboardScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session, profile } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';

  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickMinutes, setQuickMinutes] = useState('30');

  const now = new Date();
  const todayStr = toISODateString(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const { data } = useQuery({
    queryKey: ['dashboard', userId, todayStr],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      const [tasks, events, goals, reminders] = await Promise.all([
        store.tasks.listByUser(userId),
        store.events.listByUser(userId),
        store.goals.listByUser(userId),
        store.reminders.listByUser(userId),
      ]);
      return { tasks, events, goals, reminders };
    },
  });

  const dashboard = useMemo(() => {
    const tasks = data?.tasks ?? [];
    const events = (data?.events ?? [])
      .filter((e) => e.event_date === todayStr)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
    const goals = data?.goals ?? [];

    const currentEvent =
      events.find((e) => currentHHMM >= e.start_time && currentHHMM < e.end_time) ?? null;
    const nextEvent = events.find((e) => e.start_time > currentHHMM) ?? null;

    const todayTasks = tasks.filter(
      (t) => t.scheduled_date === todayStr || (!t.scheduled_date && t.status !== 'completed')
    );
    const pendingTasks = todayTasks.filter((t) => t.status !== 'completed' && t.status !== 'skipped');
    const completedTasks = todayTasks.filter((t) => t.status === 'completed');

    const totalPlanItems = events.length + todayTasks.length;
    const donePlanItems =
      events.filter((e) => e.is_completed).length + completedTasks.length;
    const dailyPct = totalPlanItems > 0 ? Math.round((donePlanItems / totalPlanItems) * 100) : 0;

    const deadlines = tasks
      .filter((t) => t.deadline && t.status !== 'completed')
      .sort((a, b) => (a.deadline ?? '').localeCompare(b.deadline ?? ''))
      .slice(0, 3);

    return {
      events,
      currentEvent,
      nextEvent,
      pendingTasks,
      completedTasks,
      goals: goals.slice(0, 3),
      deadlines,
      nextReminder: (data?.reminders ?? []).find((r) => r.status === 'scheduled' || r.status === 'snoozed') ?? null,
      dailyPct,
      donePlanItems,
      totalPlanItems,
    };
  }, [data, todayStr, currentHHMM]);

  const handleQuickAdd = async () => {
    if (!quickTitle.trim() || !userId) return;
    const store = await getDataStore();
    await createTask(store, userId, {
      title: quickTitle.trim(),
      scheduled_date: todayStr,
      estimated_minutes: Math.max(5, Number(quickMinutes) || 30),
    });
    setQuickTitle('');
    setQuickTaskOpen(false);
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  const handleCompleteTask = async (taskId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await completeTask(store, userId, taskId);
    await useAuthStore.getState().refreshProfile();
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  const handleToggleEventDone = async (eventId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await toggleEventCompletion(store, userId, eventId);
    await useAuthStore.getState().refreshProfile();
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    await queryClient.invalidateQueries({ queryKey: ['events'] });
  };

  const greeting = `${getGreetingForHour(now.getHours())}, ${profile?.full_name || session?.fullName || 'Scholar'}`;
  const activeTitle = dashboard.currentEvent?.title ?? dashboard.nextEvent?.title ?? dashboard.pendingTasks[0]?.title ?? null;
  const minsLeft = dashboard.currentEvent
    ? Math.max(0, parseHHMM(dashboard.currentEvent.end_time) - currentMinutes)
    : dashboard.nextEvent
    ? Math.max(0, parseHHMM(dashboard.nextEvent.start_time) - currentMinutes)
    : 0;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title={greeting}
            subtitle={`${formatHumanDate(todayStr)} • ${currentHHMM}`}
            connectivity={connectivity}
          />

          <View style={styles.statsRow}>
            <StatPill value={profile?.streak_days ?? 0} label="day streak" variant="amber" />
            <StatPill value={`Lv ${profile?.level ?? 1}`} label="scholar" variant="green" />
            <StatPill value={profile?.coins ?? 0} label="coins" variant="blue" />
          </View>

          {dashboard.nextReminder && (
            <TactileNotificationBanner
              title={dashboard.nextReminder.title}
              detail={dashboard.nextReminder.body || `Reminder at ${dashboard.nextReminder.trigger_at.slice(11, 16)}`}
              actionLabel="Open"
              variant="amber"
              onAction={() => router.push('/reminders')}
            />
          )}

          {activeTitle ? (
            <CurrentQuestCard
              eyebrow={
                dashboard.currentEvent
                  ? `Current quest, +${dashboard.currentEvent.xp_reward} XP`
                  : dashboard.nextEvent
                  ? 'Up next'
                  : 'Recommended focus'
              }
              title={activeTitle}
              detailLine1={
                dashboard.currentEvent
                  ? `Until ${dashboard.currentEvent.end_time}${dashboard.currentEvent.location ? `, ${dashboard.currentEvent.location}` : ''}`
                  : dashboard.nextEvent
                  ? `Starts at ${dashboard.nextEvent.start_time}`
                  : `${dashboard.pendingTasks[0]?.estimated_minutes ?? 30} min task`
              }
              detailLine2={
                dashboard.currentEvent && dashboard.nextEvent
                  ? `Next: ${dashboard.nextEvent.title}, ${dashboard.nextEvent.start_time}`
                  : undefined
              }
              countdownValue={String(minsLeft)}
              countdownUnit={dashboard.currentEvent ? 'min left' : dashboard.nextEvent ? 'min to start' : 'min'}
              primaryLabel="Open Plan"
              onPrimaryPress={() => router.push('/(tabs)/plan')}
              secondaryLabel="Ask JARVIS"
              onSecondaryPress={() => router.push('/(tabs)/jarvis')}
            />
          ) : (
            <EmptyStateCard
              title="Your day is open"
              description="No classes or tasks scheduled for today yet. Add a task, import your college timetable, or ask JARVIS to plan your day."
              actionLabel="Add first task"
              onAction={() => setQuickTaskOpen(true)}
            />
          )}

          <ProgressBar
            label={`Today's plan (${dashboard.donePlanItems} of ${dashboard.totalPlanItems} done)`}
            percentage={dashboard.dailyPct}
          />

          {dashboard.events.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Today's timetable</Text>
              {dashboard.events.slice(0, 4).map((ev, idx) => (
                <TactileRow
                  key={ev.id}
                  title={ev.title}
                  subtitle={`${ev.start_time} - ${ev.end_time} • ${ev.is_completed ? 'Done' : ev.classification}${ev.location ? ` • ${ev.location}` : ''}`}
                  completed={ev.is_completed}
                  rightAction={
                    <TactileButton
                      label={ev.is_completed ? 'Undo' : 'Done'}
                      onPress={() => void handleToggleEventDone(ev.id)}
                      variant={ev.is_completed ? 'white' : 'primary'}
                    />
                  }
                  variant={ev.is_completed ? 'green' : idx % 2 === 0 ? 'amber' : 'blue'}
                />
              ))}
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Pending tasks ({dashboard.pendingTasks.length})
            </Text>
            {dashboard.pendingTasks.length === 0 ? (
              <TactileRow
                title="All caught up on tasks"
                subtitle="Tap Add task below when something comes up"
                rightText="0 left"
                variant="green"
              />
            ) : (
              dashboard.pendingTasks.slice(0, 4).map((task) => (
                <TactileRow
                  key={task.id}
                  title={task.title}
                  subtitle={`${task.priority} priority • ${task.estimated_minutes} min`}
                  rightText="Complete"
                  variant="amber"
                  onPress={() => void handleCompleteTask(task.id)}
                />
              ))
            )}
          </View>

          {dashboard.goals.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Goal progress</Text>
              {dashboard.goals.map((g) => (
                <TactileRow
                  key={g.id}
                  title={g.title}
                  subtitle={`${g.current_value} of ${g.target_value} ${g.unit}`}
                  rightText={`${getGoalPercentage(g)}%`}
                  variant="lavender"
                  onPress={() => router.push('/goals')}
                />
              ))}
            </View>
          )}

          {dashboard.deadlines.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Upcoming deadlines</Text>
              {dashboard.deadlines.map((d) => (
                <TactileRow
                  key={d.id}
                  title={d.title}
                  subtitle="Deadline"
                  rightText={d.deadline?.slice(0, 10) ?? ''}
                  variant="pink"
                  onPress={() => router.push('/(tabs)/tasks')}
                />
              ))}
            </View>
          )}

          <View style={styles.bottomActions}>
            <TactileButton
              label="Add task"
              onPress={() => setQuickTaskOpen(true)}
              variant="primary"
              style={styles.halfBtn}
            />
            <TactileButton
              label="Ask JARVIS"
              onPress={() => router.push('/(tabs)/jarvis')}
              variant="secondary"
              style={styles.halfBtn}
            />
          </View>
        </ScrollView>

        <Modal visible={quickTaskOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCardWrap}>
              <TactileCard variant="white">
                <Text style={styles.modalTitle}>Quick Task</Text>
                <TextInput
                  value={quickTitle}
                  onChangeText={setQuickTitle}
                  placeholder="What do you need to do?"
                  placeholderTextColor={Colors.inkMuted}
                  style={styles.input}
                  autoFocus
                />
                <TextInput
                  value={quickMinutes}
                  onChangeText={setQuickMinutes}
                  placeholder="Estimated minutes (e.g. 30)"
                  placeholderTextColor={Colors.inkMuted}
                  keyboardType="numeric"
                  style={styles.input}
                />
                <View style={styles.bottomActions}>
                  <TactileButton
                    label="Cancel"
                    onPress={() => setQuickTaskOpen(false)}
                    variant="white"
                    style={styles.halfBtn}
                  />
                  <TactileButton
                    label="Save Task"
                    onPress={() => void handleQuickAdd()}
                    variant="primary"
                    style={styles.halfBtn}
                  />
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
  scroll: {
    padding: 14,
    gap: 10,
    paddingBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  section: {
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 17,
    color: Colors.ink,
  },
  bottomActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  halfBtn: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(35, 26, 74, 0.45)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCardWrap: {
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  modalTitle: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 18,
    color: Colors.ink,
  },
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
