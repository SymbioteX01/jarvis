import { Link } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientBackground, JarvisLogo, TactileButton, TactileCard } from '@/components';
import { useAuthStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';

export default function RegisterScreen() {
  const { register, isLoading } = useAuthStore();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleRegister = async () => {
    setErr(null);
    setMessage(null);
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setErr('Enter your name, valid email, and a password of at least 6 characters.');
      return;
    }
    try {
      const res = await register(email, password, fullName);
      if (res.requiresEmailConfirmation) {
        setMessage('Account created! Check your email to confirm your address before signing in.');
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Registration failed.');
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.brandRow}>
              <JarvisLogo size={48} />
              <Text style={styles.brandTitle}>Create JARVIS Account</Text>
            </View>

            <TactileCard variant="white">
              {err && <Text style={styles.err}>{err}</Text>}
              {message && <Text style={styles.ok}>{message}</Text>}

              <Text style={styles.label}>Full Name</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Aarav"
                placeholderTextColor={Colors.inkMuted}
                style={styles.input}
              />

              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={Colors.inkMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />

              <Text style={styles.label}>Password</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Min 6 characters"
                placeholderTextColor={Colors.inkMuted}
                secureTextEntry
                style={styles.input}
              />

              <TactileButton
                label={isLoading ? 'Creating...' : 'Create Account'}
                onPress={handleRegister}
                disabled={isLoading}
                variant="primary"
              />

              <Link href="/(auth)/login" style={styles.link}>
                Already have an account? Sign in
              </Link>
            </TactileCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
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
  err: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.error,
  },
  ok: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.success,
  },
  link: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 13,
    color: Colors.purpleHeader,
    textAlign: 'center',
  },
});
