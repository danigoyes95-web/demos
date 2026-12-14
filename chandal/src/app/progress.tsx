import React from 'react';
import { Text, View } from 'react-native';
import { getDb } from '../db/expoDb';
import { lifeWeeks, minutesInMonth, totalDaysPracticed, virtueCounts } from '../domain/practice';
import { localDay } from '../domain/util';
import { Card, Screen, VIRTUES } from '../ui/ui';
import { useTheme } from '../theme/useTheme';
import { space, type as ty, serif } from '../theme/tokens';

export default function Progress() {
  const t = useTheme(); const db = getDb();
  const days = totalDaysPracticed(db); const mins = minutesInMonth(db, localDay().slice(0, 7));
  const vs = virtueCounts(db); const max = Math.max(1, ...vs.map((v) => v.n)); const w = lifeWeeks(db);
  const big = { fontFamily: serif, fontSize: 48, color: t.text } as const;
  return (
    <Screen title="Progreso">
      <Card><Text style={big}>{days}</Text><Text style={[ty.body, { color: t.muted }]}>{days === 1 ? 'día practicado' : 'días practicados'} en total</Text></Card>
      <Card><Text style={big}>{mins}</Text><Text style={[ty.body, { color: t.muted }]}>minutos meditados este mes</Text></Card>
      <Card>
        <Text style={[ty.small, { color: t.muted, marginBottom: space.m }]}>VIRTUDES MÁS PRACTICADAS</Text>
        {vs.map((v) => (
          <View key={v.virtue} style={{ marginBottom: space.m }}>
            <Text style={[ty.body, { color: t.text }]}>{VIRTUES.find((x) => x.id === v.virtue)?.name} · {v.n}</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: t.raised, marginTop: 4 }}>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: t.accent, width: `${(v.n / max) * 100}%` }} />
            </View>
          </View>))}
      </Card>
      {w && <Card><Text style={big}>{w.left}</Text><Text style={[ty.body, { color: t.muted }]}>semanas por delante, de {w.total}. Úsalas bien.</Text></Card>}
    </Screen>
  );
}
