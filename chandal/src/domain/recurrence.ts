export type Freq = 'daily' | 'weekly' | 'days' | 'monthly';
export interface Rule { freq: Freq; interval_n: number; days_mask: number }

/** lunes=0 … domingo=6 */
const monIdx = (d: Date) => (d.getDay() + 6) % 7;

/** Siguiente ocurrencia estrictamente posterior a `from` (conserva hora local). */
export function nextOccurrence(from: number, r: Rule): number {
  const d = new Date(from);
  const n = Math.max(1, r.interval_n);
  switch (r.freq) {
    case 'daily': d.setDate(d.getDate() + n); break;
    case 'weekly': d.setDate(d.getDate() + 7 * n); break;
    case 'monthly': {
      const day = d.getDate();
      d.setDate(1); d.setMonth(d.getMonth() + n);
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(day, last)); // 31 ene → 28/29 feb
      break;
    }
    case 'days': {
      if (!r.days_mask) { d.setDate(d.getDate() + 1); break; }
      for (let i = 1; i <= 7; i++) {
        const c = new Date(from); c.setDate(c.getDate() + i);
        if (r.days_mask & (1 << monIdx(c))) return c.getTime();
      }
    }
  }
  return d.getTime();
}
export const maskOf = (...days: number[]) => days.reduce((m, d) => m | (1 << d), 0);
