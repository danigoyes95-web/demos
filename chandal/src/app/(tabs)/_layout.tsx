import React, { useState } from 'react';
import { Text, View, Pressable } from 'react-native';
import { Tabs, router } from 'expo-router';
import Animated, { FadeIn, FadeOut, SlideInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/useTheme';
import { font, radius, space } from '../../theme/tokens';
import { Icon, Press, Sheen, Texture } from '../../ui/kit';

type Name = 'today' | 'money' | 'practice' | 'book';
const TABS: { route: string; label: string; icon: Name }[] = [
  { route: 'index', label: 'Hoy', icon: 'today' }, { route: 'money', label: 'Dinero', icon: 'money' }, { route: 'practice', label: 'Práctica', icon: 'practice' }, { route: 'diary', label: 'Diario', icon: 'book' },
];
const ACTIONS: { label: string; hint: string; icon: 'task' | 'dollar' | 'camera' | 'timer'; to: string }[] = [
  { label: 'Nueva tarea', hint: 'Escribe y Enter', icon: 'task', to: '/?focus=1' },
  { label: 'Nuevo gasto', hint: 'Monto → categoría', icon: 'dollar', to: '/expense' },
  { label: 'Capturar', hint: 'Foto o texto', icon: 'camera', to: '/capture' },
  { label: 'Meditar', hint: '10 minutos', icon: 'timer', to: '/meditate' },
  { label: 'Sistema 3', hint: 'Ingresos y actividad', icon: 'dollar', to: '/sistema3' },
];

function Bar({ state }: { state: { index: number; routes: { key: string; name: string }[] } }) {
  const t = useTheme(); const ins = useSafeAreaInsets(); const [open, setOpen] = useState(false);
  const rot = useSharedValue(0);
  const fab = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value * 45}deg` }] }));
  const toggle = (v: boolean) => { setOpen(v); rot.value = withSpring(v ? 1 : 0, { damping: 14 }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); };
  const tab = (i: number) => {
    const r = TABS[i]; const on = state.routes[state.index]?.name === r.route; const c = on ? t.text : t.faint;
    return (
      <Press key={r.route} onPress={() => router.navigate((r.route === 'index' ? '/' : '/' + r.route) as never)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={r.label}
        style={{ flex: 1, alignItems: 'center', paddingVertical: space.s }}>
        <Icon name={r.icon} color={c} size={24} />
        <Text style={{ fontFamily: font.bodyMed, fontSize: 10.5, letterSpacing: 1, textTransform: 'uppercase', color: c, marginTop: 4 }}>{r.label}</Text>
        <View style={{ height: 2, width: on ? 18 : 0, backgroundColor: t.accent, borderRadius: 1, marginTop: 4 }} />
      </Press>);
  };
  return (
    <>
      {open && (
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
          <Pressable onPress={() => toggle(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.72)' }} accessibilityLabel="Cerrar acciones" />
          <View style={{ position: 'absolute', left: space.l, right: space.l, bottom: 100 + ins.bottom }}>
            {ACTIONS.map((a, i) => (
              <Animated.View key={a.label} entering={SlideInDown.delay((ACTIONS.length - 1 - i) * 40).duration(200)}>
                <Press onPress={() => { toggle(false); router.push(a.to as never); }} accessibilityLabel={a.label}
                  style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surface, borderWidth: 1, borderColor: t.lineStrong, borderRadius: radius.m, padding: space.l, marginBottom: space.s }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: t.raised, alignItems: 'center', justifyContent: 'center', marginRight: space.l }}><Icon name={a.icon} color={t.accent} /></View>
                  <View><Text style={{ fontFamily: font.display, fontSize: 22, letterSpacing: 0.8, textTransform: 'uppercase', color: t.text }}>{a.label}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 13, color: t.muted }}>{a.hint}</Text></View>
                </Press>
              </Animated.View>))}
          </View>
        </Animated.View>)}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line, paddingBottom: ins.bottom, flexDirection: 'row', alignItems: 'center' }}>
        {tab(0)}{tab(1)}
        <View style={{ width: 86 }} />
        {tab(2)}{tab(3)}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 1 }}><Texture strength={0} glow={false} /></View>
      </View>
      <Press onPress={() => toggle(!open)} haptic={false} accessibilityRole="button" accessibilityLabel={open ? 'Cerrar acciones' : 'Acciones rápidas'}
        style={{ position: 'absolute', alignSelf: 'center', left: '50%', marginLeft: -34, bottom: 14 + ins.bottom, width: 68, height: 68, borderRadius: 34, overflow: 'hidden', borderWidth: 3, borderColor: t.bg }}>
        <LinearGradient colors={t.chrome} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Sheen opacity={0.45} />
          <Animated.View style={fab}><Icon name="plus" size={30} color={t.accentInk} /></Animated.View>
        </LinearGradient>
      </Press>
    </>
  );
}

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs tabBar={(p) => <Bar state={p.state as never} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg }, animation: 'fade' }}>
      {TABS.map((x) => <Tabs.Screen key={x.route} name={x.route} />)}
    </Tabs>
  );
}
