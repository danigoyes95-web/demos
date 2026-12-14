import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { radius, space, type as ty } from '../theme/tokens';

export function Screen({ title, children, back = true }: { title: string; children: React.ReactNode; back?: boolean }) {
  const t = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.l, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
        {back && <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityLabel="Volver"><Text style={{ color: t.accent, fontSize: 16 }}>‹ Volver</Text></Pressable>}
        <Text style={[ty.display, { color: t.text, marginTop: space.m, marginBottom: space.l }]}>{title}</Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function Card({ children, onPress }: { children: React.ReactNode; onPress?: () => void }) {
  const t = useTheme();
  const s = { backgroundColor: t.surface, borderRadius: radius.m, padding: space.l, marginBottom: space.m } as const;
  return onPress ? <Pressable onPress={onPress} style={s}>{children}</Pressable> : <View style={s}>{children}</View>;
}
export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={{ paddingHorizontal: space.l, paddingVertical: space.s, borderRadius: 99, marginRight: space.s, marginBottom: space.s, backgroundColor: on ? t.accent : t.surface }}>
      <Text style={{ color: on ? t.accentInk : t.muted, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}
export function Button({ label, onPress, quiet }: { label: string; onPress: () => void; quiet?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ backgroundColor: quiet ? t.surface : t.accent, borderRadius: 99, paddingVertical: space.m + 2, alignItems: 'center', marginTop: space.m }}>
      <Text style={{ color: quiet ? t.text : t.accentInk, fontSize: 17, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
export const VIRTUES: { id: 'sabiduria' | 'justicia' | 'coraje' | 'templanza'; name: string }[] = [
  { id: 'sabiduria', name: 'Sabiduría' }, { id: 'justicia', name: 'Justicia' }, { id: 'coraje', name: 'Coraje' }, { id: 'templanza', name: 'Templanza' }];

import { TextInput } from 'react-native';
export function Field({ value, onChange, placeholder, keyboard, label }: { value: string; onChange: (v: string) => void; placeholder: string; keyboard?: 'numeric' | 'default'; label?: string }) {
  const t = useTheme();
  return <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.muted} keyboardType={keyboard === 'numeric' ? 'decimal-pad' : 'default'}
    accessibilityLabel={label ?? placeholder}
    style={[ty.body, { color: t.text, backgroundColor: t.surface, borderRadius: radius.m, paddingHorizontal: space.l, paddingVertical: space.m, marginBottom: space.s }, { outlineWidth: 0 } as object]} />;
}
export function Bar({ pct, warn }: { pct: number; warn?: boolean }) {
  const t = useTheme();
  return <View style={{ height: 6, borderRadius: 3, backgroundColor: t.raised, marginVertical: space.s }}><View style={{ height: 6, borderRadius: 3, backgroundColor: warn ? t.muted : t.accent, width: `${Math.min(100, Math.max(0, pct))}%` }} /></View>;
}
export function Label({ children }: { children: string }) { const t = useTheme(); return <Text style={[ty.small, { color: t.muted, marginTop: space.l, marginBottom: space.s }]}>{children}</Text>; }
