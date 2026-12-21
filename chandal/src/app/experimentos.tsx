import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { getDb } from '../db/expoDb';
import * as E from '../domain/experimentos';
import { LINES, type Line } from '../domain/sistema3';
import { Button, Card, Field, Label, Screen } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { font, space, type as ty } from '../theme/tokens';

export default function Experimentos() {
  const t = useTheme(); const db = getDb();
  const [tick, setTick] = useState(0); const bump = () => setTick((x) => x + 1); void tick;
  const [notes, setNotes] = useState<Record<string, string>>({}); const [err, setErr] = useState('');
  const all = E.experiments(db);
  const start = (id: string) => { try { E.startExperiment(db, id); setErr(''); } catch (e) { setErr((e as Error).message); } bump(); };
  const end = (id: string, v: 'gano' | 'perdio') => { E.finishExperiment(db, id, v, notes[id] ?? ''); bump(); };
  const tag = (s: E.ExpState) => (s === 'activo' ? 'ACTIVO' : s === 'gano' ? 'GANÓ' : s === 'perdio' ? 'NO FUNCIONÓ' : '');
  return (
    <Screen title="Experimentos" sub="Una hipótesis, un número y una regla para decidir. Uno activo por negocio.">
      {err ? <Text style={[ty.body, { color: t.text, marginBottom: space.s }]}>{err}</Text> : null}
      {LINES.map((l) => (
        <View key={l.id}>
          <Label>{l.name.toUpperCase()}</Label>
          {all.filter((e) => e.line === (l.id as Line)).map((e) => (
            <Card key={e.id} material={e.state === 'activo' ? 'martillado' : undefined}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={[ty.title, { color: t.text, flex: 1 }]}>{e.title}</Text>
                {e.state !== 'libre' && <Text style={[ty.small, { color: t.muted }]}>{tag(e.state)}</Text>}
              </View>
              <Text style={[ty.body, { color: t.muted }]}>{e.hypothesis}</Text>
              <Text style={[ty.body, { color: t.text, marginTop: space.xs }]}>{e.how}</Text>
              <Text style={[ty.small, { color: t.faint, marginTop: space.xs }]}>MIDE: {e.metric} · GANA SI: {e.win} · {e.days} DÍAS</Text>
              {e.state === 'activo' && (<View style={{ marginTop: space.s }}>
                <Text style={[ty.body, { color: t.text, fontFamily: font.bodyMed }]}>Día {e.dayN} de {e.days}{e.due ? ' · toca decidir' : ''}</Text>
                <Field value={notes[e.id] ?? ''} onChange={(v) => setNotes({ ...notes, [e.id]: v })} placeholder="Resultado en números y qué aprendiste" />
                <View style={{ flexDirection: 'row' }}>
                  <View style={{ flex: 1, marginRight: space.s }}><Button label="Ganó" onPress={() => end(e.id, 'gano')} /></View>
                  <View style={{ flex: 1 }}><Button quiet label="No funcionó" onPress={() => end(e.id, 'perdio')} /></View>
                </View>
              </View>)}
              {e.state !== 'activo' && (<View style={{ marginTop: space.s }}>
                {e.note ? <Text style={[ty.body, { color: t.muted }]}>{e.note}</Text> : null}
                <Button quiet label={e.state === 'libre' ? 'Empezar hoy' : 'Repetir'} onPress={() => start(e.id)} />
              </View>)}
            </Card>))}
        </View>))}
    </Screen>
  );
}
