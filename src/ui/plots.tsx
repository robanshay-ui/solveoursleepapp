import { useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';

import type { Side, Night } from '@/domain/stats.ts';
import { attemptClock } from '@/domain/stats.ts';
import { fmtDate, fmtDuration, fmtMinutesClock, fmtWeekday, partsAt, sayDuration } from '@/domain/time.ts';
import { T } from './text';
import { series, usePalette } from './theme';

const STACK = 6.5;

export type PlotMode = 'timing' | 'duration';

/** Minutes after noon on the evening date, so a night never wraps around midnight. */
const fromNoon = (at: number, zone: string) => {
  const p = partsAt(at, zone);
  return (p.h * 60 + p.mi - 720 + 1440) % 1440;
};
const span = (n: Night): [number, number] | null =>
  n.log?.asleepAt != null && n.log.wokeAt != null ? [fromNoon(n.log.asleepAt, n.log.zone), fromNoon(n.log.asleepAt, n.log.zone) + (n.log.wokeAt - n.log.asleepAt) / 60000] : null;

export function NightsPlot({ nights, mode, selected, onSelect }: { nights: Night[]; mode: PlotMode; selected: string; onSelect: (eveningId: string) => void }) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const week = nights.length <= 7;
  const H = 210;
  const axis = 46;
  const colW = Math.max(0, (width - axis) / nights.length);

  let lo = 0;
  let hi = 600;
  if (mode === 'timing') {
    const spans = nights.map(span).filter((s): s is [number, number] => s !== null);
    lo = spans.length ? Math.floor((Math.min(...spans.map((s) => s[0])) - 20) / 120) * 120 : 600;
    hi = spans.length ? Math.ceil((Math.max(...spans.map((s) => s[1])) + 20) / 120) * 120 : 1200;
  } else {
    hi = Math.max(600, Math.ceil(Math.max(0, ...nights.map((n) => n.log?.sleepMinutes ?? 0)) / 120) * 120);
  }
  const tick = (hi - lo) / 120 > 7 ? 240 : 120;
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += tick) ticks.push(t);
  // Timing reads downward like an evening. Duration grows upward from zero.
  const y = (m: number) => (mode === 'timing' ? ((m - lo) / (hi - lo)) * H : H - (m / hi) * H);
  const barW = week ? Math.min(22, colW * 0.5) : Math.max(4, colW - 3);

  const pick = (x: number) => {
    const i = Math.min(nights.length - 1, Math.max(0, Math.floor((x - axis) / colW)));
    if (colW > 0 && nights[i] && nights[i].eveningId !== selected) onSelect(nights[i].eveningId);
  };
  // Twenty-eight columns are too narrow to tap one by one, so the whole plot can be scrubbed.
  const scrub = PanResponder.create({
    onStartShouldSetPanResponder: () => !week,
    onMoveShouldSetPanResponder: (_, g) => !week && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
    onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
  });

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ height: H + 14 }} {...scrub.panHandlers}>
        <View style={{ position: 'absolute', inset: 0 }} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {ticks.map((t) => (
            <T key={t} v="tiny" c="muted" num maxFontSizeMultiplier={1.1} style={{ position: 'absolute', left: 0, top: y(t) - 1, fontSize: 12, lineHeight: 15 }}>
              {mode === 'timing' ? fmtMinutesClock(t + 720).replace(':00', '') : `${t / 60}h`}
            </T>
          ))}
          <Svg width={width} height={H + 14}>
            {ticks.map((t) => (
              <Line key={t} x1={axis} x2={width} y1={y(t) + 7} y2={y(t) + 7} stroke={p.line} strokeWidth={1} />
            ))}
            {width > 0 &&
              nights.map((n, i) => {
                const x = axis + colW * i + (colW - barW) / 2;
                const on = n.eveningId === selected;
                const fill = on ? p.mark : series.quiet;
                const s = span(n);
                const m = n.log?.sleepMinutes ?? null;
                if (mode === 'timing' && s) return <Rect key={n.eveningId} x={x} width={barW} y={y(s[0]) + 7} height={y(s[1]) - y(s[0])} rx={Math.min(4, barW / 2)} fill={fill} />;
                if (mode === 'duration' && m !== null) return <Rect key={n.eveningId} x={x} width={barW} y={y(m) + 7} height={H - y(m)} rx={Math.min(4, barW / 2)} fill={fill} />;
                // Hollow mark: a record exists but not for this measure. Nothing at all: a missing night.
                return <Circle key={n.eveningId} cx={x + barW / 2} cy={H / 2 + 7} r={week ? 5 : 3} fill={n.log ? p.bg : 'none'} stroke={on ? p.mark : n.log ? p.control : 'none'} strokeWidth={1.8} />;
              })}
          </Svg>
        </View>
        {week && (
          <View style={{ position: 'absolute', left: axis, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
            {nights.map((n) => (
              <Pressable key={n.eveningId} accessibilityRole="button" accessibilityState={{ selected: n.eveningId === selected }} aria-pressed={n.eveningId === selected} accessibilityLabel={sayNight(n)} onPress={() => onSelect(n.eveningId)} onHoverIn={() => onSelect(n.eveningId)} style={{ flex: 1 }} />
            ))}
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', marginLeft: axis }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {nights.map((n, i) =>
          week ? (
            <T key={n.eveningId} v="tiny" c={n.eveningId === selected ? 'accent' : 'muted'} center style={{ flex: 1 }} maxFontSizeMultiplier={1.1} numberOfLines={1}>
              {fmtWeekday(n.wakeDate)}
            </T>
          ) : i % 7 === 0 ? (
            <T key={n.eveningId} v="tiny" c="muted" num style={{ width: colW * 7 }} maxFontSizeMultiplier={1.1} numberOfLines={1}>
              {n.wakeDate.slice(5).replace('-', '/').replace(/^0/, '')}
            </T>
          ) : null,
        )}
      </View>
    </View>
  );
}

export function sayNight(n: Night): string {
  if (!n.log) return `Night into ${fmtDate(n.wakeDate)}, no record`;
  const bed = attemptClock(n.log);
  return [
    `Night into ${fmtDate(n.wakeDate)}`,
    n.log.sleepMinutes === null ? 'sleep not recorded' : `${sayDuration(n.log.sleepMinutes)} estimated sleep`,
    bed === null ? 'bedtime not recorded' : `tried to sleep at ${fmtMinutesClock(bed)}`,
  ].join(', ');
}

/** Every night as a dot, with the average as a tick. Shows spread that two bars would hide. */
export function SpreadPlot({ sides }: { sides: { label: string; side: Side; color: string }[] }) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const all = sides.flatMap((s) => s.side.measured.map((n) => n.log!.sleepMinutes!));
  if (all.length === 0) return null;
  const lo = Math.floor((Math.min(...all) - 10) / 60) * 60;
  const hi = Math.ceil((Math.max(...all) + 10) / 60) * 60;
  const x = (m: number) => 8 + ((m - lo) / (hi - lo)) * (width - 16);
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += 60) ticks.push(t);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: 14 }}>
      {sides.map(({ label, side, color }) => {
        // Nights with nearly the same value stack so none is hidden.
        const seen = new Map<number, number>();
        const dots = side.measured.map((n) => {
          const m = n.log!.sleepMinutes!;
          const slot = Math.round(m / 5);
          const k = seen.get(slot) ?? 0;
          seen.set(slot, k + 1);
          return { id: n.eveningId, m, k };
        });
        const base = 22 + Math.max(0, ...dots.map((d) => d.k)) * STACK;
        return (
          <View key={side.tagId} accessible accessibilityLabel={`${label}: ${side.mean === null ? 'no measured nights' : `${sayDuration(side.mean)} average over ${side.measured.length} nights, from ${sayDuration(Math.min(...side.measured.map((n) => n.log!.sleepMinutes!)))} to ${sayDuration(Math.max(...side.measured.map((n) => n.log!.sleepMinutes!)))}`}`}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
              <T v="strong" style={{ flex: 1 }}>
                {label} <T v="small" c="muted">{side.measured.length} night{side.measured.length === 1 ? '' : 's'}</T>
              </T>
              <T v="head" num>{side.mean === null ? 'None' : fmtDuration(side.mean)}</T>
            </View>
            <Svg width={width} height={base + 14}>
              <Line x1={8} x2={width - 8} y1={base + 8} y2={base + 8} stroke={p.line} strokeWidth={1} />
              {width > 0 && dots.map((d) => <Circle key={d.id} cx={x(d.m)} cy={base - d.k * STACK} r={4.5} fill={color} stroke={p.bg} strokeWidth={1} />)}
              {width > 0 && side.mean !== null ? <Line x1={x(side.mean)} x2={x(side.mean)} y1={4} y2={base + 13} stroke={p.ink} strokeWidth={2} /> : null}
            </Svg>
          </View>
        );
      })}
      <View style={{ height: 18 }} aria-hidden>
        {width > 0 &&
          ticks.map((t) => (
            <T key={t} v="tiny" c="muted" num maxFontSizeMultiplier={1.1} style={{ position: 'absolute', left: Math.min(width - 24, Math.max(0, x(t) - 10)) }}>
              {t / 60}h
            </T>
          ))}
      </View>
    </View>
  );
}
