import { testDb } from './helpers';
import * as P from '../src/domain/practice';
import * as C from '../src/domain/checklist';
import * as T from '../src/domain/timer';
import { DAY_MS, localDay } from '../src/domain/util';

const T0 = new Date(2026, 11, 14, 7, 0, 0).getTime();

describe('temporizador (por hora de fin)', () => {
  it('sigue exacto aunque la app esté en segundo plano 3 minutos', () => {
    const t = T.startTimer(600, 'silence', T0);
    expect(T.remainingSec(t, T0)).toBe(600);
    expect(T.remainingSec(t, T0 + 180_000)).toBe(420); // al volver del segundo plano
    expect(T.isFinished(t, T0 + 599_999)).toBe(false);
    expect(T.isFinished(t, T0 + 600_000)).toBe(true);
  });
  it('si el teléfono estuvo dormido más allá del fin, queda terminado y el tiempo se topa en lo planeado', () => {
    const t = T.startTimer(300, 'silence', T0);
    expect(T.isFinished(t, T0 + 3_600_000)).toBe(true);
    expect(T.elapsedSec(t, T0 + 3_600_000)).toBe(300);
    expect(T.remainingSec(t, T0 + 3_600_000)).toBe(0);
  });
  it('formato y respiración 4-4-6', () => {
    expect(T.fmt(600)).toBe('10:00'); expect(T.fmt(65)).toBe('1:05');
    expect(T.breathPhase(0)).toEqual({ phase: 'inhala', scale: 0 });
    expect(T.breathPhase(5000).phase).toBe('sostén');
    expect(T.breathPhase(11000).scale).toBeCloseTo(0.5);
    expect(T.breathPhase(14000 + 2000).scale).toBeCloseTo(0.5);
  });
});

describe('sesión de meditación', () => {
  it('al completar marca sola la meditación del checklist y registra la sesión', () => {
    const db = testDb(); C.activateStoicRoutine(db, 'practica', T0);
    P.recordSession(db, { startedAt: T0, plannedSec: 600, actualSec: 600, mode: 'silence', completed: true });
    const s = C.sections(db, 'practica', T0 + 700_000);
    expect(s.done.map((i) => i.action)).toEqual(['meditate']);
    expect(s.mine.find((i) => i.action === 'meditate')).toBeUndefined();
    expect(P.minutesInMonth(db, '2026-12')).toBe(10);
  });
  it('una sesión interrumpida se registra pero NO marca el ítem ni cuenta el día', () => {
    const db = testDb(); C.activateStoicRoutine(db, 'practica', T0);
    P.recordSession(db, { startedAt: T0, plannedSec: 600, actualSec: 120, mode: 'breath', completed: false });
    expect(C.sections(db, 'practica', T0).done).toHaveLength(0);
    expect(P.totalDaysPracticed(db)).toBe(0);
    expect(P.minutesInMonth(db, '2026-12')).toBe(0);
  });
  it('la siguiente ocurrencia diaria reaparece mañana', () => {
    const db = testDb(); C.activateStoicRoutine(db, 'practica', T0);
    const med = C.sections(db, 'practica', T0).mine.find((i) => i.action === 'meditate')!;
    C.complete(db, med.id, T0);
    expect(C.sections(db, 'practica', T0).mine.some((i) => i.action === 'meditate')).toBe(false);
    expect(C.sections(db, 'practica', T0 + DAY_MS).mine.some((i) => i.action === 'meditate')).toBe(true);
  });
});

describe('intención, revisión y diario', () => {
  it('preguntas por defecto: 3 y 3, sin autocastigo en el texto', () => {
    const db = testDb();
    expect(P.questions(db, 'morning')).toHaveLength(3); expect(P.questions(db, 'evening')).toHaveLength(3);
    expect(P.questions(db, 'evening').join(' ')).not.toMatch(/culp|castig|perd/i);
  });
  it('guardar intención marca su ítem; no acepta todo en blanco', () => {
    const db = testDb(); C.activateStoicRoutine(db, 'practica', T0);
    expect(() => P.saveReflection(db, 'morning', ['', '', ''])).toThrow();
    P.saveReflection(db, 'morning', ['Enviar la propuesta', 'Tráfico; saldré antes', 'Templanza'], 'templanza', T0);
    expect(C.sections(db, 'practica', T0).done.map((i) => i.action)).toEqual(['morning_intention']);
  });
  it('búsqueda ignora acentos y mayúsculas, y filtra por virtud', () => {
    const db = testDb();
    P.addJournal(db, 'Compré esto por IMPULSO', { virtue: 'templanza' }, T0);
    P.addJournal(db, 'Hablé con calma en la reunión', { virtue: 'justicia' }, T0 + 1);
    P.saveReflection(db, 'evening', ['Escuché sin interrumpir', '', ''], 'justicia', T0 + 2);
    expect(P.searchJournal(db, 'impulso')).toHaveLength(1);
    expect(P.searchJournal(db, 'REUNION')).toHaveLength(1);
    expect(P.searchJournal(db, 'escuche')).toHaveLength(1); // dentro de respuestas JSON
    expect(P.searchJournal(db, '', 'justicia')).toHaveLength(2);
  });
  it('se vincula a una tarea', () => {
    const db = testDb(); const it = C.addItem(db, 'hoy', 'x', {}, T0);
    P.addJournal(db, 'nota', { itemId: it }, T0);
    expect(db.get<{ item_id: string }>('SELECT item_id FROM journal_entries')!.item_id).toBe(it);
  });
});

describe('progreso sereno', () => {
  it('cuenta días practicados totales; faltar un día no "rompe" nada; el saludo es "Retoma hoy."', () => {
    const db = testDb();
    expect(P.greeting(db, T0)).toMatch(/Empieza/);
    P.addJournal(db, 'a', {}, T0 - 3 * DAY_MS); P.addJournal(db, 'b', {}, T0 - 2 * DAY_MS);
    P.recordSession(db, { startedAt: T0 - 2 * DAY_MS, plannedSec: 600, actualSec: 600, mode: 'silence', completed: true }); // mismo día que 'b'
    expect(P.totalDaysPracticed(db)).toBe(2);
    expect(P.greeting(db, T0)).toBe('Retoma hoy.');
    P.addJournal(db, 'hoy', {}, T0);
    expect(P.totalDaysPracticed(db)).toBe(3);
    expect(P.greeting(db, T0)).toMatch(/ya practicaste/);
    for (const msg of [P.greeting(db, T0), 'Retoma hoy.']) expect(msg).not.toMatch(/racha|perdiste|fall/i);
  });
  it('virtudes más practicadas', () => {
    const db = testDb();
    P.addJournal(db, 'a', { virtue: 'coraje' }, T0); P.addJournal(db, 'b', { virtue: 'coraje' }, T0); P.addJournal(db, 'c', { virtue: 'sabiduria' }, T0);
    const v = P.virtueCounts(db);
    expect(v[0]).toEqual({ virtue: 'coraje', n: 2 }); expect(v).toHaveLength(4);
  });
  it('memento mori: apagado por defecto; al encender calcula semanas', () => {
    const db = testDb();
    expect(P.lifeWeeks(db, T0)).toBeNull();
    db.run("UPDATE settings SET value='1' WHERE key='memento_mori'");
    expect(P.lifeWeeks(db, T0)).toBeNull(); // sin fecha de nacimiento
    db.run("UPDATE settings SET value='1996-12-14' WHERE key='birth_date'");
    const w = P.lifeWeeks(db, T0)!;
    expect(w.lived).toBeGreaterThan(1500); expect(w.lived + w.left).toBe(w.total);
  });
});

describe('incomodidad voluntaria', () => {
  it('activar un reto crea una rutina en Práctica estoica', () => {
    const db = testDb(); const id = P.activateChallenge(db, 'ducha_fria', 'practica', T0);
    expect(db.get<{ recur_id: string }>('SELECT recur_id FROM items WHERE id=?', [id])!.recur_id).toBeTruthy();
    expect(db.get<{ active: number }>("SELECT active FROM challenges WHERE id='ducha_fria'")!.active).toBe(1);
  });
});

describe('citas: solo con fuente completa', () => {
  const q = (n: number, over: object = {}) => ({ id: 'q' + n, author: 'A', work: 'W', ref: 'I.' + n, text: 't' + n, translation: 'Trad. X (PD)', source_url: 'https://example.org/' + n, ...over });
  it('rechaza citas sin autor, obra, referencia, traducción o URL', () => {
    const db = testDb();
    const r = P.importQuotes(db, [q(1), q(2, { author: '' }), q(3, { source_url: 'sin url' }), q(4, { ref: ' ' })]);
    expect(r.added).toBe(1); expect(r.rejected).toEqual(['q2', 'q3', 'q4']);
  });
  it('sin colección no hay cita (nunca se inventa)', () => expect(P.quoteOfDay(testDb(), T0)).toBeNull());
  it('no repite hasta agotar la colección; la del día es estable; luego reinicia ciclo', () => {
    const db = testDb(); P.importQuotes(db, [q(1), q(2), q(3)]);
    const seen: string[] = [];
    for (let d = 0; d < 3; d++) {
      const a = P.quoteOfDay(db, T0 + d * DAY_MS)!; expect(P.quoteOfDay(db, T0 + d * DAY_MS + 3600_000)!.id).toBe(a.id);
      seen.push(a.id);
    }
    expect(new Set(seen).size).toBe(3);
    expect(P.quoteOfDay(db, T0 + 3 * DAY_MS)).not.toBeNull();
  });
  it('guardar favorita', () => {
    const db = testDb(); P.importQuotes(db, [q(1)]); P.toggleSaveQuote(db, 'q1');
    expect(P.quoteOfDay(db, T0)!.saved).toBe(1);
  });
});

it('localDay usa hora local', () => expect(localDay(T0)).toBe('2026-12-14'));

describe('colección de citas incluida', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const all = require('../src/data/quotes.json') as P.QuoteIn[];
  it('todas pasan la validación y los ids son únicos', () => {
    const db = testDb(); const r = P.importQuotes(db, all);
    expect(r.rejected).toEqual([]); expect(r.added).toBe(all.length); expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
  });
  it('solo estoicos con obra y referencia; importar dos veces no duplica', () => {
    const db = testDb(); P.importQuotes(db, all); expect(P.importQuotes(db, all).added).toBe(0);
    expect(new Set(all.map((q) => q.author))).toEqual(new Set(['Marco Aurelio', 'Séneca', 'Epicteto']));
    expect(all.every((q) => q.work && q.ref && q.text.length > 15)).toBe(true);
    expect(all.length).toBeGreaterThanOrEqual(20);
  });
  it('la cita del día sale de la colección y no repite en un ciclo completo', () => {
    const db = testDb(); P.importQuotes(db, all); const seen = new Set<string>();
    for (let d = 0; d < all.length; d++) seen.add(P.quoteOfDay(db, T0 + d * DAY_MS)!.id);
    expect(seen.size).toBe(all.length);
  });
});
