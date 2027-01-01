import { Link } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientBackground, JarvisLogo, TactileButton, TactileCard } from '@/components';
import { isSupabaseConfigured } from '@/services/supabaseClient';
import { useAuthStore } from '@/state';
import { Colors, FontFamilies, Radii } from '@/theme';

export default function LoginScreen() {
  const { login, continueOfflineLocal, isLoading, error } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localName, setLocalName] = useState('');
  const [localErr, setLocalErr] = useState<string | null>(null);
  const supabaseReady = isSupabaseConfigured();

  const handleLogin = async () => {
    setLocalErr(null);
    if (!email.trim() || !password) {
      setLocalErr('Enter your email and password.');
      return;
    }
    try {
      await login(email, password);
    } catch (e) {
      setLocalErr(e instanceof Error ? e.message : 'Login failed.');
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.brandRow}>
              <JarvisLogo size={56} />
              <View>
                <Text style={styles.brandTitle}>JARVIS</Text>
                <Text style={styles.brandSub}>Plan your life once. Execute every day.</Text>
              </View>
            </View>

            <TactileCard variant="white">
              <Text style={styles.cardHeading}>Sign in</Text>
              {(localErr || error) && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{localErr || error}</Text>
                </View>
              )}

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
                placeholder="Your password"
                placeholderTextColor={Colors.inkMuted}
                secureTextEntry
                style={styles.input}
              />

              <TactileButton
                label={isLoading ? 'Signing in...' : 'Sign in'}
                onPress={handleLogin}
                disabled={isLoading}
                variant="primary"
              />

              <View style={styles.linksRow}>
                <Link href="/(auth)/register" style={styles.link}>
                  Create account
                </Link>
                <Link href="/(auth)/forgot-password" style={styles.link}>
                  Forgot password?
                </Link>
              </View>
            </TactileCard>

            <TactileCard variant="lavender">
              <Text style={styles.cardHeading}>Offline Local Workspace</Text>
              <Text style={styles.helperText}>
                {supabaseReady
                  ? 'Prefer to keep everything on this device only? Start a local workspace.'
                  : 'Supabase is not configured in .env yet. Start an offline local workspace right away with full SQLite/IndexedDB persistence.'}
              </Text>
              <TextInput
                value={localName}
                onChangeText={setLocalName}
                placeholder="Your name (e.g. Aarav)"
                placeholderTextColor={Colors.inkMuted}
                style={styles.input}
              />
              <TactileButton
                label="Continue Offline"
                onPress={() => void continueOfflineLocal(localName || 'Aarav')}
                variant="secondary"
              />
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
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandTitle: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 32,
    color: Colors.ink,
  },
  brandSub: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.inkMuted,
  },
  cardHeading: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 18,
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
  errorBox: {
    backgroundColor: Colors.pinkBg,
    borderWidth: 2,
    borderColor: Colors.pinkBorder,
    borderRadius: Radii.sm,
    padding: 10,
  },
  errorText: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.ink,
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  link: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 13,
    color: Colors.purpleHeader,
  },
  helperText: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 12,
    color: Colors.inkMuted,
  },
});
