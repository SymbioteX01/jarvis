# Native & Web Notification Architecture

- **Android & iOS**: Uses `expo-notifications` to schedule local notifications on-device. Scheduled reminders persist across app restarts and work without internet. `reconcileReminders()` runs on startup to mark past-due uncompleted reminders as `missed` and schedule any unscheduled future reminders without duplicates.
- **Web / PWA**: Uses the Web Notification API when permitted while the browser is active, and transparently informs users that browsers cannot guarantee offline background execution.
