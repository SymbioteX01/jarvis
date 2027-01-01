import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { v4 as uuidv4 } from 'uuid';
import {
  approvePendingAction,
  processUserMessage,
  rejectPendingAction,
} from '@/ai';
import {
  AppHeader,
  GradientBackground,
  TactileButton,
  TactileCard,
  TactileRow,
} from '@/components';
import { getDataStore } from '@/repositories';
import { useAuthStore, useConnectivityStore } from '@/state';
import { Colors, FontFamilies, Radii, tactileSurface } from '@/theme';

export default function JarvisAssistantScreen() {
  const queryClient = useQueryClient();
  const { session, preferences } = useAuthStore();
  const { status: connectivity } = useConnectivityStore();
  const userId = session?.userId ?? '';
  const isOnline = connectivity === 'ONLINE' && !session?.isOfflineLocalAccount;

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const { data: conversationState } = useQuery({
    queryKey: ['jarvis-chat', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const store = await getDataStore();
      const convs = await store.conversations.listByUser(userId);
      let conv = convs[0];
      if (!conv) {
        const now = new Date().toISOString();
        conv = await store.conversations.upsert({
          id: uuidv4(),
          user_id: userId,
          title: 'JARVIS Assistant',
          last_message_at: now,
          version: 1,
          deleted_at: null,
          created_at: now,
          updated_at: now,
        });
      }
      const allMsgs = await store.messages.listByUser(userId);
      const messages = allMsgs
        .filter((m) => m.conversation_id === conv.id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
      return { conversationId: conv.id, messages };
    },
  });

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || !userId || !conversationState?.conversationId || sending) return;
    setSending(true);
    if (!textOverride) setInput('');
    try {
      const store = await getDataStore();
      await processUserMessage(store, {
        userId,
        conversationId: conversationState.conversationId,
        userText: text,
        isOnline,
        requireApproval: preferences?.ai_require_approval ?? true,
      });
      await queryClient.invalidateQueries({ queryKey: ['jarvis-chat'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['goals'] });
    } finally {
      setSending(false);
    }
  };

  const handleApprove = async (messageId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await approvePendingAction(store, userId, messageId);
    await queryClient.invalidateQueries({ queryKey: ['jarvis-chat'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await queryClient.invalidateQueries({ queryKey: ['events'] });
    await queryClient.invalidateQueries({ queryKey: ['goals'] });
  };

  const handleReject = async (messageId: string) => {
    if (!userId) return;
    const store = await getDataStore();
    await rejectPendingAction(store, userId, messageId);
    await queryClient.invalidateQueries({ queryKey: ['jarvis-chat'] });
  };

  const messages = conversationState?.messages ?? [];

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.container}>
          <AppHeader
            title="JARVIS"
            subtitle={isOnline ? 'Cloud AI + Tool Calling' : 'Offline NLU Mode'}
            connectivity={connectivity}
          />

          <ScrollView style={styles.chatScroll} contentContainerStyle={styles.chatContent}>
            {messages.length === 0 && (
              <TactileCard variant="white">
                <Text style={styles.emptyTitle}>Ask JARVIS anything about your day</Text>
                <Text style={styles.emptySub}>
                  Try: "Create a daily DSA practice session", "Tomorrow I have an assignment submission", or "Show me everything I have to complete today".
                </Text>
              </TactileCard>
            )}

            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <View key={msg.id} style={styles.msgGroup}>
                  <View
                    style={[
                      styles.bubble,
                      isUser ? styles.userBubble : styles.assistantBubble,
                    ]}
                  >
                    <Text style={styles.bubbleText}>{msg.content}</Text>
                    {!isUser && (
                      <Text style={styles.modeTag}>
                        {msg.mode === 'cloud' ? 'Cloud AI' : 'Offline NLU'}
                      </Text>
                    )}
                  </View>

                  {msg.pending_action_json && msg.action_status === 'pending_approval' && (
                    <TactileCard variant="white">
                      <Text style={styles.previewLabel}>Schedule preview</Text>
                      <TactileRow
                        title={msg.pending_action_json.previewLabel}
                        subtitle={msg.pending_action_json.previewDetail}
                        rightText="New"
                        variant="amber"
                      />
                      {msg.pending_action_json.conflicts.length > 0 && (
                        <Text style={styles.conflictText}>
                          Conflict: {msg.pending_action_json.conflicts.join(', ')}
                        </Text>
                      )}
                      <View style={styles.rowBtns}>
                        <TactileButton
                          label="Add to plan"
                          onPress={() => void handleApprove(msg.id)}
                          variant="primary"
                          style={styles.halfBtn}
                        />
                        <TactileButton
                          label="Cancel"
                          onPress={() => void handleReject(msg.id)}
                          variant="secondary"
                          style={styles.halfBtn}
                        />
                      </View>
                    </TactileCard>
                  )}
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.rowBtns}>
            <TactileButton
              label="Plan my day"
              onPress={() => void sendMessage('Show me everything I have to complete today')}
              variant="secondary"
              style={styles.halfBtn}
            />
            <TactileButton
              label="Weekly goals"
              onPress={() => void sendMessage('How many of my weekly goals have I completed?')}
              variant="secondary"
              style={styles.halfBtn}
            />
          </View>

          <View style={styles.inputRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Message JARVIS..."
              placeholderTextColor={Colors.inkMuted}
              onSubmitEditing={() => void sendMessage()}
              style={[styles.input, tactileSurface(Colors.white, Colors.purple, Radii.button)]}
            />
            <TactileButton
              label={sending ? '...' : 'Send'}
              onPress={() => void sendMessage()}
              disabled={sending}
              variant="primary"
            />
          </View>
        </View>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: 14, gap: 10 },
  chatScroll: { flex: 1 },
  chatContent: { gap: 10, paddingBottom: 12 },
  emptyTitle: { fontFamily: FontFamilies.black, fontWeight: '900', fontSize: 16, color: Colors.ink },
  emptySub: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 13, color: Colors.inkMuted },
  msgGroup: { gap: 8 },
  bubble: {
    maxWidth: '86%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: Colors.lavenderBg,
    borderWidth: 2,
    borderColor: Colors.purple,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.white,
    borderWidth: 3,
    borderColor: Colors.purple,
  },
  bubbleText: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.ink,
  },
  modeTag: {
    marginTop: 4,
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 10,
    color: Colors.inkMuted,
  },
  previewLabel: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.inkMuted,
  },
  conflictText: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 12,
    color: Colors.error,
  },
  rowBtns: { flexDirection: 'row', gap: 8 },
  halfBtn: { flex: 1 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 14,
    color: Colors.ink,
  },
});
