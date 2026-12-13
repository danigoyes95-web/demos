import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { getDb } from '../db/expoDb';
import { HoyWidget, WIDGETS } from './android/HoyWidget';

/** Re-renderiza todas las instancias de widget (S/M/L) tras cualquier cambio en la app. */
export async function refreshWidgets(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const db = getDb();
  const listId = db.get<{ value: string }>("SELECT value FROM settings WHERE key='widget_list'")?.value ?? 'hoy';
  await Promise.all(Object.entries(WIDGETS).map(([name, cfg]) =>
    requestWidgetUpdate({ widgetName: name, renderWidget: () => HoyWidget({ db, listId, size: cfg.size, limit: cfg.limit }) }).catch(() => {})));
}
