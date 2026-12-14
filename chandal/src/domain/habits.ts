import type { Db } from '../db/adapter';
import { localDay, uid } from './util';

/** "No negociables": metas diarias que se cumplen por rondas (10 + 20 flexiones, 15 + 15 min de lectura). */
export interface HabitRow { id: string; title: string; unit: 'reps' | 'seconds'; target: number; steps: string; running_since: number | null; sort: number }
export interface HabitProgress {
  id: string; title: string; unit: 'reps' | 'seconds'; target: number; steps: number[];
  done: number; remaining: number; met: boolean; running: boolean; rounds: number;
}

export function progress(db: Db, now = Date.now()): HabitProgress[] {
  const day = localDay(now);
  return db.all<HabitRow>('SELECT * FROM habits WHERE active=1 ORDER BY sort').map((h) => {
    const logged = db.get<{ s: number | null; n: number }>('SELECT SUM(amount) s, COUNT(*) n FROM habit_logs WHERE habit_id=? AND day=?', [h.id, day]);
    // El cronómetro en marcha cuenta en vivo (si empezó hoy).
    const live = h.running_since && localDay(h.running_since) === day ? Math.max(0, Math.floor((now - h.running_since) / 1000)) : 0;
    const done = (logged?.s ?? 0) + (h.unit === 'seconds' ? live : 0);
    return { id: h.id, title: h.title, unit: h.unit, target: h.target, steps: JSON.parse(h.steps), done,
      remaining: Math.max(0, h.target - done), met: done >= h.target, running: h.running_since !== null, rounds: logged?.n ?? 0 };
  });
}
export const allMet = (db: Db, now = Date.now()) => progress(db, now).every((h) => h.met);

/** Suma una ronda (reps o segundos). Devuelve el id del registro para poder deshacer. */
export function log(db: Db, habitId: string, amount: number, now = Date.now()): string {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('cantidad inválida');
  const id = uid();
  db.run('INSERT INTO habit_logs (id,habit_id,day,amount,at) VALUES (?,?,?,?,?)', [id, habitId, localDay(now), Math.round(amount), now]);
  return id;
}
export const undoLog = (db: Db, logId: string) => { db.run('DELETE FROM habit_logs WHERE id=?', [logId]); };
/** Deshace la última ronda de hoy. */
export function undoLast(db: Db, habitId: string, now = Date.now()): boolean {
  const r = db.get<{ id: string }>('SELECT id FROM habit_logs WHERE habit_id=? AND day=? ORDER BY at DESC, rowid DESC LIMIT 1', [habitId, localDay(now)]);
  if (r) undoLog(db, r.id); return !!r;
}

/** Cronómetro: activar / pausar. Se guarda la hora de inicio, así que sobrevive a cerrar la app. */
export function start(db: Db, habitId: string, now = Date.now()): boolean {
  return db.run('UPDATE habits SET running_since=? WHERE id=? AND unit=? AND running_since IS NULL', [now, habitId, 'seconds']).changes > 0;
}
export function pause(db: Db, habitId: string, now = Date.now()): number {
  const h = db.get<{ running_since: number | null }>('SELECT running_since FROM habits WHERE id=?', [habitId]);
  if (!h?.running_since) return 0;
  const sec = Math.max(0, Math.floor((now - h.running_since) / 1000));
  db.tx(() => {
    if (sec > 0) db.run('INSERT INTO habit_logs (id,habit_id,day,amount,at) VALUES (?,?,?,?,?)', [uid(), habitId, localDay(h.running_since!), sec, now]);
    db.run('UPDATE habits SET running_since=NULL WHERE id=?', [habitId]);
  });
  return sec;
}
export function setTarget(db: Db, habitId: string, target: number): void {
  if (target <= 0) throw new Error('meta inválida');
  db.run('UPDATE habits SET target=? WHERE id=?', [Math.round(target), habitId]);
}
export const label = (h: { unit: 'reps' | 'seconds' }, v: number) => (h.unit === 'reps' ? String(v) : `${Math.floor(v / 60)}`);
