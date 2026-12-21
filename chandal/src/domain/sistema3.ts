import type { Db } from '../db/adapter';
import { DAY_MS, localDay, uid } from './util';
import { CONTENT, CONTROL, LOCAL, REDES, REVIEW, SETUP_DAYS, type BlockDef, type Def } from '../data/s3dia';
import { measureToday } from './experimentos';

/** Sistema 3: tres ingresos (33r, Nutribites, Dogo) hacia una meta mensual neta, con actividad diaria medible. */
export type Line = 'dogo' | 'nutribites' | '33r';
export type Kind = 'contacto' | 'muestra' | 'reunion' | 'pedido';

export const LINES: { id: Line; name: string; hint: string }[] = [
  { id: '33r', name: '33r', hint: 'Servicios digitales para clientes de España, Estados Unidos y Japón: proyectos desde $900 y mantenimiento mensual.' },
  { id: 'nutribites', name: 'Nutribites', hint: 'Ganas unos $3.3 por display de 12. Crece con oficinas, gimnasios y universidades que repiten cada mes.' },
  { id: 'dogo', name: 'Dogo', hint: 'Veterinarias con precio mayorista (15% y 25%), pedidos que se repiten, ruta a Quito y paseos en Ambato.' },
];
/** Rampa de 12 meses (ganancia neta por mes y línea, en dólares). Se recalibra cada mes con lo real. */
const R = (a: number, b: number, c: number): Record<Line, number> => ({ '33r': a * 100, nutribites: b * 100, dogo: c * 100 });
export const RAMP: Record<Line, number>[] = [
  R(200, 200, 100), R(500, 300, 200), R(1200, 500, 300), R(2000, 600, 500), R(3200, 800, 700), R(4800, 1000, 1000),
  R(6500, 1300, 1400), R(8000, 1600, 1800), R(9800, 1900, 2100), R(11500, 2100, 2400), R(13000, 2300, 2700), R(14500, 2500, 3000),
];
export const lineSum = (r: Record<Line, number>) => r['33r'] + r.nutribites + r.dogo;
/** La meta de fondo: una Land Cruiser Prado de contado para el próximo cumpleaños. Es una dirección; se mide el proceso. */
export const PRADO = { priceCents: 12_000_000, needCents: 13_200_000, date: '2027-12-21' };
export const KINDS: { id: Kind; label: string }[] = [
  { id: 'contacto', label: 'Contacto' }, { id: 'muestra', label: 'Muestra' }, { id: 'reunion', label: 'Reunión' }, { id: 'pedido', label: 'Pedido' },
];
export const monthOf = (ms: number) => localDay(ms).slice(0, 7);

const setting = (db: Db, k: string, d = '') => db.get<{ value: string }>('SELECT value FROM settings WHERE key=?', [k])?.value ?? d;
/** Mes del plan (1 a 12) según la fecha de inicio. */
export function planMonth(db: Db, now = Date.now()): number {
  const day = Math.max(1, Math.floor((parse(localDay(now)) - parse(setting(db, 's3_start', localDay(now)))) / DAY_MS) + 1);
  return Math.min(12, Math.floor((day - 1) / 30) + 1);
}
export const goalCents = (db: Db, now = Date.now()) => lineSum(RAMP[planMonth(db, now) - 1]);
export function plan(db: Db, now = Date.now()) {
  const month = planMonth(db, now); const targets = RAMP[month - 1];
  const totals = RAMP.map(lineSum); const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  return { month, targets, total: lineSum(targets), planned: sum(totals), before: sum(totals.slice(0, month - 1)),
    gap: Math.max(0, PRADO.needCents - sum(totals)), daysToPrado: Math.round((parse(PRADO.date) - parse(localDay(now))) / DAY_MS) };
}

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
  const target = RAMP[planMonth(db, now) - 1];
  const lines: LineStatus[] = LINES.map((l) => {
    const cents = rows.find((r) => r.line === l.id)?.s ?? 0; const g = target[l.id];
    return { id: l.id, name: l.name, hint: l.hint, cents, goalCents: g, pct: Math.min(100, Math.round((cents / g) * 100)) };
  });
  const total = lines.reduce((a, l) => a + l.cents, 0); const goal = lineSum(target);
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
function parse(d: string): number { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); }
export const PHASES = [
  { upTo: 7, name: 'Base y primeras ventas', steps: [
    '33r: lista de 25 prospectos calificados (España primero), paquetes con precio y portafolio con resultados de tus 3 clientes.',
    '33r: dominio propio, correo del dominio y aviso de cookies antes de escribirle a nadie de afuera.',
    'Nutribites y Dogo: catálogo mayorista con precios, lista de 25 puntos de venta y muestras listas.'] },
  { upTo: 45, name: 'Pilotos', steps: [
    '33r: 10 contactos al día y la primera demo; cerrar el primer cliente internacional.',
    'Nutribites: 3 oficinas o gimnasios con pedido que se repite. Dogo: 3 veterinarias con el precio de entrada.',
    'Anotar qué se vende, qué piden de vuelta y qué cobra la competencia.'] },
  { upTo: 90, name: 'Repetir lo que funcionó', steps: [
    'Duplicar los puntos de venta que más rotan y subir las veterinarias fijas al nivel de 25%.',
    '33r: 15 contactos al día y pedir referidos a cada cliente nuevo.',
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

const T33: Record<2 | 3, number> = { 2: 10, 3: 15 };
/** El día completo: horas, bloques y cantidades. Semana 1 monta la presencia; después se opera con una marca de contenido por día. */
export function dayBlocks(n: 1 | 2 | 3, wd: number, day = 1): BlockDef[] {
  if (n === 1) return [...SETUP_DAYS[Math.min(day, SETUP_DAYS.length) - 1], ...(day === 7 ? [] : [CONTROL])];
  if (wd === 0) return [REVIEW];
  const t = T33[n]; const sat = wd === 6;
  const blocks: BlockDef[] = [
    { id: 'am', when: '08:30 · Prospección 33r', minutes: 90, items: [
      { id: 'p33', title: 'Sumar 5 prospectos calificados a la lista (Cazapin busca, tú eliges)' },
      { id: 'c33r', title: `${t} contactos para 33r (Redactín escribe cada mensaje)`, auto: { kind: 'contacto', n: t, line: '33r' } },
      { id: 'seg33', title: 'Seguimiento a los mensajes de hace 2, 5 y 9 días; a quien respondió, hoy mismo' }] },
    { id: 'ct', when: '10:00 · Contenido', minutes: 60, items: CONTENT[wd] },
  ];
  if (!sat) blocks.push({ id: 'md', when: '11:00 · Demo y cierre 33r', minutes: 120, items: [
    { id: 'demo', title: 'Avanzar la demo de un prospecto que respondió (toma ~4 h: repártela en 2 días)' },
    { id: 'cierre', title: 'Si hay una demo lista: presentarla y pedir la decisión con fecha, ese mismo día' },
    ...(n === 3 && wd === 5 ? [{ id: 'ref', title: 'Pedir un referido a un cliente de 33r' }] : [])] });
  blocks.push({ id: 'ca', when: sat ? '11:00 · Calle' : '14:00 · Calle', minutes: sat ? 120 : 120, items: LOCAL[wd] });
  blocks.push({ id: 'rd', when: '16:30 · Redes y mensajes', minutes: 45, items: REDES[wd] });
  blocks.push({ id: 'ex', when: '17:15 · Experimento', minutes: 30, items: [{ id: 'exp', title: 'Medir el experimento de hoy' }] });
  blocks.push(CONTROL);
  return blocks;
}

const MILESTONES: Record<1 | 2 | 3, Def[]> = {
  1: [{ id: 'dom', title: 'Dominio propio, correo y aviso de cookies de 33r' }, { id: 'of', title: 'Paquetes con precio y botón para agendar en la web de 33r' },
      { id: 'l33r', title: 'Lista de 25 prospectos calificados de 33r' }, { id: 'redes', title: 'Instagram y TikTok de Nutribites y de Dogo creados' },
      { id: 'wapp', title: 'Catálogo de WhatsApp Business de Nutribites y de Dogo' }, { id: 'gb', title: 'Google Business de Nutribites y de Dogo' },
      { id: 'cat', title: 'Catálogo mayorista en PDF de Nutribites y de Dogo' }, { id: 'lpv', title: 'Lista de 25 puntos de venta (Ambato y Quito)' },
      { id: 'pub', title: 'Primeras 6 publicaciones salieron' }, { id: 'caja', title: 'Caja de muestras armada' }],
  2: [{ id: 'cli', title: 'Primer cliente internacional de 33r con pago' }, { id: 'pn', title: '3 oficinas o gimnasios con pedido de Nutribites que se repite' },
      { id: 'pd', title: '3 veterinarias piloto de Dogo (precio de entrada)' }, { id: 'ped', title: 'Primer pedido que se repite' },
      { id: 'exp1', title: 'Primer experimento de cada negocio cerrado, con su conclusión' }, { id: 'perm', title: 'Fechas de vencimiento de los permisos anotadas' },
      { id: 'comp', title: 'Competencia anotada en 5 puntos de venta' }],
  3: [{ id: 'dup', title: 'Duplicar los puntos de venta que más rotan' }, { id: 'dis', title: '1 distribuidor o aliado que multiplique' },
      { id: 'fij', title: '3 veterinarias fijas al nivel de 25%' }, { id: 'rev', title: 'Revisión semanal hecha y la línea débil recortada' }],
};
const phaseNo = (db: Db, now: number): 1 | 2 | 3 => (PHASES.findIndex((p) => p.name === phase(db, now).name) + 1) as 1 | 2 | 3;

export interface CheckItem { id: string; title: string; done: boolean; auto: boolean; progress?: string }
export interface CheckBlock { id: string; when: string; minutes: number; items: CheckItem[] }
const checked = (db: Db, key: string) => new Set(db.all<{ item: string }>('SELECT item FROM s3_check WHERE key=?', [key]).map((r) => r.item));

export function checklist(db: Db, now = Date.now()) {
  const day = localDay(now); const done = checked(db, day);
  const blocks: CheckBlock[] = dayBlocks(phaseNo(db, now), new Date(now).getDay(), phase(db, now).day).map((b) => ({ id: b.id, when: b.when, minutes: b.minutes, items: b.items.map((it) => {
    if (it.auto) {
      const q = it.auto.line ? ['SELECT COUNT(*) n FROM s3_activity WHERE day=? AND kind=? AND line=?', [day, it.auto.kind, it.auto.line]]
        : ['SELECT COUNT(*) n FROM s3_activity WHERE day=? AND kind=?', [day, it.auto.kind]];
      const n = db.get<{ n: number }>(q[0] as string, q[1] as unknown[])?.n ?? 0;
      return { id: it.id, title: it.title, done: n >= it.auto.n, auto: true, progress: `${Math.min(n, it.auto.n)}/${it.auto.n}` };
    }
    return { id: it.id, title: b.id === 'ex' ? measureToday(db, now) : it.title, done: done.has(it.id), auto: false };
  }) }));
  const all = blocks.flatMap((b) => b.items); const nDone = all.filter((i) => i.done).length;
  return { blocks, done: nDone, total: all.length, pct: Math.round((nDone / all.length) * 100), complete: nDone === all.length, minutes: blocks.reduce((a, b) => a + b.minutes, 0) };
}
/** Alterna una tarea manual del día. Las automáticas se completan solas con la actividad anotada. */
export function toggleCheck(db: Db, itemId: string, now = Date.now()): boolean {
  const manual = dayBlocks(phaseNo(db, now), new Date(now).getDay(), phase(db, now).day).flatMap((b) => b.items).find((i) => i.id === itemId && !i.auto);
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

/** Los $200 son en total para los tres negocios y se empieza desde cero. */
export const CAPITAL = [
  { what: 'Nutribites: 17 displays de NutriMix', cents: 9_843 },
  { what: 'Dogo: 25 patitas, 20 pulmón y 4 orejas', cents: 7_850 },
  { what: '33r: dominio y correo', cents: 2_000 },
  { what: 'Reserva para transporte', cents: 307 },
];
export const RULES = [
  'No compres inventario sin un pedido confirmado.',
  'Los $200 son el capital total de los tres negocios; reinvierte primero las ventas y no lo amplíes.',
  '33r lleva cerca del 70% de la meta: protege su bloque de la mañana todos los días.',
  'Si el día se llena, recorta en este orden: experimento, redes y contenido. La prospección de 33r y la calle no se tocan.',
  'Cuando termines todos los bloques, el día está cumplido y el resto es tuyo.',
];
