import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { experimentView } from '@/domain/experiment.ts';
import { adherence, bedtimeShift, energyCounts, inBedVsPlan, meanSleep, naps, nightsByWake, strongestPair, timing, type Comparison } from '@/domain/stats.ts';
import { addDays, fmtClock, fmtDate, fmtDuration, fmtGap, fmtMinutesClock, fmtRange } from '@/domain/time.ts';
import { ENERGY, plural } from '@/features/words.ts';
import { useClock, useData } from '@/store/store';
import { Button, IconButton, Row, Section, Segments } from '@/ui/kit';
import { NightsPlot, sayNight, SpreadPlot, type PlotMode } from '@/ui/plots';
import { TabScreen } from '@/ui/screen';
import { T } from '@/ui/text';
import { series, usePalette } from '@/ui/theme';

export default function Patterns() {
  const data = useData();
  const router = useRouter();
  const { today } = useClock();
  const p = usePalette();
  const [range, setRange] = useState<'7' | '28'>('7');
  const [mode, setMode] = useState<PlotMode>('timing');
  const [asList, setAsList] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const from = addDays(today, 1 - Number(range));
  const nights = nightsByWake(data, from, today);
  const avg = meanSleep(nights);
  const latest = [...nights].reverse().find((n) => n.log) ?? nights.at(-1)!;
  const index = Math.max(0, nights.findIndex((n) => n.eveningId === (picked ?? latest.eveningId)));
  const night = nights.some((n) => n.eveningId === picked) ? nights[index]! : latest;
  const at = nights.indexOf(night);

  if (Object.values(data.logs).every((l) => l.kind === 'nap'))
    return (
      <TabScreen>
        <T v="title" heading style={{ marginTop: 14 }}>Your week will take shape here.</T>
        <T c="muted" style={{ marginTop: 10, marginBottom: 20 }}>
          Seven nights at a glance, how steady your bedtime is, and how road nights compare with home ones. It starts with one log.
        </T>
        <Button label="Log last night" onPress={() => router.push('/log')} />
        {comparison(null)}
        {experiments(null)}
      </TabScreen>
    );

  const shift = bedtimeShift(nights);
  const kept = adherence(data, nights);
  const bed = inBedVsPlan(data, nights);
  const time = timing(nights);
  const energy = energyCounts(nights);
  const napList = naps(data, from, today);
  const napTotal = napList.reduce((s, n) => s + (n.sleepMinutes ?? 0), 0);
  const pair = strongestPair(data, addDays(today, -28), addDays(today, -1));
  const demo = Object.values(data.logs).some((l) => l.source === 'demo');

  return (
    <TabScreen>
      <Segments label="Range" options={[{ value: '7', label: '7 nights' }, { value: '28', label: '28 nights' }]} value={range} onChange={(r) => setRange(r)} />
      <View style={{ paddingTop: 18, gap: 2 }}>
        <T v="figure" heading num>{avg.value === null ? 'No sleep times' : fmtDuration(avg.value)}</T>
        <T c="muted" num>
          Average estimated sleep, {fmtRange(from, today)}. {avg.n} of {avg.of} nights{avg.n < avg.of ? `, ${avg.of - avg.n} missing` : ''}.
        </T>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', marginTop: 14, marginBottom: 8 }}>
        <Segments label="Plot" options={[{ value: 'timing', label: 'When' }, { value: 'duration', label: 'How long' }]} value={mode} onChange={setMode} />
        <Button kind="quiet" label={asList ? 'Show plot' : 'Show list'} onPress={() => setAsList(!asList)} />
      </View>
      {asList ? (
        <View>
          {[...nights].reverse().map((n) => (
            <Row
              key={n.eveningId}
              label={sayNight(n)}
              left={`Into ${fmtDate(n.wakeDate)}`}
              detail={n.log?.asleepAt != null && n.log.wokeAt != null ? `${fmtClock(n.log.asleepAt, n.log.zone)} to ${fmtClock(n.log.wokeAt, n.log.zone)}` : n.log ? 'No clock times' : 'No record'}
              right={n.log?.sleepMinutes != null ? fmtDuration(n.log.sleepMinutes) : ''}
              onPress={() => router.push(`/night/${n.eveningId}`)}
            />
          ))}
        </View>
      ) : (
        <>
          <NightsPlot nights={nights} mode={mode} selected={night.eveningId} onSelect={setPicked} />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, backgroundColor: p.raised, borderRadius: 8, paddingVertical: 4 }}>
            <IconButton icon="back" label="Earlier night" disabled={at <= 0} onPress={() => setPicked(nights[at - 1]!.eveningId)} />
            <Pressable accessibilityRole="button" accessibilityLabel={`${sayNight(night)}. Open this night`} accessibilityLiveRegion="polite" onPress={() => router.push(`/night/${night.eveningId}`)} style={{ flex: 1, minHeight: 64, justifyContent: 'center', alignItems: 'center' }}>
              <T v="strong" num center>
                Into {fmtDate(night.wakeDate)}{night.log?.sleepMinutes != null ? `, ${fmtDuration(night.log.sleepMinutes)}` : ''}
              </T>
              <T v="small" c="muted" num center>
                {night.log ? (night.log.asleepAt !== null && night.log.wokeAt !== null ? `${fmtClock(night.log.asleepAt, night.log.zone)} to ${fmtClock(night.log.wokeAt, night.log.zone)}` : 'No clock times') : 'No record'}
              </T>
              <T v="small" c="accent" center style={{ textDecorationLine: 'underline' }}>
                {[...night.tags.map((t) => data.tagDefs[t]?.label), night.log ? 'Open night' : 'Log it'].filter(Boolean).join(' · ')}
              </T>
            </Pressable>
            <IconButton icon="next" label="Later night" disabled={at >= nights.length - 1} onPress={() => setPicked(nights[at + 1]!.eveningId)} />
          </View>
          {nights.some((n) => n.log && (mode === 'timing' ? n.log.asleepAt === null : n.log.sleepMinutes === null)) ? (
            <T v="small" c="muted">An open circle is a logged night without {mode === 'timing' ? 'clock times' : 'a duration'}.</T>
          ) : null}
        </>
      )}

      <View style={{ height: 18 }} />
      {comparison(pair)}

      <Section style={{ gap: 0 }}>
        <T v="head" heading>Three different questions</T>
        <T v="small" c="muted" style={{ marginBottom: 8 }}>They can disagree, so they never get rolled into one score.</T>
        <Measure title="How long?" value={avg.value === null ? null : fmtDuration(avg.value)} detail={`Average estimated sleep, ${avg.n} of ${avg.of} nights`} />
        <Measure title="How steady?" value={shift.value === null ? null : `${Math.round(shift.value)} min`} detail={`Typical bedtime shift from one night to the next, ${shift.n} of ${shift.of} pairs`} />
        <Measure title="As planned?" value={kept.value === null ? null : `${kept.value} of ${kept.n}`} detail={kept.n ? `Tried to sleep within 15 minutes of plan, or earlier. ${plural(kept.of - kept.n, 'night')} had no plan or no time` : 'Needs a saved plan and a bedtime for the same night'} last />
      </Section>

      <Section>
        <T v="head" heading>
          {time.shift === null ? 'Weeknights and weekends' : Math.abs(time.shift) < 10 ? 'Weekends keep your weeknight hours.' : `Weekend bedtimes run ${fmtGap(time.shift)} ${time.shift > 0 ? 'later' : 'earlier'}.`}
        </T>
        <Grid
          head={['Median', 'Sun to Thu', 'Fri and Sat']}
          rows={[
            ['Tried to sleep', time.week.bed === null ? 'None' : fmtMinutesClock(time.week.bed), time.weekend.bed === null ? 'None' : fmtMinutesClock(time.weekend.bed)],
            ['Woke up', time.week.wake === null ? 'None' : fmtMinutesClock(time.week.wake), time.weekend.wake === null ? 'None' : fmtMinutesClock(time.weekend.wake)],
            ['Nights with a time', `${time.week.bedN} of ${time.week.of}`, `${time.weekend.bedN} of ${time.weekend.of}`],
          ]}
        />
      </Section>

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>In bed, planned and actual</T>
        {bed.n ? (
          <>
            <Row left="Planned" right={fmtDuration(bed.planned!)} />
            <Row left="Actual" detail="From trying to sleep until waking up" right={fmtDuration(bed.actual!)} last />
          </>
        ) : null}
        <T v="small" c="muted">{bed.n} of {bed.of} nights have a plan, a bedtime and a wake time.</T>
      </Section>

      <Section>
        <T v="head" heading>Morning energy</T>
        {energy.n ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {ENERGY.map((e) => (
              <View key={e.value} style={{ flex: 1 }} accessible accessibilityLabel={`${e.label}, ${plural(energy[e.value], 'morning')}`}>
                <T v="figure" num>{energy[e.value]}</T>
                <T v="small" c="muted">{e.label}</T>
              </View>
            ))}
          </View>
        ) : null}
        <T v="small" c="muted">{energy.n} of {energy.of} mornings rated.</T>
      </Section>

      <Section style={{ gap: 4 }}>
        <T v="head" heading>Naps</T>
        <T>{napList.length ? `${plural(napList.length, 'nap')}, ${fmtDuration(napTotal)} in all.` : 'None recorded in this range.'}</T>
        <T v="small" c="muted">Kept out of every overnight number above.</T>
      </Section>

      {experiments(pair)}
      <T v="small" c="muted">{demo ? 'Includes synthetic demo records. ' : ''}Based on what was entered by hand. Estimates, not measurements.</T>
    </TabScreen>
  );

  function comparison(found: Comparison | null) {
    return (
      <Section>
        <T v="head" heading>{found?.gap ? `${fmtGap(found.gap)} ${found.gap < 0 ? 'less' : 'more'} on “${data.tagDefs[found.b.tagId]!.label}” nights` : 'Compare similar nights'}</T>
        {found?.gap ? (
          <>
            <SpreadPlot sides={[{ label: data.tagDefs[found.a.tagId]!.label, side: found.a, color: series.a }, { label: data.tagDefs[found.b.tagId]!.label, side: found.b, color: series.b }]} />
            <T v="small" c="muted">
              The 28 nights before last night, {fmtRange(found.from, found.to)}. Each dot is one night, the line is the average. {plural(found.untagged, 'night')} had no label.
            </T>
          </>
        ) : (
          <T c="muted">Two labels with at least four measured nights each will show up here side by side.</T>
        )}
        <Button label={found?.gap ? 'Look closer or pick other labels' : 'Choose labels'} icon="next" style={{ justifyContent: 'space-between' }} onPress={() => router.push(found?.gap ? { pathname: '/compare', params: { a: found.a.tagId, b: found.b.tagId } } : '/compare')} />
      </Section>
    );
  }

  function experiments(found: Comparison | null) {
    const running = Object.values(data.experiments).find((e) => e.status === 'running');
    const done = Object.values(data.experiments).filter((e) => e.status === 'finished').sort((a, b) => b.createdAt - a.createdAt);
    return (
        <Section style={{ gap: 8 }}>
          <T v="head" heading>Five-night experiments</T>
          {running ? (
            <Row left={running.change} detail={`Running. ${experimentView(data, running, today).answered} of 5 nights answered`} onPress={() => router.push(`/experiment/${running.id}`)} />
          ) : (
            <>
              <T c="muted">Change one thing on five similar nights, then look at them next to the ones before.</T>
              <Button kind="outline" label="Set one up" onPress={() => router.push(found?.gap ? { pathname: '/experiment/new', params: { tag: found.gap < 0 ? found.b.tagId : found.a.tagId } } : '/experiment/new')} />
            </>
          )}
          {done.map((e) => (
            <Row key={e.id} left={e.change} detail={`Finished. You chose to ${e.verdict}`} onPress={() => router.push(`/experiment/${e.id}`)} />
          ))}
        </Section>
    );
  }
}

function Measure({ title, value, detail, last }: { title: string; value: string | null; detail: string; last?: boolean }) {
  return <Row left={title} detail={detail} right={<T v="head" num style={{ textAlign: 'right' }}>{value ?? 'Not yet'}</T>} last={last} />;
}

function Grid({ head, rows }: { head: string[]; rows: string[][] }) {
  const p = usePalette();
  return (
    <View role="table">
      {[head, ...rows].map((r, i) => (
        <View key={r[0]} role="row" style={{ flexDirection: 'row', gap: 10, paddingVertical: 9, borderBottomWidth: i === rows.length ? 0 : 1, borderColor: p.line }}>
          {r.map((cell, j) => (
            <T key={j} role={i === 0 ? 'columnheader' : 'cell'} v={i === 0 ? 'small' : j === 0 ? 'small' : 'strong'} c={i === 0 || j === 0 ? 'muted' : 'ink'} num style={{ flex: j === 0 ? 1.15 : 1, textAlign: j === 0 ? 'left' : 'right' }}>
              {cell}
            </T>
          ))}
        </View>
      ))}
    </View>
  );
}
