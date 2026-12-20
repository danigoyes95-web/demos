import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getDb } from '../db/expoDb';
import * as H from '../domain/habits';
import { useTheme } from '../theme/useTheme';
import { LinearGradient } from 'expo-linear-gradient';
import { font, space, type as ty } from '../theme/tokens';
import { Panel, Press } from './kit';
import { Bar } from './ui';

const fmtMin = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** No negociables de hoy: progreso por rondas. Flexiones por repeticiones; lectura con activar/pausar. */
export function Habits({ onChange }: { onChange?: () => void }) {
  const t = useTheme(); const db = getDb();
  const [rows, setRows] = useState<H.HabitProgress[]>([]);
  const [undo, setUndo] = useState<{ id: string; habit: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reload = useCallback(() => setRows(H.progress(db)), [db]);
  useEffect(() => { reload(); }, [reload]);
  // El cronómetro en marcha refresca cada segundo (el tiempo real sale de la hora de inicio, no del conteo).
  const anyRunning = rows.some((r) => r.running);
  useEffect(() => { if (!anyRunning) return; const h = setInterval(reload, 1000); return () => clearInterval(h); }, [anyRunning, reload]);

  const done = (fn: () => void) => { fn(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); reload(); onChange?.(); };
  const add = (h: H.HabitProgress, n: number) => done(() => {
    const id = H.log(db, h.id, n);
    setUndo({ id, habit: h.id }); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setUndo(null), 5000);
  });

  return (
    <View style={{ marginTop: space.s }}>
      <Text style={[ty.small, { color: t.muted, marginBottom: space.s, marginTop: space.s }]}>NO NEGOCIABLES</Text>
      <Panel style={{ paddingHorizontal: space.l, paddingVertical: space.s }}>
        {rows.map((h, idx) => {
          const pct = (h.done / h.target) * 100;
          const val = h.unit === 'reps' ? `${h.done}` : fmtMin(h.done);
          const tgt = h.unit === 'reps' ? `${h.target}` : `${fmtMin(h.target)} min`;
          return (
            <View key={h.id} style={{ paddingVertical: space.m, borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: t.line }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={{ fontFamily: font.bodyMed, fontSize: 16, color: h.met ? t.faint : t.text }}>{h.title}</Text>
                <Text accessibilityLabel={`${h.title}: ${val} de ${tgt}`} style={{ fontFamily: font.display, fontSize: 24, color: h.met ? t.accent : t.text }}>{val}<Text style={{ fontSize: 15, color: t.faint }}> / {tgt}</Text></Text>
              </View>
              <Bar pct={pct} warn={false} />
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {h.unit === 'seconds' && (
                  <Press onPress={() => done(() => (h.running ? H.pause(db, h.id) : H.start(db, h.id)))} accessibilityRole="button"
                    accessibilityLabel={h.running ? 'Pausar lectura' : 'Activar lectura'} style={{ marginRight: space.s, borderRadius: 99, overflow: 'hidden', borderWidth: 1, borderColor: h.running ? t.lineStrong : 'transparent' }}>
                    {h.running
                      ? <View style={{ paddingHorizontal: space.m, paddingVertical: 7, backgroundColor: t.raised }}><Text style={{ color: t.text, fontFamily: font.bodyBold }}>⏸ Pausar</Text></View>
                      : <LinearGradient colors={t.chrome} style={{ paddingHorizontal: space.m, paddingVertical: 7 }}><Text style={{ color: t.accentInk, fontFamily: font.bodyBold }}>▶ Activar</Text></LinearGradient>}
                  </Press>)}
                {h.steps.map((n) => (
                  <Press key={n} onPress={() => add(h, n)} accessibilityLabel={`Sumar ${h.unit === 'reps' ? n + ' repeticiones' : n / 60 + ' minutos'}`}
                    style={{ borderRadius: 99, borderWidth: 1, borderColor: t.lineStrong, paddingHorizontal: space.m, paddingVertical: 6, marginRight: space.s }}>
                    <Text style={{ color: t.text, fontFamily: font.bodyMed }}>+{h.unit === 'reps' ? n : n / 60}</Text>
                  </Press>))}
                {undo && undo.habit === h.id && h.rounds > 0 && (
                  <Pressable onPress={() => { H.undoLog(db, undo.id); setUndo(null); reload(); onChange?.(); }}><Text style={{ color: t.accent, marginLeft: space.xs, fontFamily: font.bodyBold }}>Deshacer</Text></Pressable>)}
              </View>
            </View>);
        })}
      </Panel>
    </View>
  );
}
