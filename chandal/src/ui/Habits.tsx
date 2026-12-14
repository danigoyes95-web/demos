import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getDb } from '../db/expoDb';
import * as H from '../domain/habits';
import { useTheme } from '../theme/useTheme';
import { radius, space, type as ty } from '../theme/tokens';

const fmtMin = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** No negociables de hoy: progreso por rondas. Flexiones por repeticiones; lectura con activar/pausar. */
export function Habits({ onChange }: { onChange?: () => void }) {
  const t = useTheme(); const db = getDb();
  const [rows, setRows] = useState<H.HabitProgress[]>([]);
  const [undo, setUndo] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reload = useCallback(() => setRows(H.progress(db)), [db]);
  useEffect(() => { reload(); }, [reload]);
  // El cronómetro en marcha refresca cada segundo (el tiempo real sale de la hora de inicio, no del conteo).
  const anyRunning = rows.some((r) => r.running);
  useEffect(() => { if (!anyRunning) return; const h = setInterval(reload, 1000); return () => clearInterval(h); }, [anyRunning, reload]);

  const done = (fn: () => void) => { fn(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); reload(); onChange?.(); };
  const add = (h: H.HabitProgress, n: number) => done(() => {
    const id = H.log(db, h.id, n);
    setUndo(id); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setUndo(null), 5000);
  });

  return (
    <View style={{ marginTop: space.l }}>
      <Text style={[ty.small, { color: t.muted, marginBottom: space.s }]}>NO NEGOCIABLES</Text>
      {rows.map((h) => {
        const pct = Math.min(100, (h.done / h.target) * 100);
        const val = h.unit === 'reps' ? `${h.done} / ${h.target}` : `${fmtMin(h.done)} / ${fmtMin(h.target)} min`;
        return (
          <View key={h.id} style={{ backgroundColor: t.surface, borderRadius: radius.m, padding: space.l, marginBottom: space.s }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={[ty.body, { color: h.met ? t.muted : t.text }]}>{h.title}{h.met ? ' · hecho' : ''}</Text>
              <Text accessibilityLabel={`${h.title}: ${val}`} style={[ty.body, { color: h.met ? t.accent : t.muted }]}>{val}</Text>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: t.raised, marginVertical: space.s }}>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: t.accent, width: `${pct}%` }} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
              {h.unit === 'seconds' && (
                <Pressable onPress={() => done(() => (h.running ? H.pause(db, h.id) : H.start(db, h.id)))} accessibilityRole="button"
                  accessibilityLabel={h.running ? 'Pausar lectura' : 'Activar lectura'}
                  style={{ backgroundColor: h.running ? t.raised : t.accent, borderRadius: 99, paddingHorizontal: space.l, paddingVertical: space.s, marginRight: space.s }}>
                  <Text style={{ color: h.running ? t.accent : t.accentInk, fontWeight: '600' }}>{h.running ? '⏸ Pausar' : '▶ Activar'}</Text>
                </Pressable>)}
              {h.steps.map((n) => (
                <Pressable key={n} onPress={() => add(h, h.unit === 'reps' ? n : n)} accessibilityLabel={`Sumar ${h.unit === 'reps' ? n + ' repeticiones' : n / 60 + ' minutos'}`}
                  style={{ borderRadius: 99, borderWidth: 1, borderColor: t.line, paddingHorizontal: space.m, paddingVertical: space.s, marginRight: space.s }}>
                  <Text style={{ color: t.muted }}>+{h.unit === 'reps' ? n : `${n / 60} min`}</Text>
                </Pressable>))}
              {undo && h.rounds > 0 && (
                <Pressable onPress={() => { H.undoLog(db, undo); setUndo(null); reload(); onChange?.(); }}><Text style={{ color: t.accent, marginLeft: space.s }}>Deshacer</Text></Pressable>)}
            </View>
          </View>);
      })}
    </View>
  );
}
