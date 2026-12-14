import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable, ScrollView, Text, TextInput, View, Keyboard } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import DraggableFlatList, { ScaleDecorator, type RenderItemParams } from 'react-native-draggable-flatlist';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../db/expoDb';
import * as C from '../domain/checklist';
import { scheduleItemReminder, cancelItemReminder } from '../domain/reminders';
import { refreshWidgets } from '../widget/refresh';
import { Habits } from '../ui/Habits';
import { allMet } from '../domain/habits';
import * as Money from '../domain/money';
import { radius, space, type as ty } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

interface ListRow { id: string; name: string }

export default function Hoy() {
  const t = useTheme();
  const db = getDb();
  const params = useLocalSearchParams<{ list?: string }>();
  const [lists, setLists] = useState<ListRow[]>([]);
  const [listId, setListId] = useState<string>(params.list ?? 'hoy');
  const [sec, setSec] = useState<C.Sections>({ mine: [], notMine: [], done: [] });
  const [text, setText] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [undo, setUndo] = useState<{ label: string; run: () => void } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  const reload = useCallback(() => {
    setLists(db.all<ListRow>('SELECT id,name FROM lists WHERE archived=0 ORDER BY sort'));
    setSec(C.sections(db, listId));
  }, [db, listId]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  useEffect(() => { if (params.list) setListId(params.list); }, [params.list]);
  // Campo listo al abrir (y al volver desde el "+" del widget).
  useEffect(() => { const h = setTimeout(() => input.current?.focus(), 50); return () => clearTimeout(h); }, []);

  const changed = () => { reload(); refreshWidgets(); };

  const add = () => {
    const raw = text;
    if (!raw.trim()) return;
    if (raw.includes('\n')) C.addMany(db, listId, raw); else C.addItem(db, listId, raw.trim());
    setText(''); Haptics.selectionAsync(); changed();
    input.current?.focus(); // Enter agrega y deja listo el siguiente
  };

  const showUndo = (label: string, run: () => void) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ label, run });
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  };

  const toggle = (it: C.Item) => {
    if (it.done_at) { C.uncomplete(db, it.id); changed(); return; }
    const route = it.action === 'meditate' ? '/meditate' : it.action === 'morning_intention' ? '/reflect?kind=morning' : it.action === 'evening_review' ? '/reflect?kind=evening' : null;
    if (route) { router.push(route as never); return; } // se marca sola al terminar la práctica
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const c = C.complete(db, it.id);
    cancelItemReminder(it.id);
    if (it.action === 'expense') { changed(); router.push(`/expense?item=${it.id}&title=${encodeURIComponent(it.title)}` as never); return; }
    showUndo('Hecho', () => { c.undo(); changed(); });
    changed();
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
    const done = !!it.done_at;
    const w = useRef(new Animated.Value(done ? 1 : 0)).current;
    useEffect(() => { Animated.timing(w, { toValue: done ? 1 : 0, duration: 220, useNativeDriver: false }).start(); }, [done, w]);
    return (
      <Pressable onPress={() => toggle(it)} onLongPress={drag ?? (() => menu(it))} delayLongPress={220}
        accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={it.title}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.m, paddingHorizontal: space.l, backgroundColor: active ? t.raised : 'transparent', borderRadius: radius.m }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: done ? t.done : t.accent, backgroundColor: done ? t.done : 'transparent', marginRight: space.m }} />
        <View style={{ flex: 1 }}>
          <Text style={[ty.body, { color: done ? t.done : t.text }]} numberOfLines={2}>{it.starred ? '★ ' : ''}{it.title}</Text>
          {/* el tachado fluye de izquierda a derecha */}
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 12, height: 1.5, backgroundColor: t.done, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
        </View>
        <Pressable onPress={() => menu(it)} hitSlop={12} accessibilityLabel="Opciones"><Text style={{ color: t.muted, fontSize: 20 }}>⋯</Text></Pressable>
      </Pressable>
    );
  };

  const asksDue = Money.dueAsks(db).length; const chargesDue = Money.upcomingCharges(db).length;
  const dayDone = sec.mine.length === 0 && sec.done.length > 0 && listId === 'hoy' && allMet(db);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingHorizontal: space.l, paddingTop: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text style={[ty.display, { color: t.text }]}>{lists.find((l) => l.id === listId)?.name ?? 'Hoy'}</Text>
          <View style={{ flexDirection: 'row' }}>
            <Pressable onPress={() => router.push('/money')} hitSlop={12} accessibilityLabel="Dinero"><Text style={{ color: t.accent, fontSize: 16, marginRight: space.l }}>Dinero</Text></Pressable>
            <Pressable onPress={() => router.push('/practice')} hitSlop={12} accessibilityLabel="Práctica estoica"><Text style={{ color: t.accent, fontSize: 16 }}>Práctica ›</Text></Pressable>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.m, flexGrow: 0 }} keyboardShouldPersistTaps="handled">
          {lists.map((l) => (
            <Pressable key={l.id} onPress={() => setListId(l.id)} style={{ paddingHorizontal: space.l, paddingVertical: space.s, borderRadius: 99, marginRight: space.s, backgroundColor: l.id === listId ? t.accent : t.surface }}>
              <Text style={{ color: l.id === listId ? t.accentInk : t.muted, fontSize: 14 }}>{l.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <TextInput ref={input} value={text} onChangeText={setText} onSubmitEditing={add} blurOnSubmit={false} multiline={false}
          placeholder="¿Qué sigue?" placeholderTextColor={t.muted} returnKeyType="done" autoFocus
          accessibilityLabel="Agregar tarea"
          style={[ty.body, { color: t.text, backgroundColor: t.surface, borderRadius: radius.m, paddingHorizontal: space.l, paddingVertical: space.m, marginTop: space.l }, { outlineWidth: 0 } as object]} />
      </View>

      {listId === 'hoy' && <View style={{ paddingHorizontal: space.l }}><Habits onChange={changed} /></View>}

      {listId === 'hoy' && (asksDue > 0 || chargesDue > 0) && (
        <Pressable onPress={() => router.push(asksDue ? '/money' : '/subs')} style={{ marginHorizontal: space.l, marginTop: space.s, padding: space.m, borderRadius: radius.m, backgroundColor: t.surface }}>
          <Text style={{ color: t.accent }}>{asksDue ? `${asksDue} deseo${asksDue > 1 ? 's' : ''} esperando tu respuesta` : `${chargesDue} cobro${chargesDue > 1 ? 's' : ''} próximo${chargesDue > 1 ? 's' : ''}`} ›</Text>
        </Pressable>)}

      {dayDone ? (
        <View style={{ padding: space.xl, alignItems: 'center' }}>
          <Text style={[ty.title, { color: t.accent }]}>Día completo.</Text>
          <Text style={[ty.body, { color: t.muted, marginTop: space.s }]}>Lo que dependía de ti, hecho.</Text>
        </View>
      ) : null}

      <DraggableFlatList
        data={sec.mine} keyExtractor={(i) => i.id} keyboardShouldPersistTaps="handled"
        onDragEnd={({ data, from, to }) => {
          const moved = data[to]; if (!moved || from === to) return;
          C.reorder(db, moved.id, data[to - 1]?.id ?? null, data[to + 1]?.id ?? null);
          Haptics.selectionAsync(); changed();
        }}
        renderItem={({ item, drag, isActive }: RenderItemParams<C.Item>) => <ScaleDecorator><Row it={item} drag={drag} active={isActive} /></ScaleDecorator>}
        ListEmptyComponent={dayDone ? <View /> : (
          <View style={{ padding: space.xl }}>
            <Text style={[ty.title, { color: t.muted }]}>Nada por ahora.</Text>
            <Text style={[ty.body, { color: t.muted, marginTop: space.s }]}>Escribe arriba y pulsa Enter. Pega varias líneas y cada una será una tarea.</Text>
          </View>)}
        ListFooterComponent={
          <View style={{ paddingBottom: 120 }}>
            {sec.notMine.length > 0 && (
              <View style={{ marginTop: space.xl }}>
                <Text style={[ty.small, { color: t.muted, paddingHorizontal: space.l }]}>NO DEPENDE DE MÍ</Text>
                <Text style={[ty.small, { color: t.muted, paddingHorizontal: space.l, marginTop: 2 }]}>Suelta el resultado. Enfoca tu acción en lo que sí controlas.</Text>
                {sec.notMine.map((it) => <Row key={it.id} it={it} />)}
              </View>)}
            {sec.done.length > 0 && (
              <View style={{ marginTop: space.xl }}>
                <Pressable onPress={() => { Keyboard.dismiss(); setShowDone(!showDone); }}>
                  <Text style={[ty.small, { color: t.muted, paddingHorizontal: space.l }]}>{showDone ? '▾' : '▸'} HECHAS ({sec.done.length})</Text>
                </Pressable>
                {showDone && sec.done.map((it) => <Row key={it.id} it={it} />)}
              </View>)}
            {listId === 'practica' && sec.mine.length + sec.done.length === 0 && (
              <Pressable onPress={() => { C.activateStoicRoutine(db); changed(); }} style={{ margin: space.l, padding: space.l, borderRadius: radius.m, backgroundColor: t.surface }}>
                <Text style={[ty.title, { color: t.text }]}>Rutina estoica</Text>
                <Text style={[ty.body, { color: t.muted, marginTop: space.xs }]}>Meditación, intención, revisión, incomodidad voluntaria y lectura. Toca para activarla.</Text>
              </Pressable>)}
          </View>}
      />

      <Pressable onPress={() => router.push('/expense')} accessibilityRole="button" accessibilityLabel="Gasto rápido"
        style={{ position: 'absolute', right: space.l, bottom: space.xl, width: 56, height: 56, borderRadius: 28, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.accentInk, fontSize: 26, fontWeight: '600' }}>$</Text>
      </Pressable>
      {undo && (
        <Pressable onPress={() => { undo.run(); setUndo(null); }} style={{ position: 'absolute', bottom: space.xl, alignSelf: 'center', backgroundColor: t.raised, paddingHorizontal: space.xl, paddingVertical: space.m, borderRadius: 99, flexDirection: 'row' }}>
          <Text style={{ color: t.text }}>{undo.label} · </Text><Text style={{ color: t.accent, fontWeight: '600' }}>Deshacer</Text>
        </Pressable>)}
    </SafeAreaView>
  );
}
