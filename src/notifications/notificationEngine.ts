import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { v4 as uuidv4 } from 'uuid';
import { getDataStore, IDataStore } from '@/repositories';
import { CreateReminderInput, CreateReminderSchema, Reminder, UserPreferences } from '@/types';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('jarvis-reminders', {
      name: 'JARVIS Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#7B3FF2',
      sound: 'default',
    });
  } catch {
    // Ignore on unsupported environments
  }
}

export async function requestNotificationPermissions(): Promise<{
  granted: boolean;
  platformNote: string;
}> {
  if (Platform.OS === 'web') {
    if (typeof Notification === 'undefined') {
      return {
        granted: false,
        platformNote: 'This browser does not support Web Notifications. In-app reminders remain active.',
      };
    }
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    return {
      granted: perm === 'granted',
      platformNote:
        perm === 'granted'
          ? 'Web notifications enabled while browser is active. For guaranteed offline background delivery, install the Android APK.'
          : 'Web notification permission denied. In-app reminders remain active.',
    };
  }

  await ensureAndroidChannel();

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    status = req.status;
  }

  return {
    granted: status === 'granted',
    platformNote:
      status === 'granted'
        ? 'Offline native reminders enabled.'
        : 'Notification permission not granted. Enable in Android Settings.',
  };
}

export function isWithinQuietHours(date: Date, prefs?: Pick<UserPreferences, 'quiet_hours_start' | 'quiet_hours_end'>): boolean {
  if (!prefs) return false;
  const hhmm = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const { quiet_hours_start: start, quiet_hours_end: end } = prefs;
  if (start <= end) {
    return hhmm >= start && hhmm < end;
  }
  return hhmm >= start || hhmm < end;
}

export async function createAndScheduleReminder(
  store: IDataStore,
  userId: string,
  input: CreateReminderInput
): Promise<Reminder> {
  const parsed = CreateReminderSchema.parse(input);
  const now = new Date().toISOString();
  const triggerDate = new Date(parsed.trigger_at);
  let effectiveTrigger = new Date(triggerDate.getTime() - parsed.lead_minutes * 60 * 1000);
  if (effectiveTrigger.getTime() <= Date.now() && triggerDate.getTime() > Date.now()) {
    effectiveTrigger = triggerDate;
  }

  let localNotificationId: string | null = null;
  const platform: 'android' | 'ios' | 'web' =
    Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web';

  if (Platform.OS !== 'web' && effectiveTrigger.getTime() > Date.now()) {
    try {
      await ensureAndroidChannel();
      localNotificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: `JARVIS: ${parsed.title}`,
          body: parsed.body || 'Scheduled reminder',
          sound: true,
          data: { reminderType: parsed.reminder_type },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: effectiveTrigger,
          channelId: Platform.OS === 'android' ? 'jarvis-reminders' : undefined,
        },
      });
    } catch {
      localNotificationId = null;
    }
  }

  const reminder = await store.reminders.upsert({
    id: uuidv4(),
    user_id: userId,
    title: parsed.title.trim(),
    body: parsed.body.trim(),
    reminder_type: parsed.reminder_type,
    entity_id: parsed.entity_id ?? null,
    trigger_at: parsed.trigger_at,
    lead_minutes: parsed.lead_minutes,
    recurrence_rule: parsed.recurrence_rule ?? null,
    status: 'scheduled',
    snoozed_until: null,
    local_notification_id: localNotificationId,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });

  await store.saveNotificationRecord({
    id: uuidv4(),
    user_id: userId,
    reminder_id: reminder.id,
    platform,
    native_notification_id: localNotificationId,
    state: 'scheduled',
    observed_at: now,
    metadata_json: { effectiveTrigger: effectiveTrigger.toISOString() },
    created_at: now,
  });

  return reminder;
}

export async function snoozeReminder(
  store: IDataStore,
  userId: string,
  reminderId: string,
  minutes: number
): Promise<Reminder> {
  const existing = await store.reminders.getById(userId, reminderId);
  if (!existing) throw new Error('Reminder not found.');

  if (Platform.OS !== 'web' && existing.local_notification_id) {
    try {
      await Notifications.cancelScheduledNotificationAsync(existing.local_notification_id);
    } catch {
      // Ignore if already fired
    }
  }

  const snoozedDate = new Date(Date.now() + minutes * 60 * 1000);
  let newNativeId: string | null = null;
  if (Platform.OS !== 'web') {
    try {
      newNativeId = await Notifications.scheduleNotificationAsync({
        content: { title: existing.title, body: existing.body || 'Snoozed JARVIS Reminder' },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: snoozedDate,
        },
      });
    } catch {
      newNativeId = null;
    }
  }

  const now = new Date().toISOString();
  const updated = await store.reminders.upsert({
    ...existing,
    status: 'snoozed',
    snoozed_until: snoozedDate.toISOString(),
    trigger_at: snoozedDate.toISOString(),
    local_notification_id: newNativeId,
    updated_at: now,
    version: existing.version + 1,
  });

  await store.saveNotificationRecord({
    id: uuidv4(),
    user_id: userId,
    reminder_id: existing.id,
    platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
    native_notification_id: newNativeId,
    state: 'snoozed',
    observed_at: now,
    metadata_json: { minutes },
    created_at: now,
  });

  return updated;
}

export async function completeReminder(
  store: IDataStore,
  userId: string,
  reminderId: string
): Promise<Reminder> {
  const existing = await store.reminders.getById(userId, reminderId);
  if (!existing) throw new Error('Reminder not found.');

  if (Platform.OS !== 'web' && existing.local_notification_id) {
    try {
      await Notifications.cancelScheduledNotificationAsync(existing.local_notification_id);
    } catch {
      // Ignore
    }
  }

  const now = new Date().toISOString();
  const updated = await store.reminders.upsert({
    ...existing,
    status: 'completed',
    updated_at: now,
    version: existing.version + 1,
  });

  await store.saveNotificationRecord({
    id: uuidv4(),
    user_id: userId,
    reminder_id: existing.id,
    platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
    native_notification_id: existing.local_notification_id,
    state: 'completed',
    observed_at: now,
    metadata_json: null,
    created_at: now,
  });

  return updated;
}

/**
 * Reconciles locally persisted reminders on app startup/restart:
 * - Marks past-due uncompleted reminders as 'missed'
 * - Schedules any future 'scheduled' reminders that lack a native notification ID (no duplicates!)
 */
export async function reconcileReminders(userId: string, storeArg?: IDataStore): Promise<{
  markedMissed: number;
  scheduledNative: number;
}> {
  const store = storeArg ?? (await getDataStore());
  const reminders = await store.reminders.listByUser(userId);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  let markedMissed = 0;
  let scheduledNative = 0;

  for (const r of reminders) {
    if (r.status === 'scheduled' || r.status === 'snoozed') {
      const targetMs = new Date(r.trigger_at).getTime();
      if (targetMs < nowMs - 60_000) {
        await store.reminders.upsert({
          ...r,
          status: 'missed',
          updated_at: nowIso,
          version: r.version + 1,
        });
        markedMissed += 1;
      } else if (Platform.OS !== 'web' && !r.local_notification_id && targetMs > nowMs) {
        try {
          const nativeId = await Notifications.scheduleNotificationAsync({
            content: { title: r.title, body: r.body || 'JARVIS Reminder' },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(targetMs),
            },
          });
          await store.reminders.upsert({
            ...r,
            local_notification_id: nativeId,
            updated_at: nowIso,
            version: r.version + 1,
          });
          scheduledNative += 1;
        } catch {
          // Ignore platform scheduling error
        }
      }
    }
  }

  return { markedMissed, scheduledNative };
}

/**
 * Schedules a 5-second test reminder to verify offline local notifications on-device.
 */
export async function scheduleTestNotification(
  store: IDataStore,
  userId: string
): Promise<Reminder> {
  const triggerAt = new Date(Date.now() + 5000).toISOString();
  return createAndScheduleReminder(store, userId, {
    title: 'JARVIS Test Reminder',
    body: 'Offline notifications are working on your device!',
    reminder_type: 'custom',
    trigger_at: triggerAt,
    lead_minutes: 0,
  });
}
