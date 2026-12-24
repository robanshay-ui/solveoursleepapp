import { View } from 'react-native';

import type { NightResult } from '@/domain/league.ts';
import { fmtClock, fmtDate, fmtWeekday } from '@/domain/time.ts';
import { T } from '@/ui/text';
import { usePalette } from '@/ui/theme';

const short = (at: number | null, zone: string) => (at === null ? '' : fmtClock(at, zone).replace(/\s([ap])m$/, '$1'));
const STATE = { upcoming: 'Ahead', tonight: 'Tonight', log: 'Log it', unknown: 'Unknown', scored: '' } as const;

/** A ruled sheet: one column per night, the week total at the foot. */
export function ScoreSheet({ results, total }: { results: NightResult[]; total: number | null }) {
  const p = usePalette();
  const running = results.reduce((s, r) => s + (r.points ?? 0), 0);
  const scored = results.filter((r) => r.points !== null).length;
  return (
    <View style={{ borderWidth: 1.5, borderColor: p.ink }}>
      <View style={{ flexDirection: 'row' }}>
        {results.map((r, i) => {
          const hot = r.state === 'log' || r.state === 'tonight';
          return (
            <View
              key={r.night.night}
              accessible
              accessibilityLabel={`${fmtDate(r.night.night)}, target ${fmtClock(r.night.target, r.night.zone)}, ${r.attemptAt === null ? STATE[r.state] : `tried at ${fmtClock(r.attemptAt, r.night.zone)}, ${r.points} points`}`}
              style={{ flex: 1, borderLeftWidth: i ? 1 : 0, borderColor: p.line, alignItems: 'center', backgroundColor: hot ? p.raised : 'transparent' }}>
              <View style={{ alignSelf: 'stretch', borderBottomWidth: 1.5, borderColor: p.ink, paddingVertical: 6 }}>
                <T v="label" fixed center maxFontSizeMultiplier={1.2} numberOfLines={1}>{fmtWeekday(r.night.night)}</T>
              </View>
              <Cell label="Target" value={short(r.night.target, r.night.zone)} />
              <Cell label="Tried" value={r.attemptAt === null ? '–' : short(r.attemptAt, r.night.zone)} />
              <View style={{ height: 50, justifyContent: 'center', alignSelf: 'stretch', borderTopWidth: 1, borderColor: p.line }}>
                {r.points === null ? (
                  <T v="tiny" c={r.state === 'log' ? 'accent' : 'muted'} center maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 12 }}>{STATE[r.state]}</T>
                ) : (
                  <T v="head" num center maxFontSizeMultiplier={1.1} style={{ fontSize: 23 }}>{r.points}</T>
                )}
              </View>
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', borderTopWidth: 1.5, borderColor: p.ink, paddingHorizontal: 14, paddingVertical: 8 }} accessible accessibilityLabel={total === null ? `${running} points from ${scored} nights` : `Week total ${total} out of 500`}>
        <T v="label" style={{ flexShrink: 1 }}>{total === null ? `${scored} of 5 nights in` : 'Week total'}</T>
        <T v="figure" num>
          {total ?? running}
          <T v="strong" c="muted" num>{`\u00a0/\u00a0${total === null ? scored * 100 : 500}`}</T>
        </T>
      </View>
    </View>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ paddingVertical: 5 }}>
      <T v="tiny" c="muted" center maxFontSizeMultiplier={1.1} style={{ fontSize: 12 }}>{label}</T>
      <T v="label" num center maxFontSizeMultiplier={1.15} style={{ fontSize: 13 }} numberOfLines={1}>{value}</T>
    </View>
  );
}
