import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '../theme/useTheme';
import { getDb } from '../db/expoDb';
import { cleanupCompleted } from '../domain/checklist';
import { refreshWidgets } from '../widget/refresh';

export default function Layout() {
  const t = useTheme();
  useEffect(() => {
    const db = getDb();
    const ttl = Number(db.get<{ value: string }>("SELECT value FROM settings WHERE key='completed_ttl_days'")?.value ?? 7);
    if (cleanupCompleted(db, ttl)) refreshWidgets();
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.bg === '#14120F' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'fade', animationDuration: 180 }} />
    </GestureHandlerRootView>
  );
}
