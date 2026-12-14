import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { getDb } from '../db/expoDb';
import * as M from '../domain/money';
import { Button, Card, Chip, Field, Label, Screen } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { space, type as ty } from '../theme/tokens';

export default function Debts() {
  const t = useTheme(); const db = getDb(); const [n, setN] = useState(0); void n;
  const [dir, setDir] = useState<'owed_to_me' | 'i_owe'>('owed_to_me'); const [who, setWho] = useState(''); const [amt, setAmt] = useState(''); const [due, setDue] = useState('');
  const s = M.debtSummary(db);
  const add = () => { const c = M.parseAmount(amt); if (!who.trim() || !c) return; M.addDebt(db, { direction: dir, who, amount_cents: c, due_day: /^\d{4}-\d\d-\d\d$/.test(due) ? due : undefined }); setWho(''); setAmt(''); setDue(''); setN((x) => x + 1); };
  return (
    <Screen title="Deudas">
      <Card><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><View><Text style={[ty.small, { color: t.muted }]}>ME DEBEN</Text><Text style={[ty.title, { color: t.text }]}>{M.fmt(s.owed)}</Text></View>
        <View><Text style={[ty.small, { color: t.muted }]}>DEBO</Text><Text style={[ty.title, { color: t.text }]}>{M.fmt(s.owe)}</Text></View></View></Card>
      {s.dueSoon.length > 0 && <Text style={[ty.body, { color: t.accent }]}>Vence pronto: {s.dueSoon.map((d) => d.who).join(', ')}.</Text>}
      {s.open.length === 0 && <Text style={[ty.body, { color: t.muted }]}>Nada pendiente. Ejemplo: "Juan me debe $50 hasta el 2026-12-30".</Text>}
      {s.open.map((d) => (<Card key={d.id}><Text style={[ty.body, { color: t.text }]}>{d.direction === 'owed_to_me' ? `${d.who} me debe` : `Debo a ${d.who}`} · {M.fmt(d.amount_cents)}</Text>
        {d.due_day && <Text style={[ty.small, { color: t.muted }]}>Fecha: {d.due_day}</Text>}<Button quiet label="Marcar como pagado" onPress={() => { M.markDebtPaid(db, d.id); setN((x) => x + 1); }} /></Card>))}
      <Label>AGREGAR</Label>
      <View style={{ flexDirection: 'row' }}><Chip label="Me deben" on={dir === 'owed_to_me'} onPress={() => setDir('owed_to_me')} /><Chip label="Debo" on={dir === 'i_owe'} onPress={() => setDir('i_owe')} /></View>
      <Field value={who} onChange={setWho} placeholder="¿Quién?" /><Field value={amt} onChange={setAmt} placeholder="¿Cuánto?" keyboard="numeric" /><Field value={due} onChange={setDue} placeholder="Fecha (AAAA-MM-DD, opcional)" />
      <Button label="Agregar" onPress={add} />
    </Screen>
  );
}
