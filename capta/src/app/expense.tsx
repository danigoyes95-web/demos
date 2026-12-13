import React from 'react';
import { Text, View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../theme/useTheme';
import { ty } from '../ui/ty';

export default function Pronto() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <Text style={[ty.title, { color: t.text, textAlign: 'center' }]}>El gasto rápido llega en el hito 3 (finanzas).</Text>
      <Pressable onPress={() => router.replace('/')} style={{ marginTop: 24 }}><Text style={{ color: t.accent }}>Volver</Text></Pressable>
    </View>
  );
}
