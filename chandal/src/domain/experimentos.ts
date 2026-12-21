import type { Db } from '../db/adapter';
import { DAY_MS, localDay } from './util';
import { EXPERIMENTS, type Experiment } from '../data/s3exp';

export type ExpState = 'libre' | 'activo' | 'gano' | 'perdio';
export interface ExpView extends Experiment { state: ExpState; started?: string; ended?: string; note: string; dayN: number; due: boolean }
interface Row { id: string; state: 'activo' | 'gano' | 'perdio'; started: string; ended: string | null; note: string }
const parse = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); };

export function experiments(db: Db, now = Date.now()): ExpView[] {
  const rows = db.all<Row>('SELECT id,state,started,ended,note FROM s3_experiment');
  return EXPERIMENTS.map((e) => {
    const r = rows.find((x) => x.id === e.id);
    const dayN = r?.state === 'activo' ? Math.floor((parse(localDay(now)) - parse(r.started)) / DAY_MS) + 1 : 0;
    return { ...e, state: r?.state ?? 'libre', started: r?.started, ended: r?.ended ?? undefined, note: r?.note ?? '', dayN, due: dayN > e.days };
  });
}
export const activeExperiments = (db: Db, now = Date.now()) => experiments(db, now).filter((e) => e.state === 'activo');

/** Empieza un experimento. Solo uno activo por negocio; uno ya cerrado se puede repetir. */
export function startExperiment(db: Db, id: string, now = Date.now()) {
  const e = EXPERIMENTS.find((x) => x.id === id); if (!e) throw new Error('experimento inválido');
  if (activeExperiments(db, now).some((a) => a.line === e.line && a.id !== id)) throw new Error('ya hay un experimento activo en este negocio');
  db.run("INSERT OR REPLACE INTO s3_experiment (id,state,started,ended,note,at) VALUES (?, 'activo', ?, NULL, '', ?)", [id, localDay(now), now]);
}
export function finishExperiment(db: Db, id: string, verdict: 'gano' | 'perdio', note = '', now = Date.now()) {
  const r = db.run("UPDATE s3_experiment SET state=?, ended=?, note=?, at=? WHERE id=? AND state='activo'", [verdict, localDay(now), note.trim(), now, id]);
  if (r.changes === 0) throw new Error('el experimento no está activo');
}
export function dropExperiment(db: Db, id: string) { db.run("DELETE FROM s3_experiment WHERE id=? AND state='activo'", [id]); }
/** Texto del ítem diario: qué número anotar hoy. */
export function measureToday(db: Db, now = Date.now()): string {
  const a = activeExperiments(db, now);
  if (!a.length) return 'Sin experimento activo: elige uno en Experimentos y empieza hoy';
  return 'Medir hoy: ' + a.map((e) => `${e.title} (${e.metric.toLowerCase()}, día ${e.dayN} de ${e.days}${e.due ? ', toca decidir' : ''})`).join(' · ');
}
