import { testDb } from './helpers';
import * as S from '../src/domain/sistema3';

const NOON = new Date(2026, 11, 21, 12).getTime(); // lunes 21 dic 2026, día 1 del plan
const DAY = 86_400_000;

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
    expect(S.daysToBirthday(db, NOON)).toBe(0);
    expect(S.daysToBirthday(db, new Date(2026, 11, 20, 9).getTime())).toBe(1);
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
    expect(S.plan(db, NOON).daysToPrado).toBe(365);
  });
  it('semana 1: cada día tiene tareas propias para montar la presencia', () => {
    const db = testDb(); const at = (d: number) => NOON + d * DAY;
    let c = S.checklist(db, NOON); const ids0 = c.blocks.flatMap((b) => b.items.map((i) => i.id));
    expect(ids0).toEqual(expect.arrayContaining(['d33', 'cook', 'inut', 'gnut', 'idog', 'gdog', 'cobro']));
    for (let d = 0; d < 7; d++) { const all = S.checklist(db, at(d)).blocks.flatMap((b) => b.items.map((i) => i.id)); expect(new Set(all).size).toBe(all.length); expect(all.length).toBeGreaterThan(3); }
    c = S.checklist(db, at(4)); expect(c.blocks.flatMap((b) => b.items).find((i) => i.id === 'c33r')).toMatchObject({ auto: true, progress: '0/8' });
    expect(S.toggleCheck(db, 'd33', NOON)).toBe(true); expect(S.toggleCheck(db, 'd33', at(1))).toBe(false); // otra tarea de otro día
    expect(S.checklist(db, NOON).done).toBe(1);
    expect(S.checklist(db, at(6)).blocks.map((b) => b.id)).toEqual(['rev']);
  });
  it('checklist automática: los contactos de 33r se completan con la actividad', () => {
    const db = testDb(); const D = NOON + 4 * DAY;
    for (let i = 0; i < 8; i++) S.logActivity(db, '33r', 'contacto', D);
    expect(S.checklist(db, D).blocks.flatMap((b) => b.items).find((i) => i.id === 'c33r')).toMatchObject({ done: true, progress: '8/8' });
  });
  it('la checklist del día no se arrastra al día siguiente', () => {
    const db = testDb(); S.toggleCheck(db, 'man', NOON);
    expect(S.checklist(db, NOON).done).toBe(1); expect(S.checklist(db, NOON + DAY).done).toBe(0);
  });
  it('fase 2: horario completo con contenido, redes y experimento, distinto cada día', () => {
    const db = testDb(); const MON = NOON + 7 * DAY; const at = (d: number) => MON + d * DAY;
    const mon = S.checklist(db, MON);
    expect(mon.blocks.map((b) => b.id)).toEqual(['am', 'ct', 'md', 'ca', 'rd', 'ex', 'pm']); expect(mon.minutes).toBe(495);
    expect(mon.blocks[0].when).toMatch(/^07:30/); expect(mon.blocks[0].items.map((i) => i.id)).toEqual(['p33', 'c33r', 'seg33']);
    const ids = (t: number) => S.checklist(db, t).blocks.flatMap((b) => b.items.map((i) => i.id));
    expect(ids(MON)).toEqual(expect.arrayContaining(['ct1', 'demo', 'pedn', 'dm', 'com', 'hist', 'exp']));
    expect(ids(at(1))).toEqual(expect.arrayContaining(['cnut', 'comp'])); expect(ids(at(2))).toEqual(expect.arrayContaining(['cdog', 'muestra']));
    expect(ids(at(3))).toContain('ruta'); expect(ids(at(4))).toEqual(expect.arrayContaining(['rep', 'reunion']));
    const sat = S.checklist(db, at(5)); expect(sat.blocks.map((b) => b.id)).toEqual(['am', 'ct', 'ca', 'rd', 'ex', 'pm']);
    const dom = S.checklist(db, at(6)); expect(dom.blocks.map((b) => b.id)).toEqual(['rev']); expect(dom.minutes).toBe(90);
    for (let d = 0; d < 7; d++) { const all = ids(at(d)); expect(new Set(all).size).toBe(all.length); }
  });
  it('cada día de la semana publica contenido de una marca', () => {
    const db = testDb(); const MON = NOON + 7 * DAY;
    const title = (d: number) => S.checklist(db, MON + d * DAY).blocks.find((b) => b.id === 'ct')!.items.map((i) => i.title).join(' | ');
    expect(title(0)).toMatch(/33r/); expect(title(1)).toMatch(/Nutribites/); expect(title(2)).toMatch(/Dogo/); expect(title(5)).toMatch(/grabación/);
  });
  it('lunes de fase 2: completar todo marca el día', () => {
    const db = testDb(); const MON = NOON + 7 * DAY;
    for (let i = 0; i < 10; i++) S.logActivity(db, '33r', 'contacto', MON);
    for (let i = 0; i < 3; i++) S.logActivity(db, 'nutribites', 'contacto', MON);
    for (const it of S.checklist(db, MON).blocks.flatMap((b) => b.items).filter((i) => !i.auto)) expect(S.toggleCheck(db, it.id, MON)).toBe(true);
    const c = S.checklist(db, MON); expect(c.complete).toBe(true); expect(c.pct).toBe(100);
  });
  it('hitos de la fase se tachan y persisten por fase', () => {
    const db = testDb();
    expect(S.toggleMilestone(db, 'of', NOON)).toBe(true); expect(S.toggleMilestone(db, 'cli', NOON)).toBe(false);
    expect(S.milestones(db, NOON)).toMatchObject({ phase: 1, done: 1 });
    expect(S.milestones(db, NOON + 7 * DAY)).toMatchObject({ phase: 2, done: 0 });
  });
});
