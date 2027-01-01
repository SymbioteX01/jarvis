# JARVIS — AI Personal Life Operating System

> **"Plan your life once. Let JARVIS help you execute it every day."**

JARVIS is a cross-platform (Android, iOS, Desktop Web, Mobile Web), offline-first AI personal life management system built with **Expo SDK + Expo Router + TypeScript (strict) + Supabase + SQLite / IndexedDB**.

## Architecture

- **UI (`app/`, `src/components/`, `src/theme/`)**: Responsive mobile 5-tab bar (`Today`, `Plan`, `JARVIS`, `Tasks`, `More`) and desktop sidebar (`>= 960px`) using the tactile Nunito design system. Zero business logic inside screen components.
- **Domain Engines (`src/domain/`)**: Pure TypeScript modules for tasks/XP/subtasks, conflict-aware scheduling with version history, goals & habit streaks, CSV/XLSX timetable parsing, project milestones, and real-record analytics.
- **AI Layer (`src/ai/`)**: Provider-independent AI service with structured tool calling, approval-required schedule previews, persistent `ai_memory`, and deterministic offline NLU fallback.
- **Local Storage (`src/repositories/`)**: Storage-agnostic `IDataStore` backed by `expo-sqlite` on Android/iOS, `idb` (IndexedDB) on Web, and `MemoryDataStore` in automated tests.
- **Sync & Notifications (`src/sync/`, `src/notifications/`)**: Persistent outbox with idempotent `operation_id`s, version-aware conflict resolution, and offline native local notifications via `expo-notifications`.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Supabase project URL and anon key (optional — you can also use **Continue Offline** on the login screen):
   ```bash
   cp .env.example .env
   ```
3. Apply SQL migrations in `supabase/migrations/0001..0010` to your Supabase PostgreSQL database.
4. Run typecheck and automated tests:
   ```bash
   npm run typecheck
   npm test
   ```

## Running & Building

- **Web dev**: `npm run web`
- **Production Web / PWA export**: `npm run export:web` (outputs static bundle to `dist/`)
- **Android APK (installable)**: `npx eas build --platform android --profile preview`
- **Android AAB (Play Store)**: `npx eas build --platform android --profile production`
- **iOS build**: `npx eas build --platform ios --profile production`

## GitHub Contribution Graph

![SymbioteX01 GitHub Contribution Graph](https://ghchart.rshah.org/7B3FF2/SymbioteX01)

