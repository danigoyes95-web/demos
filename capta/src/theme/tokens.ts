import { Platform } from 'react-native';

/** Piedra, bronce y papel. Un solo acento (bronce). */
type Hex = `#${string}`;
export interface Theme { bg: Hex; surface: Hex; raised: Hex; line: Hex; text: Hex; muted: Hex; accent: Hex; accentInk: Hex; done: Hex }
export const palette: { dark: Theme; light: Theme } = {
  dark: { bg: '#14120F', surface: '#1D1A16', raised: '#26221C', line: '#2F2A23', text: '#ECE6DA', muted: '#8C8579', accent: '#C9924F', accentInk: '#14120F', done: '#5E584D' },
  light: { bg: '#F4EFE6', surface: '#FBF8F2', raised: '#FFFFFF', line: '#E3DCCD', text: '#1E1B16', muted: '#7A7366', accent: '#9A6A2E', accentInk: '#FBF8F2', done: '#A9A292' },
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
export const radius = { s: 8, m: 14, l: 22 };
/** Titulares con serif de sistema hasta cargar la tipografía final (ver docs/DISENO.md). */
export const serif = Platform.select({ ios: 'Iowan Old Style', android: 'serif', default: 'serif' }) as string;
export const type = {
  display: { fontFamily: serif, fontSize: 34, letterSpacing: -0.5 },
  title: { fontFamily: serif, fontSize: 22 },
  body: { fontSize: 17, lineHeight: 24 },
  small: { fontSize: 13, letterSpacing: 0.3 },
};
