import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { getDb } from '../../db/expoDb';
import * as S from '../../domain/sistema3';
import { fmt, parseAmount } from '../../domain/money';
import { Bar, Button, Card, Chip, Field, Label, Screen } from '../../ui/ui';
import { Icon, Press } from '../../ui/kit';
import { useTheme } from '../../theme/useTheme';
import { font, space, type as ty } from '../../theme/tokens';

export default function Sistema3() {
  const t = useTheme(); const db = getDb();
  const [tick, setTick] = useState(0); const bump = () => setTick((x) => x + 1); void tick;
  useFocusEffect(useCallback(() => { setTick((x) => x + 1); }, []));
  const [line, setLine] = useState<S.Line>('33r'); const [amt, setAmt] = useState(''); const [note, setNote] = useState('');
  const [lastAct, setLastAct] = useState<string | null>(null); const [guide, setGuide] = useState(false); const [income, setIncome] = useState(false);
  const st = S.status(db); const td = S.today(db); const ck = S.checklist(db); const ms = S.milestones(db); const ph = S.phase(db); const bd = S.daysToBirthday(db); const pl12 = S.plan(db);
  const f = (c: number) => fmt(c, 'USD');
  const save = () => { const c = parseAmount(amt); if (!c) return; S.addIncome(db, line, c, note); setAmt(''); setNote(''); bump(); };
  const act = (k: S.Kind) => { setLastAct(S.logActivity(db, line, k)); bump(); };
  const recent = S.recentIncome(db, 4); const lineName = (id: S.Line) => S.LINES.find((l) => l.id === id)!.name;
  const row = { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' } as const;
  const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const Box = ({ on }: { on: boolean }) => (
    <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? t.accent : t.lineStrong, backgroundColor: on ? t.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on && <Icon name="check" size={16} color={t.accentInk} />}
    </View>);
  const Item = ({ title, done, auto, progress, onPress }: { title: string; done: boolean; auto?: boolean; progress?: string; onPress?: () => void }) => (
    <Press onPress={onPress} haptic={!auto} scale={auto ? 1 : 0.98} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={title}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
      <Box on={done} />
      <Text style={[ty.body, { flex: 1, marginLeft: space.m, color: done ? t.faint : t.text, textDecorationLine: done ? 'line-through' : 'none' }]}>{title}</Text>
      {progress && <Text style={[ty.small, { color: done ? t.faint : t.muted, marginLeft: space.s }]}>{progress}</Text>}
    </Press>);

  return (
    <Screen title="Sistema 3" back={false} sub={`Día ${ph.day} de ${ph.ofDays} · ${ph.name} · mes ${pl12.month} de 12`}>
      <Card material="martillado">
        <View style={row}><Text style={[ty.title, { color: t.text }]}>{ck.done} / {ck.total} hoy</Text><Text style={[ty.body, { color: t.muted }]}>{Math.floor(ck.minutes / 60)} h {ck.minutes % 60} min en total</Text></View>
        <Bar pct={ck.pct} />
        <Text style={[ty.body, { color: ck.complete ? t.text : t.muted }]}>{ck.complete ? 'Día cumplido. El resto es tuyo.' : `Faltan ${ck.total - ck.done}.`}</Text>
      </Card>

      <Card>
            <Text style={[ty.small, { color: t.muted, marginBottom: space.s }]}>ANOTAR ACTIVIDAD · ELIGE LA LÍNEA Y TOCA</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{S.LINES.map((l) => <Chip key={l.id} label={l.name} on={line === l.id} onPress={() => setLine(l.id)} />)}</View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{S.KINDS.map((k) => (
              <Press key={k.id} onPress={() => act(k.id)} accessibilityLabel={`Sumar ${k.label} a ${lineName(line)}`}
                style={{ width: '23.5%', alignItems: 'center', paddingVertical: space.m, borderRadius: 14, borderWidth: 1, borderColor: t.lineStrong, backgroundColor: t.raised }}>
                <Text style={{ fontFamily: font.display, fontSize: 26, color: t.text }}>{td.counts[k.id]}</Text>
                <Text style={{ fontFamily: font.bodyMed, fontSize: 11, color: t.muted }}>{k.label}</Text>
              </Press>))}</View>
            {lastAct && <Press onPress={() => { S.undoActivity(db, lastAct); setLastAct(null); bump(); }}><Text style={[ty.body, { color: t.text, marginTop: space.s, fontFamily: font.bodyMed }]}>Deshacer el último</Text></Press>}
      </Card>

      {ck.blocks.map((b) => (
        <Card key={b.id}>
          <View style={row}><Text style={[ty.small, { color: t.muted }]}>{b.when.toUpperCase()}</Text><Text style={[ty.small, { color: t.faint }]}>{b.minutes} MIN</Text></View>
          {b.items.map((it) => <Item key={it.id} title={it.title} done={it.done} auto={it.auto} progress={it.progress} onPress={it.auto ? undefined : () => { S.toggleCheck(db, it.id); bump(); }} />)}
        </Card>))}

      <Label>{`HITOS DE LA FASE · ${ms.done} DE ${ms.items.length}`}</Label>
      <Card>{ms.items.map((m) => <Item key={m.id} title={m.title} done={m.done} onPress={() => { S.toggleMilestone(db, m.id); bump(); }} />)}</Card>

      <Label>{`DINERO DEL MES · META DEL PLAN, MES ${pl12.month}`}</Label>
      <Card>
        <View style={row}><Text style={[ty.hero, { color: t.text, fontSize: 48, lineHeight: 52 }]}>{f(st.total)}</Text><Text style={[ty.title, { color: t.muted }]}>/ {f(st.goal)}</Text></View>
        <Bar pct={st.pct} />
        {st.lines.map((l) => <View key={l.id} style={[row, { marginTop: space.xs }]}><Text style={[ty.body, { color: t.text }]}>{l.name}</Text><Text style={[ty.body, { color: t.muted }]}>{f(l.cents)} / {f(l.goalCents)}</Text></View>)}
        <Text style={[ty.body, { color: t.muted, marginTop: space.s }]}>{bd === 0 ? 'Hoy es tu cumpleaños.' : bd === 1 ? 'Mañana es tu cumpleaños.' : `Tu cumpleaños es en ${bd} días.`}</Text>
      </Card>
      <Label>NEGOCIOS Y PLAN</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {[...S.LINES.map((l) => ({ key: l.id, label: `Ficha ${l.name}`, go: () => router.push({ pathname: '/ficha', params: { line: l.id } } as never) })),
          { key: 'exp', label: 'Experimentos', go: () => router.push('/experimentos' as never) },
          { key: 'plan', label: 'Plan de 12 meses', go: () => router.push('/plan' as never) }].map((x) => (
          <Press key={x.key} onPress={x.go} accessibilityLabel={x.label}
            style={{ width: '48.5%', marginBottom: space.s, paddingVertical: space.l, alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: t.lineStrong, backgroundColor: t.raised }}>
            <Text style={[ty.body, { color: t.text, fontFamily: font.bodyMed }]}>{x.label}</Text>
          </Press>))}
      </View>
      <Button quiet label={income ? 'Ocultar registro de ingresos' : 'Registrar un ingreso'} onPress={() => setIncome(!income)} />
      {income && (<View style={{ marginTop: space.m }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{S.LINES.map((l) => <Chip key={l.id} label={l.name} on={line === l.id} onPress={() => setLine(l.id)} />)}</View>
        <Field value={amt} onChange={setAmt} placeholder="Ganancia neta en dólares" keyboard="numeric" />
        <Field value={note} onChange={setNote} placeholder="Nota (cliente, punto de venta…)" />
        <Button label={`Registrar en ${lineName(line)}`} onPress={save} />
        {recent.map((r) => (
          <View key={r.id} style={[row, { marginTop: space.s }]}>
            <Text style={[ty.body, { color: t.muted, flex: 1 }]}>{r.day} · {lineName(r.line)} · {f(r.amount_cents)}{r.note ? ` · ${r.note}` : ''}</Text>
            <Press onPress={() => { S.undoIncome(db, r.id); bump(); }} hitSlop={10}><Text style={[ty.body, { color: t.faint }]}>Quitar</Text></Press>
          </View>))}
      </View>)}

      <View style={{ height: space.l }} />
      <Button quiet label={guide ? 'Ocultar guía' : 'Guía: metas, capital y reglas'} onPress={() => setGuide(!guide)} />
      {guide && (<View style={{ marginTop: space.m }}>
        {S.LINES.map((l) => <Card key={l.id}><View style={row}><Text style={[ty.title, { color: t.text }]}>{l.name}</Text><Text style={[ty.body, { color: t.muted }]}>{f(st.lines.find((x) => x.id === l.id)!.goalCents)} este mes</Text></View><Text style={[ty.body, { color: t.muted }]}>{l.hint}</Text></Card>)}
        <Label>CAPITAL INICIAL · $200</Label>
        <Card>{S.CAPITAL.map((c) => <View key={c.what} style={[row, { marginBottom: space.xs }]}><Text style={[ty.body, { color: t.text, flex: 1 }]}>{c.what}</Text><Text style={[ty.body, { color: t.muted }]}>{f(c.cents)}</Text></View>)}</Card>
        <Label>REGLAS PARA MINIMIZAR EL RIESGO</Label>
        <Card>{S.RULES.map((r, i) => <Text key={i} style={[ty.body, { color: t.text, marginBottom: i === S.RULES.length - 1 ? 0 : space.s }]}>•  {r}</Text>)}</Card>
      </View>)}
    </Screen>
  );
}
