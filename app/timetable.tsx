import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
  parseTimetableCSV,
  parseTimetableXLSX,
  saveTimetableAndGenerateEvents,
  toISODateString,
} from '@/domain';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';
import { TimetableEntryInput } from '@/types';

const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function TimetableScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';

  const [semester, setSemester] = useState('Semester 4');
  const [csvDraft, setCsvDraft] = useState('');
  const [previewEntries, setPreviewEntries] = useState<TimetableEntryInput[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['timetable', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      const [timetables, entries] = await Promise.all([
        store.timetables.listByUser(userId),
        store.timetableEntries.listByUser(userId),
      ]);
      return { timetables, entries };
    },
  });

  const handlePickFile = async () => {
    setStatusMsg(null);
    const res = await DocumentPicker.getDocumentAsync({
      type: [
        'text/csv',
        'text/plain',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/pdf',
        'image/*',
      ],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];

    try {
      const response = await fetch(asset.uri);
      if (asset.name.toLowerCase().endsWith('.xlsx')) {
        const buf = await response.arrayBuffer();
        const parsed = parseTimetableXLSX(buf);
        setPreviewEntries(parsed.entries);
        setWarnings(parsed.warnings);
      } else if (asset.name.toLowerCase().endsWith('.csv') || asset.mimeType?.startsWith('text/')) {
        const text = await response.text();
        setCsvDraft(text);
        const parsed = parseTimetableCSV(text);
        setPreviewEntries(parsed.entries);
        setWarnings(parsed.warnings);
      } else {
        setStatusMsg(
          `Selected "${asset.name}". For PDF/image OCR, paste or verify rows below before saving.`
        );
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to read selected file.');
    }
  };

  const handleParseDraft = () => {
    const parsed = parseTimetableCSV(csvDraft);
    setPreviewEntries(parsed.entries);
    setWarnings(parsed.warnings);
  };

  const handleSaveTimetable = async () => {
    if (previewEntries.length === 0 || !userId) return;
    const store = await getDataStore();
    const res = await saveTimetableAndGenerateEvents(
      store,
      userId,
      {
        name: `${semester} Timetable`,
        semester,
        effectiveFrom: toISODateString(),
        weeksAhead: 2,
      },
      previewEntries
    );
    setPreviewEntries([]);
    setCsvDraft('');
    setStatusMsg(`Saved ${res.entries.length} classes and generated ${res.generatedEvents.length} calendar blocks.`);
    await queryClient.invalidateQueries({ queryKey: ['timetable'] });
    await queryClient.invalidateQueries({ queryKey: ['events'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const savedEntries = data?.entries ?? [];

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppHeader
            title="Timetable"
            subtitle={data?.timetables[0]?.semester || semester}
            connectivity={connectivity}
          />

          <TactileCard variant="white">
            <Text style={styles.cardTitle}>Import College Timetable (CSV / XLSX / PDF / Image)</Text>
            <TextInput
              value={semester}
              onChangeText={setSemester}
              placeholder="Semester name"
              style={styles.input}
            />
            <TactileButton label="Pick Timetable File" onPress={() => void handlePickFile()} variant="secondary" />
            <Text style={styles.helper}>
              Or paste rows (Day, Subject, Start, End, Type, Room):
            </Text>
            <TextInput
              value={csvDraft}
              onChangeText={setCsvDraft}
              multiline
              placeholder={'Mon, Data Structures, 10:00, 11:00, lecture, Room 204\nMon, DBMS Lab, 11:15, 13:15, lab, Lab 3'}
              placeholderTextColor={Colors.inkMuted}
              style={styles.textArea}
            />
            <TactileButton label="Preview Timetable" onPress={handleParseDraft} variant="primary" />
            {statusMsg && <Text style={styles.status}>{statusMsg}</Text>}
            {warnings.map((w, i) => (
              <Text key={i} style={styles.warn}>{w}</Text>
            ))}
          </TactileCard>

          {previewEntries.length > 0 && (
            <TactileCard variant="lavender">
              <Text style={styles.cardTitle}>Preview ({previewEntries.length} classes)</Text>
              {previewEntries.map((e, i) => (
                <TactileRow
                  key={i}
                  title={`${DAY_NAMES[e.day_of_week]} • ${e.subject}`}
                  subtitle={`${e.entry_type}${e.classroom ? ` • ${e.classroom}` : ''}`}
                  rightText={`${e.start_time}-${e.end_time}`}
                  variant="amber"
                />
              ))}
              <TactileButton label="Confirm & Save Timetable" onPress={() => void handleSaveTimetable()} variant="primary" />
            </TactileCard>
          )}

          {savedEntries.length === 0 && previewEntries.length === 0 ? (
            <EmptyStateCard
              title="No timetable saved yet"
              description="Import a CSV/XLSX file or paste your weekly schedule above."
            />
          ) : (
            savedEntries.map((e) => (
              <TactileRow
                key={e.id}
                title={`${DAY_NAMES[e.day_of_week]} • ${e.subject}`}
                subtitle={`${e.entry_type}${e.classroom ? ` • ${e.classroom}` : ''}`}
                rightText={`${e.start_time}-${e.end_time}`}
                variant={e.entry_type === 'lab' ? 'green' : e.entry_type === 'break' ? 'blue' : 'amber'}
              />
            ))
          )}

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
  helper: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 12, color: Colors.inkMuted },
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
  textArea: {
    minHeight: 88,
    backgroundColor: Colors.white,
    borderWidth: 3,
    borderColor: Colors.purple,
    borderRadius: Radii.button,
    padding: 10,
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.ink,
    textAlignVertical: 'top',
  },
  status: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 13, color: Colors.success },
  warn: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 12, color: Colors.error },
});
