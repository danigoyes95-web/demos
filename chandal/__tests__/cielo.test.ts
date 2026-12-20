import { testDb } from './helpers';
import * as C from '../src/domain/cielo';
import * as K from '../src/domain/cartas';
import { searchJournal } from '../src/domain/practice';

const D0 = new Date(2026, 11, 20, 12).getTime();
const DAY = 86_400_000;

describe('Constelaciones', () => {
  it('todas las figuras son válidas, conectadas y con relato', () => {
    expect(C.CONSTELLATIONS.length).toBeGreaterThanOrEqual(9);
    expect(new Set(C.CONSTELLATIONS.map((c) => c.id)).size).toBe(C.CONSTELLATIONS.length);
    for (const c of C.CONSTELLATIONS) {
      expect(c.myth.length).toBeGreaterThan(60); expect(c.think.length).toBeGreaterThan(20);
      for (const s of c.stars) { expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThanOrEqual(100); expect(s.y).toBeGreaterThanOrEqual(0); expect(s.y).toBeLessThanOrEqual(100); }
      const used = new Set<number>();
      for (const [a, b] of c.edges) { expect(a).not.toBe(b); expect(c.stars[a]).toBeDefined(); expect(c.stars[b]).toBeDefined(); used.add(a); used.add(b); }
      expect(used.size).toBe(c.stars.length); // ninguna estrella suelta
      expect(new Set(C.edgeKeys(c)).size).toBe(c.edges.length); // sin líneas repetidas
    }
  });
  it('conecta sin castigo: nueva, repetida o inexistente', () => {
    const c = C.get('casiopea')!; const set = new Set<string>();
    expect(C.connect(c, set, 0, 1)).toBe('added'); expect(C.connect(c, set, 1, 0)).toBe('repeat'); expect(C.connect(c, set, 0, 3)).toBe('none');
    expect(C.isComplete(c, set)).toBe(false);
    C.connect(c, set, 1, 2); C.connect(c, set, 2, 3); C.connect(c, set, 3, 4);
    expect(C.isComplete(c, set)).toBe(true);
  });
  it('guarda las completadas y sugiere la siguiente', () => {
    const db = testDb();
    expect(C.nextToPlay(db)).toBe(C.CONSTELLATIONS[0].id);
    C.markDone(db, C.CONSTELLATIONS[0].id); C.markDone(db, C.CONSTELLATIONS[0].id);
    expect(C.doneIds(db).size).toBe(1); expect(C.nextToPlay(db)).toBe(C.CONSTELLATIONS[1].id);
  });
});

describe('Carta del día', () => {
  it('el mazo está completo y sin duplicados', () => {
    expect(K.DECK.length).toBe(16); expect(new Set(K.DECK.map((c) => c.id)).size).toBe(16);
    for (const c of K.DECK) for (const f of [c.name, c.essence, c.invite, c.ask, c.excess]) expect(f.trim().length).toBeGreaterThan(5);
  });
  it('es la misma todo el día y distinta al día siguiente; el mazo completo sale en 16 días', () => {
    const db = testDb();
    const a = K.cardOfDay(db, D0).card; expect(K.cardOfDay(db, D0 + 3_600_000).card.id).toBe(a.id);
    const seen = new Set<string>(); let prev = '';
    for (let i = 0; i < 16; i++) { const id = K.DECK[K.cardIndexFor(D0 + i * DAY)].id; expect(id).not.toBe(prev); prev = id; seen.add(id); }
    expect(seen.size).toBe(16);
  });
  it('guarda la reflexión en el Diario y se puede buscar', () => {
    const db = testDb();
    expect(() => K.saveReflection(db, '  ', D0)).toThrow();
    const { card } = K.cardOfDay(db, D0);
    K.saveReflection(db, 'Me da miedo empezar el lunes', D0);
    expect(K.cardOfDay(db, D0).saved).toBe(true);
    expect(searchJournal(db, 'lunes').some((e) => e.body.includes(card.name))).toBe(true);
  });
});
