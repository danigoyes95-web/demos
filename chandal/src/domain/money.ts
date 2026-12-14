import type { Db } from '../db/adapter';
import { DAY_MS, localDay, uid } from './util';

/* ───────── Utilidades ───────── */
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** "12,50" "12.5" "1.234,56" "1,234.56" "$ 7" → centavos enteros, sin pasar por flotantes. */
export function parseAmount(input: string): number | null {
  const s = input.replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return null;
  const lastSep = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  let int = s, frac = '';
  if (lastSep >= 0) {
    const tail = s.slice(lastSep + 1);
    // Separador decimal solo si hay 1–2 dígitos después (si hay 3, es de miles: "1.234").
    if (tail.length > 0 && tail.length <= 2) { int = s.slice(0, lastSep); frac = tail; }
  }
  const digits = int.replace(/[.,]/g, '') || '0';
  const cents = Number(digits) * 100 + Number((frac + '00').slice(0, 2));
  return Number.isSafeInteger(cents) ? cents : null;
}
export function fmt(cents: number, currency = 'USD', priv = false): string {
  if (priv) return '•••';
  const neg = cents < 0; const a = Math.abs(cents);
  const whole = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = `${whole}.${String(a % 100).padStart(2, '0')}`;
  return (neg ? '-' : '') + (currency === 'USD' ? `$${body}` : `${body} ${currency}`);
}
export const addDays = (day: string, n: number) => localDay(new Date(day + 'T12:00:00').getTime() + n * DAY_MS);
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(y, m - 1 + n, 1); const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return localDay(new Date(t.getFullYear(), t.getMonth(), Math.min(d, last), 12).getTime());
}
export const monthOf = (ms: number) => localDay(ms).slice(0, 7);
export const weekStart = (ms: number) => { const d = new Date(ms); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return localDay(d.getTime()); };
const setting = (db: Db, k: string) => db.get<{ value: string }>('SELECT value FROM settings WHERE key=?', [k])?.value ?? '';
export const baseCurrency = (db: Db) => setting(db, 'base_currency') || 'USD';

/** Multimoneda: tasa a moneda base, guardada por movimiento (el histórico no cambia si cambia la tasa). */
export function setRate(db: Db, currency: string, rate: number) {
  if (!(rate > 0)) throw new Error('tasa inválida');
  db.run('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)', ['fx_' + currency, String(rate)]);
}
export const rateOf = (db: Db, cur: string) => (cur === baseCurrency(db) ? 1 : Number(setting(db, 'fx_' + cur)) || 1);
const BASE = 'CAST(ROUND(amount_cents * fx_rate) AS INTEGER)';

/* ───────── Movimientos ───────── */
export interface TxIn {
  kind?: 'expense' | 'income' | 'transfer'; amount_cents: number; currency?: string; account_id?: string; to_account_id?: string;
  category_id?: string | null; nature?: 'need' | 'want' | 'invest' | null; merchant?: string; note?: string; occurred_at?: number; item_id?: string;
}
/** Se guarda aunque solo haya monto. */
export function addTx(db: Db, t: TxIn, now = Date.now()): string {
  if (!Number.isInteger(t.amount_cents) || t.amount_cents <= 0) throw new Error('monto inválido');
  const kind = t.kind ?? 'expense';
  if (kind === 'transfer' && (!t.account_id || !t.to_account_id || t.account_id === t.to_account_id)) throw new Error('transferencia necesita dos cuentas distintas');
  const cur = t.currency ?? baseCurrency(db); const at = t.occurred_at ?? now; const id = uid();
  db.tx(() => {
    db.run(`INSERT INTO transactions (id,kind,amount_cents,currency,fx_rate,account_id,to_account_id,category_id,nature,merchant,note,occurred_at,day,item_id,created_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, kind, t.amount_cents, cur, rateOf(db, cur), t.account_id ?? 'efectivo', t.to_account_id ?? null, t.category_id ?? null, t.nature ?? null,
        t.merchant?.trim() || null, t.note?.trim() || null, at, localDay(at), t.item_id ?? null, now]);
    if (t.category_id) db.run('UPDATE categories SET use_count=use_count+1 WHERE id=?', [t.category_id]);
    if (t.item_id) db.run('UPDATE items SET linked_tx_id=? WHERE id=?', [id, t.item_id]);
  });
  return id;
}
export const removeTx = (db: Db, id: string) => { db.run('DELETE FROM transactions WHERE id=?', [id]); };

/** Las 6 categorías más usadas (aprendidas); las que nunca usé quedan al final en orden fijo. */
export function topCategories(db: Db, kind: 'expense' | 'income' = 'expense', n = 6) {
  return db.all<{ id: string; name: string; use_count: number }>(
    'SELECT id,name,use_count FROM categories WHERE kind=? ORDER BY use_count DESC, rowid ASC LIMIT ?', [kind, n]);
}

/* ───────── Resúmenes ───────── */
const spentBetween = (db: Db, a: string, b: string, kind = 'expense') =>
  db.get<{ s: number | null }>(`SELECT SUM(${BASE}) s FROM transactions WHERE kind=? AND day>=? AND day<=?`, [kind, a, b])?.s ?? 0;
export function totals(db: Db, now = Date.now()) {
  const today = localDay(now), ws = weekStart(now), m = monthOf(now);
  return { today: spentBetween(db, today, today), week: spentBetween(db, ws, today), month: spentBetween(db, m + '-01', m + '-31'),
    income: spentBetween(db, m + '-01', m + '-31', 'income') };
}
export function byCategory(db: Db, month: string) {
  return db.all<{ id: string | null; name: string; cents: number }>(
    `SELECT t.category_id id, COALESCE(c.name,'Sin categoría') name, SUM(${BASE.replace(/amount_cents|fx_rate/g, (x) => 't.' + x)}) cents
     FROM transactions t LEFT JOIN categories c ON c.id=t.category_id WHERE t.kind='expense' AND substr(t.day,1,7)=? GROUP BY t.category_id ORDER BY cents DESC`, [month]);
}
export function natureSplit(db: Db, month: string) {
  const rows = db.all<{ n: string | null; c: number }>(`SELECT nature n, SUM(${BASE}) c FROM transactions WHERE kind='expense' AND substr(day,1,7)=? GROUP BY nature`, [month]);
  const g = (k: string) => rows.find((r) => r.n === k)?.c ?? 0; const none = rows.find((r) => r.n === null)?.c ?? 0;
  const total = g('need') + g('want') + g('invest') + none;
  return { need: g('need'), want: g('want'), invest: g('invest'), untagged: none, total };
}
/** Resumen sin juicio. */
export function natureSentence(db: Db, month: string): string {
  const s = natureSplit(db, month); if (!s.total) return 'Aún no hay gastos este mes.';
  const tagged = s.need + s.want + s.invest;
  if (!tagged) return `${fmt(s.total, baseCurrency(db))} este mes, aún sin etiquetar como necesidad, deseo o inversión.`;
  const p = (v: number) => Math.round((v / s.total) * 100);
  const parts = [`${p(s.need)}% necesidad`, `${p(s.want)}% deseo`, `${p(s.invest)}% inversión`];
  return `De ${fmt(s.total, baseCurrency(db))} este mes: ${parts.join(', ')}.` + (s.untagged ? ` (${fmt(s.untagged, baseCurrency(db))} sin etiquetar)` : '');
}
/** Mes en curso contra el mes anterior hasta el mismo día (comparación justa). Elige el cambio más notable. */
export function compareSentence(db: Db, now = Date.now()): string | null {
  const today = localDay(now); const m = monthOf(now); const dd = today.slice(8);
  const pm = addMonths(m + '-01', -1).slice(0, 7);
  const cur = (cat: string) => db.get<{ s: number | null }>(`SELECT SUM(${BASE}) s FROM transactions WHERE kind='expense' AND category_id=? AND day>=? AND day<=?`, [cat, m + '-01', today])?.s ?? 0;
  const prev = (cat: string) => db.get<{ s: number | null }>(`SELECT SUM(${BASE}) s FROM transactions WHERE kind='expense' AND category_id=? AND day>=? AND day<=?`, [cat, pm + '-01', pm + '-' + dd])?.s ?? 0;
  let best: { name: string; pct: number } | null = null;
  for (const c of db.all<{ id: string; name: string }>("SELECT id,name FROM categories WHERE kind='expense'")) {
    const a = cur(c.id), b = prev(c.id); if (b < 500) continue; // sin base de comparación útil (< $5)
    const pct = Math.round(((a - b) / b) * 100);
    if (!best || Math.abs(pct) > Math.abs(best.pct)) best = { name: c.name, pct };
  }
  if (!best || best.pct === 0) return null;
  return `Vas ${Math.abs(best.pct)}% ${best.pct < 0 ? 'por debajo' : 'por encima'} del mes pasado en ${best.name.toLowerCase()}.`;
}
export function accountBalance(db: Db, accountId: string): number {
  const a = db.get<{ opening_cents: number }>('SELECT opening_cents FROM accounts WHERE id=?', [accountId]);
  const sum = (sql: string) => db.get<{ s: number | null }>(sql, [accountId])?.s ?? 0;
  return (a?.opening_cents ?? 0) + sum(`SELECT SUM(${BASE}) s FROM transactions WHERE kind='income' AND account_id=?`)
    - sum(`SELECT SUM(${BASE}) s FROM transactions WHERE kind='expense' AND account_id=?`)
    - sum(`SELECT SUM(${BASE}) s FROM transactions WHERE kind='transfer' AND account_id=?`)
    + sum(`SELECT SUM(${BASE}) s FROM transactions WHERE kind='transfer' AND to_account_id=?`);
}

/* ───────── Presupuesto con avisos suaves ───────── */
export function setBudget(db: Db, month: string, categoryId: string | null, limit_cents: number) {
  if (limit_cents <= 0) throw new Error('límite inválido');
  const ex = db.get<{ id: string }>('SELECT id FROM budgets WHERE month=? AND category_id IS ?', [month, categoryId]);
  if (ex) db.run('UPDATE budgets SET limit_cents=?, warned80=0, warned100=0 WHERE id=?', [limit_cents, ex.id]);
  else db.run('INSERT INTO budgets (id,month,category_id,limit_cents) VALUES (?,?,?,?)', [uid(), month, categoryId, limit_cents]);
}
export function budgetStatus(db: Db, month: string) {
  return db.all<{ id: string; category_id: string | null; limit_cents: number }>('SELECT id,category_id,limit_cents FROM budgets WHERE month=?', [month]).map((b) => {
    const spent = db.get<{ s: number | null }>(`SELECT SUM(${BASE}) s FROM transactions WHERE kind='expense' AND substr(day,1,7)=? ${b.category_id ? 'AND category_id=?' : ''}`,
      b.category_id ? [month, b.category_id] : [month])?.s ?? 0;
    const name = b.category_id ? db.get<{ name: string }>('SELECT name FROM categories WHERE id=?', [b.category_id])?.name ?? '' : 'Total';
    return { ...b, name, spent, pct: Math.round((spent / b.limit_cents) * 100) };
  });
}
/** Devuelve avisos nuevos (una sola vez por umbral). Voz serena, sin reproche. */
export function budgetWarnings(db: Db, month: string): string[] {
  const out: string[] = [];
  for (const b of budgetStatus(db, month)) {
    const f = db.get<{ warned80: number; warned100: number }>('SELECT warned80,warned100 FROM budgets WHERE id=?', [b.id])!;
    const label = b.category_id ? `de ${b.name.toLowerCase()}` : 'del mes';
    if (b.pct >= 100 && !f.warned100) { db.run('UPDATE budgets SET warned80=1, warned100=1 WHERE id=?', [b.id]); out.push(`Llegaste al presupuesto ${label}. Decide con calma lo que sigue.`); }
    else if (b.pct >= 80 && b.pct < 100 && !f.warned80) { db.run('UPDATE budgets SET warned80=1 WHERE id=?', [b.id]); out.push(`Llevas el ${b.pct}% del presupuesto ${label}.`); }
  }
  return out;
}

/* ───────── Templanza: pausa de 24 horas para deseos ───────── */
export function createWait(db: Db, w: { amount_cents: number; currency?: string; category_id?: string; merchant?: string; note?: string }, now = Date.now()): string {
  if (!Number.isInteger(w.amount_cents) || w.amount_cents <= 0) throw new Error('monto inválido');
  const id = uid();
  db.run('INSERT INTO wishlist_24h (id,amount_cents,currency,category_id,merchant,note,created_at,ask_at) VALUES (?,?,?,?,?,?,?,?)',
    [id, w.amount_cents, w.currency ?? baseCurrency(db), w.category_id ?? null, w.merchant ?? null, w.note ?? null, now, now + DAY_MS]);
  return id;
}
export interface Wait { id: string; amount_cents: number; currency: string; category_id: string | null; merchant: string | null; note: string | null; ask_at: number; status: string }
/** Los que ya cumplieron 24 h y esperan tu respuesta: "¿sigues queriéndolo?" */
export function dueAsks(db: Db, now = Date.now()): Wait[] {
  db.run("UPDATE wishlist_24h SET status='asked' WHERE status='waiting' AND ask_at<=?", [now]);
  return db.all<Wait>("SELECT * FROM wishlist_24h WHERE status='asked' ORDER BY ask_at");
}
export const stillWaiting = (db: Db, now = Date.now()) => db.all<Wait>("SELECT * FROM wishlist_24h WHERE status='waiting' AND ask_at>? ORDER BY ask_at", [now]);
export function resolveWait(db: Db, id: string, choice: 'bought' | 'dropped', now = Date.now()): string | null {
  const w = db.get<Wait>('SELECT * FROM wishlist_24h WHERE id=?', [id]); if (!w) return null;
  return db.tx(() => {
    let txId: string | null = null;
    if (choice === 'bought') txId = addTx(db, { amount_cents: w.amount_cents, currency: w.currency, category_id: w.category_id, nature: 'want', merchant: w.merchant ?? undefined, note: w.note ?? undefined }, now);
    db.run('UPDATE wishlist_24h SET status=?, tx_id=? WHERE id=?', [choice, txId, id]);
    return txId;
  });
}
/** Lo que decidiste no gastar. Se muestra como logro tranquilo, sin sermón. */
export const notSpent = (db: Db) => db.get<{ s: number | null }>("SELECT SUM(ROUND(amount_cents*1.0)) s FROM wishlist_24h WHERE status='dropped'")?.s ?? 0;

/* ───────── Suscripciones y recurrentes ───────── */
export function addSubscription(db: Db, s: { name: string; amount_cents: number; currency?: string; every_n?: number; unit?: 'week' | 'month' | 'year'; next_due: string; category_id?: string; remind_days?: number }): string {
  const id = uid();
  db.run('INSERT INTO subscriptions (id,name,amount_cents,currency,every_n,unit,next_due,category_id,remind_days) VALUES (?,?,?,?,?,?,?,?,?)',
    [id, s.name.trim(), s.amount_cents, s.currency ?? baseCurrency(db), s.every_n ?? 1, s.unit ?? 'month', s.next_due, s.category_id ?? null, s.remind_days ?? 2]);
  return id;
}
export function monthlyEquivalent(s: { amount_cents: number; every_n: number; unit: string }): number {
  const f = s.unit === 'week' ? 52 / 12 : s.unit === 'year' ? 1 / 12 : 1;
  return Math.round((s.amount_cents * f) / Math.max(1, s.every_n));
}
export function subscriptionsMonthly(db: Db): number {
  return db.all<{ amount_cents: number; every_n: number; unit: string; currency: string }>('SELECT * FROM subscriptions WHERE active=1')
    .reduce((a, s) => a + Math.round(monthlyEquivalent(s) * rateOf(db, s.currency)), 0);
}
/** Cobros próximos dentro de su ventana de aviso. */
export function upcomingCharges(db: Db, now = Date.now()) {
  const today = localDay(now);
  return db.all<{ id: string; name: string; amount_cents: number; currency: string; next_due: string; remind_days: number }>('SELECT * FROM subscriptions WHERE active=1 ORDER BY next_due')
    .filter((s) => s.next_due <= addDays(today, s.remind_days))
    .map((s) => ({ ...s, overdue: s.next_due < today, in_days: Math.round((Date.parse(s.next_due) - Date.parse(today)) / DAY_MS) }));
}
export function chargeSubscription(db: Db, id: string, now = Date.now()): string {
  const s = db.get<{ name: string; amount_cents: number; currency: string; every_n: number; unit: string; next_due: string; category_id: string | null }>('SELECT * FROM subscriptions WHERE id=?', [id]);
  if (!s) throw new Error('suscripción desconocida');
  return db.tx(() => {
    const tx = addTx(db, { amount_cents: s.amount_cents, currency: s.currency, category_id: s.category_id, merchant: s.name, nature: 'need' }, now);
    db.run('UPDATE transactions SET subscription_id=? WHERE id=?', [id, tx]);
    const next = s.unit === 'week' ? addDays(s.next_due, 7 * s.every_n) : s.unit === 'year' ? addMonths(s.next_due, 12 * s.every_n) : addMonths(s.next_due, s.every_n);
    db.run('UPDATE subscriptions SET next_due=? WHERE id=?', [next, id]);
    return tx;
  });
}
/** Detecta repeticiones: mismo comercio ≥3 veces, intervalos regulares y montos parecidos. */
export function detectRecurring(db: Db) {
  const rows = db.all<{ merchant: string; day: string; amount_cents: number }>("SELECT merchant,day,amount_cents FROM transactions WHERE kind='expense' AND merchant IS NOT NULL AND subscription_id IS NULL ORDER BY day");
  const known = new Set(db.all<{ name: string }>('SELECT name FROM subscriptions').map((s) => norm(s.name)));
  const groups = new Map<string, typeof rows>();
  rows.forEach((r) => groups.set(norm(r.merchant), [...(groups.get(norm(r.merchant)) ?? []), r]));
  const out: { merchant: string; amount_cents: number; unit: 'week' | 'month'; count: number; next_due: string }[] = [];
  groups.forEach((g, key) => {
    if (g.length < 3 || known.has(key)) return;
    const gaps = g.slice(1).map((r, i) => Math.round((Date.parse(r.day) - Date.parse(g[i].day)) / DAY_MS));
    const amounts = g.map((r) => r.amount_cents).sort((a, b) => a - b); const med = amounts[Math.floor(amounts.length / 2)];
    if (!amounts.every((a) => Math.abs(a - med) <= med * 0.1)) return;
    const monthly = gaps.every((x) => x >= 26 && x <= 35), weekly = gaps.every((x) => x >= 6 && x <= 8);
    if (!monthly && !weekly) return;
    const last = g[g.length - 1].day;
    out.push({ merchant: g[0].merchant, amount_cents: med, unit: monthly ? 'month' : 'week', count: g.length, next_due: monthly ? addMonths(last, 1) : addDays(last, 7) });
  });
  return out;
}

/* ───────── Deudas y me deben ───────── */
export function addDebt(db: Db, d: { direction: 'i_owe' | 'owed_to_me'; who: string; amount_cents: number; due_day?: string; note?: string }, now = Date.now()): string {
  if (!d.who.trim() || d.amount_cents <= 0) throw new Error('datos incompletos');
  const id = uid();
  db.run('INSERT INTO debts (id,direction,who,amount_cents,currency,due_day,note,created_at) VALUES (?,?,?,?,?,?,?,?)', [id, d.direction, d.who.trim(), d.amount_cents, baseCurrency(db), d.due_day ?? null, d.note ?? null, now]);
  return id;
}
export const markDebtPaid = (db: Db, id: string, now = Date.now()) => { db.run('UPDATE debts SET paid_at=? WHERE id=? AND paid_at IS NULL', [now, id]); };
export function debtSummary(db: Db, now = Date.now()) {
  const open = db.all<{ id: string; direction: string; who: string; amount_cents: number; due_day: string | null }>('SELECT * FROM debts WHERE paid_at IS NULL ORDER BY due_day IS NULL, due_day');
  const today = localDay(now);
  return { open, owe: open.filter((d) => d.direction === 'i_owe').reduce((a, d) => a + d.amount_cents, 0), owed: open.filter((d) => d.direction === 'owed_to_me').reduce((a, d) => a + d.amount_cents, 0),
    dueSoon: open.filter((d) => d.due_day && d.due_day <= addDays(today, 3)) };
}

/* ───────── Metas de ahorro ───────── */
export function addGoal(db: Db, name: string, target_cents: number, target_day?: string, now = Date.now()): string {
  if (!name.trim() || target_cents <= 0) throw new Error('datos incompletos');
  const id = uid(); db.run('INSERT INTO goals (id,name,target_cents,currency,target_day,created_at) VALUES (?,?,?,?,?,?)', [id, name.trim(), target_cents, baseCurrency(db), target_day ?? null, now]); return id;
}
export function contribute(db: Db, id: string, cents: number) {
  if (cents === 0 || !Number.isInteger(cents)) throw new Error('monto inválido');
  db.run('UPDATE goals SET saved_cents=MAX(0, saved_cents+?) WHERE id=?', [cents, id]);
}
export const goals = (db: Db) => db.all<{ id: string; name: string; target_cents: number; saved_cents: number; target_day: string | null }>('SELECT * FROM goals ORDER BY created_at')
  .map((g) => ({ ...g, pct: Math.min(100, Math.round((g.saved_cents / g.target_cents) * 100)) }));

/* ───────── Búsqueda en lenguaje natural ───────── */
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const STOP = new Set('lo que cuanto cuantos he fue fueron en de del el la los las mi mis un una y a por con para me ano año mes semana gaste gasto gastos gastado pague pagado compre compras gane ganado ingrese ingresos cobre total todo todos todas'.split(' '));
export function searchTx(db: Db, query: string, now = Date.now()) {
  const q = norm(query); let from = '0000-01-01', to = '9999-12-31', label = 'en total';
  const today = localDay(now); const cy = Number(today.slice(0, 4)), cm = Number(today.slice(5, 7));
  const mi = MONTHS.findIndex((m) => new RegExp(`\\b${m}\\b`).test(q.replace('setiembre', 'septiembre')));
  const yearM = q.match(/\b(20\d\d)\b/);
  if (mi >= 0) { const y = yearM ? Number(yearM[1]) : mi + 1 > cm ? cy - 1 : cy; const mm = String(mi + 1).padStart(2, '0'); from = `${y}-${mm}-01`; to = `${y}-${mm}-31`; label = `${MONTHS[mi]} ${y}`; }
  else if (/\bhoy\b/.test(q)) { from = to = today; label = 'hoy'; }
  else if (/\bayer\b/.test(q)) { from = to = addDays(today, -1); label = 'ayer'; }
  else if (/esta semana/.test(q)) { from = weekStart(now); to = today; label = 'esta semana'; }
  else if (/(mes pasado|mes anterior)/.test(q)) { const pm = addMonths(today.slice(0, 7) + '-01', -1).slice(0, 7); from = pm + '-01'; to = pm + '-31'; label = 'el mes pasado'; }
  else if (/(este mes|del mes)/.test(q)) { from = today.slice(0, 7) + '-01'; to = today.slice(0, 7) + '-31'; label = 'este mes'; }
  else if (/(este ano|este año)/.test(q) || (yearM && mi < 0)) { const y = yearM ? yearM[1] : String(cy); from = `${y}-01-01`; to = `${y}-12-31`; label = `en ${y}`; }
  const kind = /(gane|ingres|cobre|recibi)/.test(q) ? 'income' : 'expense';
  const terms = q.replace(/[¿?¡!.,]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w) && !MONTHS.includes(w) && w !== 'setiembre' && !/^20\d\d$/.test(w)
    && !['hoy', 'ayer', 'esta', 'este', 'pasado', 'anterior', 'semana'].includes(w));
  const rows = db.all<{ id: string; day: string; amount_cents: number; base: number; currency: string; merchant: string | null; note: string | null; cat: string | null }>(
    `SELECT t.id,t.day,t.amount_cents,${BASE.replace(/amount_cents|fx_rate/g, (x) => 't.' + x)} base,t.currency,t.merchant,t.note,c.name cat FROM transactions t LEFT JOIN categories c ON c.id=t.category_id
     WHERE t.kind=? AND t.day>=? AND t.day<=? ORDER BY t.day DESC, t.created_at DESC`, [kind, from, to])
    .filter((r) => terms.every((w) => { const hay = norm(`${r.cat ?? ''} ${r.merchant ?? ''} ${r.note ?? ''}`); return hay.includes(w) || (w.length >= 5 && hay.includes(w.replace(/(es|s|a|o)$/, ''))); }));
  return { kind, label, terms, rows, total: rows.reduce((a, r) => a + r.base, 0) };
}

/* ───────── Exportar / respaldo ───────── */
const csvCell = (v: unknown) => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function exportCsv(db: Db): string {
  const rows = db.all<Record<string, unknown>>(`SELECT t.day fecha, t.kind tipo, t.amount_cents/100.0 monto, t.currency moneda, a.name cuenta, c.name categoria, t.nature etiqueta, t.merchant comercio, t.note nota
    FROM transactions t LEFT JOIN accounts a ON a.id=t.account_id LEFT JOIN categories c ON c.id=t.category_id ORDER BY t.day, t.created_at`);
  const cols = ['fecha', 'tipo', 'monto', 'moneda', 'cuenta', 'categoria', 'etiqueta', 'comercio', 'nota'];
  return [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(c === 'monto' ? (r[c] as number).toFixed(2) : r[c])).join(','))].join('\n');
}
const TABLES = ['settings', 'lists', 'recurrences', 'items', 'subtasks', 'meditation_sessions', 'journal_entries', 'quotes', 'challenges', 'habits', 'habit_logs',
  'accounts', 'categories', 'transactions', 'wishlist_24h', 'budgets', 'subscriptions', 'debts', 'goals', 'vault_items', 'captures', 'saved_places', 'contacts_saved'];
export function backupJson(db: Db, now = Date.now()): string {
  const tables: Record<string, unknown[]> = {}; TABLES.forEach((t) => { tables[t] = db.all(`SELECT * FROM ${t}`); });
  return JSON.stringify({ app: 'chandal', version: 1, exported_at: now, tables });
}
/** Valida antes de tocar nada; reemplaza todo en una sola transacción (si algo falla, no cambia nada). */
export function restoreJson(db: Db, json: string): { tables: number; rows: number } {
  let d: { app?: string; version?: number; tables?: Record<string, Record<string, unknown>[]> };
  try { d = JSON.parse(json); } catch { throw new Error('archivo inválido'); }
  if (d.app !== 'chandal' || d.version !== 1 || !d.tables) throw new Error('no es un respaldo de Chandal');
  let rows = 0;
  db.tx(() => {
    db.exec('PRAGMA defer_foreign_keys = ON');
    [...TABLES].reverse().forEach((t) => db.run(`DELETE FROM ${t}`));
    for (const t of TABLES) for (const r of d.tables![t] ?? []) {
      const cols = Object.keys(r); if (!cols.length) continue;
      db.run(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map((c) => r[c]));
      rows++;
    }
  });
  return { tables: TABLES.length, rows };
}
