import type { Db } from '../db/adapter';
import { DAY_MS, localDay, uid } from './util';

/** Sistema 3: tres ingresos (33r, Nutribites, Dogo) hacia una meta mensual neta, con actividad diaria medible. */
export type Line = 'dogo' | 'nutribites' | '33r';
export type Kind = 'contacto' | 'muestra' | 'reunion' | 'pedido';

export const LINES: { id: Line; name: string; goalCents: number; hint: string }[] = [
  { id: '33r', name: '33r', goalCents: 100_000, hint: 'Servicios digitales para clientes en otras ciudades o países: 2 o 3 clientes con pago mensual.' },
  { id: 'nutribites', name: 'Nutribites', goalCents: 60_000, hint: 'A ~$5 de ganancia por unidad: unas 120 unidades al mes en puntos de venta y aliados.' },
  { id: 'dogo', name: 'Dogo', goalCents: 40_000, hint: 'A ~$5 de ganancia por unidad: unas 80 unidades al mes en veterinarias, tiendas y grooming.' },
];
export const KINDS: { id: Kind; label: string }[] = [
  { id: 'contacto', label: 'Contacto' }, { id: 'muestra', label: 'Muestra' }, { id: 'reunion', label: 'Reunión' }, { id: 'pedido', label: 'Pedido' },
];
export const monthOf = (ms: number) => localDay(ms).slice(0, 7);

const setting = (db: Db, k: string, d = '') => db.get<{ value: string }>('SELECT value FROM settings WHERE key=?', [k])?.value ?? d;
export const goalCents = (db: Db) => Number(setting(db, 's3_goal_cents', '200000'));

/* ───────── ingresos ───────── */
export function addIncome(db: Db, line: Line, cents: number, note = '', now = Date.now()): string {
  if (!Number.isInteger(cents) || cents <= 0) throw new Error('monto inválido');
  if (!LINES.some((l) => l.id === line)) throw new Error('línea inválida');
  const id = uid();
  db.run('INSERT INTO s3_income (id,line,amount_cents,day,note,at) VALUES (?,?,?,?,?,?)', [id, line, cents, localDay(now), note.trim(), now]);
  return id;
}
export const undoIncome = (db: Db, id: string) => { db.run('DELETE FROM s3_income WHERE id=?', [id]); };

export interface LineStatus { id: Line; name: string; hint: string; cents: number; goalCents: number; pct: number }
export function status(db: Db, now = Date.now()) {
  const m = monthOf(now);
  const rows = db.all<{ line: Line; s: number }>("SELECT line, SUM(amount_cents) s FROM s3_income WHERE substr(day,1,7)=? GROUP BY line", [m]);
  const lines: LineStatus[] = LINES.map((l) => {
    const cents = rows.find((r) => r.line === l.id)?.s ?? 0;
    return { id: l.id, name: l.name, hint: l.hint, cents, goalCents: l.goalCents, pct: Math.min(100, Math.round((cents / l.goalCents) * 100)) };
  });
  const total = lines.reduce((a, l) => a + l.cents, 0); const goal = goalCents(db);
  return { month: m, lines, total, goal, remaining: Math.max(0, goal - total), pct: Math.min(100, Math.round((total / goal) * 100)) };
}
export const recentIncome = (db: Db, n = 5) =>
  db.all<{ id: string; line: Line; amount_cents: number; note: string; day: string }>('SELECT id,line,amount_cents,note,day FROM s3_income ORDER BY at DESC, rowid DESC LIMIT ?', [n]);

/* ───────── actividad diaria (lo que sí controlas) ───────── */
export function logActivity(db: Db, line: Line, kind: Kind, now = Date.now()): string {
  const id = uid();
  db.run('INSERT INTO s3_activity (id,line,kind,day,at) VALUES (?,?,?,?,?)', [id, line, kind, localDay(now), now]);
  return id;
}
export const undoActivity = (db: Db, id: string) => { db.run('DELETE FROM s3_activity WHERE id=?', [id]); };

export type Counts = Record<Kind, number>;
const zero = (): Counts => ({ contacto: 0, muestra: 0, reunion: 0, pedido: 0 });
function counts(db: Db, from: string, to: string): Counts {
  const c = zero();
  for (const r of db.all<{ kind: Kind; n: number }>('SELECT kind, COUNT(*) n FROM s3_activity WHERE day>=? AND day<=? GROUP BY kind', [from, to])) c[r.kind] = r.n;
  return c;
}
export function today(db: Db, now = Date.now()) {
  const d = localDay(now); const c = counts(db, d, d); const target = Number(setting(db, 's3_daily_contacts', '10'));
  return { counts: c, contactTarget: target, contactsLeft: Math.max(0, target - c.contacto), met: c.contacto >= target };
}
export const week = (db: Db, now = Date.now()) => counts(db, localDay(now - 6 * DAY_MS), localDay(now));

/* ───────── fases y cumpleaños ───────── */
const parse = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); };
export const PHASES = [
  { upTo: 7, name: 'Base y primeras ventas', steps: [
    'Lista de 25 prospectos para 33r (otras ciudades o países) y de 25 puntos de venta en tu ciudad.',
    'Una oferta con precio cerrado para 33r y un catálogo de una página con precios al mayorista.',
    'Muestras listas: una caja pequeña de cada producto para dejar en prueba.'] },
  { upTo: 45, name: 'Pilotos', steps: [
    '33r: cerrar el primer cliente con pago mensual.',
    '3 puntos de venta piloto por línea, con pedido pequeño o consignación.',
    'Anotar qué se vende y qué piden de vuelta.'] },
  { upTo: 90, name: 'Repetir lo que funcionó', steps: [
    'Duplicar los puntos de venta que más rotan.',
    'Conseguir 1 distribuidor o aliado que multiplique.',
    'Revisión semanal: recortar la línea que no rinde.'] },
];
export function phase(db: Db, now = Date.now()) {
  const day = Math.max(1, Math.floor((parse(localDay(now)) - parse(setting(db, 's3_start', localDay(now)))) / DAY_MS) + 1);
  const p = PHASES.find((x) => day <= x.upTo) ?? PHASES[PHASES.length - 1];
  return { day, ofDays: 90, name: p.name, steps: p.steps };
}
export function daysToBirthday(db: Db, now = Date.now()): number {
  const [m, d] = setting(db, 's3_birthday', '12-21').split('-').map(Number);
  const t = new Date(now); let next = new Date(t.getFullYear(), m - 1, d).getTime();
  if (next < parse(localDay(now))) next = new Date(t.getFullYear() + 1, m - 1, d).getTime();
  return Math.round((next - parse(localDay(now))) / DAY_MS);
}

/* ───────── checklist diaria ───────── */
interface Auto { kind: Kind; n: number; line?: Line }
interface Def { id: string; title: string; auto?: Auto }
interface BlockDef { id: string; when: string; minutes: number; items: Def[] }

const MORNING_BUILD: Def[] = [
  { id: 'lista33r', title: 'Sumar 4 prospectos a la lista de 33r (otras ciudades o países)' },
  { id: 'listapv', title: 'Sumar 4 puntos de venta a la lista (veterinarias, tiendas, grooming)' },
  { id: 'cont5', title: '5 contactos, de cualquier línea', auto: { kind: 'contacto', n: 5 } },
];
const MORNING_SELL: Def[] = [
  { id: 'c33r', title: '5 contactos para 33r', auto: { kind: 'contacto', n: 5, line: '33r' } },
  { id: 'cnut', title: '3 contactos para Nutribites', auto: { kind: 'contacto', n: 3, line: 'nutribites' } },
  { id: 'cdog', title: '2 contactos para Dogo', auto: { kind: 'contacto', n: 2, line: 'dogo' } },
  { id: 'seg', title: 'Dar seguimiento a quien respondió ayer' },
];
const dayBlocks = (n: 1 | 2 | 3): BlockDef[] => [
  { id: 'am', when: 'Mañana · Ventas', minutes: 90, items: n === 1 ? MORNING_BUILD : MORNING_SELL },
  { id: 'md', when: 'Mediodía · Entrega', minutes: 90, items: n === 1
    ? [{ id: 'oferta', title: 'Avanzar la oferta de 33r y el catálogo' }, { id: 'muestras', title: 'Preparar las muestras' }]
    : [{ id: 'e33r', title: 'Avanzar el trabajo o la propuesta de 33r' },
       { id: 'muestra', title: 'Dejar 1 muestra en un punto de venta', auto: { kind: 'muestra', n: 1 } },
       { id: 'reunion', title: '1 reunión o visita', auto: { kind: 'reunion', n: 1 } },
       ...(n === 3 ? [{ id: 'ref', title: 'Pedir un referido a un cliente que ya compró' }] : [])] },
  { id: 'pm', when: 'Tarde · Control', minutes: 30, items: [
    { id: 'cobro', title: 'Cobrar o pedir pago pendiente' }, { id: 'reg', title: 'Registrar ingresos y actividad de hoy' },
    { id: 'man', title: 'Escribir los 3 pendientes de mañana' }] },
];
const MILESTONES: Record<1 | 2 | 3, Def[]> = {
  1: [{ id: 'l33r', title: 'Lista de 25 prospectos de 33r' }, { id: 'lpv', title: 'Lista de 25 puntos de venta' },
      { id: 'of', title: 'Oferta de 33r con precio cerrado' }, { id: 'cat', title: 'Catálogo de una página con precios al mayorista' },
      { id: 'caja', title: 'Caja de muestras armada' }],
  2: [{ id: 'cli', title: 'Primer cliente de 33r con pago mensual' }, { id: 'pn', title: '3 puntos piloto de Nutribites' },
      { id: 'pd', title: '3 puntos piloto de Dogo' }, { id: 'ped', title: 'Primer pedido que se repite' }],
  3: [{ id: 'dup', title: 'Duplicar los puntos de venta que más rotan' }, { id: 'dis', title: '1 distribuidor o aliado que multiplique' },
      { id: 'rev', title: 'Revisión semanal hecha y la línea débil recortada' }],
};
const phaseNo = (db: Db, now: number): 1 | 2 | 3 => (PHASES.findIndex((p) => p.name === phase(db, now).name) + 1) as 1 | 2 | 3;

export interface CheckItem { id: string; title: string; done: boolean; auto: boolean; progress?: string }
export interface CheckBlock { id: string; when: string; minutes: number; items: CheckItem[] }
const checked = (db: Db, key: string) => new Set(db.all<{ item: string }>('SELECT item FROM s3_check WHERE key=?', [key]).map((r) => r.item));

export function checklist(db: Db, now = Date.now()) {
  const day = localDay(now); const done = checked(db, day);
  const blocks: CheckBlock[] = dayBlocks(phaseNo(db, now)).map((b) => ({ id: b.id, when: b.when, minutes: b.minutes, items: b.items.map((it) => {
    if (it.auto) {
      const q = it.auto.line ? ['SELECT COUNT(*) n FROM s3_activity WHERE day=? AND kind=? AND line=?', [day, it.auto.kind, it.auto.line]]
        : ['SELECT COUNT(*) n FROM s3_activity WHERE day=? AND kind=?', [day, it.auto.kind]];
      const n = db.get<{ n: number }>(q[0] as string, q[1] as unknown[])?.n ?? 0;
      return { id: it.id, title: it.title, done: n >= it.auto.n, auto: true, progress: `${Math.min(n, it.auto.n)}/${it.auto.n}` };
    }
    return { id: it.id, title: it.title, done: done.has(it.id), auto: false };
  }) }));
  const all = blocks.flatMap((b) => b.items); const nDone = all.filter((i) => i.done).length;
  return { blocks, done: nDone, total: all.length, pct: Math.round((nDone / all.length) * 100), complete: nDone === all.length, minutes: blocks.reduce((a, b) => a + b.minutes, 0) };
}
/** Alterna una tarea manual del día. Las automáticas se completan solas con la actividad anotada. */
export function toggleCheck(db: Db, itemId: string, now = Date.now()): boolean {
  const manual = dayBlocks(phaseNo(db, now)).flatMap((b) => b.items).find((i) => i.id === itemId && !i.auto);
  if (!manual) return false;
  const day = localDay(now);
  if (db.run('DELETE FROM s3_check WHERE key=? AND item=?', [day, itemId]).changes === 0)
    db.run('INSERT INTO s3_check (key,item,at) VALUES (?,?,?)', [day, itemId, now]);
  return true;
}
export function milestones(db: Db, now = Date.now()) {
  const n = phaseNo(db, now); const done = checked(db, `fase:${n}`);
  const items = MILESTONES[n].map((m) => ({ id: m.id, title: m.title, done: done.has(m.id) }));
  return { phase: n, name: phase(db, now).name, items, done: items.filter((i) => i.done).length };
}
export function toggleMilestone(db: Db, itemId: string, now = Date.now()): boolean {
  const n = phaseNo(db, now); if (!MILESTONES[n].some((m) => m.id === itemId)) return false;
  const key = `fase:${n}`;
  if (db.run('DELETE FROM s3_check WHERE key=? AND item=?', [key, itemId]).changes === 0) db.run('INSERT INTO s3_check (key,item,at) VALUES (?,?,?)', [key, itemId, now]);
  return true;
}

export const CAPITAL = [
  { what: 'Muestras y empaque pequeño', cents: 6_000 }, { what: 'Catálogo, etiquetas y presentación', cents: 6_000 },
  { what: 'Stock mínimo, solo contra pedido confirmado', cents: 8_000 },
];
export const RULES = [
  'No compres inventario sin un pedido confirmado.',
  'Reinvierte primero las ventas; el capital de $200 no se amplía.',
  '33r paga las cuentas mientras la distribución madura.',
  'Cuando termines los 3 bloques, el día está cumplido y el resto es tuyo.',
];
