/**
 * El temporizador NO cuenta ticks: guarda la hora de fin. Así la cuenta es exacta aunque el
 * navegador pause la pestaña, se bloquee el teléfono o la app pase a segundo plano.
 */
export interface TimerState { startedAt: number; plannedSec: number; endAt: number; mode: 'silence' | 'breath' }

export const startTimer = (plannedSec: number, mode: 'silence' | 'breath', now = Date.now()): TimerState =>
  ({ startedAt: now, plannedSec, endAt: now + plannedSec * 1000, mode });
export const remainingSec = (t: TimerState, now = Date.now()) => Math.max(0, Math.ceil((t.endAt - now) / 1000));
export const isFinished = (t: TimerState, now = Date.now()) => now >= t.endAt;
/** Segundos realmente meditados (tope = planeado). */
export const elapsedSec = (t: TimerState, now = Date.now()) => Math.min(t.plannedSec, Math.max(0, Math.round((now - t.startedAt) / 1000)));
export const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
/** Respiración 4-4-6: devuelve fase y progreso 0..1 del círculo. */
export function breathPhase(msSinceStart: number): { phase: 'inhala' | 'sostén' | 'exhala'; scale: number } {
  const c = 14000, t = msSinceStart % c;
  if (t < 4000) return { phase: 'inhala', scale: t / 4000 };
  if (t < 8000) return { phase: 'sostén', scale: 1 };
  return { phase: 'exhala', scale: 1 - (t - 8000) / 6000 };
}
export const DURATIONS_MIN = [5, 10, 15, 20] as const;
