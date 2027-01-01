# JARVIS System Architecture

JARVIS is a cross-platform, offline-first AI Personal Life Operating System built with Expo SDK 58, Expo Router, TypeScript (strict), Zustand, TanStack Query, Supabase, SQLite (mobile), and IndexedDB (web).

## Layers
1. **Presentation (`app/`, `src/components/`, `src/theme/`)**: Tactile Nunito UI with zero business logic inside screens.
2. **Domain (`src/domain/`)**: Pure TypeScript engines for tasks, scheduling, goals, habits, projects, timetable parsing, and analytics.
3. **AI (`src/ai/`)**: Provider-independent tool calling with approval previews, structured `ai_memory`, and deterministic offline NLU.
4. **Repositories (`src/repositories/`)**: `IDataStore` interface implemented by `SqliteDataStore` (mobile), `IndexedDbDataStore` (web), and `MemoryDataStore` (tests).
5. **Sync & Notifications (`src/sync/`, `src/notifications/`)**: Idempotent outbox with version conflict resolution, plus offline local notifications.
