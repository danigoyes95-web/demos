import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { getDb } from '../../db/expoDb';
import { activateChallenge, greeting, quoteOfDay, toggleSaveQuote, type Quote } from '../../domain/practice';
import { activateStoicRoutine } from '../../domain/checklist';
import { Button, Card, Screen } from '../../ui/ui';
import { useTheme } from '../../theme/useTheme';
import { space, type as ty, serif } from '../../theme/tokens';

export default function Practice() {
  const t = useTheme(); const db = getDb();
  const [hi, setHi] = useState(''); const [q, setQ] = useState<Quote | null>(null);
  const [ch, setCh] = useState<{ id: string; title: string; active: number }[]>([]);
  useFocusEffect(useCallback(() => {
    setHi(greeting(db)); setQ(quoteOfDay(db));
    setCh(db.all('SELECT id,title,active FROM challenges ORDER BY rowid'));
  }, [db]));
  return (
    <Screen title="Práctica" back={false}>
      <Text style={[ty.title, { color: t.accent, marginBottom: space.l }]}>{hi}</Text>
      {q ? (
        <Card material="martillado">
          <Text style={{ fontFamily: serif, fontSize: 20, lineHeight: 28, color: t.text }}>“{q.text}”</Text>
          <Text style={[ty.small, { color: t.muted, marginTop: space.m }]}>{q.author} · {q.work} {q.ref} · {q.translation}</Text>
          <Text onPress={() => { toggleSaveQuote(db, q.id); setQ({ ...q, saved: q.saved ? 0 : 1 }); }} style={{ color: t.accent, marginTop: space.s }}>{q.saved ? '★ Guardada' : '☆ Guardar'}</Text>
        </Card>
      ) : <Card><Text style={[ty.body, { color: t.muted }]}>La cita del día aparecerá cuando la colección verificada esté cargada.</Text></Card>}
      <Button label="Meditar" onPress={() => router.push('/meditate')} />
      <Button quiet label="Intención de la mañana" onPress={() => router.push('/reflect?kind=morning')} />
      <Button quiet label="Revisión de la noche" onPress={() => router.push('/reflect?kind=evening')} />
      <Button quiet label="Diario" onPress={() => router.push('/diary')} />
      <Button quiet label="Progreso" onPress={() => router.push('/progress')} />
      <Text style={[ty.small, { color: t.muted, marginTop: space.xl, marginBottom: space.s }]}>INCOMODIDAD VOLUNTARIA</Text>
      {ch.map((c) => (
        <Card key={c.id} onPress={c.active ? undefined : () => { activateChallenge(db, c.id); setCh(ch.map((x) => (x.id === c.id ? { ...x, active: 1 } : x))); }}>
          <Text style={[ty.body, { color: c.active ? t.muted : t.text }]}>{c.title}{c.active ? ' · en tu rutina (mar, jue, sáb)' : ''}</Text>
        </Card>))}
      <Button quiet label="Activar rutina estoica completa" onPress={() => { const n = activateStoicRoutine(db); router.replace(`/?list=practica&n=${n}`); }} />
    </Screen>
  );
}
