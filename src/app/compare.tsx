import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { defaultInput, savedPlan, wakeClockFor } from '@/domain/plan.ts';
import { compare, MIN_PER_SIDE, wakeClock, type Side } from '@/domain/stats.ts';
import { addDays, clockToMinutes, fmtDate, fmtDuration, fmtGap, fmtMinutesClock, fmtRange } from '@/domain/time.ts';
import { energyWord, plural } from '@/features/words.ts';
import { useClock, useData } from '@/store/store';
import { Button, Choices, Note, Row, Section, SwitchRow } from '@/ui/kit';
import { SpreadPlot } from '@/ui/plots';
import { SubScreen } from '@/ui/screen';
import { T } from '@/ui/text';
import { series } from '@/ui/theme';

export default function Compare() {
  const data = useData();
  const router = useRouter();
  const params = useLocalSearchParams<{ a?: string; b?: string }>();
  const { today, tonight } = useClock();
  const defs = Object.values(data.tagDefs);
  const known = (id?: string) => (id && data.tagDefs[id] ? id : null);
  const [a, setA] = useState(known(params.a) ?? defs[0]?.id ?? '');
  const [b, setB] = useState(known(params.b) ?? defs.find((d) => d.id !== a)?.id ?? '');
  const [narrow, setNarrow] = useState(false);
  const [choosing, setChoosing] = useState(!params.a);

  if (defs.length < 2 || !data.tagDefs[a] || !data.tagDefs[b])
    return <SubScreen title="Compare nights"><T c="muted">You need at least two labels. Add them when you log a morning.</T></SubScreen>;

  const wake = clockToMinutes(wakeClockFor(defaultInput(data, tonight)))!;
  const c = compare(data, { from: addDays(today, -28), to: addDays(today, -1), tagA: a, tagB: b, nearWake: narrow ? wake : null });
  const [A, B] = [data.tagDefs[a]!.label, data.tagDefs[b]!.label];
  const matched = [...c.b.nights].reverse();

  return (
    <SubScreen title={c.gap === null ? `${B} and ${A}` : Math.abs(c.gap) < 5 ? `${B} and ${A} nights look alike` : `${fmtGap(c.gap)} ${c.gap < 0 ? 'less' : 'more'} on ${B} nights`}>
      <T c="muted" num>{fmtRange(c.from, c.to)}, the 28 nights before last night.</T>
      <Section first>
        <SpreadPlot sides={[{ label: A, side: c.a, color: series.a }, { label: B, side: c.b, color: series.b }]} />
        {!c.enough ? (
          <Note>
            {`Not enough to compare yet. Each label needs ${MIN_PER_SIDE} measured nights. ${A} has ${c.a.measured.length}, ${B} has ${c.b.measured.length}.`}
          </Note>
        ) : null}
        <SwitchRow label={`Only nights with a similar wake-up`} detail={`Woke within an hour of ${fmtMinutesClock(wake)}, your next planned wake-up`} value={narrow} onChange={setNarrow} />
        {choosing ? (
          <View style={{ gap: 10 }}>
            <T v="label">First label</T>
            <Choices label="First label" options={defs.filter((d) => d.id !== b).map((d) => ({ value: d.id, label: d.label }))} value={a} onChange={setA} />
            <T v="label">Second label</T>
            <Choices label="Second label" options={defs.filter((d) => d.id !== a).map((d) => ({ value: d.id, label: d.label }))} value={b} onChange={setB} />
          </View>
        ) : (
          <Button kind="quiet" label="Compare other labels" onPress={() => setChoosing(true)} />
        )}
      </Section>

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>What’s counted</T>
        <Row left={A} detail={energyLine(c.a)} right={`${c.a.measured.length} of ${c.a.nights.length} measured`} />
        <Row left={B} detail={energyLine(c.b)} right={`${c.b.measured.length} of ${c.b.nights.length} measured`} />
        <Row left="No label" right={plural(c.untagged, 'night')} />
        {c.both ? <Row left="Had both labels, left out" right={plural(c.both, 'night')} /> : null}
        {narrow ? <Row left="Left out by wake time" detail="Different or unrecorded wake-up" right={plural(c.narrowedOut, 'night')} /> : null}
        <Row left="No record" right={plural(c.missingDays, 'night')} last />
        <T v="small" c="muted" style={{ marginTop: 8 }}>
          Plain averages of estimated sleep. Travel, game times and early classes all mix together here, so this shows a difference, not its cause.
        </T>
      </Section>

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>{B} nights, latest first</T>
        <T v="small" c="muted">Matched because they carry the “{B}” label{narrow ? ` and you woke within an hour of ${fmtMinutesClock(wake)}` : ''}.</T>
        {matched.map((n) => {
          const plan = savedPlan(data, n.eveningId);
          const w = wakeClock(n.log);
          return (
            <View key={n.eveningId}>
              <Row
                left={`Into ${fmtDate(n.wakeDate)}`}
                detail={[`Energy: ${energyWord(n.log!.energy).toLowerCase()}`, w === null ? 'wake-up not recorded' : `up at ${fmtMinutesClock(w)}`].join(', ')}
                right={n.log!.sleepMinutes === null ? 'No time' : fmtDuration(n.log!.sleepMinutes)}
                onPress={() => router.push(`/night/${n.eveningId}`)}
                last={!!plan || n === matched.at(-1)}
              />
              {plan ? (
                <Button kind="outline" style={{ marginBottom: 14 }} label={`Reuse ${fmtDuration(plan.input.windDownMin)} wind-down, ${fmtDuration(plan.input.inBedMin)} in bed`} onPress={() => router.push({ pathname: '/tonight', params: { reuse: n.eveningId, evening: tonight } })} />
              ) : null}
            </View>
          );
        })}
        {matched.length === 0 ? <T style={{ marginTop: 10 }}>No matching nights in this window.</T> : null}
        {matched.some((n) => !savedPlan(data, n.eveningId)) ? <T v="small" c="muted" style={{ marginTop: 8 }}>Nights without a saved plan have no routine to reuse.</T> : null}
      </Section>

      <Section>
        <T v="head" heading>Try one change</T>
        <T c="muted">Pick something to do differently on the next five {B} nights and see how they sit next to these.</T>
        <Button label="Set up an experiment" icon="next" style={{ justifyContent: 'space-between' }} onPress={() => router.push({ pathname: '/experiment/new', params: { tag: b } })} />
        {data.settings.replays >= 1 ? <Button kind="quiet" label={`Set this up for every ${B} night?`} onPress={() => router.push('/concept')} /> : null}
      </Section>
    </SubScreen>
  );
}

function energyLine(s: Side): string {
  return s.energy.n ? `Drained ${s.energy.drained}, okay ${s.energy.okay}, rested ${s.energy.rested}` : 'No energy ratings';
}
