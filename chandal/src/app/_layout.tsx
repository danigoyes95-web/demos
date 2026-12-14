import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '../theme/useTheme';
import { getDb, initDb } from '../db/expoDb';
import { cleanupCompleted } from '../domain/checklist';
import { importQuotes, type QuoteIn } from '../domain/practice';
import quotes from '../data/quotes.json';
import { refreshWidgets } from '../widget/refresh';

export default function Layout() {
  const t = useTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => { initDb().then(() => setReady(true)); }, []);
  useEffect(() => {
    if (!ready) return;
    const db = getDb();
    importQuotes(db, quotes as QuoteIn[]); // idempotente: no duplica ni pisa las guardadas
    const ttl = Number(db.get<{ value: string }>("SELECT value FROM settings WHERE key='completed_ttl_days'")?.value ?? 7);
    if (cleanupCompleted(db, ttl)) refreshWidgets();
  }, [ready]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.bg === '#14120F' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'fade', animationDuration: 180 }} />
    </GestureHandlerRootView>
  );
}
