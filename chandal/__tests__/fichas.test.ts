import * as F from '../src/domain/fichas';

describe('Fichas', () => {
  it('Nutribites: margen real y precio a granel con 33%', () => {
    const mix = F.NUTRIBITES[0]; expect(F.profit(mix)).toBe(321); expect(F.marginPct(mix)).toBe(35.7);
    expect(F.profit(F.NUTRIBITES[1])).toBe(347);
    expect(F.GRANEL.slice(0, 4).map((g) => F.granelPrice(g.costCents))).toEqual([672, 1082, 746, 179]);
    expect(F.storeEarnsPerDisplay(900)).toBe(300);
  });
  it('displays necesarios y bola de nieve', () => {
    expect(F.unitsFor(550_000, 321)).toBe(1714); expect(F.unitsFor(100, 0)).toBeNull();
    const s = F.snowball(20_000, 330, 579, 4); expect(s[0]).toBe(20_000 + 34 * 330);
    expect(s.every((v, i) => i === 0 || v > s[i - 1])).toBe(true);
  });
  it('Dogo: precios mayoristas y lote inicial dentro de $200', () => {
    expect(F.wholesale(250, 15)).toBe(213); expect(F.wholesale(450, 25)).toBe(338);
    const st = F.stock(); expect(st.cost).toBe(18_360); expect(st.cost).toBeLessThanOrEqual(20_000); expect(st.gain).toBe(23_640);
    for (const t of F.DOGO_TIERS) for (const id of t.items) { const it = F.DOGO.find((x) => x.id === id)!; expect(F.wholesale(it.priceCents, t.pct)).toBeGreaterThan(it.costCents); }
  });
  it('33r: embudo hacia atrás', () => {
    expect(F.funnel(4)).toEqual({ demos: 16, talks: 32, contacts: 400, perDay: 19 });
    expect(F.funnel(1).perDay).toBe(5);
  });
});
