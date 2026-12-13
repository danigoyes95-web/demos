import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Db } from '../db/adapter';

/** Voz sobria, sin urgencia ni culpa. */
export async function scheduleItemReminder(db: Db, itemId: string): Promise<void> {
  if (Platform.OS === 'web') return; // PWA sin servidor de push: los avisos llegan en la app nativa
  const it = db.get<{ title: string; due_at: number | null; remind: number; done_at: number | null }>(
    'SELECT title,due_at,remind,done_at FROM items WHERE id=?', [itemId]);
  await Notifications.cancelScheduledNotificationAsync(itemId).catch(() => {});
  if (!it || !it.due_at || !it.remind || it.done_at || it.due_at <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: itemId,
    content: { title: it.title, body: 'Cuando puedas.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(it.due_at) },
  });
}
export const cancelItemReminder = (id: string) => Platform.OS === 'web' ? Promise.resolve() : Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
