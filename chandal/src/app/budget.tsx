import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { getDb } from '../db/expoDb';
import * as M from '../domain/money';
import { Bar, Button, Card, Chip, Field, Label, Screen } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { space, type as ty } from '../theme/tokens';

export default function Budget() {
  const t = useTheme(); const db = getDb(); const month = M.monthOf(Date.now());
  const [cat, setCat] = useState<string | null>(null); const [amt, setAmt] = useState(''); const [n, setN] = useState(0);
  const cats = db.all<{ id: string; name: string }>("SELECT id,name FROM categories WHERE kind='expense' ORDER BY rowid"); void n;
  const save = () => { const c = M.parseAmount(amt); if (!c) return; M.setBudget(db, month, cat, c); setAmt(''); setN((x) => x + 1); };
  return (
    <Screen title="Presupuesto">
      <Text style={[ty.body, { color: t.muted }]}>Un aviso suave al 80% y otro al 100%. Nada más.</Text>
      {M.budgetStatus(db, month).map((b) => (
        <Card key={b.id}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={[ty.body, { color: t.text }]}>{b.name}</Text><Text style={[ty.body, { color: t.muted }]}>{M.fmt(b.spent)} / {M.fmt(b.limit_cents)}</Text></View><Bar pct={b.pct} warn={b.pct >= 100} /></Card>))}
      <Label>NUEVO O CAMBIAR LÍMITE</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}><Chip label="Total" on={cat === null} onPress={() => setCat(null)} />{cats.map((c) => <Chip key={c.id} label={c.name} on={cat === c.id} onPress={() => setCat(c.id)} />)}</View>
      <Field value={amt} onChange={setAmt} placeholder="Límite del mes (USD)" keyboard="numeric" /><Button label="Guardar" onPress={save} />
    </Screen>
  );
}
