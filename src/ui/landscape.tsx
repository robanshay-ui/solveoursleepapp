import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from './motion';

const W = 400;

/** Smooth path through points, closed down to the bottom edge. */
function hill(points: [number, number][], height: number): string {
  let d = `M${points[0]![0]} ${points[0]![1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return `${d}V${height}H${points[0]![0]}Z`;
}

const spread = (ys: number[]): [number, number][] => ys.map((y, i) => [-10 + (i * (W + 20)) / (ys.length - 1), y]);
const DEFAULT_RIDGE = [0, 6, 12, 5, -4, -8, 2, 10, 7, -3, -9, -4, 4, 8];

/** Sleep minutes become ridge heights around their own average. Gaps sit on the average. */
function ridgeOffsets(minutes: (number | null)[] | undefined): number[] {
  const known = (minutes ?? []).filter((m): m is number => m !== null);
  if (known.length < 4) return DEFAULT_RIDGE;
  const avg = known.reduce((a, b) => a + b, 0) / known.length;
  return minutes!.map((m) => (m === null ? 0 : Math.max(-26, Math.min(26, (m - avg) * 0.36))));
}

const skies = {
  day: { top: '#F9E8CE', bottom: '#FFAE76', sun: '#F4572A', hills: ['#CE7753', '#99614E', '#4F6861', '#24494A', '#103338'] },
  waiting: { top: '#D9D8CB', bottom: '#F3C6A0', sun: '#F4572A', hills: ['#B98570', '#85695F', '#4C625E', '#24494A', '#103338'] },
  dusk: { top: '#123439', bottom: '#B4604B', sun: '#FF8A5C', hills: ['#7A4E4B', '#54484D', '#2F4A4E', '#1B3F44', '#123439'] },
};

export function Landscape({ height, mood, sun, ridge, children, topInset = 0 }: { height: number; mood: keyof typeof skies; /** 0 is below the hills, 1 is fully up. */ sun: number; ridge?: (number | null)[]; children?: ReactNode; topInset?: number }) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(sun));
  useEffect(() => {
    if (reduced) return progress.setValue(sun);
    const run = Animated.timing(progress, { toValue: sun, duration: 1500, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    run.start();
    return () => run.stop();
  }, [progress, reduced, sun]);
  const c = skies[mood];
  const base = height - 110;
  const line = ridgeOffsets(ridge);
  const size = 118;
  return (
    <View style={{ height, overflow: 'hidden', backgroundColor: c.top }}>
      <View style={{ position: 'absolute', inset: 0 }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id={`sky-${mood}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.top} />
              <Stop offset="0.72" stopColor={c.bottom} />
            </LinearGradient>
          </Defs>
          <Rect width={W} height={height} fill={`url(#sky-${mood})`} />
        </Svg>
        <Animated.View
          style={{
            position: 'absolute', right: '13%', top: base - size * 0.72, width: size, height: size, borderRadius: size / 2, backgroundColor: c.sun,
            transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [size * 0.98, 0] }) }],
          }}
        />
        <Svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" style={{ position: 'absolute' }}>
          <Path fill={c.hills[0]} d={hill(spread([-2, 8, 14, 3, 0, 6, -4].map((y) => base + y)), height)} />
          <Path fill={c.hills[1]} d={hill(spread(line.map((y) => base + 26 - y)), height)} />
          <Path fill={c.hills[2]} d={hill(spread([34, 42, 38, 50, 44, 36, 28].map((y) => base + y)), height)} />
          <Path fill={c.hills[3]} d={hill(spread([72, 54, 50, 60, 64, 52, 42].map((y) => base + y)), height)} />
          <Path fill={c.hills[4]} d={hill(spread([58, 72, 80, 82, 78, 76, 62].map((y) => base + y)), height)} />
        </Svg>
      </View>
      <View style={{ flex: 1, paddingTop: topInset }}>{children}</View>
    </View>
  );
}
