import { testDb } from './helpers';
import * as E from '../src/domain/experimentos';
import * as S from '../src/domain/sistema3';
import { EXPERIMENTS } from '../src/data/s3exp';

const NOON = new Date(2026, 11, 28, 12).getTime(); // lunes, día 8 del plan
const DAY = 86_400_000;

describe('Experimentos', () => {
  it('el catálogo tiene hipótesis, número y regla en cada uno, y ids únicos', () => {
    expect(new Set(EXPERIMENTS.map((e) => e.id)).size).toBe(EXPERIMENTS.length);
    for (const l of ['33r', 'nutribites', 'dogo']) expect(EXPERIMENTS.filter((e) => e.line === l).length).toBeGreaterThanOrEqual(4);
    for (const e of EXPERIMENTS) { expect(e.hypothesis.length).toBeGreaterThan(10); expect(e.metric).toBeTruthy(); expect(e.win).toBeTruthy(); expect(e.days).toBeGreaterThanOrEqual(7); }
  });
  it('solo uno activo por negocio; terminar permite empezar otro', () => {
    const db = testDb();
    E.startExperiment(db, 'n-precio10', NOON);
    expect(() => E.startExperiment(db, 'n-oficinas', NOON)).toThrow(/activo/);
    E.startExperiment(db, 'd-vets', NOON); // otro negocio, sí
    E.finishExperiment(db, 'n-precio10', 'gano', 'pidieron igual', NOON + 3 * DAY);
    E.startExperiment(db, 'n-oficinas', NOON + 3 * DAY);
    const ex = E.experiments(db, NOON + 3 * DAY);
    expect(ex.find((e) => e.id === 'n-precio10')).toMatchObject({ state: 'gano', note: 'pidieron igual' });
    expect(ex.filter((e) => e.state === 'activo').map((e) => e.id).sort()).toEqual(['d-vets', 'n-oficinas']);
    expect(() => E.finishExperiment(db, 'n-precio10', 'perdio')).toThrow(); expect(() => E.startExperiment(db, 'nada' as never)).toThrow();
  });
  it('cuenta el día del experimento y avisa cuando toca decidir', () => {
    const db = testDb(); E.startExperiment(db, 'n-estado', NOON);
    expect(E.experiments(db, NOON).find((e) => e.id === 'n-estado')).toMatchObject({ dayN: 1, due: false });
    expect(E.experiments(db, NOON + 7 * DAY).find((e) => e.id === 'n-estado')).toMatchObject({ dayN: 8, due: true });
  });
  it('la checklist diaria pide medir el experimento activo', () => {
    const db = testDb();
    const item = () => S.checklist(db, NOON).blocks.find((b) => b.id === 'ex')!.items[0].title;
    expect(item()).toMatch(/Sin experimento activo/);
    E.startExperiment(db, 'r-video', NOON); expect(item()).toMatch(/Video demo.*día 1 de 14/);
    E.dropExperiment(db, 'r-video'); expect(item()).toMatch(/Sin experimento/);
  });
  it('el plan se reinicia el 21 dic para quien ya tenía la fecha anterior', () => {
    const db = testDb(); expect(S.phase(db, new Date(2026, 11, 21, 12).getTime()).day).toBe(1);
  });
});
