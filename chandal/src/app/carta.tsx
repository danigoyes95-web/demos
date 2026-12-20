import React, { useState } from 'react';
import { Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { getDb } from '../db/expoDb';
import * as K from '../domain/cartas';
import { Button, Label, Screen } from '../ui/ui';
import { Material, Panel, Press } from '../ui/kit';
import { Sigil } from '../ui/Sigil';
import { useTheme } from '../theme/useTheme';
import { font, radius, space, type as ty } from '../theme/tokens';

export default function Carta() {
  const t = useTheme(); const db = getDb(); const { width } = useWindowDimensions();
  const w = Math.min(width - space.l * 2, 380);
  const [{ card, saved: wasSaved }] = useState(() => K.cardOfDay(db));
  const idx = K.DECK.findIndex((c) => c.id === card.id);
  const [face, setFace] = useState(wasSaved); const [saved, setSaved] = useState(wasSaved); const [text, setText] = useState('');
  const rot = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: `${rot.value}deg` }] }));
  const flip = () => {
    if (face) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); rot.value = withTiming(90, { duration: 170 });
    setTimeout(() => { setFace(true); rot.value = -90; rot.value = withTiming(0, { duration: 220 }); }, 180);
  };
  const save = () => { if (!text.trim()) return; K.saveReflection(db, text); setSaved(true); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); };

  return (
    <Screen title="Carta del día" sub="Un arquetipo para mirarte hoy. Una sola carta por día.">
      <Animated.View style={[{ alignSelf: 'center', width: w }, style]}>
        {!face ? (
          <Press onPress={flip} haptic={false} accessibilityRole="button" accessibilityLabel="Voltear la carta del día" scale={0.98}>
            <Panel material="martillado" style={{ height: w * 1.4, alignItems: 'center', justifyContent: 'center', borderRadius: radius.l ?? 20, borderColor: t.lineStrong }}>
              <Sigil n={idx + 5} size={w * 0.6} />
              <Text style={{ fontFamily: font.display, fontSize: 18, letterSpacing: 3, color: t.muted, marginTop: space.xl, textTransform: 'uppercase' }}>Toca para voltear</Text>
            </Panel>
          </Press>
        ) : (
          <Panel style={{ padding: space.xl, borderColor: t.lineStrong, borderRadius: radius.l ?? 20 }}>
            <Material kind="martillado" opacity={0.12} />
            <View style={{ alignItems: 'center' }}><Sigil n={idx + 5} size={96} /></View>
            <Text style={{ fontFamily: font.display, fontSize: 36, letterSpacing: 1, textTransform: 'uppercase', color: t.text, textAlign: 'center', marginTop: space.m }}>{card.name}</Text>
            <Text style={[ty.body, { color: t.muted, textAlign: 'center', marginTop: space.xs }]}>{card.essence}</Text>
            <Label>HOY TE INVITA A</Label><Text style={[ty.body, { color: t.text }]}>{card.invite}</Text>
            <Label>PARA PREGUNTARTE</Label><Text style={{ fontFamily: font.display, fontSize: 22, lineHeight: 28, color: t.accent }}>{card.ask}</Text>
            <Label>CUANDO SE EXAGERA</Label><Text style={[ty.body, { color: t.muted }]}>{card.excess}</Text>
          </Panel>)}
      </Animated.View>

      {face && !saved && (<View style={{ marginTop: space.l }}>
        <TextInput value={text} onChangeText={setText} multiline placeholder="Escribe tu respuesta, aunque sea una línea" placeholderTextColor={t.faint} accessibilityLabel="Tu reflexión"
          style={[ty.body, { color: t.text, backgroundColor: t.surface, borderRadius: radius.m, borderWidth: 1, borderColor: t.line, padding: space.l, minHeight: 96, textAlignVertical: 'top' }, { outlineWidth: 0, outlineStyle: 'none' } as object]} />
        <Button label="Guardar en el Diario" onPress={save} />
      </View>)}
      {face && saved && (<View style={{ marginTop: space.l }}>
        <Text style={[ty.body, { color: t.text, textAlign: 'center' }]}>Guardada en tu Diario. Vuelve mañana por otra carta.</Text>
        <Button quiet label="Ver el Diario" onPress={() => router.push('/diary')} />
      </View>)}
      <Text style={[ty.small, { color: t.faint, marginTop: space.l, textTransform: 'none', letterSpacing: 0 }]}>Basada en los arquetipos de Jung y en los doce arquetipos de Margaret Mark y Carol Pearson. Es un espejo para reflexionar; no es un test ni una predicción.</Text>
    </Screen>
  );
}
