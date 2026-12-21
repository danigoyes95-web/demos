import React from 'react';
import { Text, View } from 'react-native';
import { getDb } from '../db/expoDb';
import * as S from '../domain/sistema3';
import { fmt } from '../domain/money';
import { Bar, Card, Label, Screen } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { font, space, type as ty } from '../theme/tokens';

export default function Plan() {
  const t = useTheme(); const db = getDb(); const p = S.plan(db); const st = S.status(db);
  const f = (c: number) => fmt(c, 'USD'); const k = (c: number) => `$${(c / 100).toLocaleString('en-US')}`;
  const row = { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' } as const;
  const rows = S.RAMP.map((r, i) => ({ m: i + 1, r, total: S.lineSum(r) }));
  let acc = 0; const cum = rows.map((x) => (acc += x.total));
  return (
    <Screen title="Plan de 12 meses" sub="La dirección es la Prado. Lo que mides cada día es el camino.">
      <Card material="martillado">
        <Text style={[ty.small, { color: t.muted }]}>META DE FONDO</Text>
        <Text style={[ty.title, { color: t.text }]}>Land Cruiser Prado · {k(S.PRADO.priceCents)}</Text>
        <Text style={[ty.body, { color: t.muted }]}>Faltan {p.daysToPrado} días para el 21 de diciembre de 2027. Contado, con gastos del primer año: unos {k(S.PRADO.needCents)}.</Text>
      </Card>
      <Label>{`ESTE MES · MES ${p.month} DE 12`}</Label>
      <Card>
        <View style={row}><Text style={[ty.hero, { color: t.text, fontSize: 44, lineHeight: 48 }]}>{f(st.total)}</Text><Text style={[ty.title, { color: t.muted }]}>/ {f(st.goal)}</Text></View>
        <Bar pct={st.pct} />
        {st.lines.map((l) => <View key={l.id} style={[row, { marginTop: space.xs }]}><Text style={[ty.body, { color: t.text }]}>{l.name}</Text><Text style={[ty.body, { color: t.muted }]}>{f(l.cents)} / {f(l.goalCents)}</Text></View>)}
      </Card>
      <Label>LA RAMPA</Label>
      <Card>
        <View style={[row, { marginBottom: space.s }]}>
          {['MES', '33R', 'NUTRI', 'DOGO', 'TOTAL'].map((h, i) => <Text key={h} style={[ty.small, { color: t.faint, width: i === 0 ? 34 : undefined, flex: i === 0 ? undefined : 1, textAlign: i === 0 ? 'left' : 'right' }]}>{h}</Text>)}
        </View>
        {rows.map((x) => (
          <View key={x.m} accessibilityLabel={`Mes ${x.m}`} style={[row, { paddingVertical: 6, backgroundColor: x.m === p.month ? t.raised : 'transparent', borderRadius: 8, paddingHorizontal: 4, marginHorizontal: -4 }]}>
            <Text style={[ty.body, { width: 34, color: x.m === p.month ? t.text : t.muted, fontFamily: x.m === p.month ? font.bodyMed : undefined }]}>{x.m}</Text>
            {[x.r['33r'], x.r.nutribites, x.r.dogo, x.total].map((c, i) => <Text key={i} style={[ty.body, { flex: 1, textAlign: 'right', color: i === 3 ? t.text : t.muted, fontFamily: i === 3 ? font.bodyMed : undefined }]}>{k(c)}</Text>)}
          </View>))}
      </Card>
      <Label>LAS CUENTAS, SIN ADORNO</Label>
      <Card>
        <View style={row}><Text style={[ty.body, { color: t.text }]}>Suma de la rampa en 12 meses</Text><Text style={[ty.body, { color: t.muted }]}>{k(cum[11])}</Text></View>
        <View style={[row, { marginTop: space.xs }]}><Text style={[ty.body, { color: t.text }]}>Necesario para la Prado</Text><Text style={[ty.body, { color: t.muted }]}>{k(S.PRADO.needCents)}</Text></View>
        <View style={[row, { marginTop: space.xs }]}><Text style={[ty.body, { color: t.text }]}>Brecha</Text><Text style={[ty.body, { color: t.muted }]}>{k(p.gap)}</Text></View>
        <Text style={[ty.body, { color: t.muted, marginTop: space.s }]}>Un ingreso que arranca en cero no llega a la meta en 12 meses por sí solo. Cada mes se recalibra: si se adelanta, la brecha baja; si no, se decide con calma entre financiar una parte, buscar una versión usada o mover la fecha.</Text>
      </Card>
    </Screen>
  );
}
