import React, { useCallback, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { getDb } from '../../db/expoDb';
import * as M from '../../domain/money';
import * as S3 from '../../domain/sistema3';
import { Bar, Button, Card, Chip, Field, Label, Screen } from '../../ui/ui';
import { pickText, saveFile } from '../../ui/files';
import { useTheme } from '../../theme/useTheme';
import { space, type as ty, serif } from '../../theme/tokens';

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
  const big = { fontFamily: serif, fontSize: 44, color: t.text } as const; void tick;

  return (
    <Screen title="Dinero" back={false}>
      <View style={{ marginBottom: space.m }}><Button label={`Sistema 3 · ${S3.status(db).pct}% de la meta`} onPress={() => router.push('/sistema3')} /></View>
      <Card material="martillado">
        <Text style={[ty.small, { color: t.muted }]}>ESTE MES</Text>
        <Text accessibilityLabel={`Gastado este mes ${f(tot.month)}`} style={big}>{f(tot.month)}</Text>
        {budget ? (<><Bar pct={budget.pct} warn={budget.pct >= 100} /><Text style={[ty.body, { color: t.muted }]}>de {f(budget.limit_cents)} · {budget.pct}%</Text></>)
          : <Text style={[ty.body, { color: t.muted }]} onPress={() => router.push('/budget')}>Define un presupuesto ›</Text>}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.m }}>
          <Text style={[ty.body, { color: t.muted }]}>Hoy {f(tot.today)}</Text><Text style={[ty.body, { color: t.muted }]}>Semana {f(tot.week)}</Text>
          <Text style={[ty.body, { color: t.muted }]}>Ingresos {f(tot.income)}</Text>
        </View>
        {cmp && <Text style={[ty.body, { color: t.accent, marginTop: space.m }]}>{cmp}</Text>}
      </Card>
      <Button label="Nuevo gasto" onPress={() => router.push('/expense')} />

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

      <Label>NECESIDAD, DESEO, INVERSIÓN</Label>
      <Card><Text style={[ty.body, { color: t.text }]}>{M.natureSentence(db, month)}</Text></Card>

      <Label>POR CATEGORÍA</Label>
      {cats.length === 0 && <Text style={[ty.body, { color: t.muted }]}>Sin gastos este mes. Registra el primero con "Nuevo gasto".</Text>}
      {cats.map((c) => (
        <View key={c.id ?? 'x'} style={{ marginBottom: space.s }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={[ty.body, { color: t.text }]}>{c.name}</Text><Text style={[ty.body, { color: t.muted }]}>{f(c.cents)}</Text></View>
          <Bar pct={(c.cents / Math.max(1, cats[0].cents)) * 100} />
        </View>))}

      <Label>BUSCAR</Label>
      <Field value={q} onChange={(v) => { setQ(v); setRes(v.trim() ? M.searchTx(db, v) : null); }} placeholder="lo que gasté en gasolina en octubre" />
      {res && (<Card>
        <Text style={[ty.body, { color: t.text }]}>{res.rows.length} {res.rows.length === 1 ? 'movimiento' : 'movimientos'} · {f(res.total)} {res.label}</Text>
        {res.rows.slice(0, 8).map((r) => <Text key={r.id} style={[ty.small, { color: t.muted, marginTop: 4 }]}>{r.day} · {M.fmt(r.base, M.baseCurrency(db), priv)} · {r.merchant || r.note || r.cat || ''}</Text>)}
      </Card>)}

      <Label>MÁS</Label>
      <Button quiet label={`Suscripciones · ${f(M.subscriptionsMonthly(db))}/mes`} onPress={() => router.push('/subs')} />
      <Button quiet label={`Deudas y me deben`} onPress={() => router.push('/debts')} />
      <Button quiet label="Metas de ahorro" onPress={() => router.push('/goals')} />
      <Button quiet label="Presupuesto" onPress={() => router.push('/budget')} />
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
