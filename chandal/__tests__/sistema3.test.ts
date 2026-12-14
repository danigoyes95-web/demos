import { testDb } from './helpers';
import * as S from '../src/domain/sistema3';

const NOON = new Date(2026, 11, 14, 12).getTime(); // 14 dic 2026

describe('Sistema 3', () => {
  it('suma ingresos por línea y calcula el avance del mes', () => {
    const db = testDb();
    S.addIncome(db, '33r', 10_000, 'primer cliente', NOON);
    S.addIncome(db, 'dogo', 2_500, '', NOON);
    const s = S.status(db, NOON);
    expect(s.total).toBe(12_500); expect(s.goal).toBe(200_000); expect(s.remaining).toBe(187_500); expect(s.pct).toBe(6);
    expect(s.lines.find((l) => l.id === '33r')!.pct).toBe(10);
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
  it('las metas por línea suman la meta total', () => {
    expect(S.LINES.reduce((a, l) => a + l.goalCents, 0)).toBe(200_000);
    expect(S.CAPITAL.reduce((a, c) => a + c.cents, 0)).toBe(20_000);
  });
});
