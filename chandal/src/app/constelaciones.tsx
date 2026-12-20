import React, { useMemo, useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { getDb } from '../db/expoDb';
import * as C from '../domain/cielo';
import { Card, Chip, Screen } from '../ui/ui';
import { Press, Rise } from '../ui/kit';
import { useTheme } from '../theme/useTheme';
import { font, space, type as ty } from '../theme/tokens';

/** Números pseudoaleatorios fijos por constelación: el cielo de fondo no cambia entre aperturas. */
function sky(seed: string, n = 46) {
  let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
  return Array.from({ length: n }, () => ({ x: rnd() * 100, y: rnd() * 100, r: 0.2 + rnd() * 0.45, o: 0.2 + rnd() * 0.5 }));
}

export default function Constelaciones() {
  const t = useTheme(); const db = getDb(); const { width } = useWindowDimensions();
  const size = Math.min(width - space.l * 2, 420);
  const [id, setId] = useState(() => C.nextToPlay(db)); const c = C.get(id)!;
  const [conn, setConn] = useState<Set<string>>(new Set()); const [sel, setSel] = useState<number | null>(null);
  const [guide, setGuide] = useState(true); const [msg, setMsg] = useState(''); const [done, setDone] = useState(C.doneIds(db));
  const complete = C.isComplete(c, conn); const bg = useMemo(() => sky(id), [id]);
  const pick = (next: string) => { setId(next); setConn(new Set()); setSel(null); setMsg(''); };

  const tap = (i: number) => {
    if (complete) return;
    if (sel === null || sel === i) { setSel(sel === i ? null : i); setMsg(''); Haptics.selectionAsync(); return; }
    const next = new Set(conn); const r = C.connect(c, next, sel, i);
    if (r === 'added') {
      setConn(next); setSel(i); setMsg(''); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (C.isComplete(c, next)) { C.markDone(db, c.id); setDone(C.doneIds(db)); setSel(null); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }
    } else { setSel(i); setMsg(r === 'repeat' ? '' : 'Esas dos no se unen. Prueba con otra estrella.'); }
  };
  const names = c.stars.filter((s) => s.name).map((s) => s.name).join(', ');

  return (
    <Screen title="Constelaciones" sub={`${done.size} de ${C.CONSTELLATIONS.length} completadas · sin tiempo, sin errores`}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {C.CONSTELLATIONS.map((x) => <Chip key={x.id} label={done.has(x.id) ? `✓ ${x.name}` : x.name} on={x.id === id} onPress={() => pick(x.id)} />)}
      </View>

      <View style={{ alignSelf: 'center', width: size, height: size, backgroundColor: '#05070A', borderRadius: 20, borderWidth: 1, borderColor: t.lineStrong, overflow: 'hidden', marginTop: space.s }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          {bg.map((s, k) => <Circle key={k} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" opacity={s.o} />)}
          {guide && !complete && c.edges.map(([a, b], k) => (
            <Line key={`g${k}`} x1={c.stars[a].x} y1={c.stars[a].y} x2={c.stars[b].x} y2={c.stars[b].y} stroke="#8B94A0" strokeOpacity={0.28} strokeWidth={0.45} strokeDasharray="1.2 1.8" />))}
          {c.edges.filter(([a, b]) => conn.has(a < b ? `${a}-${b}` : `${b}-${a}`)).map(([a, b], k) => (
            <React.Fragment key={`e${k}`}>
              <Line x1={c.stars[a].x} y1={c.stars[a].y} x2={c.stars[b].x} y2={c.stars[b].y} stroke="#D7DDE4" strokeOpacity={0.22} strokeWidth={2.2} strokeLinecap="round" />
              <Line x1={c.stars[a].x} y1={c.stars[a].y} x2={c.stars[b].x} y2={c.stars[b].y} stroke="#FAFBFC" strokeWidth={0.7} strokeLinecap="round" />
            </React.Fragment>))}
          {c.stars.map((s, i) => (
            <React.Fragment key={i}>
              <Circle cx={s.x} cy={s.y} r={complete ? 4.5 : 3.6} fill="#D7DDE4" opacity={sel === i ? 0.35 : 0.14} />
              <Circle cx={s.x} cy={s.y} r={1.7} fill="#FFFFFF" />
              {sel === i && <Circle cx={s.x} cy={s.y} r={4.8} stroke="#FFFFFF" strokeWidth={0.5} fill="none" />}
              <Circle cx={s.x} cy={s.y} r={9} fill="transparent" onPress={() => tap(i)} />
            </React.Fragment>))}
        </Svg>
      </View>

      <Text style={[ty.body, { color: t.muted, textAlign: 'center', marginTop: space.m, minHeight: 22 }]}>
        {complete ? `${c.name} completa.` : msg || (sel === null ? 'Toca una estrella y luego la siguiente para unirlas.' : 'Ahora toca la estrella que sigue.')}
      </Text>
      {!complete && <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.s }}>
        <Chip label={guide ? 'Guía: sí' : 'Guía: no'} on={guide} onPress={() => setGuide(!guide)} />
        <Chip label="Empezar de nuevo" onPress={() => { setConn(new Set()); setSel(null); setMsg(''); }} />
      </View>}

      {complete && (
        <Rise><Card material="martillado">
          <Text style={{ fontFamily: font.display, fontSize: 28, letterSpacing: 0.8, textTransform: 'uppercase', color: t.text }}>{c.name}</Text>
          <Text style={[ty.body, { color: t.text, marginTop: space.s }]}>{c.myth}</Text>
          {names ? <Text style={[ty.small, { color: t.muted, marginTop: space.m }]}>ESTRELLAS CON NOMBRE · {names.toUpperCase()}</Text> : null}
          <Text style={[ty.body, { color: t.accent, marginTop: space.m }]}>{c.think}</Text>
        </Card>
        {C.CONSTELLATIONS.some((x) => !done.has(x.id)) && (
          <Press onPress={() => pick(C.nextToPlay(db))} style={{ alignItems: 'center', paddingVertical: space.m }}><Text style={{ fontFamily: font.bodyBold, color: t.text }}>Siguiente constelación ›</Text></Press>)}
        </Rise>)}
      <Text style={[ty.small, { color: t.faint, marginTop: space.l, textTransform: 'none', letterSpacing: 0 }]}>Las figuras son esquemáticas y sus posiciones, aproximadas. Los relatos son mitos tradicionales resumidos.</Text>
    </Screen>
  );
}
