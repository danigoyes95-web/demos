import React, { useCallback, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { getDb } from '../../db/expoDb';
import * as M from '../../domain/money';
import { Bar, Button, Card, Chip, Field, Label, Screen } from '../../ui/ui';
import { ChromeButton, Press } from '../../ui/kit';
import { pickText, saveFile } from '../../ui/files';
import { useTheme } from '../../theme/useTheme';
import { font, space, type as ty, serif } from '../../theme/tokens';

export default function Money() {
  const t = useTheme(); const db = getDb();
  const [tick, setTick] = useState(0); const refresh = () => setTick(tick + 1);
  const [q, setQ] = useState(''); const [res, setRes] = useState<ReturnType<typeof M.searchTx> | null>(null);
  useFocusEffect(useCallback(() => { setTick((x) => x + 1); }, []));
  const priv = db.get<{ value: string }>("SELECT value FROM settings WHERE key='private_mode'")?.value === '1';
  const f = (c: number) => M.fmt(c, M.baseCurrency(db), priv);
  const month = M.monthOf(Date.now()); const tot = M.totals(db); const cats = M.byCategory(db, month);
  const budget = M.budgetStatus(db, month).find((b) => !b.category_id);
  const asks = M.dueAsks(db); const waiting = M.stillWaiting(db); const cmp = M.compareSentence(db);
  const big = { fontFamily: serif, fontSize: 56, color: t.text } as const; void tick;

  return (
    <Screen title="Dinero" back={false}>
      <Card material="martillado">
        <Text style={[ty.small, { color: t.muted }]}>GASTADO ESTE MES</Text>
        <Text accessibilityLabel={`Gastado este mes ${f(tot.month)}`} style={big}>{f(tot.month)}</Text>
        {budget ? (<><Bar pct={budget.pct} warn={budget.pct >= 100} /><Text style={[ty.body, { color: t.muted }]}>de {f(budget.limit_cents)} · {budget.pct}%</Text></>)
          : <Press onPress={() => router.push('/budget')} hitSlop={8}><Text style={[ty.body, { color: t.muted }]}>Sin presupuesto · Definir ›</Text></Press>}
        <View style={{ flexDirection: 'row', marginTop: space.l, paddingTop: space.m, borderTopWidth: 1, borderTopColor: t.line }}>
          {[['HOY', tot.today], ['SEMANA', tot.week], ['ENTRÓ', tot.income]].map(([l, v], i) => (
            <View key={l as string} style={{ flex: 1, alignItems: i === 0 ? 'flex-start' : i === 1 ? 'center' : 'flex-end' }}>
              <Text style={[ty.small, { color: t.faint }]}>{l as string}</Text><Text style={{ fontFamily: font.display, fontSize: 22, color: t.text, marginTop: 2 }}>{f(v as number)}</Text>
            </View>))}
        </View>
        {cmp && <Text style={[ty.body, { color: t.accent, marginTop: space.m }]}>{cmp}</Text>}
      </Card>
      <ChromeButton label="Nuevo gasto" onPress={() => router.push('/expense')} />

      {asks.length > 0 && (<><Label>¿SIGUES QUERIÉNDOLO?</Label>
        {asks.map((a) => (
          <Card key={a.id}>
            <Text style={[ty.body, { color: t.text }]}>{a.merchant || a.note || 'Un deseo'} · {M.fmt(a.amount_cents, a.currency, priv)}</Text>
            <Text style={[ty.small, { color: t.muted, marginTop: 4 }]}>Pasaron 24 horas. Sin prisa.</Text>
            <View style={{ flexDirection: 'row', marginTop: space.s }}>
              <Chip label="Sí, lo compro" onPress={() => { M.resolveWait(db, a.id, 'bought'); refresh(); }} />
              <Chip label="Ya no lo quiero" onPress={() => { M.resolveWait(db, a.id, 'dropped'); refresh(); }} />
            </View>
          </Card>))}</>)}
      {(waiting.length > 0 || M.notSpent(db) > 0) && (<><Label>EN PAUSA</Label>
        {waiting.map((w) => <Card key={w.id}><Text style={[ty.body, { color: t.muted }]}>{w.merchant || w.note || 'Un deseo'} · {M.fmt(w.amount_cents, w.currency, priv)} · te pregunto mañana</Text></Card>)}
        {M.notSpent(db) > 0 && <Text style={[ty.body, { color: t.muted }]}>Decidiste no gastar {f(M.notSpent(db))}.</Text>}</>)}

      <Label>EN QUÉ SE VA</Label>
      <Card>
        <Text style={[ty.body, { color: t.text }]}>{M.natureSentence(db, month)}</Text>
        {cats.length > 0 && <View style={{ marginTop: space.m }}>{cats.map((c) => (
          <View key={c.id ?? 'x'} style={{ marginBottom: space.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={[ty.body, { color: t.text }]}>{c.name}</Text><Text style={[ty.body, { color: t.muted }]}>{f(c.cents)}</Text></View>
            <Bar pct={(c.cents / Math.max(1, cats[0].cents)) * 100} />
          </View>))}</View>}
        {cats.length === 0 && <Text style={[ty.body, { color: t.muted, marginTop: space.s }]}>Registra tu primer gasto con "Nuevo gasto".</Text>}
      </Card>

      <Label>BUSCAR</Label>
      <Field value={q} onChange={(v) => { setQ(v); setRes(v.trim() ? M.searchTx(db, v) : null); }} placeholder="lo que gasté en gasolina en octubre" />
      {res && (<Card>
        <Text style={[ty.body, { color: t.text }]}>{res.rows.length} {res.rows.length === 1 ? 'movimiento' : 'movimientos'} · {f(res.total)} {res.label}</Text>
        {res.rows.slice(0, 8).map((r) => <Text key={r.id} style={[ty.small, { color: t.muted, marginTop: 4 }]}>{r.day} · {M.fmt(r.base, M.baseCurrency(db), priv)} · {r.merchant || r.note || r.cat || ''}</Text>)}
      </Card>)}

      <Label>HERRAMIENTAS</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {([['Suscripciones', `${f(M.subscriptionsMonthly(db))}/mes`, '/subs'], ['Deudas', 'Debo y me deben', '/debts'], ['Metas de ahorro', 'Aparta para algo', '/goals'], ['Presupuesto', budget ? `${budget.pct}% usado` : 'Sin definir', '/budget']] as const).map(([ti, sub, to]) => (
          <Press key={ti} onPress={() => router.push(to)} style={{ width: '48.5%' }}>
            <Card><Text style={{ fontFamily: font.display, fontSize: 19, letterSpacing: 0.6, textTransform: 'uppercase', color: t.text }}>{ti}</Text><Text style={[ty.small, { color: t.muted, marginTop: 4, textTransform: 'none', letterSpacing: 0 }]}>{sub}</Text></Card>
          </Press>))}
      </View>

      <Label>DATOS</Label>
      <Button quiet label={priv ? 'Mostrar montos' : 'Ocultar montos (modo privado)'} onPress={() => { db.run("UPDATE settings SET value=? WHERE key='private_mode'", [priv ? '0' : '1']); refresh(); }} />
      <Button quiet label="Exportar movimientos (CSV)" onPress={() => saveFile('chandal-movimientos.csv', M.exportCsv(db), 'text/csv')} />
      <Button quiet label="Respaldo (JSON)" onPress={() => saveFile(`chandal-respaldo-${new Date().toISOString().slice(0, 10)}.json`, M.backupJson(db), 'application/json')} />
      <Button quiet label="Restaurar respaldo…" onPress={async () => {
        const txt = await pickText(); if (!txt) return;
        try { const r = M.restoreJson(db, txt); Alert.alert('Respaldo restaurado', `${r.rows} registros.`); refresh(); } catch (e) { Alert.alert('No se pudo restaurar', (e as Error).message + '. No se cambió nada.'); }
      }} />
    </Screen>
  );
}
