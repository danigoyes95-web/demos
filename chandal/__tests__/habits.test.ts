import { testDb } from './helpers';
import * as H from '../src/domain/habits';
import { DAY_MS } from '../src/domain/util';

const AM = new Date(2026, 11, 14, 7, 30).getTime();
const PM = new Date(2026, 11, 14, 17, 0).getTime();
const get = (db: ReturnType<typeof testDb>, id: string, now: number) => H.progress(db, now).find((h) => h.id === id)!;

describe('no negociables', () => {
  it('vienen sembrados: 30 flexiones y 30 min de lectura', () => {
    const p = H.progress(testDb(), AM);
    expect(p.map((h) => [h.id, h.target, h.unit])).toEqual([['flexiones', 30, 'reps'], ['lectura', 1800, 'seconds']]);
    expect(p.every((h) => h.done === 0 && !h.met)).toBe(true);
  });
  it('flexiones en dos rondas: 10 por la mañana + 20 por la tarde cumplen la meta', () => {
    const db = testDb();
    H.log(db, 'flexiones', 10, AM);
    expect(get(db, 'flexiones', AM)).toMatchObject({ done: 10, remaining: 20, met: false, rounds: 1 });
    H.log(db, 'flexiones', 20, PM);
    expect(get(db, 'flexiones', PM)).toMatchObject({ done: 30, remaining: 0, met: true, rounds: 2 });
  });
  it('rechaza cantidades inválidas y se puede deshacer la última ronda', () => {
    const db = testDb();
    expect(() => H.log(db, 'flexiones', 0, AM)).toThrow(); expect(() => H.log(db, 'flexiones', -5, AM)).toThrow();
    H.log(db, 'flexiones', 10, AM); H.log(db, 'flexiones', 20, PM);
    expect(H.undoLast(db, 'flexiones', PM)).toBe(true);
    expect(get(db, 'flexiones', PM).done).toBe(10);
    expect(H.undoLast(db, 'lectura', PM)).toBe(false);
  });
  it('lectura: activar / pausar suma el tiempo real; dos rondas de 15 min cumplen', () => {
    const db = testDb();
    expect(H.start(db, 'lectura', AM)).toBe(true);
    expect(H.start(db, 'lectura', AM + 1000)).toBe(false); // ya está corriendo
    expect(get(db, 'lectura', AM + 5 * 60_000)).toMatchObject({ done: 300, running: true }); // en vivo
    expect(H.pause(db, 'lectura', AM + 15 * 60_000)).toBe(900);
    expect(get(db, 'lectura', AM + 16 * 60_000)).toMatchObject({ done: 900, running: false, met: false });
    H.start(db, 'lectura', PM); H.pause(db, 'lectura', PM + 15 * 60_000);
    expect(get(db, 'lectura', PM + 16 * 60_000)).toMatchObject({ done: 1800, met: true, rounds: 2 });
  });
  it('pausar sin haber activado no hace nada; el cronómetro sigue contando con la app cerrada', () => {
    const db = testDb();
    expect(H.pause(db, 'lectura', AM)).toBe(0);
    H.start(db, 'lectura', AM);
    // "se cerró la app": solo cambia el reloj; al volver se calcula desde la hora de inicio
    expect(get(db, 'lectura', AM + 20 * 60_000).done).toBe(1200);
  });
  it('el cronómetro en vivo puede completar la meta', () => {
    const db = testDb(); H.start(db, 'lectura', AM);
    expect(get(db, 'lectura', AM + 30 * 60_000).met).toBe(true);
  });
  it('mañana empieza de cero; lo de ayer no cuenta hoy', () => {
    const db = testDb(); H.log(db, 'flexiones', 30, PM);
    expect(get(db, 'flexiones', PM).met).toBe(true);
    expect(get(db, 'flexiones', PM + DAY_MS)).toMatchObject({ done: 0, met: false });
  });
  it('allMet exige ambos; la meta es editable', () => {
    const db = testDb();
    H.log(db, 'flexiones', 30, AM); expect(H.allMet(db, AM)).toBe(false);
    H.start(db, 'lectura', AM); H.pause(db, 'lectura', AM + 1800_000);
    expect(H.allMet(db, AM + 1800_000)).toBe(true);
    H.setTarget(db, 'flexiones', 40); expect(H.allMet(db, AM + 1800_000)).toBe(false);
    expect(() => H.setTarget(db, 'flexiones', 0)).toThrow();
  });
});
