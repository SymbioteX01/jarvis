import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  GradientBackground,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import { fetchGitHubSummary } from '@/integrations/githubService';
import { createDefaultLeetCodeStats, recordManualLeetCodeSolve } from '@/integrations/leetcodeService';
import { useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';
import { GitHubContributionSummary, LeetCodeStats } from '@/types';

export default function IntegrationsScreen() {
  const router = useRouter();
  const { status: connectivity } = useConnectivityStore();

  const [ghUser, setGhUser] = useState('');
  const [ghData, setGhData] = useState<GitHubContributionSummary | null>(null);
  const [ghError, setGhError] = useState<string | null>(null);
  const [ghLoading, setGhLoading] = useState(false);

  const [lcStats, setLcStats] = useState<LeetCodeStats>(() => createDefaultLeetCodeStats());

  const handleLoadGitHub = async () => {
    setGhError(null);
    setGhLoading(true);
    try {
      const summary = await fetchGitHubSummary(ghUser);
      setGhData(summary);
    } catch (err) {
      setGhError(err instanceof Error ? err.message : 'GitHub fetch failed.');
    } finally {
      setGhLoading(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Developer Integrations"
            subtitle="GitHub & LeetCode"
            connectivity={connectivity}
          />

          <TactileCard variant="white">
            <Text style={styles.cardTitle}>GitHub Activity</Text>
            <TextInput
              value={ghUser}
              onChangeText={setGhUser}
              placeholder="GitHub username"
              autoCapitalize="none"
              style={styles.input}
            />
            <TactileButton
              label={ghLoading ? 'Loading...' : 'Fetch GitHub Repos'}
              onPress={() => void handleLoadGitHub()}
              variant="primary"
            />
            {ghError && <Text style={styles.err}>{ghError}</Text>}
            {ghData && (
              <View style={styles.list}>
                <TactileRow
                  title={`${ghData.username} (${ghData.public_repos} repos)`}
                  subtitle={`${ghData.recent_commits_7d} public commits in last 7 days`}
                  variant="green"
                />
                {ghData.repos.map((r) => (
                  <TactileRow
                    key={r.id}
                    title={r.name}
                    subtitle={r.language ?? 'Repository'}
                    rightText={r.pushed_at.slice(0, 10)}
                    variant="blue"
                  />
                ))}
              </View>
            )}
          </TactileCard>

          <TactileCard variant="white">
            <Text style={styles.cardTitle}>LeetCode Tracker (Manual & Verified)</Text>
            <TactileRow
              title={`Today: ${lcStats.solved_today} / ${lcStats.daily_target}`}
              subtitle={`Total: ${lcStats.total_solved} (E:${lcStats.easy_solved} M:${lcStats.medium_solved} H:${lcStats.hard_solved})`}
              rightText={`${lcStats.current_streak} streak`}
              variant="amber"
            />
            <View style={styles.rowBtns}>
              <TactileButton
                label="+1 Easy"
                onPress={() => setLcStats((s) => recordManualLeetCodeSolve(s, 'easy'))}
                variant="primary"
                style={styles.third}
              />
              <TactileButton
                label="+1 Med"
                onPress={() => setLcStats((s) => recordManualLeetCodeSolve(s, 'medium'))}
                variant="secondary"
                style={styles.third}
              />
              <TactileButton
                label="+1 Hard"
                onPress={() => setLcStats((s) => recordManualLeetCodeSolve(s, 'hard'))}
                variant="danger"
                style={styles.third}
              />
            </View>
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
  cardTitle: { fontFamily: FontFamilies.black, fontWeight: '900', fontSize: 16, color: Colors.ink },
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
  err: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 13, color: Colors.error },
  list: { gap: 8 },
  rowBtns: { flexDirection: 'row', gap: 8 },
  third: { flex: 1 },
});
