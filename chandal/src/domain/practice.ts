import type { Db } from '../db/adapter';
import { complete, addItem, setRecurrence } from './checklist';
import { localDay, uid, DAY_MS } from './util';

export type Virtue = 'sabiduria' | 'justicia' | 'coraje' | 'templanza';
const setting = (db: Db, k: string) => db.get<{ value: string }>('SELECT value FROM settings WHERE key=?', [k])?.value ?? '';

/** Marca los ítems del checklist ligados a una acción (meditación, intención, revisión). */
function autoComplete(db: Db, action: string, now: number): number {
  const rows = db.all<{ id: string }>('SELECT id FROM items WHERE action=? AND done_at IS NULL AND (due_at IS NULL OR due_at <= ?)',
    [action, new Date(now).setHours(23, 59, 59, 999)]);
  rows.forEach((r) => complete(db, r.id, now));
  return rows.length;
}

export function recordSession(db: Db, s: { startedAt: number; plannedSec: number; actualSec: number; mode: 'silence' | 'breath'; completed: boolean }): string {
  const id = uid();
  db.tx(() => {
    db.run('INSERT INTO meditation_sessions (id,started_at,planned_sec,actual_sec,mode,completed,day) VALUES (?,?,?,?,?,?,?)',
      [id, s.startedAt, s.plannedSec, s.actualSec, s.mode, s.completed ? 1 : 0, localDay(s.startedAt)]);
    if (s.completed) autoComplete(db, 'meditate', s.startedAt + s.actualSec * 1000);
  });
  return id;
}

export const questions = (db: Db, kind: 'morning' | 'evening'): string[] => JSON.parse(setting(db, kind + '_questions') || '[]');
export const setQuestions = (db: Db, kind: 'morning' | 'evening', qs: string[]) =>
  db.run('UPDATE settings SET value=? WHERE key=?', [JSON.stringify(qs.map((q) => q.trim()).filter(Boolean)), kind + '_questions']);

/** Intención de la mañana / revisión de la noche. Respuestas en blanco están permitidas (sin presión). */
export function saveReflection(db: Db, kind: 'morning' | 'evening', answers: string[], virtue?: Virtue, now = Date.now()): string {
  const qs = questions(db, kind);
  if (!answers.some((a) => a.trim())) throw new Error('responde al menos una pregunta');
  const id = uid();
  db.tx(() => {
    db.run('INSERT INTO journal_entries (id,kind,day,body,virtue_id,created_at) VALUES (?,?,?,?,?,?)',
      [id, kind, localDay(now), JSON.stringify(qs.map((q, i) => ({ q, a: (answers[i] ?? '').trim() }))), virtue ?? null, now]);
    autoComplete(db, kind === 'morning' ? 'morning_intention' : 'evening_review', now);
  });
  return id;
}

export function addJournal(db: Db, body: string, o: { virtue?: Virtue; itemId?: string; txId?: string; quoteId?: string; kind?: 'free' | 'capture' } = {}, now = Date.now()): string {
  if (!body.trim()) throw new Error('entrada vacía');
  const id = uid();
  db.run('INSERT INTO journal_entries (id,kind,day,body,virtue_id,item_id,tx_id,source_quote_id,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    [id, o.kind ?? 'free', localDay(now), body.trim(), o.virtue ?? null, o.itemId ?? null, o.txId ?? null, o.quoteId ?? null, now]);
  return id;
}

export interface Entry { id: string; kind: string; day: string; body: string; virtue_id: string | null; created_at: number }
const flat = (e: Entry) => { try { const j = JSON.parse(e.body); return Array.isArray(j) ? j.map((x: { q: string; a: string }) => `${x.q} ${x.a}`).join(' ') : e.body; } catch { return e.body; } };
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Búsqueda sin acentos ni mayúsculas, por texto y/o virtud. */
export function searchJournal(db: Db, q = '', virtue?: Virtue): Entry[] {
  const all = db.all<Entry>(`SELECT * FROM journal_entries ${virtue ? 'WHERE virtue_id=?' : ''} ORDER BY created_at DESC`, virtue ? [virtue] : []);
  const t = norm(q.trim()); if (!t) return all;
  return all.filter((e) => norm(flat(e)).includes(t));
}
export const entryText = flat;

/** Un día "practicado" = hubo meditación completada, intención, revisión o entrada de diario. */
export function practicedDays(db: Db): string[] {
  return db.all<{ d: string }>(`SELECT day d FROM meditation_sessions WHERE completed=1
    UNION SELECT day FROM journal_entries ORDER BY d`).map((r) => r.d);
}
export const totalDaysPracticed = (db: Db) => practicedDays(db).length;

/** Voz sin culpa: nunca habla de "racha perdida". */
export function greeting(db: Db, now = Date.now()): string {
  const days = practicedDays(db);
  const today = localDay(now);
  if (days.includes(today)) return 'Hoy ya practicaste. Sigue sin prisa.';
  if (days.length === 0) return 'Empieza cuando quieras. Un minuto basta.';
  return 'Retoma hoy.';
}

export function minutesInMonth(db: Db, month: string): number {
  const r = db.get<{ s: number | null }>("SELECT SUM(actual_sec) s FROM meditation_sessions WHERE completed=1 AND substr(day,1,7)=?", [month]);
  return Math.round((r?.s ?? 0) / 60);
}
export function virtueCounts(db: Db): { virtue: Virtue; n: number }[] {
  const base: Record<string, number> = { sabiduria: 0, justicia: 0, coraje: 0, templanza: 0 };
  db.all<{ v: string; n: number }>('SELECT virtue_id v, COUNT(*) n FROM journal_entries WHERE virtue_id IS NOT NULL GROUP BY virtue_id')
    .forEach((r) => { base[r.v] = r.n; });
  return (Object.keys(base) as Virtue[]).map((v) => ({ virtue: v, n: base[v] })).sort((a, b) => b.n - a.n);
}

/** Memento mori: opcional y apagado por defecto. Devuelve null si está apagado o falta la fecha. */
export function lifeWeeks(db: Db, now = Date.now()): { lived: number; total: number; left: number } | null {
  if (setting(db, 'memento_mori') !== '1') return null;
  const b = Date.parse(setting(db, 'birth_date')); if (!b) return null;
  const total = Math.round(Number(setting(db, 'life_years') || 80) * 52.1775);
  const lived = Math.min(total, Math.max(0, Math.floor((now - b) / (7 * DAY_MS))));
  return { lived, total, left: total - lived };
}

/* ───────── Incomodidad voluntaria ───────── */
export function activateChallenge(db: Db, challengeId: string, listId = 'practica', now = Date.now()): string {
  const c = db.get<{ title: string }>('SELECT title FROM challenges WHERE id=?', [challengeId]);
  if (!c) throw new Error('reto desconocido');
  db.run('UPDATE challenges SET active=1 WHERE id=?', [challengeId]);
  const id = addItem(db, listId, c.title, {}, now);
  setRecurrence(db, id, { freq: 'days', interval_n: 1, days_mask: 0b0101010 }); // mar, jue, sáb por defecto
  return id;
}

/* ───────── Citas: solo con autor, obra, referencia y fuente. Sin fuente verificable no entra. ───────── */
export interface QuoteIn { id: string; author: string; work: string; ref: string; text: string; translation: string; source_url: string }
export function importQuotes(db: Db, list: QuoteIn[]): { added: number; rejected: string[] } {
  const rejected: string[] = []; let added = 0;
  for (const q of list) {
    const ok = [q.id, q.author, q.work, q.ref, q.text, q.translation, q.source_url].every((v) => typeof v === 'string' && v.trim().length > 0)
      && /^https?:\/\//.test(q.source_url);
    if (!ok) { rejected.push(q.id ?? '(sin id)'); continue; }
    added += db.run('INSERT OR IGNORE INTO quotes (id,author,work,ref,text,translation,source_url) VALUES (?,?,?,?,?,?,?)',
      [q.id, q.author, q.work, q.ref, q.text, q.translation, q.source_url]).changes;
  }
  return { added, rejected };
}
export interface Quote extends QuoteIn { shown_on: string | null; saved: number }
/** Cita del día: la misma todo el día; no repite hasta agotar la colección. */
export function quoteOfDay(db: Db, now = Date.now()): Quote | null {
  const day = localDay(now);
  const today = db.get<Quote>('SELECT * FROM quotes WHERE shown_on=?', [day]);
  if (today) return today;
  let pool = db.all<Quote>('SELECT * FROM quotes WHERE shown_on IS NULL ORDER BY id');
  if (pool.length === 0) { // colección agotada: nuevo ciclo
    if (db.get<{ c: number }>('SELECT COUNT(*) c FROM quotes')!.c === 0) return null;
    db.run('UPDATE quotes SET shown_on=NULL'); pool = db.all<Quote>('SELECT * FROM quotes ORDER BY id');
  }
  const pick = pool[Math.abs(hash(day)) % pool.length];
  db.run('UPDATE quotes SET shown_on=? WHERE id=?', [day, pick.id]);
  return { ...pick, shown_on: day };
}
export const toggleSaveQuote = (db: Db, id: string) => db.run('UPDATE quotes SET saved = 1 - saved WHERE id=?', [id]);
function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
