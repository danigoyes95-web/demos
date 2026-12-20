import React from 'react';
import Svg, { Circle, Defs, LinearGradient as G, Polygon, Stop } from 'react-native-svg';
import { useTheme } from '../theme/useTheme';

/** Emblema geométrico único por carta: polígono y estrella con tantos lados como indique `n`. Sin imágenes, sin copias. */
export function Sigil({ n, size = 120 }: { n: number; size?: number }) {
  const t = useTheme();
  const sides = 3 + (n % 8); const rot = (n * 11) % 60;
  const pts = (r: number, k: number, step = 1) => Array.from({ length: k }, (_, i) => { const a = ((i * step) / k) * Math.PI * 2 - Math.PI / 2 + (rot * Math.PI) / 180; return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`; }).join(' ');
  const star = sides >= 5 ? 2 : 1;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <Defs><G id={`sg${n}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={t.chrome[0]} /><Stop offset="1" stopColor={t.chrome[2]} /></G></Defs>
      <Circle cx="50" cy="50" r="46" stroke={`url(#sg${n})`} strokeWidth="1.2" />
      <Circle cx="50" cy="50" r="40" stroke={t.lineStrong} strokeWidth="0.6" />
      <Polygon points={pts(34, sides)} stroke={`url(#sg${n})`} strokeWidth="1.6" strokeLinejoin="round" />
      <Polygon points={pts(34, sides, star)} stroke={`url(#sg${n})`} strokeWidth="0.9" strokeLinejoin="round" opacity={0.8} />
      <Circle cx="50" cy="50" r="3" fill={t.chrome[0]} />
    </Svg>
  );
}
