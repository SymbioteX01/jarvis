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
import { addMilestone, createProject, toggleMilestone } from '@/domain';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';

export default function ProjectsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [milestoneTitle, setMilestoneTitle] = useState('');

  const { data } = useQuery({
    queryKey: ['projects', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      const [projects, milestones] = await Promise.all([
        store.projects.listByUser(userId),
        store.milestones.listByUser(userId),
      ]);
      return { projects, milestones };
    },
  });

  const projects = data?.projects ?? [];
  const milestones = data?.milestones ?? [];

  const handleCreate = async () => {
    if (!title.trim() || !userId) return;
    const store = await getDataStore();
    const proj = await createProject(store, userId, { title: title.trim() });
    if (milestoneTitle.trim()) {
      await addMilestone(store, userId, proj.id, milestoneTitle.trim());
    }
    setTitle('');
    setMilestoneTitle('');
    setModalOpen(false);
    await queryClient.invalidateQueries({ queryKey: ['projects'] });
  };

  const handleToggleMilestone = async (milestoneId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await toggleMilestone(store, userId, milestoneId);
    await queryClient.invalidateQueries({ queryKey: ['projects'] });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Projects"
            subtitle={`${projects.length} active`}
            connectivity={connectivity}
          />

          {projects.length === 0 ? (
            <EmptyStateCard
              title="No projects yet"
              description="Track milestones, deadlines, notes, and linked tasks for your builds."
              actionLabel="New project"
              onAction={() => setModalOpen(true)}
            />
          ) : (
            projects.map((p) => {
              const pMilestones = milestones.filter((m) => m.project_id === p.id);
              return (
                <TactileCard key={p.id} variant="white">
                  <ProgressBar label={p.title} percentage={p.progress_pct} />
                  {pMilestones.map((m) => (
                    <TactileRow
                      key={m.id}
                      title={m.title}
                      subtitle={m.is_completed ? 'Milestone done' : 'Tap to complete'}
                      rightText={m.due_date ?? ''}
                      variant={m.is_completed ? 'green' : 'amber'}
                      completed={m.is_completed}
                      onPress={() => void handleToggleMilestone(m.id)}
                    />
                  ))}
                </TactileCard>
              );
            })
          )}

          <View style={styles.rowBtns}>
            <TactileButton label="New project" onPress={() => setModalOpen(true)} variant="primary" style={styles.half} />
            <TactileButton label="Back" onPress={() => router.back()} variant="white" style={styles.half} />
          </View>
        </ScrollView>

        <Modal visible={modalOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalWrap}>
              <TactileCard variant="white">
                <Text style={styles.modalTitle}>New Project</Text>
                <TextInput value={title} onChangeText={setTitle} placeholder="Project title" style={styles.input} />
                <TextInput value={milestoneTitle} onChangeText={setMilestoneTitle} placeholder="First milestone (optional)" style={styles.input} />
                <View style={styles.rowBtns}>
                  <TactileButton label="Cancel" onPress={() => setModalOpen(false)} variant="white" style={styles.half} />
                  <TactileButton label="Create" onPress={() => void handleCreate()} variant="primary" style={styles.half} />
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
