import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { getDb } from '../../db/expoDb';
import { activateChallenge, greeting, quoteOfDay, toggleSaveQuote, type Quote } from '../../domain/practice';
import { activateStoicRoutine } from '../../domain/checklist';
import { CONSTELLATIONS, doneIds } from '../../domain/cielo';
import { cardOfDay } from '../../domain/cartas';
import { Button, Card, Chip, Screen } from '../../ui/ui';
import { Press } from '../../ui/kit';
import { useTheme } from '../../theme/useTheme';
import { font, space, type as ty, serif } from '../../theme/tokens';

const CONST_TOTAL = CONSTELLATIONS.length;
export default function Practice() {
  const t = useTheme(); const db = getDb();
  const [hi, setHi] = useState(''); const [q, setQ] = useState<Quote | null>(null);
  const [doneN, setDoneN] = useState(0); const [cardSaved, setCardSaved] = useState(false);
  const [ch, setCh] = useState<{ id: string; title: string; active: number }[]>([]);
  useFocusEffect(useCallback(() => {
    setHi(greeting(db)); setQ(quoteOfDay(db));
    setDoneN(doneIds(db).size); setCardSaved(cardOfDay(db).saved);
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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: space.m }}>
        {([['Intención', 'Cómo empiezas el día', '/reflect?kind=morning'], ['Revisión', 'Cómo cierras el día', '/reflect?kind=evening'], ['Diario', 'Escribe y busca', '/diary'], ['Progreso', 'Tu constancia', '/progress']] as const).map(([ti, sub, to]) => (
          <Press key={ti} onPress={() => router.push(to as never)} style={{ width: '48.5%' }}>
            <Card><Text style={{ fontFamily: font.display, fontSize: 19, letterSpacing: 0.6, textTransform: 'uppercase', color: t.text }}>{ti}</Text><Text style={[ty.small, { color: t.muted, marginTop: 4, textTransform: 'none', letterSpacing: 0 }]}>{sub}</Text></Card>
          </Press>))}
      </View>
      <Text style={[ty.small, { color: t.muted, marginTop: space.l, marginBottom: space.s }]}>JUGAR Y REFLEXIONAR</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {([['Constelaciones', `${doneN} de ${CONST_TOTAL} completadas`, '/constelaciones'], ['Carta del día', cardSaved ? 'Reflexión guardada' : 'Tu carta te espera', '/carta']] as const).map(([ti, sub, to]) => (
          <Press key={ti} onPress={() => router.push(to as never)} style={{ width: '48.5%' }}>
            <Card material="martillado"><Text style={{ fontFamily: font.display, fontSize: 19, letterSpacing: 0.6, textTransform: 'uppercase', color: t.text }}>{ti}</Text><Text style={[ty.small, { color: t.muted, marginTop: 4, textTransform: 'none', letterSpacing: 0 }]}>{sub}</Text></Card>
          </Press>))}
      </View>
      <Text style={[ty.small, { color: t.muted, marginTop: space.l, marginBottom: space.s }]}>INCOMODIDAD VOLUNTARIA · TOCA PARA SUMAR A TU RUTINA</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {ch.map((c) => <Chip key={c.id} label={c.active ? `✓ ${c.title}` : c.title} on={!!c.active} onPress={() => { if (c.active) return; activateChallenge(db, c.id); setCh(ch.map((x) => (x.id === c.id ? { ...x, active: 1 } : x))); }} />)}
      </View>
      <Text style={[ty.body, { color: t.muted }]}>Los retos activos se repiten martes, jueves y sábado.</Text>
      <Button quiet label="Activar rutina estoica completa" onPress={() => { const n = activateStoicRoutine(db); router.replace(`/?list=practica&n=${n}`); }} />
    </Screen>
  );
}
