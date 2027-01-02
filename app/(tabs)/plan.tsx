import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  EmptyStateCard,
  GradientBackground,
  SegmentedControl,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import {
  generateDailySchedule,
  getMonthDates,
  getWeekDates,
  scheduleEventSafe,
  toggleEventCompletion,
  toISODateString,
} from '@/domain';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii, tactileSurface } from '@/theme';

const DAY_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function PlanCalendarScreen() {
  const queryClient = useQueryClient();
  const { session, preferences } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';

  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('day');
  const [selectedDate, setSelectedDate] = useState(toISODateString());
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('17:00');
  const [conflictNote, setConflictNote] = useState<string | null>(null);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const monthDates = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return getMonthDates(y, m - 1);
  }, [selectedDate]);

  const { data: events = [] } = useQuery({
    queryKey: ['events', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      return store.events.listByUser(userId);
    },
  });

  const dayEvents = useMemo(
    () =>
      events
        .filter((e) => e.event_date === selectedDate)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [events, selectedDate]
  );

  const handleCreateEvent = async () => {
    if (!title.trim() || !userId) return;
    setConflictNote(null);
    const store = await getDataStore();
    const res = await scheduleEventSafe(
      store,
      userId,
      {
        title: title.trim(),
        event_date: selectedDate,
        start_time: startTime,
        end_time: endTime,
        classification: 'flexible',
      },
      { prefs: preferences ?? undefined }
    );
    if (!res.event) {
      const alts = res.conflictReport.suggestedAlternatives
        .map((s) => `${s.startTime}-${s.endTime}`)
        .join(', ');
      setConflictNote(
        `Conflicts with ${res.conflictReport.conflictingEvents.map((e) => e.title).join(', ')}.${
          alts ? ` Free slots: ${alts}` : ''
        }`
      );
      return;
    }
    setTitle('');
    setAddOpen(false);
    await queryClient.invalidateQueries({ queryKey: ['events'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleAutoPlan = async () => {
    if (!userId) return;
    const store = await getDataStore();
    await generateDailySchedule(store, userId, selectedDate, preferences ?? undefined);
    await queryClient.invalidateQueries({ queryKey: ['events'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleToggleEventDone = async (eventId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await toggleEventCompletion(store, userId, eventId);
    await useAuthStore.getState().refreshProfile();
    await queryClient.invalidateQueries({ queryKey: ['events'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Calendar"
            subtitle={selectedDate}
            connectivity={connectivity}
          />

          <SegmentedControl
            options={[
              { label: 'Day', value: 'day' },
              { label: 'Week', value: 'week' },
              { label: 'Month', value: 'month' },
            ]}
            selected={viewMode}
            onChange={setViewMode}
          />

          <View style={styles.weekStrip}>
            {weekDates.map((d, idx) => {
              const active = d === selectedDate;
              return (
                <Pressable
                  key={d}
                  onPress={() => setSelectedDate(d)}
                  style={[
                    styles.dayPill,
                    tactileSurface(
                      active ? Colors.purple : Colors.white,
                      Colors.purple,
                      Radii.button
                    ),
                  ]}
                >
                  <Text style={[styles.dayLetter, active && styles.activeText]}>
                    {DAY_SHORT[idx]}
                  </Text>
                  <Text style={[styles.dayNum, active && styles.activeText]}>
                    {d.slice(8, 10)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {viewMode === 'month' && (
            <TactileCard variant="white">
              <Text style={styles.sectionTitle}>Month overview</Text>
              <View style={styles.monthGrid}>
                {monthDates.map((d) => {
                  const hasEvents = events.some((e) => e.event_date === d);
                  const active = d === selectedDate;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => {
                        setSelectedDate(d);
                        setViewMode('day');
                      }}
                      style={[
                        styles.monthCell,
                        active && styles.monthCellActive,
                      ]}
                    >
                      <Text style={[styles.monthCellText, active && styles.activeText]}>
                        {Number(d.slice(8, 10))}
                      </Text>
                      {hasEvents && <View style={styles.eventDot} />}
                    </Pressable>
                  );
                })}
              </View>
            </TactileCard>
          )}

          {viewMode === 'week' && (
            <View style={styles.list}>
              {weekDates.map((d) => {
                const count = events.filter((e) => e.event_date === d).length;
                return (
                  <TactileRow
                    key={d}
                    title={d}
                    subtitle={count === 0 ? 'Open day' : `${count} scheduled block${count > 1 ? 's' : ''}`}
                    rightText="View"
                    variant={count > 0 ? 'blue' : 'white'}
                    onPress={() => {
                      setSelectedDate(d);
                      setViewMode('day');
                    }}
                  />
                );
              })}
            </View>
          )}

          {viewMode === 'day' && (
            <View style={styles.list}>
              {dayEvents.length === 0 ? (
                <EmptyStateCard
                  title="No blocks scheduled"
                  description="Tap Add block or Auto-plan day to place pending tasks into free slots."
                  actionLabel="Auto-plan day"
                  onAction={() => void handleAutoPlan()}
                />
              ) : (
                dayEvents.map((ev, idx) => (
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
                    variant={
                      ev.is_completed
                        ? 'green'
                        : ev.is_protected
                        ? 'amber'
                        : idx % 2 === 0
                        ? 'blue'
                        : 'lavender'
                    }
                  />
                ))
              )}
            </View>
          )}

          <View style={styles.actionsRow}>
            <TactileButton
              label="Add block"
              onPress={() => {
                setConflictNote(null);
                setAddOpen(true);
              }}
              variant="primary"
              style={styles.halfBtn}
            />
            <TactileButton
              label="Auto-plan day"
              onPress={() => void handleAutoPlan()}
              variant="secondary"
              style={styles.halfBtn}
            />
          </View>
        </ScrollView>

        <Modal visible={addOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalWrap}>
              <TactileCard variant="white">
                <Text style={styles.sectionTitle}>New Schedule Block ({selectedDate})</Text>
                {conflictNote && <Text style={styles.errText}>{conflictNote}</Text>}
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Activity title"
                  placeholderTextColor={Colors.inkMuted}
                  style={styles.input}
                />
                <View style={styles.actionsRow}>
                  <TextInput
                    value={startTime}
                    onChangeText={setStartTime}
                    placeholder="Start HH:MM"
                    style={[styles.input, styles.halfBtn]}
                  />
                  <TextInput
                    value={endTime}
                    onChangeText={setEndTime}
                    placeholder="End HH:MM"
                    style={[styles.input, styles.halfBtn]}
                  />
                </View>
                <View style={styles.actionsRow}>
                  <TactileButton label="Cancel" onPress={() => setAddOpen(false)} variant="white" style={styles.halfBtn} />
                  <TactileButton label="Save" onPress={() => void handleCreateEvent()} variant="primary" style={styles.halfBtn} />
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
  weekStrip: { flexDirection: 'row', gap: 6 },
  dayPill: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  dayLetter: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 11, color: Colors.inkMuted },
  dayNum: { fontFamily: FontFamilies.black, fontWeight: '900', fontSize: 14, color: Colors.ink },
  activeText: { color: Colors.inkInverse },
  list: { gap: 8 },
  sectionTitle: { fontFamily: FontFamilies.black, fontWeight: '900', fontSize: 16, color: Colors.ink },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  monthCell: {
    width: '12.5%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: Colors.bgTop,
  },
  monthCellActive: { backgroundColor: Colors.purple },
  monthCellText: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 12, color: Colors.ink },
  eventDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.questEnd, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 10 },
  halfBtn: { flex: 1 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(35,26,74,0.45)', justifyContent: 'center', padding: 16 },
  modalWrap: { maxWidth: 420, width: '100%', alignSelf: 'center' },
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
  errText: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 13, color: Colors.error },
});
