import React, { useCallback, useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { getDb } from '../../db/expoDb';
import { addJournal, entryText, searchJournal, type Entry, type Virtue } from '../../domain/practice';
import { Button, Card, Chip, Screen, VIRTUES } from '../../ui/ui';
import { useTheme } from '../../theme/useTheme';
import { radius, space, type as ty } from '../../theme/tokens';

const label: Record<string, string> = { free: 'Entrada', morning: 'Intención', evening: 'Revisión', capture: 'Captado' };

export default function Diary() {
  const t = useTheme(); const db = getDb();
  const [q, setQ] = useState(''); const [filter, setFilter] = useState<Virtue | undefined>();
  const [body, setBody] = useState(''); const [virtue, setVirtue] = useState<Virtue | undefined>();
  const [rows, setRows] = useState<Entry[]>([]);
  const reload = useCallback(() => setRows(searchJournal(db, q, filter)), [db, q, filter]);
  useEffect(reload, [reload]);
  const input = { color: t.text, backgroundColor: t.surface, borderRadius: radius.m, padding: space.m } as const;
  return (
    <Screen title="Diario" back={false}>
      <TextInput value={body} onChangeText={setBody} multiline placeholder="¿Qué quieres recordar de hoy?" placeholderTextColor={t.muted}
        style={[ty.body, input, { minHeight: 80, textAlignVertical: 'top' }, { outlineWidth: 0, outlineStyle: 'none' } as object]} accessibilityLabel="Nueva entrada" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: space.m }}>
        {VIRTUES.map((v) => <Chip key={v.id} label={v.name} on={virtue === v.id} onPress={() => setVirtue(virtue === v.id ? undefined : v.id)} />)}
      </View>
      <Button label="Guardar entrada" onPress={() => { if (!body.trim()) return; addJournal(db, body, { virtue }); setBody(''); setVirtue(undefined); reload(); }} />
      <TextInput value={q} onChangeText={setQ} placeholder="Buscar en el diario" placeholderTextColor={t.muted} accessibilityLabel="Buscar"
        style={[ty.body, input, { marginTop: space.xl, marginBottom: space.m }, { outlineWidth: 0, outlineStyle: 'none' } as object]} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: space.m }}>
        {VIRTUES.map((v) => <Chip key={v.id} label={v.name} on={filter === v.id} onPress={() => setFilter(filter === v.id ? undefined : v.id)} />)}
      </View>
      {rows.length === 0 && <Text style={[ty.body, { color: t.muted }]}>{q || filter ? 'Nada con ese criterio.' : 'Aún no hay entradas. Una línea basta: "Hoy me detuve antes de reaccionar."'}</Text>}
      {rows.map((e) => (
        <Card key={e.id}>
          <Text style={[ty.small, { color: t.muted }]}>{e.day} · {label[e.kind]}{e.virtue_id ? ` · ${VIRTUES.find((v) => v.id === e.virtue_id)?.name}` : ''}</Text>
          <Text style={[ty.body, { color: t.text, marginTop: space.xs }]}>{entryText(e)}</Text>
        </Card>))}
    </Screen>
  );
}
