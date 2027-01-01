import { Link } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientBackground, JarvisLogo, TactileButton, TactileCard } from '@/components';
import { useAuthStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';

export default function ForgotPasswordScreen() {
  const { recoverPassword, isLoading } = useAuthStore();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleRecover = async () => {
    setErr(null);
    setStatus(null);
    if (!email.trim()) {
      setErr('Enter your account email.');
      return;
    }
    try {
      await recoverPassword(email);
      setStatus('Password recovery email sent! Check your inbox.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not send recovery email.');
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandRow}>
            <JarvisLogo size={48} />
            <Text style={styles.brandTitle}>Reset Password</Text>
          </View>
          <TactileCard variant="white">
            {err && <Text style={styles.err}>{err}</Text>}
            {status && <Text style={styles.ok}>{status}</Text>}
            <Text style={styles.label}>Account Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={Colors.inkMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />
            <TactileButton
              label={isLoading ? 'Sending...' : 'Send Recovery Link'}
              onPress={handleRecover}
              disabled={isLoading}
              variant="primary"
            />
            <Link href="/(auth)/login" style={styles.link}>
              Back to Sign in
            </Link>
          </TactileCard>
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
    gap: 16,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandTitle: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 22,
    color: Colors.ink,
  },
  label: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.ink,
  },
  input: {
    height: 46,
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
  ok: { fontFamily: FontFamilies.bold, fontWeight: '700', fontSize: 13, color: Colors.success },
  link: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 13,
    color: Colors.purpleHeader,
    textAlign: 'center',
  },
});
