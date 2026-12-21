import { testDb } from './helpers';
import * as S from '../src/domain/sistema3';

const NOON = new Date(2026, 11, 14, 12).getTime(); // 14 dic 2026

describe('Sistema 3', () => {
  it('suma ingresos por línea y calcula el avance del mes', () => {
    const db = testDb();
    S.addIncome(db, '33r', 10_000, 'primer cliente', NOON);
    S.addIncome(db, 'dogo', 2_500, '', NOON);
    const s = S.status(db, NOON);
    expect(s.total).toBe(12_500); expect(s.goal).toBe(50_000); expect(s.remaining).toBe(37_500); expect(s.pct).toBe(25);
    expect(s.lines.find((l) => l.id === '33r')!.pct).toBe(50);
    expect(s.lines.find((l) => l.id === 'nutribites')!.cents).toBe(0);
  });
  it('no mezcla meses y permite deshacer', () => {
    const db = testDb();
    S.addIncome(db, 'nutribites', 5_000, '', new Date(2026, 10, 30, 12).getTime());
    const id = S.addIncome(db, 'nutribites', 7_000, '', NOON);
    expect(S.status(db, NOON).total).toBe(7_000);
    S.undoIncome(db, id); expect(S.status(db, NOON).total).toBe(0);
  });
  it('rechaza montos y líneas inválidos', () => {
    const db = testDb();
    expect(() => S.addIncome(db, '33r', 0)).toThrow(); expect(() => S.addIncome(db, '33r', 1.5)).toThrow();
    expect(() => S.addIncome(db, 'otra' as never, 100)).toThrow();
  });
  it('cuenta la actividad de hoy y de la semana', () => {
    const db = testDb();
    for (let i = 0; i < 10; i++) S.logActivity(db, 'dogo', 'contacto', NOON);
    const id = S.logActivity(db, '33r', 'pedido', NOON);
    S.logActivity(db, 'dogo', 'muestra', NOON - 3 * 86_400_000);
    let t = S.today(db, NOON);
    expect(t.counts.contacto).toBe(10); expect(t.met).toBe(true); expect(t.counts.pedido).toBe(1);
    expect(S.week(db, NOON).muestra).toBe(1);
    S.undoActivity(db, id); t = S.today(db, NOON); expect(t.counts.pedido).toBe(0);
  });
  it('fase, día del plan y cuenta atrás al cumpleaños', () => {
    const db = testDb();
    expect(S.phase(db, NOON).day).toBe(1); expect(S.phase(db, NOON).name).toMatch(/Base/);
    expect(S.phase(db, NOON + 6 * 86_400_000)).toMatchObject({ day: 7, name: 'Base y primeras ventas' });
    expect(S.phase(db, NOON + 7 * 86_400_000)).toMatchObject({ day: 8, name: 'Pilotos' });
    expect(S.phase(db, NOON + 20 * 86_400_000).name).toBe('Pilotos');
    expect(S.daysToBirthday(db, NOON)).toBe(7);
    expect(S.daysToBirthday(db, new Date(2026, 11, 21, 9).getTime())).toBe(0);
    expect(S.daysToBirthday(db, new Date(2026, 11, 22, 9).getTime())).toBe(364);
  });
  it('la rampa de 12 meses sube cada mes y termina en $20,000', () => {
    const tot = S.RAMP.map(S.lineSum);
    expect(tot).toHaveLength(12); expect(tot[11]).toBe(2_000_000);
    expect(tot.every((x, i) => i === 0 || x > tot[i - 1])).toBe(true);
    expect(S.RAMP[11]['33r'] / tot[11]).toBeGreaterThan(0.7);
    expect(S.CAPITAL.reduce((a, c) => a + c.cents, 0)).toBe(20_000);
  });
  it('mes del plan, acumulado y brecha contra la Prado', () => {
    const db = testDb();
    expect(S.planMonth(db, NOON)).toBe(1); expect(S.planMonth(db, NOON + 30 * 86_400_000)).toBe(2); expect(S.planMonth(db, NOON + 900 * 86_400_000)).toBe(12);
    const p = S.plan(db, NOON + 60 * 86_400_000);
    expect(p.month).toBe(3); expect(p.total).toBe(200_000); expect(p.before).toBe(150_000);
    expect(p.planned).toBe(S.RAMP.map(S.lineSum).reduce((a, b) => a + b, 0)); expect(p.gap).toBe(S.PRADO.needCents - p.planned);
    expect(S.plan(db, new Date(2026, 11, 21, 9).getTime()).daysToPrado).toBe(365);
  });
  it('checklist diaria: manuales se tachan, automáticas siguen la actividad', () => {
    const db = testDb();
    let c = S.checklist(db, NOON);
    expect(c.total).toBe(9); expect(c.done).toBe(0); expect(c.minutes).toBe(210);
    expect(S.toggleCheck(db, 'oferta', NOON)).toBe(true);
    expect(S.toggleCheck(db, 'cont5', NOON)).toBe(false); // automática: no se alterna a mano
    for (let i = 0; i < 5; i++) S.logActivity(db, 'dogo', 'contacto', NOON);
    c = S.checklist(db, NOON);
    expect(c.blocks[0].items.find((i) => i.id === 'cont5')).toMatchObject({ done: true, progress: '5/5' });
    expect(c.done).toBe(2);
    S.toggleCheck(db, 'oferta', NOON); expect(S.checklist(db, NOON).done).toBe(1); // se destacha
  });
  it('la checklist del día no se arrastra al día siguiente', () => {
    const db = testDb();
    S.toggleCheck(db, 'man', NOON);
    expect(S.checklist(db, NOON).done).toBe(1);
    expect(S.checklist(db, NOON + 86_400_000).done).toBe(0);
  });
  it('fase 2: cada día de la semana trae su frente local y 33r va siempre primero', () => {
    const db = testDb(); const MON = NOON + 7 * 86_400_000; const at = (d: number) => MON + d * 86_400_000;
    const ids = (t: number) => S.checklist(db, t).blocks.flatMap((b) => b.items.map((i) => i.id));
    expect(S.checklist(db, MON).blocks[0].items.map((i) => i.id)).toEqual(['p33', 'c33r', 'seg33']);
    expect(ids(MON)).toEqual(expect.arrayContaining(['demo', 'pedn', 'pedd']));
    expect(ids(at(1))).toEqual(expect.arrayContaining(['cnut', 'comp'])); expect(ids(at(2))).toEqual(expect.arrayContaining(['cdog', 'muestra']));
    expect(ids(at(3))).toEqual(expect.arrayContaining(['ruta'])); expect(ids(at(4))).toEqual(expect.arrayContaining(['rep', 'reunion']));
    expect(ids(at(5))).not.toContain('demo'); expect(ids(at(5))).toContain('entr');
    const dom = S.checklist(db, at(6)); expect(dom.blocks.map((b) => b.id)).toEqual(['rev']); expect(dom.minutes).toBe(45);
    for (const d of [0, 1, 2, 3, 4, 5, 6]) { const all = ids(at(d)); expect(new Set(all).size).toBe(all.length); }
  });
  it('lunes de fase 2: contactos de 33r automáticos; completar todo marca el día', () => {
    const db = testDb(); const D8 = NOON + 7 * 86_400_000;
    for (let i = 0; i < 10; i++) S.logActivity(db, '33r', 'contacto', D8);
    for (const id of ['p33', 'seg33', 'demo', 'pedn', 'pedd', 'cobro', 'reg', 'man']) expect(S.toggleCheck(db, id, D8)).toBe(true);
    const c = S.checklist(db, D8); expect(c.complete).toBe(true); expect(c.pct).toBe(100);
  });
  it('hitos de la fase se tachan y persisten por fase', () => {
    const db = testDb();
    expect(S.toggleMilestone(db, 'of', NOON)).toBe(true); expect(S.toggleMilestone(db, 'cli', NOON)).toBe(false);
    expect(S.milestones(db, NOON)).toMatchObject({ phase: 1, done: 1 });
    expect(S.milestones(db, NOON + 7 * 86_400_000)).toMatchObject({ phase: 2, done: 0 });
  });
});
