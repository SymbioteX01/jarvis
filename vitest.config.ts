import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  define: {
    __DEV__: true,
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['__tests__/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'react-native': path.resolve(__dirname, './__tests__/mocks/react-native.ts'),
      'expo-notifications': path.resolve(__dirname, './__tests__/mocks/expo-notifications.ts'),
      'expo-sqlite': path.resolve(__dirname, './__tests__/mocks/expo-sqlite.ts'),
      'expo-secure-store': path.resolve(__dirname, './__tests__/mocks/expo-secure-store.ts'),
      'expo-speech': path.resolve(__dirname, './__tests__/mocks/expo-speech.ts'),
    },
  },
});
