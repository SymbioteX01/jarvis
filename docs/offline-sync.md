# Offline-First Sync Protocol

1. All mutations write to the local operational store first (`SQLite` on mobile, `IndexedDB` on web).
2. Each mutation enqueues a `SyncOperation` with a unique `operation_id` (UUID) and `base_version`.
3. When online, `runSyncCycle()` pushes pending outbox operations idempotently to Supabase.
4. Remote changes newer than `last_successful_sync_at` are pulled and applied only if `remote.version > local.version` (or equal version with newer `updated_at`), preventing stale cloud data from overwriting newer local edits.
