import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getDb } from '../db/expoDb';
import * as S from '../domain/sistema3';
import { fmt, parseAmount } from '../domain/money';
import { Bar, Button, Card, Chip, Field, Label, Screen } from '../ui/ui';
import { Press } from '../ui/kit';
import { useTheme } from '../theme/useTheme';
import { font, space, type as ty } from '../theme/tokens';

export default function Sistema3() {
  const t = useTheme(); const db = getDb();
  const [tick, setTick] = useState(0); const bump = () => setTick((x) => x + 1); void tick;
  useFocusEffect(useCallback(() => { setTick((x) => x + 1); }, []));
  const [line, setLine] = useState<S.Line>('33r'); const [amt, setAmt] = useState(''); const [note, setNote] = useState('');
  const [lastAct, setLastAct] = useState<string | null>(null);
  const st = S.status(db); const td = S.today(db); const wk = S.week(db); const ph = S.phase(db); const bd = S.daysToBirthday(db);
  const f = (c: number) => fmt(c, 'USD');
  const save = () => { const c = parseAmount(amt); if (!c) return; S.addIncome(db, line, c, note); setAmt(''); setNote(''); bump(); };
  const act = (k: S.Kind) => { setLastAct(S.logActivity(db, line, k)); bump(); };
  const recent = S.recentIncome(db, 4);
  const lineName = (id: S.Line) => S.LINES.find((l) => l.id === id)!.name;
  const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const sum = (c: S.Counts) => `${pl(c.contacto, 'contacto', 'contactos')} · ${pl(c.muestra, 'muestra', 'muestras')} · ${pl(c.reunion, 'reunión', 'reuniones')} · ${pl(c.pedido, 'pedido', 'pedidos')}`;
  const row = { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' } as const;

  return (
    <Screen title="Sistema 3" sub="Tres ingresos. Una meta: $2,000 al mes.">
      <Card material="martillado">
        <Text style={[ty.small, { color: t.muted }]}>GANANCIA NETA DE ESTE MES</Text>
        <View style={row}><Text style={[ty.hero, { color: t.text, fontSize: 56, lineHeight: 60 }]}>{f(st.total)}</Text><Text style={[ty.title, { color: t.muted }]}>/ {f(st.goal)}</Text></View>
        <Bar pct={st.pct} />
        <Text style={[ty.body, { color: t.muted }]}>Faltan {f(st.remaining)}. {bd === 0 ? 'Hoy es tu cumpleaños.' : bd === 1 ? 'Mañana es tu cumpleaños.' : `Tu cumpleaños es en ${bd} días.`}</Text>
      </Card>

      {st.lines.map((l) => (
        <Card key={l.id}>
          <View style={row}><Text style={[ty.title, { color: t.text }]}>{l.name}</Text><Text style={[ty.body, { color: t.muted }]}>{f(l.cents)} / {f(l.goalCents)}</Text></View>
          <Bar pct={l.pct} /><Text style={[ty.small, { color: t.faint, textTransform: 'none', letterSpacing: 0 }]}>{l.hint}</Text>
        </Card>))}

      <Label>HOY · LO QUE SÍ DEPENDE DE TI</Label>
      <Card>
        <View style={row}><Text style={[ty.title, { color: t.text }]}>{td.counts.contacto} / {td.contactTarget}</Text><Text style={[ty.body, { color: t.muted }]}>{td.met ? 'Contactos del día: hecho' : `Faltan ${td.contactsLeft} contactos`}</Text></View>
        <Bar pct={(td.counts.contacto / td.contactTarget) * 100} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: space.s }}>{S.LINES.map((l) => <Chip key={l.id} label={l.name} on={line === l.id} onPress={() => setLine(l.id)} />)}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{S.KINDS.map((k) => <Chip key={k.id} label={`+ ${k.label}`} onPress={() => act(k.id)} />)}</View>
        <Text style={[ty.body, { color: t.muted }]}>Hoy: {sum(td.counts)}{'\n'}Últimos 7 días: {sum(wk)}</Text>
        {lastAct && <Press onPress={() => { S.undoActivity(db, lastAct); setLastAct(null); bump(); }}><Text style={[ty.body, { color: t.text, marginTop: space.s, fontFamily: font.bodyMed }]}>Deshacer el último</Text></Press>}
      </Card>
      {S.BLOCKS.map((b) => (<Card key={b.when}><Text style={[ty.small, { color: t.muted }]}>{b.when.toUpperCase()}</Text><Text style={[ty.body, { color: t.text, marginTop: 2 }]}>{b.what}</Text></Card>))}

      <Label>REGISTRAR INGRESO (GANANCIA NETA)</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{S.LINES.map((l) => <Chip key={l.id} label={l.name} on={line === l.id} onPress={() => setLine(l.id)} />)}</View>
      <Field value={amt} onChange={setAmt} placeholder="Monto en dólares" keyboard="numeric" />
      <Field value={note} onChange={setNote} placeholder="Nota (cliente, punto de venta…)" />
      <Button label={`Registrar en ${lineName(line)}`} onPress={save} />
      {recent.map((r) => (
        <View key={r.id} style={[row, { marginTop: space.s }]}>
          <Text style={[ty.body, { color: t.muted, flex: 1 }]}>{r.day} · {lineName(r.line)} · {f(r.amount_cents)}{r.note ? ` · ${r.note}` : ''}</Text>
          <Press onPress={() => { S.undoIncome(db, r.id); bump(); }} hitSlop={10}><Text style={[ty.body, { color: t.faint }]}>Quitar</Text></Press>
        </View>))}

      <Label>{`PLAN · DÍA ${ph.day} DE ${ph.ofDays} · ${ph.name.toUpperCase()}`}</Label>
      <Card>{ph.steps.map((s, i) => <Text key={i} style={[ty.body, { color: t.text, marginBottom: i === ph.steps.length - 1 ? 0 : space.s }]}>•  {s}</Text>)}</Card>

      <Label>CAPITAL INICIAL · $200</Label>
      <Card>{S.CAPITAL.map((c) => <View key={c.what} style={[row, { marginBottom: space.xs }]}><Text style={[ty.body, { color: t.text, flex: 1 }]}>{c.what}</Text><Text style={[ty.body, { color: t.muted }]}>{f(c.cents)}</Text></View>)}</Card>

      <Label>REGLAS PARA MINIMIZAR EL RIESGO</Label>
      <Card>{S.RULES.map((r, i) => <Text key={i} style={[ty.body, { color: t.text, marginBottom: i === S.RULES.length - 1 ? 0 : space.s }]}>•  {r}</Text>)}</Card>
    </Screen>
  );
}
