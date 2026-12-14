import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '../theme/useTheme';
import { getDb, initDb } from '../db/expoDb';
import { cleanupCompleted } from '../domain/checklist';
import { importQuotes, type QuoteIn } from '../domain/practice';
import quotes from '../data/quotes.json';
import { refreshWidgets } from '../widget/refresh';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Layout() {
  const t = useTheme();
  const [ready, setReady] = useState(false);
  const [fonts] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  useEffect(() => { initDb().then(() => setReady(true)); }, []);
  useEffect(() => {
    if (!ready) return;
    const db = getDb();
    importQuotes(db, quotes as QuoteIn[]); // idempotente
    const ttl = Number(db.get<{ value: string }>("SELECT value FROM settings WHERE key='completed_ttl_days'")?.value ?? 7);
    if (cleanupCompleted(db, ttl)) refreshWidgets();
  }, [ready]);
  useEffect(() => { if (ready && fonts) SplashScreen.hideAsync().catch(() => {}); }, [ready, fonts]);
  if (!ready || !fonts) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'slide_from_right', animationDuration: 220 }}>
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="expense" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="meditate" options={{ animation: 'fade', animationDuration: 300 }} />
        <Stack.Screen name="reflect" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
