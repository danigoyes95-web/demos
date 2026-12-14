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
  { upTo: 14, name: 'Base y primeras ventas', steps: [
    'Lista de 50 prospectos para 33r (otras ciudades o países) y de 50 puntos de venta en tu ciudad.',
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

export const BLOCKS = [
  { when: 'Mañana · 90 min', what: 'Ventas: 10 contactos nuevos entre las tres líneas.' },
  { when: 'Mediodía · 60 a 90 min', what: 'Entrega: trabajo de 33r y preparación de pedidos.' },
  { when: 'Tarde · 30 min', what: 'Seguimiento: responder, cobrar y anotar números.' },
];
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
