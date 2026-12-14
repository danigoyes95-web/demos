import { Platform } from 'react-native';

/**
 * ACERO · negro carbón, plata y textura. Un solo acento: plata cromada (degradado).
 * Oscuro es el protagonista; el claro invierte (grafito sobre hueso frío).
 */
type Hex = `#${string}`;
export interface Theme {
  dark: boolean;
  bg: Hex; surface: Hex; raised: Hex; line: Hex; lineStrong: Hex;
  text: Hex; muted: Hex; faint: Hex;
  accent: Hex; accentInk: Hex; done: Hex; danger: Hex;
  chrome: [Hex, Hex, Hex];      // degradado de botones primarios (arriba → abajo)
  glow: Hex;                    // luz fría de ambiente
}
export const palette: { dark: Theme; light: Theme } = {
  dark: {
    dark: true, bg: '#07080A', surface: '#0F1115', raised: '#171A1F', line: '#1E2228', lineStrong: '#2B3038',
    text: '#F3F5F7', muted: '#8B94A0', faint: '#4A525C',
    accent: '#D7DDE4', accentInk: '#07080A', done: '#4A525C', danger: '#E5484D',
    chrome: ['#FAFBFC', '#C3CBD4', '#8E98A4'], glow: '#5B6B80',
  },
  light: {
    dark: false, bg: '#E9ECEF', surface: '#FFFFFF', raised: '#F4F6F8', line: '#DCE0E5', lineStrong: '#C5CBD3',
    text: '#0B0D10', muted: '#59626E', faint: '#9AA3AE',
    accent: '#14181D', accentInk: '#FFFFFF', done: '#9AA3AE', danger: '#C93238',
    chrome: ['#3A424C', '#1B2027', '#0B0D10'], glow: '#9AA7B8',
  },
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
export const radius = { s: 10, m: 16, l: 24 };

/** Fuentes cargadas en _layout. Respaldo de sistema mientras cargan. */
export const font = {
  display: 'BarlowCondensed_700Bold', displayMed: 'BarlowCondensed_600SemiBold',
  body: 'Inter_400Regular', bodyMed: 'Inter_500Medium', bodyBold: 'Inter_600SemiBold',
};
export const serif = font.display; // compat: los números y titulares grandes usan la condensada
export const type = {
  hero: { fontFamily: font.display, fontSize: 72, lineHeight: 72, letterSpacing: 0.5, textTransform: 'uppercase' as const },
  display: { fontFamily: font.display, fontSize: 40, lineHeight: 42, letterSpacing: 0.8, textTransform: 'uppercase' as const },
  title: { fontFamily: font.displayMed, fontSize: 24, lineHeight: 28, letterSpacing: 0.6, textTransform: 'uppercase' as const },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 23 },
  bodyMed: { fontFamily: font.bodyMed, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.bodyMed, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase' as const },
};
export const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) as string;
