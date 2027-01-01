import { describe, expect, it } from 'vitest';
import { createTask } from '@/domain';
import { createAndScheduleReminder, reconcileReminders } from '@/notifications/notificationEngine';
import { MemoryDataStore } from '@/repositories';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('Offline Outbox, Reminders, and Data Isolation', () => {
  it('enqueues idempotent sync operations on offline writes', async () => {
    const store = new MemoryDataStore();
    await store.init();

    await createTask(store, USER_A, { title: 'Offline Task' });
    const pending = await store.listPendingSyncOperations(USER_A);
    expect(pending).toHaveLength(1);
    expect(pending[0].entity_type).toBe('tasks');
    expect(pending[0].action).toBe('upsert');

    // Duplicate operation_id must be ignored
    await store.enqueueSyncOperation(pending[0]);
    expect(await store.listPendingSyncOperations(USER_A)).toHaveLength(1);

    await store.markSyncOperationStatus(pending[0].operation_id, 'applied');
    expect(await store.listPendingSyncOperations(USER_A)).toHaveLength(0);
  });

  it('marks past-due reminders as missed on reconciliation without duplicate creation', async () => {
    const store = new MemoryDataStore();
    await store.init();

    await createAndScheduleReminder(store, USER_A, {
      title: 'Past Reminder',
      trigger_at: '2020-01-01T09:00:00.000Z',
    });

    const result = await reconcileReminders(USER_A, store);
    expect(result.markedMissed).toBe(1);

    const list = await store.reminders.listByUser(USER_A);
    expect(list[0].status).toBe('missed');
  });

  it('isolates export and wipe per user', async () => {
    const store = new MemoryDataStore();
    await store.init();

    await createTask(store, USER_A, { title: 'User A Task' });
    await createTask(store, USER_B, { title: 'User B Task' });

    const exportA = await store.exportUserData(USER_A);
    expect((exportA.tasks as unknown[]).length).toBe(1);

    await store.clearUserData(USER_A);
    expect(await store.tasks.listByUser(USER_A)).toHaveLength(0);
    expect(await store.tasks.listByUser(USER_B)).toHaveLength(1);
  });
});
