import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import DraggableFlatList, { ScaleDecorator, type RenderItemParams } from 'react-native-draggable-flatlist';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../../db/expoDb';
import * as S3 from '../../domain/sistema3';
import * as C from '../../domain/checklist';
import * as H from '../../domain/habits';
import * as Money from '../../domain/money';
import { scheduleItemReminder, cancelItemReminder } from '../../domain/reminders';
import { refreshWidgets } from '../../widget/refresh';
import { font, radius, space, type as ty } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';
import { Habits } from '../../ui/Habits';
import { Backdrop, Bar, Chip } from '../../ui/ui';
import { Icon, Panel, Press, Ring, Rise, Texture } from '../../ui/kit';

interface ListRow { id: string; name: string }
const dateLabel = () => new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

/** El tachado fluye de izquierda a derecha al completar. */
function Strike({ done }: { done: boolean }) {
  const t = useTheme(); const w = useSharedValue(done ? 1 : 0);
  useEffect(() => { w.value = withTiming(done ? 1 : 0, { duration: 220, easing: Easing.out(Easing.cubic) }); }, [done, w]);
  const s = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 11, height: 1.5, backgroundColor: t.faint }, s]} />;
}

export default function Hoy() {
  const t = useTheme(); const db = getDb();
  const params = useLocalSearchParams<{ list?: string; focus?: string }>();
  const [lists, setLists] = useState<ListRow[]>([]);
  const [listId, setListId] = useState<string>(params.list ?? 'hoy');
  const [sec, setSec] = useState<C.Sections>({ mine: [], notMine: [], done: [] });
  const [hab, setHab] = useState<H.HabitProgress[]>([]);
  const [text, setText] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [undo, setUndo] = useState<{ label: string; run: () => void } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  const reload = useCallback(() => {
    setLists(db.all<ListRow>('SELECT id,name FROM lists WHERE archived=0 ORDER BY sort'));
    setSec(C.sections(db, listId)); setHab(H.progress(db));
  }, [db, listId]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  useEffect(() => { if (params.list) setListId(params.list); }, [params.list]);
  useEffect(() => { const h = setTimeout(() => input.current?.focus(), 80); return () => clearTimeout(h); }, [params.focus]);
  const changed = () => { reload(); refreshWidgets(); };

  const add = () => {
    const raw = text; if (!raw.trim()) return;
    if (raw.includes('\n')) C.addMany(db, listId, raw); else C.addItem(db, listId, raw.trim());
    setText(''); Haptics.selectionAsync(); changed(); input.current?.focus();
  };
  const showUndo = (label: string, run: () => void) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ label, run }); undoTimer.current = setTimeout(() => setUndo(null), 5000);
  };
  const toggle = (it: C.Item) => {
    if (it.done_at) { C.uncomplete(db, it.id); changed(); return; }
    const route = it.action === 'meditate' ? '/meditate' : it.action === 'morning_intention' ? '/reflect?kind=morning' : it.action === 'evening_review' ? '/reflect?kind=evening' : null;
    if (route) { router.push(route as never); return; } // se marca sola al terminar la práctica
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const c = C.complete(db, it.id); cancelItemReminder(it.id);
    if (it.action === 'expense') { changed(); router.push(`/expense?item=${it.id}&title=${encodeURIComponent(it.title)}` as never); return; }
    showUndo('Hecho', () => { c.undo(); changed(); }); changed();
  };
  const menu = (it: C.Item) => {
    Alert.alert(it.title, undefined, [
      { text: it.starred ? 'Quitar estrella' : 'Marcar con estrella', onPress: () => { C.toggleStar(db, it.id); changed(); } },
      { text: it.control === 'mine' ? 'No depende de mí' : 'Sí depende de mí', onPress: () => { C.setControl(db, it.id, it.control === 'mine' ? 'not_mine' : 'mine'); changed(); } },
      { text: 'Mover a…', onPress: () => Alert.alert('Mover a', undefined, [
        ...lists.filter((l) => l.id !== listId).map((l) => ({ text: l.name, onPress: () => { C.moveToList(db, it.id, l.id); changed(); } })),
        { text: 'Cancelar', style: 'cancel' as const }]) },
      { text: it.action === 'expense' ? 'Quitar vínculo a gasto' : 'Al marcar, registrar gasto', onPress: () => { db.run('UPDATE items SET action=? WHERE id=?', [it.action === 'expense' ? null : 'expense', it.id]); changed(); } },
      { text: 'Repetir cada día', onPress: () => { C.setRecurrence(db, it.id, { freq: 'daily', interval_n: 1, days_mask: 0 }); changed(); } },
      { text: 'Recordarme mañana 9:00', onPress: () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0);
        db.run('UPDATE items SET due_at=? WHERE id=?', [d.getTime(), it.id]); scheduleItemReminder(db, it.id); changed(); } },
      { text: 'Eliminar', style: 'destructive', onPress: () => { C.removeItem(db, it.id); cancelItemReminder(it.id); changed(); } },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const Row = ({ it, drag, active }: { it: C.Item; drag?: () => void; active?: boolean }) => {
    const done = !!it.done_at; const sw = useRef<SwipeableMethods>(null);
    return (
      <ReanimatedSwipeable ref={sw} friction={2} leftThreshold={64} overshootLeft={false} enabled={!active}
        renderLeftActions={() => (<View style={{ width: 90, justifyContent: 'center', paddingLeft: space.l }}><Icon name="check" color={t.accent} size={28} /></View>)}
        onSwipeableOpen={(dir) => { if (dir === 'left' || (dir as string) === 'right') { toggle(it); sw.current?.close(); } }}>
        <Press onPress={() => toggle(it)} onLongPress={drag ?? (() => menu(it))} delayLongPress={240} scale={0.985}
          accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={it.title}
          style={{ marginBottom: space.s }}>
          <Panel style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: space.l, backgroundColor: active ? t.raised : t.surface }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: done ? t.faint : t.accent, backgroundColor: done ? t.faint : 'transparent', marginRight: space.m, alignItems: 'center', justifyContent: 'center' }}>
              {done && <Icon name="check" size={16} color={t.bg} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[ty.bodyMed, { color: done ? t.faint : t.text }]} numberOfLines={2}>{it.starred ? '★ ' : ''}{it.title}</Text>
              <Strike done={done} />
            </View>
            <Pressable onPress={() => menu(it)} hitSlop={14} accessibilityLabel="Opciones"><Text style={{ color: t.muted, fontSize: 22, paddingLeft: space.s }}>⋯</Text></Pressable>
          </Panel>
        </Press>
      </ReanimatedSwipeable>
    );
  };

  const asksDue = Money.dueAsks(db).length; const chargesDue = Money.upcomingCharges(db).length;
  const habitsMet = hab.filter((h) => h.met).length;
  const total = sec.mine.length + sec.done.length + (listId === 'hoy' ? hab.length : 0);
  const completed = sec.done.length + (listId === 'hoy' ? habitsMet : 0);
  const pct = total ? completed / total : 0;
  const dayDone = listId === 'hoy' && sec.mine.length === 0 && sec.done.length > 0 && hab.every((h) => h.met);

  const header = (
    <View>
      <Rise><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={[ty.small, { color: t.muted }]}>{dateLabel()}</Text>
          <Text style={[ty.hero, { color: t.text, marginTop: 2 }]} accessibilityRole="header">{lists.find((l) => l.id === listId)?.name ?? 'Hoy'}</Text>
        </View>
        <Ring pct={pct} size={78}><Text style={{ fontFamily: font.display, fontSize: 24, color: t.text }}>{completed}<Text style={{ color: t.faint }}>/{total}</Text></Text></Ring>
      </View></Rise>
      <Rise i={1}><View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: space.l }}>
        {lists.map((l) => <Chip key={l.id} label={l.name} on={l.id === listId} onPress={() => setListId(l.id)} />)}
      </View></Rise>
      <Rise i={2}><Panel style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.l, marginTop: space.s, marginBottom: space.s }}>
        <Icon name="plus" size={20} color={t.muted} />
        <TextInput ref={input} value={text} onChangeText={setText} onSubmitEditing={add} blurOnSubmit={false} placeholder="¿Qué sigue?" placeholderTextColor={t.faint}
          returnKeyType="done" autoFocus accessibilityLabel="Agregar tarea"
          style={[ty.body, { flex: 1, color: t.text, paddingVertical: 15, paddingHorizontal: space.m }, { outlineWidth: 0, outlineStyle: 'none' } as object]} />
        {text.trim().length > 0 && <Animated.View entering={FadeIn.duration(120)}><Press onPress={add} accessibilityLabel="Agregar"><Text style={{ fontFamily: font.display, fontSize: 18, letterSpacing: 1, color: t.accent }}>AGREGAR</Text></Press></Animated.View>}
      </Panel></Rise>
      {listId === 'hoy' && <Rise i={3}><Habits onChange={changed} /></Rise>}
      {listId === 'hoy' && (() => { const ck = S3.checklist(db); return (
        <Rise i={4}><Press onPress={() => router.navigate('/sistema3' as never)} accessibilityLabel="Abrir Sistema 3" style={{ marginTop: space.s }}>
          <Panel style={{ padding: space.l }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={{ fontFamily: font.bodyMed, fontSize: 16, color: t.text }}>Sistema 3 · plan de hoy</Text>
              <Text style={{ fontFamily: font.display, fontSize: 24, color: ck.complete ? t.accent : t.text }}>{ck.done}<Text style={{ fontSize: 15, color: t.faint }}> / {ck.total}  ›</Text></Text>
            </View>
            <Bar pct={ck.pct} />
          </Panel></Press></Rise>); })()}
      {(asksDue > 0 || chargesDue > 0) && listId === 'hoy' && (
        <Rise i={4}><Press onPress={() => router.push(asksDue ? '/money' : '/subs')} style={{ marginTop: space.s }}>
          <Panel style={{ padding: space.m }}><Text style={{ fontFamily: font.bodyMed, color: t.accent }}>{asksDue ? `${asksDue} deseo${asksDue > 1 ? 's' : ''} esperando tu respuesta` : `${chargesDue} cobro${chargesDue > 1 ? 's' : ''} próximo${chargesDue > 1 ? 's' : ''}`}  ›</Text></Panel>
        </Press></Rise>)}
      {dayDone && (
        <Animated.View entering={FadeIn.duration(260)} style={{ marginTop: space.l }}>
          <Panel textured style={{ padding: space.xl, alignItems: 'center' }}>
            <Text style={[ty.display, { color: t.text }]}>Día completo</Text>
            <Text style={[ty.body, { color: t.muted, marginTop: space.s }]}>Lo que dependía de ti, hecho.</Text>
          </Panel>
        </Animated.View>)}
      <Text style={[ty.small, { color: t.muted, marginTop: space.xl, marginBottom: space.s }]}>{sec.mine.length ? `POR HACER · ${sec.mine.length}` : ''}</Text>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <Backdrop />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 300 }}><Texture /></View>
      <DraggableFlatList
        containerStyle={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.l, paddingTop: space.m }}
        data={sec.mine} keyExtractor={(i) => i.id} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        onDragEnd={({ data, from, to }) => {
          const moved = data[to]; if (!moved || from === to) return;
          C.reorder(db, moved.id, data[to - 1]?.id ?? null, data[to + 1]?.id ?? null); Haptics.selectionAsync(); changed();
        }}
        ListHeaderComponent={header}
        renderItem={({ item, drag, isActive }: RenderItemParams<C.Item>) => (
          <ScaleDecorator><Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} layout={LinearTransition.duration(180)}><Row it={item} drag={drag} active={isActive} /></Animated.View></ScaleDecorator>)}
        ListEmptyComponent={dayDone ? <View /> : (
          <Text style={[ty.body, { color: t.muted, paddingVertical: space.xl, textAlign: 'center' }]}>Sin pendientes. Escribe arriba y pulsa Enter; si pegas varias líneas, cada una es una tarea.</Text>)}
        ListFooterComponent={
          <View style={{ paddingBottom: 170 }}>
            {sec.notMine.length > 0 && (
              <View style={{ marginTop: space.xl }}>
                <Text style={[ty.small, { color: t.muted }]}>NO DEPENDE DE MÍ</Text>
                <Text style={[ty.body, { color: t.faint, fontSize: 14, marginBottom: space.s }]}>Suelta el resultado. Enfoca tu acción en lo que sí controlas.</Text>
                {sec.notMine.map((it) => <Row key={it.id} it={it} />)}
              </View>)}
            {sec.done.length > 0 && (
              <View style={{ marginTop: space.xl }}>
                <Press onPress={() => { Keyboard.dismiss(); setShowDone(!showDone); }} haptic={false}><Text style={[ty.small, { color: t.muted }]}>{showDone ? '▾' : '▸'}  HECHAS · {sec.done.length}</Text></Press>
                {showDone && sec.done.map((it) => <Row key={it.id} it={it} />)}
              </View>)}
            {listId === 'practica' && sec.mine.length + sec.done.length === 0 && (
              <Press onPress={() => { C.activateStoicRoutine(db); changed(); }} style={{ marginTop: space.l }}>
                <Panel textured style={{ padding: space.xl }}>
                  <Text style={[ty.title, { color: t.text }]}>Rutina estoica</Text>
                  <Text style={[ty.body, { color: t.muted, marginTop: space.xs }]}>Meditación, intención, revisión e incomodidad voluntaria. Toca para activarla.</Text>
                </Panel>
              </Press>)}
          </View>}
      />
      {undo && (
        <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(140)} style={{ position: 'absolute', bottom: 118, alignSelf: 'center' }}>
          <Press onPress={() => { undo.run(); setUndo(null); }}>
            <Panel style={{ flexDirection: 'row', paddingHorizontal: space.xl, paddingVertical: space.m, borderColor: t.lineStrong, backgroundColor: t.raised }}>
              <Text style={{ color: t.text, fontFamily: font.bodyMed }}>{undo.label}  ·  </Text><Text style={{ color: t.accent, fontFamily: font.bodyBold }}>Deshacer</Text>
            </Panel>
          </Press>
        </Animated.View>)}
    </SafeAreaView>
  );
}
