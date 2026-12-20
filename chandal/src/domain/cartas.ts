import type { Db } from '../db/adapter';
import { DECK, type Card } from '../data/arquetipos';
import { addJournal } from './practice';
import { localDay } from './util';

export { DECK };
export type { Card };
const DAY = 86_400_000;
const STEP = 7; // coprimo con 16: días seguidos nunca repiten y el mazo completo sale cada 16 días

/** Número de día local (cambia a medianoche local, no a medianoche UTC). */
function dayNumber(ms: number): number {
  const [y, m, d] = localDay(ms).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY);
}
export const cardIndexFor = (ms: number) => (dayNumber(ms) * STEP) % DECK.length;

/** La carta de hoy es una sola: se guarda y no cambia aunque abras la app muchas veces. */
export function cardOfDay(db: Db, now = Date.now()): { card: Card; saved: boolean } {
  const day = localDay(now);
  let row = db.get<{ card_id: string; saved: number }>('SELECT card_id, saved FROM daily_card WHERE day=?', [day]);
  if (!row) {
    const card = DECK[cardIndexFor(now)];
    db.run('INSERT INTO daily_card (day, card_id, at) VALUES (?,?,?)', [day, card.id, now]);
    row = { card_id: card.id, saved: 0 };
  }
  return { card: DECK.find((c) => c.id === row!.card_id)!, saved: row.saved === 1 };
}

/** Guarda tu reflexión en el Diario, con la carta y la pregunta, para que se pueda buscar después. */
export function saveReflection(db: Db, answer: string, now = Date.now()): string {
  if (!answer.trim()) throw new Error('escribe algo');
  const { card } = cardOfDay(db, now);
  const id = addJournal(db, `Carta del día · ${card.name}\n${card.ask}\n${answer.trim()}`, {}, now);
  db.run('UPDATE daily_card SET saved=1 WHERE day=?', [localDay(now)]);
  return id;
}
export const cardsDrawn = (db: Db) => db.get<{ n: number }>('SELECT COUNT(*) n FROM daily_card')?.n ?? 0;
