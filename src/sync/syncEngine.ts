import { getDataStore, IDataStore } from '@/repositories';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabaseClient';
import { useConnectivityStore } from '@/state';
import { SyncableEntity, SyncEntityType, SyncOperation } from '@/types';

const SYNCABLE_TABLES: SyncEntityType[] = [
  'profiles',
  'user_preferences',
  'goals',
  'goal_progress',
  'habits',
  'habit_completions',
  'projects',
  'milestones',
  'tasks',
  'subtasks',
  'timetables',
  'timetable_entries',
  'events',
  'reminders',
  'conversations',
  'messages',
  'ai_memory',
  'integrations',
];

export interface SyncRunResult {
  pushed: number;
  pulled: number;
  conflictsResolved: number;
  errors: string[];
}

function shouldAcceptRemote(local: SyncableEntity | null, remote: SyncableEntity): boolean {
  if (!local) return true;
  if (remote.version > local.version) return true;
  if (remote.version === local.version && remote.updated_at > local.updated_at) return true;
  return false;
}

/**
 * Runs a full bidirectional offline-first sync cycle:
 * 1. Push pending local outbox operations idempotently by operation_id.
 * 2. Pull remote updates newer than last_successful_sync_at without overwriting newer local records.
 */
export async function runSyncCycle(
  userId: string,
  storeArg?: IDataStore
): Promise<SyncRunResult> {
  const store = storeArg ?? (await getDataStore());
  const conn = useConnectivityStore.getState();
  const result: SyncRunResult = { pushed: 0, pulled: 0, conflictsResolved: 0, errors: [] };

  if (conn.manualOfflineMode) {
    return result;
  }

  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return result;
  }

  conn.setStatus('SYNCING');
  const pending = await store.listPendingSyncOperations(userId);

  // 1. Push outbox
  for (const op of pending) {
    try {
      await pushSingleOperation(client, op);
      await store.markSyncOperationStatus(op.operation_id, 'applied', null);
      result.pushed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync push failed';
      await store.markSyncOperationStatus(op.operation_id, 'failed', msg);
      result.errors.push(msg);
    }
  }

  // 2. Pull remote changes
  const meta = await store.getSyncMetadata(userId);
  const since = meta.last_successful_sync_at ?? '1970-01-01T00:00:00.000Z';

  for (const table of SYNCABLE_TABLES) {
    const repo = store.getRepository(table);
    if (!repo) continue;

    try {
      const { data, error } = await client
        .from(table)
        .select('*')
        .eq('user_id', userId)
        .gt('updated_at', since);

      if (error) {
        result.errors.push(`${table}: ${error.message}`);
        continue;
      }

      if (data && Array.isArray(data)) {
        for (const remoteRow of data as SyncableEntity[]) {
          const localRow = (await repo.getById(userId, remoteRow.id)) as SyncableEntity | null;
          if (shouldAcceptRemote(localRow, remoteRow)) {
            await repo.upsert(remoteRow as never, false);
            result.pulled += 1;
          } else if (localRow) {
            result.conflictsResolved += 1;
          }
        }
      }
    } catch (err) {
      result.errors.push(err instanceof Error ? err.message : `Pull failed on ${table}`);
    }
  }

  const nowIso = new Date().toISOString();
  const remaining = await store.listPendingSyncOperations(userId);
  if (result.errors.length === 0) {
    await store.setSyncMetadata(userId, {
      last_successful_sync_at: nowIso,
      pending_count: remaining.length,
      last_error: null,
    });
    conn.setStatus('ONLINE');
    conn.setSyncStats({
      lastSyncedAt: nowIso,
      pendingSyncCount: remaining.length,
      lastSyncError: null,
    });
  } else {
    await store.setSyncMetadata(userId, {
      last_successful_sync_at: meta.last_successful_sync_at,
      pending_count: remaining.length,
      last_error: result.errors[0],
    });
    conn.setStatus('SYNC_ERROR');
    conn.setSyncStats({
      pendingSyncCount: remaining.length,
      lastSyncError: result.errors[0],
    });
  }

  return result;
}

async function pushSingleOperation(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  op: SyncOperation
): Promise<void> {
  // Record idempotency key in sync_operations first
  await client.from('sync_operations').upsert(
    {
      id: op.id,
      user_id: op.user_id,
      operation_id: op.operation_id,
      entity_type: op.entity_type,
      entity_id: op.entity_id,
      action: op.action,
      payload_json: op.payload_json,
      base_version: op.base_version,
      device_id: op.device_id,
      status: 'applied',
      applied_at: new Date().toISOString(),
    },
    { onConflict: 'operation_id' }
  );

  // Check remote version to prevent overwriting newer cloud state with stale data
  const { data: existingRemote } = await client
    .from(op.entity_type)
    .select('version, updated_at')
    .eq('id', op.entity_id)
    .eq('user_id', op.user_id)
    .maybeSingle();

  if (existingRemote && existingRemote.version > op.base_version) {
    // Cloud is strictly newer; skip overwrite so pull step reconciles cleanly
    return;
  }

  const { error } = await client.from(op.entity_type).upsert(op.payload_json, {
    onConflict: 'id',
  });
  if (error) {
    throw new Error(error.message);
  }
}
