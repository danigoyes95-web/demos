import { testDb } from './helpers';
import * as M from '../src/domain/money';
import * as C from '../src/domain/checklist';
import { DAY_MS } from '../src/domain/util';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 14);

describe('montos', () => {
  it.each([['12,50', 1250], ['12.5', 1250], ['1.234,56', 123456], ['1,234.56', 123456], ['$ 7', 700], ['1.234', 123400], ['0,05', 5], ['19.99', 1999], ['  45 ', 4500]])(
    'parseAmount(%s) = %i centavos', (s, c) => expect(M.parseAmount(s)).toBe(c));
  it('texto sin números es null; no hay errores de punto flotante', () => {
    expect(M.parseAmount('abc')).toBeNull(); expect(M.parseAmount('0.1')).toBe(10); expect(M.parseAmount('0.29')).toBe(29); expect(M.parseAmount('1.15')).toBe(115);
  });
  it('formato', () => { expect(M.fmt(123456)).toBe('$1,234.56'); expect(M.fmt(5)).toBe('$0.05'); expect(M.fmt(1000, 'EUR')).toBe('10.00 EUR'); expect(M.fmt(999, 'USD', true)).toBe('•••'); });
});

describe('registro rápido', () => {
  it('se guarda aunque solo ponga el monto (gasto, USD, efectivo, sin categoría)', () => {
    const db = testDb(); M.addTx(db, { amount_cents: 450 }, NOW);
    expect(db.get('SELECT kind,currency,account_id,category_id,nature FROM transactions')).toEqual({ kind: 'expense', currency: 'USD', account_id: 'efectivo', category_id: null, nature: null });
    expect(M.totals(db, NOW).today).toBe(450);
  });
  it('rechaza montos cero, negativos o con decimales sueltos', () => {
    const db = testDb(); [0, -5, 1.5].forEach((n) => expect(() => M.addTx(db, { amount_cents: n })).toThrow());
  });
  it('las 6 categorías más usadas se aprenden del uso', () => {
    const db = testDb();
    expect(M.topCategories(db).map((c) => c.id).slice(0, 2)).toEqual(['comida', 'transporte']); // orden inicial
    for (let i = 0; i < 3; i++) M.addTx(db, { amount_cents: 100, category_id: 'ocio' }, NOW);
    M.addTx(db, { amount_cents: 100, category_id: 'salud' }, NOW);
    const top = M.topCategories(db); expect(top).toHaveLength(6); expect(top[0].id).toBe('ocio'); expect(top[1].id).toBe('salud');
  });
});

describe('multimoneda', () => {
  it('convierte a base con la tasa del momento; el histórico no cambia si la tasa cambia', () => {
    const db = testDb(); M.setRate(db, 'EUR', 1.1);
    M.addTx(db, { amount_cents: 1000, currency: 'EUR' }, NOW); // 10 EUR = 11.00 USD
    M.setRate(db, 'EUR', 2);
    M.addTx(db, { amount_cents: 1000, currency: 'EUR' }, NOW); // 20.00 USD
    expect(M.totals(db, NOW).today).toBe(1100 + 2000);
  });
  it('redondeo por movimiento (0.333 → centavo)', () => {
    const db = testDb(); M.setRate(db, 'COP', 0.00025);
    M.addTx(db, { amount_cents: 1_000_000, currency: 'COP' }, NOW); expect(M.totals(db, NOW).today).toBe(250);
    M.addTx(db, { amount_cents: 1, currency: 'COP' }, NOW); // 0.00025 centavos → 0
    expect(M.totals(db, NOW).today).toBe(250);
    expect(() => M.setRate(db, 'EUR', 0)).toThrow();
  });
});

describe('cuentas y transferencias', () => {
  it('transferir no cuenta como gasto y mueve el saldo', () => {
    const db = testDb(); db.run("UPDATE accounts SET opening_cents=10000 WHERE id='banco'");
    M.addTx(db, { kind: 'transfer', amount_cents: 4000, account_id: 'banco', to_account_id: 'efectivo' }, NOW);
    M.addTx(db, { amount_cents: 500, account_id: 'efectivo' }, NOW);
    M.addTx(db, { kind: 'income', amount_cents: 20000, account_id: 'banco', category_id: 'sueldo' }, NOW);
    expect(M.accountBalance(db, 'banco')).toBe(10000 - 4000 + 20000);
    expect(M.accountBalance(db, 'efectivo')).toBe(4000 - 500);
    expect(M.totals(db, NOW)).toMatchObject({ today: 500, income: 20000 });
  });
  it('transferencia exige dos cuentas distintas', () => {
    const db = testDb(); expect(() => M.addTx(db, { kind: 'transfer', amount_cents: 1, account_id: 'banco', to_account_id: 'banco' })).toThrow();
  });
});

describe('hoy / semana / mes', () => {
  it('suma por periodo (semana empieza el lunes)', () => {
    const db = testDb(); // NOW = lunes 14-dic-2026
    M.addTx(db, { amount_cents: 100 }, NOW); M.addTx(db, { amount_cents: 200 }, NOW - DAY_MS); // domingo anterior: otra semana
    M.addTx(db, { amount_cents: 400 }, at(2026, 12, 2));
    expect(M.totals(db, NOW)).toMatchObject({ today: 100, week: 100, month: 700 });
  });
});

describe('presupuesto', () => {
  it('avisos suaves al 80% y al 100%, una sola vez cada uno', () => {
    const db = testDb(); M.setBudget(db, '2026-12', 'comida', 10000);
    M.addTx(db, { amount_cents: 7900, category_id: 'comida' }, NOW); expect(M.budgetWarnings(db, '2026-12')).toEqual([]);
    M.addTx(db, { amount_cents: 200, category_id: 'comida' }, NOW);
    const w = M.budgetWarnings(db, '2026-12'); expect(w).toHaveLength(1); expect(w[0]).toMatch(/81%.*comida/);
    expect(M.budgetWarnings(db, '2026-12')).toEqual([]);
    M.addTx(db, { amount_cents: 2000, category_id: 'comida' }, NOW);
    expect(M.budgetWarnings(db, '2026-12')[0]).toMatch(/Llegaste al presupuesto de comida/);
    expect(M.budgetWarnings(db, '2026-12')).toEqual([]);
    for (const m of [...w, 'Llegaste'].join(' ').split(' ')) expect(m).not.toMatch(/excediste|culpa|mal/i);
  });
  it('presupuesto total cuenta todas las categorías; cambiar el límite reinicia avisos', () => {
    const db = testDb(); M.setBudget(db, '2026-12', null, 1000);
    M.addTx(db, { amount_cents: 600, category_id: 'comida' }, NOW); M.addTx(db, { amount_cents: 300 }, NOW);
    expect(M.budgetStatus(db, '2026-12')[0]).toMatchObject({ name: 'Total', spent: 900, pct: 90 });
    expect(M.budgetWarnings(db, '2026-12')).toHaveLength(1);
    M.setBudget(db, '2026-12', null, 1050); expect(M.budgetWarnings(db, '2026-12')).toHaveLength(1);
    expect(() => M.setBudget(db, '2026-12', null, 0)).toThrow();
  });
});

describe('templanza: etiquetas y pausa de 24 h', () => {
  it('resumen necesidad / deseo / inversión sin juzgar', () => {
    const db = testDb();
    M.addTx(db, { amount_cents: 6000, nature: 'need' }, NOW); M.addTx(db, { amount_cents: 3000, nature: 'want' }, NOW); M.addTx(db, { amount_cents: 1000, nature: 'invest' }, NOW);
    const s = M.natureSentence(db, '2026-12'); expect(s).toBe('De $100.00 este mes: 60% necesidad, 30% deseo, 10% inversión.');
    expect(s).not.toMatch(/mal|exceso|culpa|derroch/i);
  });
  it('si nada está etiquetado no muestra porcentajes vacíos', () => {
    const db = testDb(); M.addTx(db, { amount_cents: 1250 }, NOW);
    expect(M.natureSentence(db, '2026-12')).toBe('$12.50 este mes, aún sin etiquetar como necesidad, deseo o inversión.');
  });
  it('la pausa deja el deseo en espera 24 h; pasado el día pregunta; "ya no lo quiero" no genera gasto', () => {
    const db = testDb(); const id = M.createWait(db, { amount_cents: 8000, merchant: 'Zapatillas' }, NOW);
    expect(M.totals(db, NOW).month).toBe(0);
    expect(M.dueAsks(db, NOW + 23 * 3600_000)).toHaveLength(0); expect(M.stillWaiting(db, NOW + 3600_000)).toHaveLength(1);
    const asks = M.dueAsks(db, NOW + DAY_MS + 1000); expect(asks.map((a) => a.merchant)).toEqual(['Zapatillas']);
    M.resolveWait(db, id, 'dropped', NOW + DAY_MS + 2000);
    expect(M.totals(db, NOW + DAY_MS).month).toBe(0); expect(M.notSpent(db)).toBe(8000); expect(M.dueAsks(db, NOW + 2 * DAY_MS)).toHaveLength(0);
  });
  it('"sigo queriéndolo" lo registra como gasto de deseo', () => {
    const db = testDb(); const id = M.createWait(db, { amount_cents: 2500, category_id: 'ocio' }, NOW);
    M.dueAsks(db, NOW + DAY_MS); const tx = M.resolveWait(db, id, 'bought', NOW + DAY_MS)!;
    expect(db.get('SELECT nature,amount_cents FROM transactions WHERE id=?', [tx])).toEqual({ nature: 'want', amount_cents: 2500 });
  });
});

describe('comparación con el mes anterior', () => {
  it('"vas 12% por debajo del mes pasado en comida" (mismo tramo del mes)', () => {
    const db = testDb();
    M.addTx(db, { amount_cents: 10000, category_id: 'comida' }, at(2026, 11, 5)); // hasta el 14 de nov
    M.addTx(db, { amount_cents: 5000, category_id: 'comida' }, at(2026, 11, 20)); // después del día 14: no entra
    M.addTx(db, { amount_cents: 8800, category_id: 'comida' }, at(2026, 12, 5));
    expect(M.compareSentence(db, NOW)).toBe('Vas 12% por debajo del mes pasado en comida.');
  });
  it('sin base de comparación útil no inventa nada', () => expect(M.compareSentence(testDb(), NOW)).toBeNull());
});

describe('suscripciones y recurrentes', () => {
  it('equivalente mensual (semana, mes, año, cada 2 meses) y total', () => {
    expect(M.monthlyEquivalent({ amount_cents: 1200, every_n: 1, unit: 'year' })).toBe(100);
    expect(M.monthlyEquivalent({ amount_cents: 600, every_n: 2, unit: 'month' })).toBe(300);
    expect(M.monthlyEquivalent({ amount_cents: 1200, every_n: 1, unit: 'week' })).toBe(5200);
    const db = testDb(); M.addSubscription(db, { name: 'Netflix', amount_cents: 1599, next_due: '2026-12-20' }); M.addSubscription(db, { name: 'iCloud', amount_cents: 1200, unit: 'year', next_due: '2027-03-01' });
    expect(M.subscriptionsMonthly(db)).toBe(1599 + 100);
  });
  it('avisa antes del cobro y al cobrar registra el gasto y avanza la fecha', () => {
    const db = testDb(); const id = M.addSubscription(db, { name: 'Netflix', amount_cents: 1599, next_due: '2026-12-15', remind_days: 2 });
    M.addSubscription(db, { name: 'Lejana', amount_cents: 100, next_due: '2027-02-01' });
    expect(M.upcomingCharges(db, NOW).map((u) => [u.name, u.in_days])).toEqual([['Netflix', 1]]);
    M.chargeSubscription(db, id, NOW);
    expect(db.get<{ next_due: string }>('SELECT next_due FROM subscriptions WHERE id=?', [id])!.next_due).toBe('2027-01-15');
    expect(M.totals(db, NOW).today).toBe(1599); expect(M.upcomingCharges(db, NOW)).toHaveLength(0);
  });
  it('fin de mes: cobro del 31 pasa a 28 de febrero', () => expect(M.addMonths('2027-01-31', 1)).toBe('2027-02-28'));
  it('detecta repeticiones mensuales con montos parecidos y no sugiere ruido', () => {
    const db = testDb();
    [at(2026, 9, 3), at(2026, 10, 3), at(2026, 11, 3)].forEach((t) => M.addTx(db, { amount_cents: 999, merchant: 'Spotify' }, t));
    [at(2026, 9, 3), at(2026, 9, 20), at(2026, 11, 28)].forEach((t) => M.addTx(db, { amount_cents: 500, merchant: 'Cafetería' }, t)); // irregular
    [at(2026, 9, 3), at(2026, 10, 3), at(2026, 11, 3)].forEach((t, i) => M.addTx(db, { amount_cents: 1000 * (i + 1), merchant: 'Varía' }, t)); // montos distintos
    const r = M.detectRecurring(db); expect(r.map((x) => x.merchant)).toEqual(['Spotify']);
    expect(r[0]).toMatchObject({ unit: 'month', amount_cents: 999, count: 3, next_due: '2026-12-03' });
    M.addSubscription(db, { name: 'spotify', amount_cents: 999, next_due: '2026-12-03' }); expect(M.detectRecurring(db)).toEqual([]);
  });
});

describe('deudas y metas', () => {
  it('quién, cuánto, fecha; marcar pagado; totales y vencen pronto', () => {
    const db = testDb();
    const a = M.addDebt(db, { direction: 'owed_to_me', who: 'Juan', amount_cents: 5000, due_day: '2026-12-15' }, NOW);
    M.addDebt(db, { direction: 'i_owe', who: 'Ana', amount_cents: 2000 }, NOW);
    let s = M.debtSummary(db, NOW); expect(s).toMatchObject({ owe: 2000, owed: 5000 }); expect(s.dueSoon.map((d) => d.who)).toEqual(['Juan']);
    M.markDebtPaid(db, a, NOW); s = M.debtSummary(db, NOW); expect(s.owed).toBe(0); expect(s.open).toHaveLength(1);
    expect(() => M.addDebt(db, { direction: 'i_owe', who: ' ', amount_cents: 1 })).toThrow();
  });
  it('metas: progreso, tope en 100% y no baja de cero', () => {
    const db = testDb(); const g = M.addGoal(db, 'Viaje', 100000, '2027-06-01', NOW);
    M.contribute(db, g, 25000); expect(M.goals(db)[0]).toMatchObject({ saved_cents: 25000, pct: 25 });
    M.contribute(db, g, 90000); expect(M.goals(db)[0].pct).toBe(100);
    M.contribute(db, g, -999999); expect(M.goals(db)[0].saved_cents).toBe(0);
  });
});

describe('búsqueda en lenguaje natural', () => {
  const seed = () => { const db = testDb();
    M.addTx(db, { amount_cents: 4000, category_id: 'transporte', note: 'gasolina' }, at(2026, 10, 5)); M.addTx(db, { amount_cents: 3500, category_id: 'transporte', merchant: 'Gasolinera Primax' }, at(2026, 10, 19));
    M.addTx(db, { amount_cents: 3000, category_id: 'transporte', note: 'gasolina' }, at(2026, 11, 2)); M.addTx(db, { amount_cents: 900, category_id: 'comida' }, at(2026, 10, 7));
    M.addTx(db, { kind: 'income', amount_cents: 90000, category_id: 'sueldo' }, at(2026, 10, 1)); return db; };
  it('"lo que gasté en gasolina en octubre"', () => { const r = M.searchTx(seed(), 'lo que gasté en gasolina en octubre', NOW); expect(r).toMatchObject({ total: 7500, label: 'octubre 2026', terms: ['gasolina'] }); expect(r.rows).toHaveLength(2); });
  it('por categoría y sin acentos', () => expect(M.searchTx(seed(), 'cuanto gaste en comida en octubre', NOW).total).toBe(900));
  it('ingresos y mes pasado', () => { expect(M.searchTx(seed(), 'cuánto gané en octubre', NOW).total).toBe(90000); expect(M.searchTx(seed(), 'gasolina mes pasado', NOW).total).toBe(3000); });
  it('un mes futuro se interpreta como el del año anterior', () => expect(M.searchTx(testDb(), 'gasté en diciembre', at(2026, 3, 1)).label).toBe('diciembre 2025'));
  it('sin términos suma todo el periodo', () => expect(M.searchTx(seed(), 'lo que gasté en octubre', NOW).total).toBe(4000 + 3500 + 900));
});

describe('exportar y respaldo', () => {
  it('CSV con comillas, comas, y neutraliza fórmulas', () => {
    const db = testDb(); M.addTx(db, { amount_cents: 1250, merchant: 'Café "Luna", centro', note: '=HYPERLINK("x")', category_id: 'comida' }, NOW);
    const [h, row] = M.exportCsv(db).split('\n'); expect(h).toBe('fecha,tipo,monto,moneda,cuenta,categoria,etiqueta,comercio,nota');
    expect(row).toContain('12.50'); expect(row).toContain('"Café ""Luna"", centro"'); expect(row).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it('respaldo JSON → restaurar en base nueva deja todo igual (checklist, finanzas, práctica)', () => {
    const a = testDb(); C.addMany(a, 'hoy', 'uno\ndos', NOW); C.activateStoicRoutine(a, 'practica', NOW); M.addTx(a, { amount_cents: 777, category_id: 'comida', merchant: 'X' }, NOW);
    M.addGoal(a, 'Meta', 1000, undefined, NOW); const json = M.backupJson(a, NOW);
    const b = testDb(); M.addTx(b, { amount_cents: 1 }, NOW); const r = M.restoreJson(b, json);
    expect(r.rows).toBeGreaterThan(20);
    expect(b.get<{ c: number }>('SELECT COUNT(*) c FROM items')!.c).toBe(a.get<{ c: number }>('SELECT COUNT(*) c FROM items')!.c);
    expect(M.totals(b, NOW).today).toBe(777); expect(M.goals(b)).toHaveLength(1);
  });
  it('un archivo malo no toca nada', () => {
    const db = testDb(); M.addTx(db, { amount_cents: 100 }, NOW);
    expect(() => M.restoreJson(db, 'no es json')).toThrow(); expect(() => M.restoreJson(db, '{"app":"otra"}')).toThrow();
    expect(() => M.restoreJson(db, JSON.stringify({ app: 'chandal', version: 1, tables: { transactions: [{ id: 'x', kind: 'raro' }] } }))).toThrow();
    expect(M.totals(db, NOW).today).toBe(100);
  });
});
