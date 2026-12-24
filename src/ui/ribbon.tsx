import { useEffect, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Pattern, Rect, Stop } from 'react-native-svg';

import { fmtClock, MIN, partsAt, sayDuration } from '@/domain/time.ts';
import { T } from './text';
import { usePalette } from './theme';

const HOURS = 12;

type DragProps = { inBedMin: number; width: number; onInBed: (m: number) => void; min: number; max: number };

/** One gesture handler for the life of the ribbon, reading the latest props as it moves. */
function createDrag() {
  let now: DragProps | null = null;
  let from = 0;
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      from = now?.inBedMin ?? 0;
    },
    onPanResponderMove: (_, g) => {
      if (!now?.width) return;
      const raw = from - (g.dx / now.width) * HOURS * 60;
      const next = Math.max(now.min, Math.min(now.max, Math.round(raw / 15) * 15));
      if (next !== now.inBedMin) now.onInBed(next);
    },
  });
  return { handlers: pan.panHandlers, sync: (p: DragProps) => void (now = p) };
}

/** Twelve hours up to the wake time. Drag the handle to move lights out in 15 minute steps. */
export function NightRibbon({ zone, windDownAt, lightsOutAt, wakeAt, lateAt, conflict, inBedMin, onInBed, min, max }: { zone: string; windDownAt: number; lightsOutAt: number; wakeAt: number; lateAt: number | null; conflict: boolean; inBedMin: number; onInBed: (m: number) => void; min: number; max: number }) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const start = wakeAt - HOURS * 60 * MIN;
  const x = (at: number) => Math.max(0, Math.min(width, ((at - start) / (HOURS * 60 * MIN)) * width));
  const H = 64;
  const [drag] = useState(createDrag);
  useEffect(() => drag.sync({ inBedMin, width, onInBed, min, max }));
  const nudge = (by: number) => onInBed(Math.max(min, Math.min(max, Math.round((inBedMin + by) / 15) * 15)));
  const ticks = [0, 3, 6, 9].map((h) => start + h * 60 * MIN);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ marginVertical: 6 }}>
      <View style={{ height: H }}>
        <Svg width={width} height={H} style={{ position: 'absolute' }} aria-hidden>
          <Defs>
            <LinearGradient id="wind" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FF8A5C" />
              <Stop offset="1" stopColor="#7A4E4B" />
            </LinearGradient>
            <LinearGradient id="night" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#0B2529" />
              <Stop offset="0.78" stopColor="#0E3136" />
              <Stop offset="1" stopColor="#E98A5C" />
            </LinearGradient>
            <Pattern id="clash" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <Line x1="0" y1="0" x2="0" y2="8" stroke="#F8F6EE" strokeWidth="3.4" />
            </Pattern>
          </Defs>
          <Rect x={0} y={8} width={width} height={H - 16} rx={8} fill={p.raised} />
          <Rect x={x(windDownAt)} y={8} width={Math.max(0, x(lightsOutAt) - x(windDownAt))} height={H - 16} fill="url(#wind)" />
          <Rect x={x(lightsOutAt)} y={8} width={Math.max(0, width - x(lightsOutAt))} height={H - 16} rx={2} fill="url(#night)" />
          {conflict && lateAt !== null ? <Rect x={x(windDownAt)} y={8} width={Math.max(0, x(lateAt) - x(windDownAt))} height={H - 16} fill="url(#clash)" opacity={0.85} /> : null}
          {lateAt !== null ? <Line x1={x(lateAt)} x2={x(lateAt)} y1={2} y2={H - 2} stroke={p.accent} strokeWidth={3} strokeDasharray={conflict ? undefined : '4 4'} /> : null}
        </Svg>
        <View
          {...drag.handlers}
          accessible
          focusable
          accessibilityRole="adjustable"
          role="slider"
          accessibilityLabel="Lights out"
          accessibilityHint="Swipe up or down to change time in bed by 15 minutes"
          accessibilityValue={{ min, max, now: inBedMin, text: `${fmtClock(lightsOutAt, zone)}, ${sayDuration(inBedMin)} in bed` }}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={inBedMin}
          aria-valuetext={`${fmtClock(lightsOutAt, zone)}, ${sayDuration(inBedMin)} in bed`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 15 : -15)}
          {...({ onKeyDown: (e: { key: string; preventDefault: () => void }) => {
            const by = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 15 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? -15 : 0;
            if (by) {
              e.preventDefault();
              nudge(by);
            }
          } } as object)}
          style={[{ position: 'absolute', left: Math.max(0, Math.min(width - 44, x(lightsOutAt) - 22)), top: 0, width: 44, height: H, alignItems: 'center' }, { cursor: 'ew-resize', touchAction: 'none' } as object]}>
          <View style={{ width: 14, height: H, borderRadius: 7, backgroundColor: p.ink, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={{ width: 6, height: 2, backgroundColor: '#123439' }} />
            ))}
          </View>
        </View>
      </View>
      <View style={{ height: 18, marginTop: 4 }} aria-hidden>
        {width > 0
          ? ticks.map((t) => (
              <T key={t} v="tiny" c="muted" num maxFontSizeMultiplier={1.1} style={{ position: 'absolute', left: x(t) }}>
                {partsAt(t, zone).mi ? fmtClock(t, zone) : fmtClock(t, zone).replace(':00', '')}
              </T>
            ))
          : null}
      </View>
    </View>
  );
}
