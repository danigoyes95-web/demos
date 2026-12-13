import { useColorScheme } from 'react-native';
import { palette, type Theme } from './tokens';
export function useTheme(): Theme { return useColorScheme() === 'light' ? palette.light : palette.dark; }
