import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  GradientBackground,
  ProgressBar,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import { computeAnalytics } from '@/domain';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies } from '@/theme';

export default function AnalyticsScreen() {
  const router = useRouter();
  const { session } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';

  const { data: snap } = useQuery({
    queryKey: ['analytics', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      return computeAnalytics(store, userId);
    },
  });

  const maxCount = Math.max(1, ...(snap?.weeklySeries.map((p) => p.completedCount) ?? [1]));

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Progress"
            subtitle="Computed from your real records"
            connectivity={connectivity}
          />

          <TactileCard variant="white">
            <Text style={styles.cardLabel}>Tasks completed per day (this week)</Text>
            <View style={styles.chartRow}>
              {(snap?.weeklySeries ?? []).map((pt) => {
                const height = Math.max(6, Math.round((pt.completedCount / maxCount) * 100));
                return (
                  <View key={pt.date} style={styles.barCol}>
                    <Text style={styles.barVal}>{pt.completedCount}</Text>
                    <View style={[styles.bar, { height }]} />
                    <Text style={styles.barLabel}>{pt.label}</Text>
                  </View>
                );
              })}
            </View>
          </TactileCard>

          <ProgressBar label="Daily completion rate" percentage={snap?.dailyCompletionRatePct ?? 0} />
          <ProgressBar label="Weekly completion rate" percentage={snap?.weeklyCompletionRatePct ?? 0} />
          <ProgressBar label="Monthly consistency (30d)" percentage={snap?.monthlyConsistencyPct ?? 0} />
          <ProgressBar label="Goals completed" percentage={snap?.goalsCompletedPct ?? 0} />

          <TactileRow
            title="Study & coding time (7d)"
            subtitle="From completed academic/coding tasks"
            rightText={`${Math.round((snap?.studyMinutesLast7Days ?? 0) / 60)} h`}
            variant="blue"
          />
          <TactileRow
            title="Missed / overdue tasks"
            subtitle="Pending past scheduled date"
            rightText={String(snap?.missedTasksCount ?? 0)}
            variant={snap?.missedTasksCount ? 'pink' : 'green'}
          />
          <TactileRow
            title="Best habit streak"
            subtitle={`${snap?.activeProjectsCount ?? 0} active projects (${snap?.avgProjectProgressPct ?? 0}% avg)`}
            rightText={`${snap?.bestHabitStreak ?? 0} days`}
            variant="amber"
          />

          <TactileCard variant="lavender">
            <Text style={styles.insightText}>{snap?.insight ?? 'Loading insights...'}</Text>
          </TactileCard>

          <TactileButton label="Back" onPress={() => router.back()} variant="white" />
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 14, gap: 10, paddingBottom: 24 },
  cardLabel: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 13, color: Colors.inkMuted },
  chartRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-end', height: 130, paddingTop: 10 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  barVal: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 11, color: Colors.ink },
  bar: { width: '100%', backgroundColor: Colors.purple, borderRadius: 6 },
  barLabel: { fontFamily: FontFamilies.extraBold, fontWeight: '800', fontSize: 11, color: Colors.ink },
  insightText: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 14, color: Colors.ink },
});
