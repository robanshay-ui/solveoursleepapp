import { View } from 'react-native';

import { addDays, dateAt, fmtClock, fmtWeekday, resolveEvening, resolveLocal, type Resolved } from '@/domain/time.ts';
import { Choices, TimeField } from '@/ui/kit';
import { T } from '@/ui/text';

/** A typed clock time plus which copy to use when clocks go back. */
export type ClockValue = { clock: string; later: boolean };

/** Bedtimes belong to the evening. Wake times always belong to the next calendar date. */
export function resolveValue(eveningId: string, v: ClockValue, zone: string, side: 'evening' | 'morning'): Resolved {
  return side === 'evening' ? resolveEvening(eveningId, v.clock, zone) : resolveLocal(addDays(eveningId, 1), v.clock, zone);
}
export function instantOf(eveningId: string, v: ClockValue, zone: string, side: 'evening' | 'morning'): number | null {
  const r = resolveValue(eveningId, v, zone, side);
  return r.kind === 'ok' ? r.at : r.kind === 'repeated' ? (v.later ? r.later : r.at) : null;
}

export function ClockInput({ label, eveningId, zone, value, onChange, side }: { label: string; eveningId: string; zone: string; value: ClockValue; onChange: (v: ClockValue) => void; side: 'evening' | 'morning' }) {
  const r = resolveValue(eveningId, value, zone, side);
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, marginLeft: -10 }}>
        <TimeField label={label} value={value.clock} onChange={(clock) => onChange({ clock, later: false })} />
        {r.kind === 'ok' ? (
          <T v="small" c="muted" num>
            {fmtWeekday(dateAt(r.at, zone))} {fmtClock(r.at, zone)}
          </T>
        ) : null}
      </View>
      {r.kind === 'gap' ? (
        <T v="small" c="accent">Clocks jumped ahead that night, so this time never happened. Pick another.</T>
      ) : r.kind === 'repeated' ? (
        <View style={{ gap: 6 }}>
          <T v="small">Clocks went back, so {fmtClock(r.at, zone)} happened twice. Which one?</T>
          <Choices label={`${label}, which one`} options={[{ value: 'first', label: 'The first' }, { value: 'later', label: 'The second' }]} value={value.later ? 'later' : 'first'} onChange={(x) => onChange({ ...value, later: x === 'later' })} />
        </View>
      ) : null}
    </View>
  );
}
