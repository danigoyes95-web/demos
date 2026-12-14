import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { getDb } from '../db/expoDb';
import * as M from '../domain/money';
import { Button, Card, Chip, Field, Label, Screen } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { localDay } from '../domain/util';
import { space, type as ty } from '../theme/tokens';

export default function Subs() {
  const t = useTheme(); const db = getDb(); const [n, setN] = useState(0); void n; const bump = () => setN((x) => x + 1);
  const [name, setName] = useState(''); const [amt, setAmt] = useState(''); const [due, setDue] = useState(localDay()); const [unit, setUnit] = useState<'month' | 'year' | 'week'>('month');
  const list = db.all<{ id: string; name: string; amount_cents: number; unit: string; next_due: string; currency: string }>('SELECT * FROM subscriptions WHERE active=1 ORDER BY next_due');
  const up = M.upcomingCharges(db); const sug = M.detectRecurring(db);
  const add = () => { const c = M.parseAmount(amt); if (!name.trim() || !c) return; M.addSubscription(db, { name, amount_cents: c, unit, next_due: due }); setName(''); setAmt(''); bump(); };
  return (
    <Screen title="Suscripciones">
      <Card><Text style={[ty.small, { color: t.muted }]}>PAGAS AL MES</Text><Text style={[ty.title, { color: t.text }]}>{M.fmt(M.subscriptionsMonthly(db))}</Text></Card>
      {up.map((u) => (<Card key={u.id}><Text style={[ty.body, { color: t.accent }]}>{u.name}: {u.overdue ? 'toca cobrar' : u.in_days === 0 ? 'cobra hoy' : `cobra en ${u.in_days} día${u.in_days === 1 ? '' : 's'}`} · {M.fmt(u.amount_cents, u.currency)}</Text>
        <Button quiet label="Ya se cobró" onPress={() => { M.chargeSubscription(db, u.id); bump(); }} /></Card>))}
      <Label>TUS SUSCRIPCIONES</Label>
      {list.length === 0 && <Text style={[ty.body, { color: t.muted }]}>Ninguna aún. Ejemplo: "Netflix · 15.99 · cada mes".</Text>}
      {list.map((s) => <Card key={s.id}><Text style={[ty.body, { color: t.text }]}>{s.name} · {M.fmt(s.amount_cents, s.currency)}/{s.unit === 'month' ? 'mes' : s.unit === 'year' ? 'año' : 'semana'}</Text><Text style={[ty.small, { color: t.muted }]}>Próximo cobro {s.next_due}</Text></Card>)}
      {sug.length > 0 && (<><Label>DETECTADAS EN TUS GASTOS</Label>{sug.map((s) => (
        <Card key={s.merchant}><Text style={[ty.body, { color: t.text }]}>{s.merchant} · {M.fmt(s.amount_cents)} · se repite {s.unit === 'month' ? 'cada mes' : 'cada semana'} ({s.count} veces)</Text>
          <Button quiet label="Agregar como suscripción" onPress={() => { M.addSubscription(db, { name: s.merchant, amount_cents: s.amount_cents, unit: s.unit, next_due: s.next_due }); bump(); }} /></Card>))}</>)}
      <Label>AGREGAR</Label>
      <Field value={name} onChange={setName} placeholder="Nombre" /><Field value={amt} onChange={setAmt} placeholder="Monto" keyboard="numeric" /><Field value={due} onChange={setDue} placeholder="Próximo cobro (AAAA-MM-DD)" />
      <View style={{ flexDirection: 'row' }}>{(['week', 'month', 'year'] as const).map((u) => <Chip key={u} label={u === 'week' ? 'Semanal' : u === 'month' ? 'Mensual' : 'Anual'} on={unit === u} onPress={() => setUnit(u)} />)}</View>
      <Button label="Agregar" onPress={add} />
    </Screen>
  );
}
