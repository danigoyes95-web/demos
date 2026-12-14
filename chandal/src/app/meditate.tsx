import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../db/expoDb';
import * as T from '../domain/timer';
import { recordSession } from '../domain/practice';
import { refreshWidgets } from '../widget/refresh';
import { ringBell, unlockAudio } from '../ui/bell';
import { keepAwake, release } from '../ui/awake';
import { Chip, Button } from '../ui/ui';
import { serif, space, type as ty } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

type Phase = 'choose' | 'running' | 'done';
const KEY = 'active_timer';

export default function Meditate() {
  const t = useTheme(); const db = getDb();
  const [phase, setPhase] = useState<Phase>('choose');
  const [min, setMin] = useState<number>(Number(db.get<{ value: string }>("SELECT value FROM settings WHERE key='meditation_min'")?.value ?? 10));
  const [mode, setMode] = useState<'silence' | 'breath'>('silence');
  const [timer, setTimer] = useState<T.TimerState | null>(null);
  const [left, setLeft] = useState(0);
  const [label, setLabel] = useState('');
  const finished = useRef(false);
  const dissolve = useRef(new Animated.Value(1)).current;
  const breath = useRef(new Animated.Value(0.45)).current;
  const vibrate = db.get<{ value: string }>("SELECT value FROM settings WHERE key='vibrate'")?.value !== '0';
  const bell = db.get<{ value: string }>("SELECT value FROM settings WHERE key='bell'")?.value !== '0';

  const finish = useCallback(async (tm: T.TimerState, completed: boolean) => {
    if (finished.current) return; finished.current = true;
    db.run('DELETE FROM settings WHERE key=?', [KEY]); release();
    recordSession(db, { startedAt: tm.startedAt, plannedSec: tm.plannedSec, actualSec: T.elapsedSec(tm), mode: tm.mode, completed });
    refreshWidgets();
    if (completed) {
      setPhase('done');
      if (bell) await ringBell(vibrate);
      dissolve.setValue(1); Animated.timing(dissolve, { toValue: 0, duration: 3500, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    } else router.replace('/practice');
  }, [db, bell, vibrate, dissolve]);

  const begin = useCallback((tm: T.TimerState) => {
    finished.current = false; setTimer(tm); setMode(tm.mode); setLeft(T.remainingSec(tm)); setPhase('running');
    db.run('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)', [KEY, JSON.stringify(tm)]); void keepAwake();
  }, [db]);

  // Retomar si salí de la app/pestaña con una sesión en marcha.
  useEffect(() => {
    const raw = db.get<{ value: string }>('SELECT value FROM settings WHERE key=?', [KEY])?.value;
    if (raw) { const tm = JSON.parse(raw) as T.TimerState; if (T.isFinished(tm)) { setTimer(tm); void finish(tm, true); } else begin(tm); }
    return release;
  }, [db, begin, finish]);

  // Reloj: siempre se recalcula desde la hora de fin; no depende de que los ticks sigan corriendo.
  useEffect(() => {
    if (phase !== 'running' || !timer) return;
    const tick = () => {
      const now = Date.now(); setLeft(T.remainingSec(timer, now));
      if (timer.mode === 'breath') { const b = T.breathPhase(now - timer.startedAt); setLabel(b.phase); breath.setValue(0.45 + 0.55 * b.scale); }
      if (T.isFinished(timer, now)) void finish(timer, true);
    };
    tick(); const h = setInterval(tick, 250);
    const vis = () => tick();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(h); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', vis); };
  }, [phase, timer, finish, breath]);

  if (phase === 'choose') return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg, padding: space.l, justifyContent: 'center' }}>
      <Text style={[ty.display, { color: t.text, textAlign: 'center' }]}>Meditar</Text>
      <Text style={[ty.body, { color: t.muted, textAlign: 'center', marginVertical: space.l }]}>Siéntate. Respira. No hay nada que lograr.</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' }}>
        {T.DURATIONS_MIN.map((m) => <Chip key={m} label={`${m} min`} on={m === min} onPress={() => { setMin(m); db.run("UPDATE settings SET value=? WHERE key='meditation_min'", [String(m)]); }} />)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
        <Chip label="Silencio" on={mode === 'silence'} onPress={() => setMode('silence')} />
        <Chip label="Respiración guiada" on={mode === 'breath'} onPress={() => setMode('breath')} />
      </View>
      <Button label={`Comenzar · ${min} min`} onPress={() => { unlockAudio(); begin(T.startTimer(min * 60, mode)); }} />
      <Button quiet label="Ahora no" onPress={() => router.replace('/')} />
    </SafeAreaView>
  );

  if (phase === 'done') return (
    <View style={{ flex: 1, backgroundColor: '#0B0A08', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ width: 220, height: 220, borderRadius: 110, borderWidth: 2, borderColor: t.accent, opacity: dissolve, transform: [{ scale: dissolve.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }] }} />
      <Text style={{ position: 'absolute', top: '58%', fontFamily: serif, fontSize: 26, color: '#ECE6DA' }}>Bien hecho.</Text>
      <Text style={{ position: 'absolute', top: '64%', fontSize: 15, color: '#8C8579' }}>Sesión registrada · {timer ? Math.round(timer.plannedSec / 60) : min} min</Text>
      <Pressable onPress={() => router.replace('/practice')} style={{ position: 'absolute', bottom: 70 }}><Text style={{ color: t.accent, fontSize: 17 }}>Continuar</Text></Pressable>
    </View>
  );

  // Pantalla mínima y oscura.
  return (
    <View style={{ flex: 1, backgroundColor: '#0B0A08', alignItems: 'center', justifyContent: 'center' }}>
      {mode === 'breath' ? (
        <>
          <Animated.View style={{ width: 240, height: 240, borderRadius: 120, borderWidth: 2, borderColor: '#C9924F', opacity: 0.85, transform: [{ scale: breath }] }} />
          <Text style={{ position: 'absolute', top: '56%', color: '#8C8579', fontSize: 18, letterSpacing: 2 }}>{label}</Text>
        </>
      ) : null}
      <Text accessibilityLabel={`Quedan ${T.fmt(left)}`} style={{ position: 'absolute', top: mode === 'breath' ? '18%' : '44%', fontFamily: serif, fontSize: 56, color: '#3E382F' }}>{T.fmt(left)}</Text>
      <Pressable onPress={() => timer && finish(timer, false)} hitSlop={20} style={{ position: 'absolute', bottom: 60 }}><Text style={{ color: '#4A443A', fontSize: 15 }}>Terminar antes</Text></Pressable>
    </View>
  );
}
