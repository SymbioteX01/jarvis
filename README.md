<a id="readme-top"></a>

<div align="center">

<img src="public/logo.svg" alt="JARVIS Logo" width="84" height="84" />

# JARVIS

**Plan your life once. Let JARVIS help you execute it every day.**

An offline-first, cross-platform **AI Personal Life Operating System** built for Android, iOS, Desktop Web, and Mobile Web — unifying natural-language AI scheduling, college timetable importing, tasks, goals, habits, projects, native offline reminders, and real-record analytics.

<br />

[![Live Site](https://img.shields.io/badge/Live%20Site-jarvis--lilac--ten--58.vercel.app-7B3FF2?style=for-the-badge&logo=vercel&logoColor=white)](https://jarvis-lilac-ten-58.vercel.app)
[![Install App](https://img.shields.io/badge/Install%20App-PWA%20%26%20Android%20APK-FF4F9A?style=for-the-badge&logo=android&logoColor=white)](#install-jarvis-app)
[![Tests](https://img.shields.io/badge/Tests-12%20Suites%20%C2%B7%2041%20Passed-1FA855?style=for-the-badge&logo=vitest&logoColor=white)](#testing-and-verification)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict%20Mode-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#architecture)
[![Commits](https://img.shields.io/badge/Commits-500%2B-E8A000?style=for-the-badge&logo=git&logoColor=white)](#github-contribution-graph)

[![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=flat-square&logo=react&logoColor=0B1F3A)](https://reactnative.dev)
[![Expo](https://img.shields.io/badge/Expo%20SDK-58-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=0B1F3A)](https://supabase.com)
[![SQLite](https://img.shields.io/badge/SQLite-Mobile%20Offline-003B57?style=flat-square&logo=sqlite&logoColor=white)](https://docs.expo.dev/versions/latest/sdk/sqlite/)
[![IndexedDB](https://img.shields.io/badge/IndexedDB-Web%20Offline-7B3FF2?style=flat-square&logo=googlechrome&logoColor=white)](https://github.com/jakearchibald/idb)
[![Vitest](https://img.shields.io/badge/Vitest-5.1-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev)
[![PWA](https://img.shields.io/badge/PWA-Installable-5A0FC8?style=flat-square&logo=pwa&logoColor=white)](public/manifest.json)

</div>

---

## Install JARVIS App

Anyone can install JARVIS directly from this repository:

| Platform | How to Install | Link |
| :--- | :--- | :--- |
| **Android / iOS / Desktop (PWA)** | Open in Chrome, Edge, or Safari and tap **Install App / Add to Home Screen** | [**Launch & Install JARVIS Web App**](https://jarvis-lilac-ten-58.vercel.app) |
| **Android Native APK** | Download from GitHub Releases or trigger the **Android EAS Build** workflow (`preview` profile) | [**GitHub Releases & APK Workflow**](https://github.com/SymbioteX01/jarvis/actions/workflows/android-release.yml) |

---

## Live Preview & Screenshots

> **Live Web Deployment:** https://jarvis-lilac-ten-58.vercel.app

| Today Dashboard | JARVIS AI Assistant | Calendar & Auto-Planner |
| :---: | :---: | :---: |
| <img src="docs/screenshots/dashboard.png" alt="JARVIS Today Dashboard" width="100%" /> | <img src="docs/screenshots/assistant.png" alt="JARVIS AI Assistant" width="100%" /> | <img src="docs/screenshots/calendar.png" alt="JARVIS Calendar and Auto-Planner" width="100%" /> |

---

## Core Capabilities

- **Today Dashboard (`app/(tabs)/index.tsx`)**: Highlights your current quest with a live countdown, next scheduled activity, daily completion progress bar, pending tasks, upcoming deadlines, and quick task creation.
- **JARVIS AI + Offline NLU (`src/ai/`)**: Supports structured tool calling with schedule-preview approval cards (`Add to plan` / `Cancel`), persistent `ai_memory`, and deterministic offline NLU parsing for tasks, reminders, goals, and rescheduling when disconnected.
- **Conflict-Aware Scheduling Engine (`src/domain/scheduling/`)**: Protects fixed commitments (such as college classes), detects overlapping intervals, suggests free slots with break buffers, auto-plans pending tasks, and records schedule version history.
- **College Timetable Importer (`src/domain/timetable/`)**: Parses CSV, XLSX, and structured text rows, previews extracted lectures/labs/breaks before saving, and generates recurring weekly fixed calendar events.
- **Offline-First Persistence & Sync (`src/repositories/`, `src/sync/`)**: Storage-agnostic `IDataStore` backed by **Expo SQLite** on Android/iOS and **IndexedDB** on Web, paired with an idempotent sync outbox and version-aware conflict resolution.
- **Native Offline Reminders (`src/notifications/`)**: Schedules on-device local notifications via `expo-notifications` with quiet hours, snoozing, observable delivery records, and startup reconciliation.
- **Goals, Habits, Projects & Analytics (`src/domain/`)**: Tracks daily/weekly/monthly/milestone goals, habit streaks, project milestones, GitHub & LeetCode developer activity, and real-record personal analytics with zero fabricated stats.

---

## Architecture

| Layer | Directory | Responsibility |
| :--- | :--- | :--- |
| **Presentation** | `app/`, `src/components/`, `src/theme/` | Cross-platform Expo Router screens, responsive 5-tab mobile bar & desktop sidebar, tactile Nunito UI components |
| **Domain Engines** | `src/domain/` | Pure TypeScript logic for tasks, scheduling, goals, habits, projects, timetable parsing, and analytics |
| **AI Services** | `src/ai/`, `supabase/functions/` | Provider-independent tool calling, approval previews, structured memory, and deterministic offline NLU |
| **Repositories** | `src/repositories/` | `IDataStore` interface with `SqliteDataStore` (mobile), `IndexedDbDataStore` (web), and `MemoryDataStore` (tests) |
| **Sync & Alerts** | `src/sync/`, `src/notifications/` | Idempotent outbox sync engine and offline native notification scheduler/reconciler |
| **Database** | `supabase/migrations/` | 23 normalized PostgreSQL tables with UUIDs, indexes, triggers, and strict per-user RLS (`auth.uid() = user_id`) |

---

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment (optional for offline-only mode)**
   ```bash
   cp .env.example .env
   ```
   Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`, then apply migrations in `supabase/migrations/0001..0010` to your Supabase project.
   *You can also launch immediately in **Continue Offline** mode without a server.*
3. **Run locally**
   ```bash
   npm run web      # Web / Desktop browser
   npm run android  # Android emulator or device
   npm run ios      # iOS simulator (macOS)
   ```

---

## Testing and Verification

| Check | Command | Result |
| :--- | :--- | :--- |
| **TypeScript Strict Check** | `npm run typecheck` | `tsc --noEmit` — 0 errors |
| **Automated Test Suite** | `npm test` | **12 suites · 40 tests passed** (Vitest) |
| **Production Web Export** | `npm run export:web` | Static PWA bundle exported to `dist/` |

### Mobile & PWA Builds

- **Android APK (Installable):** `npx eas build --platform android --profile preview`
- **Android AAB (Play Store):** `npx eas build --platform android --profile production`
- **iOS Build:** `npx eas build --platform ios --profile production`
- **Web / PWA:** `npm run export:web` (includes `public/manifest.json`, `public/sw.js`, and `vercel.json`)

---

## GitHub Contribution Graph

![SymbioteX01 GitHub Contribution Graph](https://ghchart.rshah.org/7B3FF2/SymbioteX01)
