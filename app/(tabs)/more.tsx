import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, GradientBackground, TactileRow } from '@/components';
import { useConnectivityStore } from '@/state';

const MORE_ITEMS = [
  { title: 'Goals', subtitle: 'Daily, weekly, monthly & milestone targets', route: '/goals', variant: 'amber' as const },
  { title: 'Habits', subtitle: 'Daily streaks & consistency tracking', route: '/habits', variant: 'green' as const },
  { title: 'College Timetable', subtitle: 'Import CSV/XLSX & manage weekly classes', route: '/timetable', variant: 'blue' as const },
  { title: 'Projects', subtitle: 'Milestones, tasks & deadlines', route: '/projects', variant: 'lavender' as const },
  { title: 'Analytics', subtitle: 'Completion rates, study time & insights', route: '/analytics', variant: 'pink' as const },
  { title: 'Reminders', subtitle: 'Upcoming, missed, snoozed & quiet hours', route: '/reminders', variant: 'amber' as const },
  { title: 'Developer Integrations', subtitle: 'GitHub repositories & LeetCode targets', route: '/integrations', variant: 'blue' as const },
  { title: 'Settings', subtitle: 'Profile, timezone, sync, backup & export', route: '/settings', variant: 'white' as const },
];

export default function MoreHubScreen() {
  const router = useRouter();
  const { status: connectivity } = useConnectivityStore();

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader title="More" subtitle="Life OS modules" connectivity={connectivity} />
          {MORE_ITEMS.map((item) => (
            <TactileRow
              key={item.route}
              title={item.title}
              subtitle={item.subtitle}
              rightText="›"
              variant={item.variant}
              onPress={() => router.push(item.route as never)}
            />
          ))}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 14, gap: 10, paddingBottom: 24 },
});
