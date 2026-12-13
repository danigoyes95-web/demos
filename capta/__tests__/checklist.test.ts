import { testDb } from './helpers';
import * as C from '../src/domain/checklist';
import { nextOccurrence, maskOf } from '../src/domain/recurrence';
import { snapshot, widgetToggle } from '../src/domain/widgetSnapshot';
import { DAY_MS } from '../src/domain/util';

const NOON = new Date(2026, 11, 14, 12, 0, 0).getTime(); // lunes 14-dic-2026

describe('esquema', () => {
  it('migra y trae listas, cuentas y virtudes semilla', () => {
    const db = testDb();
    expect(db.all('SELECT id FROM lists ORDER BY sort').map((r: any) => r.id)).toEqual(['hoy', 'pendientes', 'practica']);
    expect(db.get<{ c: number }>('SELECT COUNT(*) c FROM virtues')!.c).toBe(4);
    expect(db.get<{ v: string }>("SELECT value v FROM settings WHERE key='memento_mori'")!.v).toBe('0'); // apagado por defecto
  });
  it('migrar dos veces no rompe', () => {
    const db = testDb(); require('../src/db/migrate').migrate(db);
    expect(db.get<{ c: number }>('SELECT COUNT(*) c FROM lists')!.c).toBe(3);
  });
});

describe('parseLines', () => {
  it('cada línea es un ítem; limpia viñetas, casillas y numeración', () => {
    const r = C.parseLines('- [ ] Comprar pan\n• Llamar al banco\n\n1. Enviar propuesta\n  ! Pagar luz  \n[x] ya hecho');
    expect(r.map((x) => x.title)).toEqual(['Comprar pan', 'Llamar al banco', 'Enviar propuesta', 'Pagar luz', 'ya hecho']);
    expect(r[3].starred).toBe(true);
  });
  it('texto vacío no crea nada', () => expect(C.parseLines(' \n\n ')).toEqual([]));
});

describe('agregar', () => {
  it('Enter agrega arriba; pegar varias líneas conserva el orden', () => {
    const db = testDb();
    C.addItem(db, 'hoy', 'viejo', {}, NOON);
    C.addMany(db, 'hoy', 'uno\ndos\ntres', NOON);
    expect(C.sections(db, 'hoy', NOON).mine.map((i) => i.title)).toEqual(['uno', 'dos', 'tres', 'viejo']);
  });
  it('rechaza título vacío', () => expect(() => C.addItem(testDb(), 'hoy', '  ')).toThrow());
});

describe('completar / deshacer', () => {
  it('completa y deshace', () => {
    const db = testDb(); const id = C.addItem(db, 'hoy', 'a', {}, NOON);
    const c = C.complete(db, id, NOON);
    expect(C.sections(db, 'hoy', NOON).done).toHaveLength(1);
    c.undo();
    expect(C.sections(db, 'hoy', NOON).mine).toHaveLength(1);
  });
  it('repetición diaria crea la de mañana, que no aparece hoy; deshacer la borra', () => {
    const db = testDb(); const id = C.addItem(db, 'hoy', 'agua', { due_at: NOON }, NOON);
    C.setRecurrence(db, id, { freq: 'daily', interval_n: 1, days_mask: 0 });
    const c = C.complete(db, id, NOON);
    expect(c.spawnedId).toBeTruthy();
    expect(C.sections(db, 'hoy', NOON).mine).toHaveLength(0);
    expect(C.sections(db, 'hoy', NOON + DAY_MS).mine.map((i) => i.title)).toEqual(['agua']);
    c.undo();
    expect(db.get<{ c: number }>('SELECT COUNT(*) c FROM items')!.c).toBe(1);
  });
  it('si se completa muy tarde no acumula atrasadas', () => {
    const db = testDb(); const id = C.addItem(db, 'hoy', 'x', { due_at: NOON - 10 * DAY_MS }, NOON);
    C.setRecurrence(db, id, { freq: 'daily', interval_n: 1, days_mask: 0 });
    const c = C.complete(db, id, NOON);
    const n = db.get<{ due_at: number }>('SELECT due_at FROM items WHERE id=?', [c.spawnedId])!;
    expect(n.due_at).toBeGreaterThan(NOON);
  });
});

describe('recurrencia', () => {
  it('días elegidos (lun, mié, vie)', () => {
    const r = { freq: 'days' as const, interval_n: 1, days_mask: maskOf(0, 2, 4) };
    const mon = NOON; // lunes
    expect(new Date(nextOccurrence(mon, r)).getDay()).toBe(3); // miércoles
    expect(new Date(nextOccurrence(nextOccurrence(mon, r), r)).getDay()).toBe(5); // viernes
    expect(new Date(nextOccurrence(new Date(2026, 11, 18, 12).getTime(), r)).getDay()).toBe(1); // vie → lun
  });
  it('mensual 31 ene → fin de feb', () => {
    const d = new Date(nextOccurrence(new Date(2027, 0, 31, 9).getTime(), { freq: 'monthly', interval_n: 1, days_mask: 0 }));
    expect([d.getMonth(), d.getDate()]).toEqual([1, 28]);
  });
});

describe('dicotomía del control', () => {
  it('"no depende de mí" va aparte y no cuenta para el día completo', () => {
    const db = testDb();
    const a = C.addItem(db, 'hoy', 'Enviar la propuesta', {}, NOON);
    C.addItem(db, 'hoy', 'Que me respondan', { control: 'not_mine' }, NOON);
    const s = C.sections(db, 'hoy', NOON);
    expect(s.mine.map((i) => i.title)).toEqual(['Enviar la propuesta']);
    expect(s.notMine.map((i) => i.title)).toEqual(['Que me respondan']);
    expect(C.dayComplete(db, 'hoy', NOON)).toBe(false);
    C.complete(db, a, NOON);
    expect(C.dayComplete(db, 'hoy', NOON)).toBe(true);
  });
});

describe('orden, mover, limpieza', () => {
  it('estrella primero; reordenar entre vecinos', () => {
    const db = testDb();
    const [a, b, c] = C.addMany(db, 'hoy', 'a\nb\nc', NOON);
    C.reorder(db, c, a, b);
    expect(C.sections(db, 'hoy', NOON).mine.map((i) => i.title)).toEqual(['a', 'c', 'b']);
    C.toggleStar(db, b);
    expect(C.sections(db, 'hoy', NOON).mine[0].title).toBe('b');
  });
  it('mover a otra lista', () => {
    const db = testDb(); const id = C.addItem(db, 'hoy', 'x', {}, NOON);
    C.moveToList(db, id, 'pendientes');
    expect(C.sections(db, 'pendientes', NOON).mine).toHaveLength(1);
  });
  it('limpia completados > 7 días y respeta ttl 0 (nunca)', () => {
    const db = testDb(); const id = C.addItem(db, 'hoy', 'x', {}, NOON);
    C.complete(db, id, NOON - 8 * DAY_MS);
    expect(C.cleanupCompleted(db, 0, NOON)).toBe(0);
    expect(C.cleanupCompleted(db, 7, NOON)).toBe(1);
  });
});

describe('rutina estoica', () => {
  it('se activa una sola vez y la meditación abre el temporizador', () => {
    const db = testDb();
    expect(C.activateStoicRoutine(db, 'practica', NOON)).toBe(5);
    expect(C.activateStoicRoutine(db, 'practica', NOON)).toBe(0);
    const s = C.sections(db, 'practica', NOON).mine;
    expect(s[0].title).toMatch(/Meditación/); expect(s[0].action).toBe('meditate');
  });
});

describe('widget', () => {
  it('marcar desde el widget se refleja en la app y en otra instancia', () => {
    const db = testDb(); const [a] = C.addMany(db, 'hoy', 'a\nb\nc', NOON);
    const w1 = widgetToggle(db, a, 'hoy', 5, NOON);
    expect(w1.pending).toBe(2);
    expect(snapshot(db, 'hoy', 2, NOON).rows.filter((r) => !r.done)).toHaveLength(2); // otra instancia (más pequeña)
    expect(C.sections(db, 'hoy', NOON).done.map((i) => i.id)).toEqual([a]);
    expect(widgetToggle(db, a, 'hoy', 5, NOON).pending).toBe(3); // alternar de nuevo
  });
  it('el límite recorta filas según tamaño', () => {
    const db = testDb(); C.addMany(db, 'hoy', '1\n2\n3\n4\n5\n6\n7', NOON);
    expect(snapshot(db, 'hoy', 3, NOON).rows).toHaveLength(3);
    expect(snapshot(db, 'hoy', 3, NOON).pending).toBe(7);
  });
});
