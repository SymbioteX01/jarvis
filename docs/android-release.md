# Android Release & Installation Guide

## Prerequisites
- Expo account & EAS CLI (`npm install -g eas-cli`)
- `eas login`

## Build Commands
- **Development Build**: `eas build --platform android --profile development`
- **Installable APK (Preview)**: `eas build --platform android --profile preview`
- **Production AAB (Google Play)**: `eas build --platform android --profile production`

## Installing the APK
Download the `.apk` artifact from the EAS build dashboard or GitHub Actions release and install on any Android 8.0+ device.
