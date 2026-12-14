import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../db/expoDb';
import * as M from '../domain/money';
import { refreshWidgets } from '../widget/refresh';
import { Chip, Field } from '../ui/ui';
import { ChromeButton, Press, Texture } from '../ui/kit';
import { useTheme } from '../theme/useTheme';
import { font, radius, serif, space, type as ty } from '../theme/tokens';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
const NATURES = [['need', 'Necesidad'], ['want', 'Deseo'], ['invest', 'Inversión']] as const;

/** Monto → categoría → listo. Un toque en una categoría guarda de inmediato. */
export default function Expense() {
  const t = useTheme(); const db = getDb();
  const p = useLocalSearchParams<{ item?: string; title?: string }>();
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [txt, setTxt] = useState('');
  const [nature, setNature] = useState<'need' | 'want' | 'invest' | null>(null);
  const [more, setMore] = useState(false);
  const [merchant, setMerchant] = useState(''); const [note, setNote] = useState(p.title ?? '');
  const [yesterday, setYesterday] = useState(false);
  const [cur, setCur] = useState(M.baseCurrency(db)); const [newCur, setNewCur] = useState(''); const [rate, setRate] = useState('');
  const cats = useMemo(() => M.topCategories(db, kind), [db, kind]);
  const currencies = db.all<{ key: string }>("SELECT key FROM settings WHERE key LIKE 'fx_%'").map((r) => r.key.slice(3));
  const cents = M.parseAmount(txt || '0') ?? 0;
  const [done, setDone] = useState<{ cents: number; msg: string } | null>(null);
  const count = useRef(new Animated.Value(0)).current; const [shown, setShown] = useState(0);
  const priv = db.get<{ value: string }>("SELECT value FROM settings WHERE key='private_mode'")?.value === '1';

  useEffect(() => { const id = count.addListener(({ value }) => setShown(Math.round(value))); return () => count.removeListener(id); }, [count]);

  const key = (k: string) => {
    Haptics.selectionAsync();
    if (k === '⌫') return setTxt(txt.slice(0, -1));
    if (k === ',') return txt.includes(',') || txt.includes('.') ? undefined : setTxt((txt || '0') + ',');
    const dec = txt.split(/[.,]/)[1]; if (dec !== undefined && dec.length >= 2) return;
    if (txt.replace(/\D/g, '').length >= 9) return;
    setTxt(txt === '0' ? k : txt + k);
  };

  const finish = (c: number, extra?: string) => {
    const warn = kind === 'expense' ? M.budgetWarnings(db, M.monthOf(Date.now())) : [];
    refreshWidgets(); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setDone({ cents: c, msg: extra ?? warn[0] ?? '' });
    Animated.timing(count, { toValue: c, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => setTimeout(() => router.replace('/'), warn.length || extra ? 1700 : 500));
  };
  const save = (categoryId?: string) => {
    if (cents <= 0) return;
    if (cur !== M.baseCurrency(db) && !M.rateOf(db, cur)) return;
    M.addTx(db, { kind, amount_cents: cents, currency: cur, category_id: categoryId ?? null, nature: kind === 'expense' ? nature : null,
      merchant, note, item_id: p.item, occurred_at: yesterday ? Date.now() - 86_400_000 : undefined });
    finish(cents);
  };
  const pause = () => { if (cents <= 0) return; M.createWait(db, { amount_cents: cents, currency: cur, merchant, note }); finish(cents, 'En pausa 24 horas. Mañana te pregunto si lo sigues queriendo.'); };
  const addCurrency = () => {
    const code = newCur.trim().toUpperCase(); const r = Number(rate.replace(',', '.'));
    if (!/^[A-Z]{3}$/.test(code) || !(r > 0)) return; M.setRate(db, code, r); setCur(code); setNewCur(''); setRate('');
  };

  if (done) return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: serif, fontSize: 96, lineHeight: 100, color: t.text }}>{M.fmt(shown, cur, priv)}</Text>
      <Text style={[ty.body, { color: t.accent, marginTop: space.m, textAlign: 'center' }]}>{done.msg || (kind === 'income' ? 'Ingreso registrado.' : 'Registrado.')}</Text>
    </View>);

  const shownAmt = txt || '0';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingHorizontal: space.l, paddingTop: space.s, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Pressable onPress={() => router.back()} hitSlop={12}><Text style={{ color: t.accent, fontSize: 16 }}>‹ Cerrar</Text></Pressable>
        <View style={{ flexDirection: 'row' }}>
          <Chip label="Gasto" on={kind === 'expense'} onPress={() => setKind('expense')} /><Chip label="Ingreso" on={kind === 'income'} onPress={() => setKind('income')} />
        </View>
      </View>
      <View style={{ alignItems: 'center', paddingVertical: space.l }}>
        <Text accessibilityLabel={`Monto ${shownAmt} ${cur}`} style={{ fontFamily: serif, fontSize: 96, lineHeight: 96, color: cents ? t.text : t.muted }}>{cur === 'USD' ? '$' : ''}{shownAmt}</Text>
        {cur !== 'USD' && <Text style={{ color: t.muted }}>{cur}</Text>}
      </View>
      <View style={{ paddingHorizontal: space.l }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cats.map((c) => (
            <Press key={c.id} onPress={() => save(c.id)} accessibilityRole="button" accessibilityLabel={`Guardar en ${c.name}`} scale={0.93}
              style={{ backgroundColor: t.surface, borderWidth: 1, borderColor: cents ? t.lineStrong : t.line, borderRadius: 99, paddingHorizontal: space.l, paddingVertical: space.m, marginRight: space.s, marginBottom: space.s, opacity: cents ? 1 : 0.45 }}>
              <Text style={{ color: t.text, fontSize: 16, fontFamily: font.bodyMed }}>{c.name}</Text>
            </Press>))}
        </View>
        {kind === 'expense' && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
            {NATURES.map(([k, l]) => <Chip key={k} label={l} on={nature === k} onPress={() => setNature(nature === k ? null : k)} />)}
          </View>)}
        {nature === 'want' && cents > 0 && (
          <Pressable onPress={pause} style={{ borderColor: t.accent, borderWidth: 1, borderRadius: 99, paddingVertical: space.m, alignItems: 'center', marginBottom: space.s }}>
            <Text style={{ color: t.accent, fontSize: 16 }}>Pausar 24 horas antes de decidir</Text>
          </Pressable>)}
        <Pressable onPress={() => setMore(!more)}><Text style={{ color: t.muted, marginBottom: space.s }}>{more ? '▾ Menos' : '▸ Comercio, nota, fecha, moneda'}</Text></Pressable>
        {more && (
          <View>
            <Field value={merchant} onChange={setMerchant} placeholder="Comercio" /><Field value={note} onChange={setNote} placeholder="Nota" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <Chip label="Hoy" on={!yesterday} onPress={() => setYesterday(false)} /><Chip label="Ayer" on={yesterday} onPress={() => setYesterday(true)} />
              {[M.baseCurrency(db), ...currencies].map((c) => <Chip key={c} label={c} on={cur === c} onPress={() => setCur(c)} />)}
            </View>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1, marginRight: space.s }}><Field value={newCur} onChange={setNewCur} placeholder="Otra moneda (EUR)" /></View>
              <View style={{ flex: 1, marginRight: space.s }}><Field value={rate} onChange={setRate} placeholder={`1 = ? ${M.baseCurrency(db)}`} keyboard="numeric" /></View>
              <Pressable onPress={addCurrency} style={{ justifyContent: 'center', paddingHorizontal: space.s }}><Text style={{ color: t.accent }}>Agregar</Text></Pressable>
            </View>
          </View>)}
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.l }}>
        {KEYS.map((k) => (
          <Pressable key={k} onPress={() => key(k)} accessibilityLabel={k === '⌫' ? 'Borrar' : k} style={{ width: '33.33%', height: 64, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: serif, fontSize: 36, color: t.text }}>{k}</Text>
          </Pressable>))}
      </View>
      <ChromeButton label="Guardar" onPress={() => save()} style={{ marginHorizontal: space.l, marginBottom: space.l, opacity: cents ? 1 : 0.35 }} />
    </SafeAreaView>
  );
}
