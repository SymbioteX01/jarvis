export const AndroidImportance = { HIGH: 4 };
export const SchedulableTriggerInputTypes = { DATE: 'date' };
export function setNotificationHandler() {}
export async function getPermissionsAsync() {
  return { status: 'granted' };
}
export async function requestPermissionsAsync() {
  return { status: 'granted' };
}
export async function setNotificationChannelAsync() {}
export async function scheduleNotificationAsync() {
  return 'mock-notif-id';
}
export async function cancelScheduledNotificationAsync() {}
