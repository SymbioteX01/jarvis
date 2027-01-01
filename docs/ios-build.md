# iOS Compatibility & Build Guide

JARVIS maintains full iOS compatibility across `expo-router`, `expo-sqlite`, `expo-notifications`, `expo-secure-store`, and `SafeAreaProvider`.

## Building for iOS (macOS or EAS Cloud)
```bash
eas build --platform ios --profile production
```
Ensure `ios.bundleIdentifier` (`com.jarvis.lifeos`) is registered in Apple Developer Portal.
