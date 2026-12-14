import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { getDb } from '../db/expoDb';
import * as M from '../domain/money';
import { Bar, Button, Card, Chip, Field, Label, Screen } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { type as ty } from '../theme/tokens';

export default function Goals() {
  const t = useTheme(); const db = getDb(); const [n, setN] = useState(0); void n;
  const [name, setName] = useState(''); const [amt, setAmt] = useState('');
  const add = () => { const c = M.parseAmount(amt); if (!name.trim() || !c) return; M.addGoal(db, name, c); setName(''); setAmt(''); setN((x) => x + 1); };
  const gs = M.goals(db);
  return (
    <Screen title="Metas de ahorro">
      {gs.length === 0 && <Text style={[ty.body, { color: t.muted }]}>Ejemplo: "Viaje · $1,000". Aporta cuando puedas.</Text>}
      {gs.map((g) => (<Card key={g.id}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={[ty.body, { color: t.text }]}>{g.name}</Text><Text style={[ty.body, { color: t.muted }]}>{M.fmt(g.saved_cents)} / {M.fmt(g.target_cents)}</Text></View>
        <Bar pct={g.pct} /><View style={{ flexDirection: 'row' }}>{[1000, 2500, 5000].map((c) => <Chip key={c} label={`+${M.fmt(c)}`} onPress={() => { M.contribute(db, g.id, c); setN((x) => x + 1); }} />)}</View></Card>))}
      <Label>NUEVA META</Label><Field value={name} onChange={setName} placeholder="Nombre" /><Field value={amt} onChange={setAmt} placeholder="Objetivo" keyboard="numeric" /><Button label="Agregar" onPress={add} />
    </Screen>
  );
}
