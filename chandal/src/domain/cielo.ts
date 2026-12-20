import type { Db } from '../db/adapter';
import { CONSTELLATIONS, type Constellation } from '../data/constelaciones';

export { CONSTELLATIONS };
export type { Constellation };
export const get = (id: string) => CONSTELLATIONS.find((c) => c.id === id);

const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const edgeKeys = (c: Constellation) => c.edges.map(([a, b]) => key(a, b));

/** Une dos estrellas. "added": línea nueva · "repeat": ya estaba unida · "none": esas dos no se unen (sin castigo). */
export function connect(c: Constellation, connected: Set<string>, a: number, b: number): 'added' | 'repeat' | 'none' {
  const k = key(a, b);
  if (!edgeKeys(c).includes(k)) return 'none';
  if (connected.has(k)) return 'repeat';
  connected.add(k); return 'added';
}
export const isComplete = (c: Constellation, connected: Set<string>) => edgeKeys(c).every((k) => connected.has(k));

export function markDone(db: Db, id: string, now = Date.now()): void {
  db.run('INSERT OR IGNORE INTO constellation_done (id, at) VALUES (?, ?)', [id, now]);
}
export const doneIds = (db: Db) => new Set(db.all<{ id: string }>('SELECT id FROM constellation_done').map((r) => r.id));
/** La primera constelación que aún no completaste (o la primera si ya hiciste todas). */
export const nextToPlay = (db: Db) => { const d = doneIds(db); return (CONSTELLATIONS.find((c) => !d.has(c.id)) ?? CONSTELLATIONS[0]).id; };
