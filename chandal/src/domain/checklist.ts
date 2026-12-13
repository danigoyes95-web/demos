import type { Db } from '../db/adapter';
import { DAY_MS, uid } from './util';
import { nextOccurrence, type Rule } from './recurrence';

export type Control = 'mine' | 'not_mine';
export interface Item {
  id: string; list_id: string; title: string; note: string | null; sort: number; starred: number;
  control: Control; due_at: number | null; remind: number; done_at: number | null;
  recur_id: string | null; spawned_from: string | null; action: string | null; linked_tx_id: string | null;
  created_at: number; updated_at: number;
}

/** Cada línea = un ítem. Quita viñetas, casillas markdown y numeración. "!" al inicio = estrella. */
export function parseLines(text: string): { title: string; starred: boolean }[] {
  return text
    .split(/\r?\n/)
    .map((raw) => {
      let s = raw.trim();
      s = s.replace(/^(?:[-*•·▪◦–—]\s*)?(?:\[[ xX]?\]\s*)?/, '');
      s = s.replace(/^\d{1,2}[.)]\s+/, '');
      const starred = /^!\s*/.test(s);
      if (starred) s = s.replace(/^!\s*/, '');
      return { title: s.trim(), starred };
    })
    .filter((x) => x.title.length > 0);
}

export function addItem(db: Db, listId: string, title: string, opts: Partial<Pick<Item,
  'note' | 'starred' | 'control' | 'due_at' | 'action' | 'linked_tx_id'>> = {}, now = Date.now()): string {
  const t = title.trim();
  if (!t) throw new Error('título vacío');
  const id = uid();
  const top = db.get<{ m: number | null }>('SELECT MIN(sort) m FROM items WHERE list_id=? AND done_at IS NULL', [listId]);
  const sort = (top?.m ?? 1) - 1; // arriba de todo
  db.run(
    `INSERT INTO items (id,list_id,title,note,sort,starred,control,due_at,action,linked_tx_id,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [id, listId, t, opts.note ?? null, sort, opts.starred ?? 0, opts.control ?? 'mine', opts.due_at ?? null,
      opts.action ?? null, opts.linked_tx_id ?? null, now, now],
  );
  return id;
}

/** Pegado de varias líneas. La primera línea queda primero. */
export function addMany(db: Db, listId: string, text: string, now = Date.now()): string[] {
  const lines = parseLines(text);
  return db.tx(() => {
    const top = db.get<{ m: number | null }>('SELECT MIN(sort) m FROM items WHERE list_id=? AND done_at IS NULL', [listId]);
    const start = (top?.m ?? 1) - lines.length;
    return lines.map((l, i) => {
      const id = addItem(db, listId, l.title, { starred: l.starred ? 1 : 0 }, now);
      db.run('UPDATE items SET sort=? WHERE id=?', [start + i, id]);
      return id;
    });
  });
}

export interface Completion { id: string; spawnedId: string | null; undo(): void }

/** Marca hecho. Si repite, crea la siguiente ocurrencia. `undo()` revierte ambas cosas (ventana de 5 s en UI). */
export function complete(db: Db, id: string, now = Date.now()): Completion {
  let spawnedId: string | null = null;
  db.tx(() => {
    const it = db.get<Item>('SELECT * FROM items WHERE id=?', [id]);
    if (!it || it.done_at) return;
    db.run('UPDATE items SET done_at=?, updated_at=? WHERE id=?', [now, now, id]);
    if (it.recur_id) {
      const rule = db.get<Rule>('SELECT freq,interval_n,days_mask FROM recurrences WHERE id=?', [it.recur_id]);
      if (rule) {
        const base = it.due_at ?? now;
        let next = nextOccurrence(base, rule);
        while (next <= now) next = nextOccurrence(next, rule); // no acumular atrasadas
        spawnedId = uid();
        db.run(
          `INSERT INTO items (id,list_id,title,note,sort,starred,control,due_at,remind,recur_id,spawned_from,action,created_at,updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [spawnedId, it.list_id, it.title, it.note, it.sort, it.starred, it.control, next, it.remind, it.recur_id, id, it.action, now, now],
        );
        const subs = db.all<{ title: string; sort: number }>('SELECT title,sort FROM subtasks WHERE item_id=?', [id]);
        subs.forEach((s) => db.run('INSERT INTO subtasks (id,item_id,title,sort) VALUES (?,?,?,?)', [uid(), spawnedId, s.title, s.sort]));
      }
    }
  });
  return {
    id, spawnedId,
    undo: () => db.tx(() => {
      db.run('UPDATE items SET done_at=NULL, updated_at=? WHERE id=?', [Date.now(), id]);
      if (spawnedId) db.run('DELETE FROM items WHERE id=? AND done_at IS NULL', [spawnedId]);
    }),
  };
}

export function uncomplete(db: Db, id: string, now = Date.now()): void {
  db.run('UPDATE items SET done_at=NULL, updated_at=? WHERE id=?', [now, id]);
}

export function setControl(db: Db, id: string, c: Control): void {
  db.run('UPDATE items SET control=?, updated_at=? WHERE id=?', [c, Date.now(), id]);
}
export function toggleStar(db: Db, id: string): void {
  db.run('UPDATE items SET starred = 1 - starred, updated_at=? WHERE id=?', [Date.now(), id]);
}
export function moveToList(db: Db, id: string, listId: string): void {
  const top = db.get<{ m: number | null }>('SELECT MIN(sort) m FROM items WHERE list_id=? AND done_at IS NULL', [listId]);
  db.run('UPDATE items SET list_id=?, sort=?, updated_at=? WHERE id=?', [listId, (top?.m ?? 1) - 1, Date.now(), id]);
}
export function removeItem(db: Db, id: string): void { db.run('DELETE FROM items WHERE id=?', [id]); }

export function setRecurrence(db: Db, itemId: string, rule: Rule | null): void {
  db.tx(() => {
    const cur = db.get<{ recur_id: string | null }>('SELECT recur_id FROM items WHERE id=?', [itemId]);
    if (cur?.recur_id) db.run('DELETE FROM recurrences WHERE id=?', [cur.recur_id]);
    if (!rule) { db.run('UPDATE items SET recur_id=NULL WHERE id=?', [itemId]); return; }
    const rid = uid();
    db.run('INSERT INTO recurrences (id,freq,interval_n,days_mask) VALUES (?,?,?,?)', [rid, rule.freq, rule.interval_n, rule.days_mask]);
    db.run('UPDATE items SET recur_id=? WHERE id=?', [rid, itemId]);
  });
}

/** Subtareas */
export function addSubtask(db: Db, itemId: string, title: string): string {
  const id = uid();
  const m = db.get<{ m: number | null }>('SELECT MAX(sort) m FROM subtasks WHERE item_id=?', [itemId]);
  db.run('INSERT INTO subtasks (id,item_id,title,sort) VALUES (?,?,?,?)', [id, itemId, title.trim(), (m?.m ?? 0) + 1]);
  return id;
}
export function toggleSubtask(db: Db, id: string, now = Date.now()): void {
  db.run('UPDATE subtasks SET done_at = CASE WHEN done_at IS NULL THEN ? ELSE NULL END WHERE id=?', [now, id]);
}

/** Reordenar: coloca `id` entre sus nuevos vecinos sin renumerar toda la lista. */
export function reorder(db: Db, id: string, prevId: string | null, nextId: string | null): void {
  const s = (x: string | null) => (x ? db.get<{ sort: number }>('SELECT sort FROM items WHERE id=?', [x])?.sort : undefined);
  const a = s(prevId), b = s(nextId);
  let v: number;
  if (a === undefined && b === undefined) return;
  else if (a === undefined) v = (b as number) - 1;
  else if (b === undefined) v = a + 1;
  else v = (a + b) / 2;
  db.run('UPDATE items SET sort=?, updated_at=? WHERE id=?', [v, Date.now(), id]);
}

/** Completados antiguos se limpian solos (ttlDays configurable). Devuelve cuántos. */
export function cleanupCompleted(db: Db, ttlDays: number, now = Date.now()): number {
  if (ttlDays <= 0) return 0;
  return db.run('DELETE FROM items WHERE done_at IS NOT NULL AND done_at < ?', [now - ttlDays * DAY_MS]).changes;
}

export interface Sections { mine: Item[]; notMine: Item[]; done: Item[] }
/** "No depende de mí" va aparte. Orden: estrella primero, luego orden manual. */
export function sections(db: Db, listId: string, now = Date.now()): Sections {
  const eod = new Date(now); eod.setHours(23, 59, 59, 999);
  // Ítems repetidos de mañana en adelante no aparecen hoy (los pendientes sin fecha o vencidos sí).
  const rows = db.all<Item>(
    `SELECT * FROM items WHERE list_id=? AND (done_at IS NOT NULL OR due_at IS NULL OR due_at <= ?)
     ORDER BY (done_at IS NOT NULL), starred DESC, sort ASC`, [listId, eod.getTime()]);
  return {
    mine: rows.filter((r) => !r.done_at && r.control === 'mine'),
    notMine: rows.filter((r) => !r.done_at && r.control === 'not_mine'),
    done: rows.filter((r) => !!r.done_at).sort((a, b) => (b.done_at ?? 0) - (a.done_at ?? 0)),
  };
}

/** "Día completo": no queda nada que dependa de mí en Hoy y hubo al menos algo hecho. */
export function dayComplete(db: Db, listId: string, now = Date.now()): boolean {
  const s = sections(db, listId, now);
  return s.mine.length === 0 && s.done.length > 0;
}

/** Plantilla "Rutina estoica" editable. Idempotente: no duplica si ya existe. */
export const RUTINA_ESTOICA: { title: string; action: string | null }[] = [
  { title: 'Meditación · 10 minutos', action: 'meditate' },
  { title: 'Intención de la mañana', action: 'morning_intention' },
  { title: 'Revisión de la noche', action: 'evening_review' },
  { title: 'Incomodidad voluntaria de hoy (ducha fría, ayuno corto…)', action: null },
  { title: 'Leer 10 páginas', action: null },
];
export function activateStoicRoutine(db: Db, listId = 'practica', now = Date.now()): number {
  let n = 0;
  db.tx(() => {
    for (const r of [...RUTINA_ESTOICA].reverse()) {
      const exists = db.get('SELECT 1 x FROM items WHERE list_id=? AND title=? AND done_at IS NULL', [listId, r.title]);
      if (exists) continue;
      const id = addItem(db, listId, r.title, { action: r.action }, now);
      setRecurrence(db, id, { freq: 'daily', interval_n: 1, days_mask: 0 });
      n++;
    }
  });
  return n;
}
