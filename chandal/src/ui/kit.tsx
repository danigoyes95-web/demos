import React, { useEffect } from 'react';
import { Image, Pressable, View, type ViewStyle, type PressableProps } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming, FadeInDown, Easing } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Stop, Pattern, Rect, Line, RadialGradient, Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/useTheme';
import { radius } from '../theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Todo lo tocable se hunde un poco y rebota. Respuesta inmediata. */
export function Press({ children, style, haptic = true, onPress, scale = 0.97, ...rest }: PressableProps & { style?: ViewStyle | ViewStyle[]; haptic?: boolean; scale?: number; children?: React.ReactNode }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable {...rest} style={[style as ViewStyle, a]}
      onPressIn={() => { s.value = withTiming(scale, { duration: 90 }); }}
      onPressOut={() => { s.value = withSpring(1, { damping: 12, stiffness: 260 }); }}
      onPress={(e) => { if (haptic) Haptics.selectionAsync(); onPress?.(e); }}>
      {children as never}
    </AnimatedPressable>
  );
}

/** Entrada escalonada: cada bloque sube y aparece, con retraso por posición (<250 ms cada uno). */
export function Rise({ i = 0, children, style }: { i?: number; children: React.ReactNode; style?: ViewStyle }) {
  return <Animated.View entering={FadeInDown.delay(Math.min(i, 8) * 45).duration(220).easing(Easing.out(Easing.cubic))} style={style}>{children}</Animated.View>;
}

/** Textura de acero cepillado: líneas finas en diagonal + viñeta. Va debajo del contenido. */
export function Texture({ strength = 1, glow = true }: { strength?: number; glow?: boolean }) {
  const t = useTheme();
  const c = t.dark ? '#FFFFFF' : '#000000';
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <Line x1="0" y1="0" x2="0" y2="6" stroke={c} strokeOpacity={0.035 * strength} strokeWidth="1" />
          </Pattern>
          <RadialGradient id="glow" cx="50%" cy="0%" rx="90%" ry="70%">
            <Stop offset="0" stopColor={t.glow} stopOpacity={t.dark ? 0.28 : 0.35} /><Stop offset="1" stopColor={t.glow} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        {glow && <Rect width="100%" height="100%" fill="url(#glow)" />}
        <Rect width="100%" height="100%" fill="url(#hatch)" />
      </Svg>
    </View>
  );
}

const TEX = {
  grano: require('../../assets/design/tex-grano.jpg'),
  martillado: require('../../assets/design/tex-martillado.jpg'),
  cromo: require('../../assets/design/tex-cromo.jpg'),
};
/** Material real (arte de la lámina Acero): mosaico sin costuras, muy tenue para que el texto mande. */
export function Material({ kind, opacity }: { kind: 'grano' | 'martillado'; opacity?: number }) {
  const t = useTheme();
  if (!t.dark) return null;
  return <Image source={TEX[kind]} resizeMode="repeat" accessibilityElementsHidden pointerEvents="none"
    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', opacity: opacity ?? (kind === 'grano' ? 0.28 : 0.2) }} />;
}
/** Reflejo de cromo real sobre botones y chips activos. */
export function Sheen({ opacity = 0.4 }: { opacity?: number }) {
  return <Image source={TEX.cromo} resizeMode="stretch" accessibilityElementsHidden pointerEvents="none"
    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', opacity }} />;
}

/** Tarjeta de acero: grano mate de fondo, borde fino con luz arriba. `material="martillado"` para tarjetas protagonistas. */
export function Panel({ children, style, textured = false, material = 'grano' }: { children: React.ReactNode; style?: ViewStyle; textured?: boolean; material?: 'grano' | 'martillado' }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.surface, borderRadius: radius.m, borderWidth: 1, borderColor: t.line, overflow: 'hidden' }, style]}>
      <Material kind={material} />
      {material === 'martillado' && t.dark && <LinearGradient pointerEvents="none" colors={['rgba(15,17,21,0.15)', 'rgba(15,17,21,0.85)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />}
      {textured && <Texture strength={0.8} glow={false} />}
      <LinearGradient pointerEvents="none" colors={[t.dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.9)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1 }} />
      {children}
    </View>
  );
}

/** Botón primario cromado (plata) · secundario: panel oscuro. */
export function ChromeButton({ label, onPress, quiet, style, small }: { label: string; onPress: () => void; quiet?: boolean; style?: ViewStyle; small?: boolean }) {
  const t = useTheme();
  const Txt = require('react-native').Text;
  const { font } = require('../theme/tokens');
  const pad = small ? 11 : 16;
  if (quiet) return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ backgroundColor: t.surface, borderRadius: radius.m, borderWidth: 1, borderColor: t.lineStrong, paddingVertical: pad, alignItems: 'center', ...style }}>
      <Txt style={{ fontFamily: font.bodyMed, fontSize: 15, color: t.text }}>{label}</Txt>
    </Press>);
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ borderRadius: radius.m, overflow: 'hidden', ...style }}>
      <LinearGradient colors={t.chrome} style={{ paddingVertical: pad, alignItems: 'center', borderRadius: radius.m }}>
        <Sheen opacity={0.3} />
        <Txt style={{ fontFamily: font.display, fontSize: small ? 17 : 20, letterSpacing: 1.2, textTransform: 'uppercase', color: t.accentInk }}>{label}</Txt>
      </LinearGradient>
    </Press>);
}

/** Anillo de progreso con degradado plateado. */
export function Ring({ size = 76, pct, stroke = 7, children }: { size?: number; pct: number; stroke?: number; children?: React.ReactNode }) {
  const t = useTheme(); const r = (size - stroke) / 2; const C = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(Math.min(1, Math.max(0, pct)), { duration: 700, easing: Easing.out(Easing.cubic) }); }, [pct, p]);
  const ap = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs><SvgGrad id="rg" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={t.chrome[0]} /><Stop offset="1" stopColor={t.chrome[2]} /></SvgGrad></Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.line} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke="url(#rg)" strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={C} animatedProps={ap} />
      </Svg>
      {children}
    </View>
  );
}

/** Íconos de línea (24×24). */
export function Icon({ name, size = 24, color }: { name: 'today' | 'money' | 'practice' | 'book' | 'plus' | 'close' | 'check' | 'camera' | 'timer' | 'task' | 'dollar' | 'target'; size?: number; color: string }) {
  const d: Record<string, string> = {
    today: 'M4 12.5l5 5L20 6.5',
    money: 'M3 7h18v12H3zM3 11h18M16 15h2',
    practice: 'M5 20h14M7 20V9M12 20V9M17 20V9M4 9h16L12 4z',
    book: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11',
    plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5',
    camera: 'M4 8h3l1.5-2h7L17 8h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
    timer: 'M12 8v5l3 2M12 21a8 8 0 100-16 8 8 0 000 16zM9 3h6',
    target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9zM12 12.1V12',
    task: 'M5 6h14M5 12h14M5 18h9', dollar: 'M12 3v18M16.5 7.5C15.5 6 13.8 5.5 12 5.5c-2.5 0-4 1.2-4 3s1.5 2.6 4 3.2 4 1.4 4 3.3-1.6 3-4 3c-2 0-3.7-.7-4.7-2.2',
  };
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><Path d={d[name]} /></Svg>;
}
