import React from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/useTheme';
import { font, radius, space, type as ty } from '../theme/tokens';
import { ChromeButton, Panel, Press, Rise, Sheen, Texture } from './kit';

/** Pantalla estándar: luz fría arriba, título condensado, espacio para la barra inferior. */
export function Backdrop() {
  const t = useTheme();
  if (!t.dark) return null;
  return (<>
    <Image source={require('../../assets/design/lago.jpg')} resizeMode="cover" accessibilityElementsHidden
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.75 }} />
    <LinearGradient pointerEvents="none" colors={['rgba(7,8,10,0.05)', 'rgba(7,8,10,0.5)', t.bg]} locations={[0, 0.55, 0.95]}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
  </>);
}
export function Screen({ title, children, back = true, sub }: { title: string; children: React.ReactNode; back?: boolean; sub?: string }) {
  const t = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <Backdrop />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 260 }}><Texture /></View>
      <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: 150 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {back && <Press onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityLabel="Volver" style={{ alignSelf: 'flex-start' }}>
          <Text style={{ fontFamily: font.bodyMed, color: t.muted, fontSize: 15 }}>‹  Volver</Text></Press>}
        <Rise><Text style={[ty.display, { color: t.text, marginTop: space.m }]}>{title}</Text>
          {sub ? <Text style={[ty.body, { color: t.muted, marginTop: 4 }]}>{sub}</Text> : null}</Rise>
        <View style={{ height: space.l }} />
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function Card({ children, onPress, material }: { children: React.ReactNode; onPress?: () => void; material?: 'grano' | 'martillado' }) {
  const inner = <Panel material={material} style={{ padding: space.l, marginBottom: space.m }}>{children}</Panel>;
  return onPress ? <Press onPress={onPress} scale={0.985}>{inner}</Press> : inner;
}
export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} scale={0.94}
      style={{ borderRadius: 99, marginRight: space.s, marginBottom: space.s, overflow: 'hidden', borderWidth: 1, borderColor: on ? 'transparent' : t.lineStrong }}>
      {on ? <LinearGradient colors={t.chrome} style={{ paddingHorizontal: space.l, paddingVertical: 9 }}><Sheen opacity={0.3} /><Text style={{ color: t.accentInk, fontSize: 14, fontFamily: font.bodyBold }}>{label}</Text></LinearGradient>
        : <View style={{ paddingHorizontal: space.l, paddingVertical: 9, backgroundColor: t.surface }}><Text style={{ color: t.muted, fontSize: 14, fontFamily: font.bodyMed }}>{label}</Text></View>}
    </Press>
  );
}
export function Button({ label, onPress, quiet }: { label: string; onPress: () => void; quiet?: boolean }) {
  return <ChromeButton label={label} onPress={onPress} quiet={quiet} style={{ marginTop: space.m }} />;
}
export const VIRTUES: { id: 'sabiduria' | 'justicia' | 'coraje' | 'templanza'; name: string }[] = [
  { id: 'sabiduria', name: 'Sabiduría' }, { id: 'justicia', name: 'Justicia' }, { id: 'coraje', name: 'Coraje' }, { id: 'templanza', name: 'Templanza' }];
export function Field({ value, onChange, placeholder, keyboard, label }: { value: string; onChange: (v: string) => void; placeholder: string; keyboard?: 'numeric' | 'default'; label?: string }) {
  const t = useTheme();
  return <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.faint} keyboardType={keyboard === 'numeric' ? 'decimal-pad' : 'default'}
    accessibilityLabel={label ?? placeholder}
    style={[ty.body, { color: t.text, backgroundColor: t.surface, borderRadius: radius.m, borderWidth: 1, borderColor: t.line, paddingHorizontal: space.l, paddingVertical: 13, marginBottom: space.s }, { outlineWidth: 0, outlineStyle: 'none' } as object]} />;
}
export function Bar({ pct, warn }: { pct: number; warn?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: t.raised, marginVertical: space.s, overflow: 'hidden' }}>
      <LinearGradient colors={warn ? [t.faint, t.faint] : [t.chrome[2], t.chrome[0]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 6, borderRadius: 3, width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </View>);
}
export function Label({ children }: { children: string }) { const t = useTheme(); return <Text style={[ty.small, { color: t.muted, marginTop: space.xl, marginBottom: space.s }]}>{children}</Text>; }
