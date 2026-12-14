import React, { useMemo, useState } from 'react';
import { Text, TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { getDb } from '../db/expoDb';
import { questions, saveReflection, type Virtue } from '../domain/practice';
import { refreshWidgets } from '../widget/refresh';
import { Button, Chip, Screen, VIRTUES } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { radius, space, type as ty } from '../theme/tokens';
import { View } from 'react-native';

/** /reflect?kind=morning (1 min) · /reflect?kind=evening (2 min, al estilo de Séneca, sin autocastigo) */
export default function Reflect() {
  const t = useTheme(); const db = getDb();
  const kind = useLocalSearchParams<{ kind?: string }>().kind === 'evening' ? 'evening' : 'morning';
  const qs = useMemo(() => questions(db, kind), [db, kind]);
  const [ans, setAns] = useState<string[]>(qs.map(() => ''));
  const [virtue, setVirtue] = useState<Virtue | undefined>();
  const [err, setErr] = useState('');
  return (
    <Screen title={kind === 'morning' ? 'Intención de la mañana' : 'Revisión de la noche'}>
      <Text style={[ty.body, { color: t.muted, marginBottom: space.l }]}>
        {kind === 'morning' ? 'Un minuto. Respuestas cortas.' : 'Dos minutos. Mira el día con honestidad, sin castigarte.'}
      </Text>
      {qs.map((q, i) => (
        <View key={q} style={{ marginBottom: space.l }}>
          <Text style={[ty.title, { color: t.text, fontSize: 18, marginBottom: space.s }]}>{q}</Text>
          <TextInput value={ans[i]} onChangeText={(v) => setAns(ans.map((a, j) => (j === i ? v : a)))} multiline placeholder="…"
            placeholderTextColor={t.muted} accessibilityLabel={q}
            style={[ty.body, { color: t.text, backgroundColor: t.surface, borderRadius: radius.m, padding: space.m, minHeight: 64, textAlignVertical: 'top' }, { outlineWidth: 0, outlineStyle: 'none' } as object]} />
        </View>))}
      <Text style={[ty.small, { color: t.muted, marginBottom: space.s }]}>VIRTUD PRACTICADA (OPCIONAL)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {VIRTUES.map((v) => <Chip key={v.id} label={v.name} on={virtue === v.id} onPress={() => setVirtue(virtue === v.id ? undefined : v.id)} />)}
      </View>
      {err ? <Text style={{ color: t.accent, marginTop: space.s }}>{err}</Text> : null}
      <Button label="Guardar" onPress={() => {
        try { saveReflection(db, kind, ans, virtue); refreshWidgets(); router.replace('/practice'); }
        catch { setErr('Escribe al menos una respuesta.'); }
      }} />
    </Screen>
  );
}
