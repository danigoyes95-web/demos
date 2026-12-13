import type { Db } from '../db/adapter';
import { complete, uncomplete, sections } from './checklist';

export interface WidgetRow { id: string; title: string; starred: boolean; done: boolean }
export interface WidgetSnapshot { listId: string; listName: string; rows: WidgetRow[]; pending: number; total: number }

/** Lo único que lee cualquier instancia de widget. Pequeño, plano y barato. */
export function snapshot(db: Db, listId: string, limit: number, now = Date.now()): WidgetSnapshot {
  const name = db.get<{ name: string }>('SELECT name FROM lists WHERE id=?', [listId])?.name ?? 'Hoy';
  const s = sections(db, listId, now);
  const rows: WidgetRow[] = [
    ...s.mine.map((i) => ({ id: i.id, title: i.title, starred: !!i.starred, done: false })),
    ...s.done.slice(0, 3).map((i) => ({ id: i.id, title: i.title, starred: !!i.starred, done: true })),
  ];
  return { listId, listName: name, rows: rows.slice(0, limit), pending: s.mine.length, total: s.mine.length + s.done.length };
}

/** Acción del widget sin abrir la app: alterna y devuelve el snapshot nuevo. Misma lógica que la app. */
export function widgetToggle(db: Db, itemId: string, listId: string, limit: number, now = Date.now()): WidgetSnapshot {
  const it = db.get<{ done_at: number | null }>('SELECT done_at FROM items WHERE id=?', [itemId]);
  if (it) (it.done_at ? uncomplete(db, itemId, now) : complete(db, itemId, now));
  return snapshot(db, listId, limit, now);
}
