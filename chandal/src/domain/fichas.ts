/** Fichas de los tres negocios: datos reales de costos y precios, y calculadoras sin efectos secundarios. */
export interface Item { id: string; name: string; unit: string; costCents: number; priceCents: number }
export const profit = (i: Pick<Item, 'costCents' | 'priceCents'>) => i.priceCents - i.costCents;
export const marginPct = (i: Pick<Item, 'costCents' | 'priceCents'>) => Math.round((profit(i) / i.priceCents) * 1000) / 10;

/* ───────── Nutribites ───────── */
export const NUTRIBITES: Item[] = [
  { id: 'mix', name: 'NutriMix 42 g', unit: 'display de 12', costCents: 579, priceCents: 900 },
  { id: 'pina', name: 'NutriPiña 23 g', unit: 'display de 12', costCents: 523, priceCents: 870 },
];
export const GRANEL_MARGIN = 0.33;
/** Precio a granel: costo con 33% de margen sobre el precio de venta. */
export const granelPrice = (costCents: number) => Math.round(costCents / (1 - GRANEL_MARGIN));
export const GRANEL = [
  { name: 'Nuez', costCents: 450 }, { name: 'Pistacho', costCents: 725 }, { name: 'Almendra', costCents: 500 }, { name: 'Maní', costCents: 120 },
  { name: 'Piña', costCents: 681 }, { name: 'Fresa', costCents: 909 },
];
export const STORE_RETAIL_CENTS = 100; // la tienda vende la bolsita a $1
export const storeEarnsPerDisplay = (priceCents: number) => 12 * STORE_RETAIL_CENTS - priceCents;
/** Unidades necesarias para llegar a una meta de ganancia (null si no hay ganancia). */
export const unitsFor = (targetCents: number, unitProfitCents: number): number | null => (unitProfitCents > 0 ? Math.ceil(targetCents / unitProfitCents) : null);
/** Capital al final de cada semana comprando todo lo posible y vendiéndolo al contado (el techo real es la demanda). */
export function snowball(capitalCents: number, profitCents: number, costCents: number, weeks: number): number[] {
  const out: number[] = []; let c = capitalCents;
  for (let w = 0; w < weeks; w++) { c += Math.floor(c / costCents) * profitCents; out.push(c); }
  return out;
}

/* ───────── Dogo ───────── */
export const DOGO: Item[] = [
  { id: 'patitas', name: 'Patitas de pollo', unit: '10 u.', costCents: 110, priceCents: 250 },
  { id: 'pulmon', name: 'Pulmón de res', unit: '100 g', costCents: 175, priceCents: 450 },
  { id: 'orejas', name: 'Orejas de res', unit: '5 u.', costCents: 400, priceCents: 800 },
  { id: 'aros', name: 'Aros de tráquea', unit: '250 g', costCents: 413, priceCents: 690 },
  { id: 'traqm', name: 'Tráquea entera mediana', unit: '1 pieza', costCents: 186, priceCents: 350 },
  { id: 'traqg', name: 'Tráquea entera grande', unit: '1 pieza', costCents: 310, priceCents: 550 },
];
export const wholesale = (priceCents: number, discountPct: number) => Math.round(priceCents * (1 - discountPct / 100));
export const DOGO_TIERS = [
  { id: 'n1', name: 'Entrada', pct: 15, minCents: 5_000, items: ['patitas', 'pulmon', 'orejas', 'aros', 'traqm', 'traqg'] },
  { id: 'n2', name: 'Cliente fijo', pct: 25, minCents: 15_000, items: ['patitas', 'pulmon', 'orejas'] },
];
/** Primer lote de Dogo (unos $80 de los $200 totales): lo que mejor rinde y mejor se conoce; sin tráquea ni aros hasta confirmar el costo. */
export const DOGO_STOCK: { id: string; qty: number }[] = [{ id: 'patitas', qty: 25 }, { id: 'pulmon', qty: 20 }, { id: 'orejas', qty: 4 }];
export function stock(plan = DOGO_STOCK) {
  const rows = plan.map((p) => { const it = DOGO.find((x) => x.id === p.id)!; return { ...it, qty: p.qty, cost: it.costCents * p.qty, gain: profit(it) * p.qty }; });
  return { rows, cost: rows.reduce((a, r) => a + r.cost, 0), gain: rows.reduce((a, r) => a + r.gain, 0) };
}

/* ───────── 33r ───────── */
export const PACKAGES = [
  { name: 'Landing que vende', fromCents: 90_000, note: 'Pedido o agenda por WhatsApp, medición desde el primer día.' },
  { name: 'Sistema con panel del dueño', fromCents: 200_000, note: 'Pantalla que vende y pantalla que controla.' },
  { name: 'A medida', fromCents: 400_000, note: 'Apps, mapas, sensores, juegos.' },
  { name: 'Mantenimiento y medición', fromCents: 15_000, toCents: 30_000, note: 'Por mes, por cliente.' },
] as { name: string; fromCents: number; toCents?: number; note: string }[];
export const FUNNEL = { reply: 0.08, demo: 0.5, close: 0.25 };
/** De clientes nuevos por mes hacia atrás: demos, conversaciones y contactos necesarios. */
export function funnel(closes: number, rates = FUNNEL, workDays = 22) {
  const demos = Math.ceil(closes / rates.close); const talks = Math.ceil(demos / rates.demo); const contacts = Math.ceil(talks / rates.reply);
  return { demos, talks, contacts, perDay: Math.ceil(contacts / workDays) };
}
