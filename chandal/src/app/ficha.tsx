import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { getDb } from '../db/expoDb';
import * as S from '../domain/sistema3';
import * as F from '../domain/fichas';
import { SOCIAL } from '../data/s3exp';
import { fmt, parseAmount } from '../domain/money';
import { Card, Field, Label, Screen } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { font, space, type as ty } from '../theme/tokens';

const f = (c: number) => fmt(c, 'USD');
export default function Ficha() {
  const t = useTheme(); const db = getDb(); const { line: raw } = useLocalSearchParams<{ line?: string }>();
  const line = (S.LINES.find((l) => l.id === raw)?.id ?? '33r') as S.Line; const meta = S.LINES.find((l) => l.id === line)!;
  const st = S.status(db).lines.find((l) => l.id === line)!;
  const row = { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.xs } as const;
  const Name = ({ a, b }: { a: string; b: string }) => <View style={row}><Text style={[ty.body, { color: t.text, flex: 1 }]}>{a}</Text><Text style={[ty.body, { color: t.muted, marginLeft: space.s }]}>{b}</Text></View>;
  const [price, setPrice] = useState('9'); const [cap, setCap] = useState('100'); const [disc, setDisc] = useState('15'); const [news, setNews] = useState('4');
  const items = (list: F.Item[]) => list.map((i) => (
    <View key={i.id} style={{ marginBottom: space.s }}>
      <Name a={`${i.name} · ${i.unit}`} b={f(i.priceCents)} />
      <Text style={[ty.small, { color: t.faint }]}>costo {f(i.costCents)} · gana {f(F.profit(i))} ({F.marginPct(i)}%)</Text>
    </View>));

  return (
    <Screen title={`Ficha ${meta.name}`} sub={meta.hint}>
      <Card material="martillado">
        <Text style={[ty.small, { color: t.muted }]}>META DE ESTE MES</Text>
        <View style={row}><Text style={[ty.title, { color: t.text }]}>{f(st.cents)}</Text><Text style={[ty.body, { color: t.muted }]}>de {f(st.goalCents)}</Text></View>
      </Card>

      {line === 'nutribites' && (() => {
        const p = parseAmount(price) ?? 0; const mix = F.NUTRIBITES[0]; const gain = p - mix.costCents; const n = F.unitsFor(st.goalCents, gain);
        const c = parseAmount(cap) ?? 0; const sb = F.snowball(c, 330, 579, 4);
        return (<>
          <Label>PRODUCTOS · CADA UNO ES UN DISPLAY DE 12</Label><Card>{items(F.NUTRIBITES)}</Card>
          <Label>GRANEL · COSTO POR LIBRA CON 33% DE MARGEN</Label>
          <Card>{F.GRANEL.map((g) => <Name key={g.name} a={g.name} b={`costo ${f(g.costCents)} · precio ${f(F.granelPrice(g.costCents))}`} />)}
            <Text style={[ty.small, { color: t.faint, marginTop: space.xs }]}>Con tu capital limitado, el display rinde más por dólar que el granel.</Text></Card>
          <Label>CALCULADORA · ¿CUÁNTOS DISPLAYS NECESITO?</Label>
          <Card>
            <Field value={price} onChange={setPrice} placeholder="Precio por display (NutriMix)" keyboard="numeric" />
            <Text style={[ty.body, { color: t.text }]}>{n ? `Para ${f(st.goalCents)} al mes: ${n} displays, unos ${Math.ceil(n / 22)} por día laborable.` : 'Con ese precio no hay ganancia.'}</Text>
            <Text style={[ty.body, { color: t.muted, marginTop: space.xs }]}>La tienda gana {f(F.storeEarnsPerDisplay(p))} por display si vende la bolsita a $1.</Text>
          </Card>
          <Label>BOLA DE NIEVE · REINVIRTIENDO TODO CADA SEMANA</Label>
          <Card>
            <Field value={cap} onChange={setCap} placeholder="Capital inicial en dólares" keyboard="numeric" />
            {sb.map((v, i) => <Name key={i} a={`Semana ${i + 1}`} b={f(v)} />)}
            <Text style={[ty.small, { color: t.faint }]}>Supone vender todo cada semana. El límite real es cuántos clientes compran.</Text>
          </Card>
        </>);
      })()}

      {line === 'dogo' && (() => {
        const d = Math.min(60, Math.max(0, Number(disc.replace(',', '.')) || 0)); const st0 = F.stock();
        return (<>
          <Label>PRODUCTOS · PRECIO AL PÚBLICO</Label><Card>{items(F.DOGO)}</Card>
          <Label>PRECIO MAYORISTA PARA VETERINARIAS</Label>
          <Card>
            {F.DOGO_TIERS.map((tr) => <Text key={tr.id} style={[ty.body, { color: t.muted, marginBottom: space.xs }]}>{tr.name}: {tr.pct}% desde {f(tr.minCents)}{tr.items.length < 6 ? ' (patitas, pulmón y orejas)' : ''}</Text>)}
            {F.DOGO.map((i) => <View key={i.id} style={{ marginBottom: space.s }}><Name a={i.name} b={`15%: ${f(F.wholesale(i.priceCents, 15))}`} /><Text style={[ty.small, { color: t.faint }]}>gana {f(F.wholesale(i.priceCents, 15) - i.costCents)}{F.DOGO_TIERS[1].items.includes(i.id) ? ` · al 25%: ${f(F.wholesale(i.priceCents, 25))}, gana ${f(F.wholesale(i.priceCents, 25) - i.costCents)}` : ''}</Text></View>)}
          </Card>
          <Label>CALCULADORA · TU DESCUENTO</Label>
          <Card>
            <Field value={disc} onChange={setDisc} placeholder="Descuento en %" keyboard="numeric" />
            {F.DOGO.slice(0, 3).map((i) => { const w = F.wholesale(i.priceCents, d); return <Name key={i.id} a={i.name} b={`tú ${f(w - i.costCents)} · veterinaria ${f(i.priceCents - w)}`} />; })}
          </Card>
          <Label>PRIMER LOTE · UNOS $80 DE LOS $200 TOTALES</Label>
          <Card>
            {st0.rows.map((r) => <Name key={r.id} a={`${r.qty} × ${r.name}`} b={f(r.cost)} />)}
            <Name a="Total" b={f(st0.cost)} /><Name a="Ganancia si vendes todo" b={f(st0.gain)} />
            <Text style={[ty.small, { color: t.faint }]}>Sin tráquea ni aros hasta confirmar el costo real con el proveedor.</Text>
          </Card>
        </>);
      })()}

      {line === '33r' && (() => {
        const n = Math.max(0, Math.floor(Number(news) || 0)); const fn = F.funnel(n);
        return (<>
          <Label>PAQUETES · DESDE</Label>
          <Card>{F.PACKAGES.map((p) => <View key={p.name} style={{ marginBottom: space.s }}><Name a={p.name} b={p.toCents ? `${f(p.fromCents)} a ${f(p.toCents)}` : f(p.fromCents)} /><Text style={[ty.small, { color: t.faint }]}>{p.note}</Text></View>)}
            <Text style={[ty.small, { color: t.faint }]}>Precios iniciales para probar en las primeras 5 conversaciones; se ajustan con lo que respondan.</Text></Card>
          <Label>CALCULADORA · CLIENTES NUEVOS POR MES</Label>
          <Card>
            <Field value={news} onChange={setNews} placeholder="Clientes nuevos al mes" keyboard="numeric" />
            <Name a="Demos" b={`${fn.demos}`} /><Name a="Conversaciones" b={`${fn.talks}`} /><Name a="Contactos" b={`${fn.contacts}`} />
            <Text style={[ty.body, { color: t.text, fontFamily: font.bodyMed, marginTop: space.xs }]}>{fn.perDay} contactos por día laborable</Text>
            <Text style={[ty.small, { color: t.faint }]}>Supone 8% de respuesta, 50% acepta la demo y 25% cierra. Cada demo toma unas 4 horas, así que solo para quien lo vale.</Text>
          </Card>
          <Label>REGLAS</Label>
          <Card>{['España primero, luego Estados Unidos hispano, Japón al final.', 'Demo gratis solo a prospectos calificados; al aprobar, 50% de anticipo.', 'Juan cobra comisión solo si consigue el cliente: fija el porcentaje antes de empezar.', 'Cobro por transferencia, PayPal o Wise, con factura de Ecuador.'].map((r, i) => <Text key={i} style={[ty.body, { color: t.text, marginBottom: space.xs }]}>•  {r}</Text>)}</Card>
        </>);
      })()}
      <Label>REDES · CANALES, RITMO Y BIO</Label>
      <Card>
        <Text style={[ty.small, { color: t.muted }]}>CANALES</Text><Text style={[ty.body, { color: t.text, marginBottom: space.s }]}>{SOCIAL[line].channels}</Text>
        <Text style={[ty.small, { color: t.muted }]}>RITMO</Text><Text style={[ty.body, { color: t.text, marginBottom: space.s }]}>{SOCIAL[line].cadence}</Text>
        <Text style={[ty.small, { color: t.muted }]}>QUÉ PUBLICAR</Text>
        {SOCIAL[line].pillars.map((p) => <Text key={p} style={[ty.body, { color: t.text }]}>•  {p}</Text>)}
        <Text style={[ty.small, { color: t.muted, marginTop: space.s }]}>BIO SUGERIDA</Text><Text style={[ty.body, { color: t.text }]}>{SOCIAL[line].bio}</Text>
      </Card>
    </Screen>
  );
}
