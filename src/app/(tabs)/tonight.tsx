import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { cancelPlan, savePlan } from '@/domain/actions.ts';
import { computePlan, defaultInput, reuseRoutine, revisions, savedPlan, wakeClockFor, type PlanProblem } from '@/domain/plan.ts';
import type { PlanInput } from '@/domain/types.ts';
import { addDays, fmtClock, fmtDate, fmtDuration, fmtMinutesClock, clockToMinutes, fmtWeekday, fmtWeekdayLong } from '@/domain/time.ts';
import { ZonePicker } from '@/features/zone-picker.tsx';
import { patchSettings, update, useClock, useData } from '@/store/store';
import { Button, Choices, Field, Input, Note, Row, Section, Segments, Stepper, TimeField } from '@/ui/kit';
import { Landscape } from '@/ui/landscape';
import { NightRibbon } from '@/ui/ribbon';
import { TabScreen } from '@/ui/screen';
import { T } from '@/ui/text';
import { dusk, GUTTER, usePalette, useTextScale } from '@/ui/theme';

const PROBLEMS: Record<PlanProblem, string> = {
  'wake-gap': 'Clocks jump ahead that morning, so this wake time doesn’t exist. Pick an earlier or later one.',
  'late-gap': 'Clocks jump ahead that night, so the late arrival time doesn’t exist.',
  'late-after-wake': 'The late arrival lands after you need to be up.',
  invalid: 'One of these times isn’t valid.',
};

export default function Tonight() {
  const { tonight } = useClock();
  const params = useLocalSearchParams<{ evening?: string; reuse?: string }>();
  const [picked, setPicked] = useState<string | null>(null);
  const asked = params.evening && params.evening >= tonight ? params.evening : null;
  const wanted = picked ?? asked;
  const evening = wanted && wanted >= tonight ? wanted : tonight;
  return (
    <TabScreen palette={dusk} hero={<Header evening={evening} tonight={tonight} />}>
      <EveningStrip evening={evening} tonight={tonight} onPick={setPicked} />
      <Planner key={evening} evening={evening} tonight={tonight} reuse={params.reuse} />
    </TabScreen>
  );
}

function Header({ evening, tonight }: { evening: string; tonight: string }) {
  const data = useData();
  const plan = savedPlan(data, evening);
  const scale = useTextScale();
  return (
    <Landscape height={scale > 1 ? 292 : 250} mood="dusk" sun={plan ? 0.12 : 0.5}>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 6 }}>
        <T v="label" c="muted">{evening === tonight ? 'Tonight' : `${fmtWeekdayLong(evening)} night`}, {fmtDate(evening)}</T>
        <T v="title" heading style={{ maxWidth: 310 }}>{plan ? `Wind down at ${fmtClock(plan.windDownAt, plan.input.zone)}.` : 'Work back from the morning.'}</T>
      </View>
    </Landscape>
  );
}

function EveningStrip({ evening, tonight, onPick }: { evening: string; tonight: string; onPick: (e: string) => void }) {
  const data = useData();
  const p = usePalette();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -GUTTER, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 6, paddingTop: 16 }}>
      {Array.from({ length: 7 }, (_, i) => addDays(tonight, i)).map((e) => {
        const on = e === evening;
        const saved = !!savedPlan(data, e);
        return (
          <Pressable key={e} accessibilityRole="button" accessibilityState={{ selected: on }} aria-pressed={on} accessibilityLabel={`${e === tonight ? 'Tonight' : fmtDate(e)}${saved ? ', planned' : ''}`} onPress={() => onPick(e)} style={{ minWidth: 50, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: on ? p.raised : 'transparent', paddingHorizontal: 6 }}>
            <T v="tiny" c={on ? 'ink' : 'muted'} maxFontSizeMultiplier={1.3}>{fmtWeekday(e)}</T>
            <T v="strong" num maxFontSizeMultiplier={1.3}>{Number(e.slice(8))}</T>
            <View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: saved ? p.accent : 'transparent' }} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Planner({ evening, tonight, reuse }: { evening: string; tonight: string; reuse?: string }) {
  const data = useData();
  const router = useRouter();
  const { now } = useClock();
  const stored = data.plans[evening];
  const [input, setInput] = useState<PlanInput>(() => defaultInput(data, evening));
  const [status, setStatus] = useState('');
  const c = computePlan(input);
  const saved = stored?.status === 'saved';
  const prior = reuse ? savedPlan(data, reuse) : null;
  const [reuseDone, setReuseDone] = useState(false);

  /** Valid edits are kept as you go: a draft stays a draft, a saved plan stays saved. */
  const edit = (patch: Partial<PlanInput>, copied: string | null = null) => {
    const next = { ...input, ...patch };
    setInput(next);
    setStatus('');
    if (computePlan(next).ok) void update((d) => savePlan(d, next, d.plans[evening]?.status === 'saved' ? 'saved' : 'draft', now, copied));
  };
  const commit = async () => {
    const ok = await update((d) => ({ ...savePlan(d, input, 'saved', now), settings: { ...d.settings, inBedMin: input.inBedMin, windDownMin: input.windDownMin } }));
    setStatus(ok ? 'Saved on this device. No alarm is set.' : 'This could not be saved. Try again.');
  };

  const locks = Object.values(data.slates).flatMap((s) => (data.memberships[s.leagueId]?.leftAt ? [] : (s.locked?.nights ?? []).filter((n) => n.night === evening).map((n) => ({ ...n, name: data.leagues[s.leagueId]?.name ?? 'League', id: s.leagueId }))));

  return (
    <View>
      {prior && !reuseDone ? (
        <View style={{ marginTop: 18 }}>
          <Note>
            <T v="strong">Reuse the timing from {fmtDate(addDays(prior.input.eveningId, 1))}?</T>
            <T v="small">
              {fmtDuration(prior.input.inBedMin)} in bed after {fmtDuration(prior.input.windDownMin)} of wind-down. Your {fmtMinutesClock(clockToMinutes(wakeClockFor(input))!)} wake-up stays where it is.
            </T>
            <View style={{ flexDirection: 'row', gap: 18, flexWrap: 'wrap' }}>
              <Button
                kind="quiet"
                label="Use this timing"
                onPress={() => {
                  edit(reuseRoutine(input, prior.input), prior.id);
                  void patchSettings({ replays: data.settings.replays + 1 });
                  setReuseDone(true);
                  setStatus('Timing copied. Wake-up unchanged.');
                }}
              />
              <Button kind="quiet" label="No thanks" onPress={() => setReuseDone(true)} />
            </View>
          </Note>
        </View>
      ) : null}

      {c.ok ? (
        <Section first style={{ gap: 0 }}>
          <NightRibbon zone={input.zone} windDownAt={c.windDownAt} lightsOutAt={c.lightsOutAt} wakeAt={c.wakeAt} lateAt={c.lateAt} conflict={!!c.conflict} inBedMin={input.inBedMin} onInBed={(m) => edit({ inBedMin: m })} min={240} max={660} />
          {[
            { at: c.windDownAt, label: 'Wind down', detail: `${fmtDuration(input.windDownMin)} to put things away` },
            { at: c.lightsOutAt, label: 'Lights out', detail: `${fmtDuration(input.inBedMin)} in bed, some of it awake` },
            ...(c.lateAt !== null ? [{ at: c.lateAt, label: input.lateEvent!.label || 'Late arrival', detail: c.conflict ? 'Clashes with the plan above' : 'Fits before wind-down', hot: !!c.conflict }] : []),
            { at: c.wakeAt, label: 'Up', detail: input.obligation ? `${fmtDuration(input.obligation.bufferMin)} to get ready` : fmtDate(addDays(evening, 1)) },
            ...(c.obligationAt !== null ? [{ at: c.obligationAt, label: input.obligation!.label || 'First obligation', detail: 'Stays exactly where you put it' }] : []),
          ]
            .sort((a, b) => a.at - b.at)
            .map((r, i, all) => (
              <Row key={r.label + i} left={<T v="strong" c={'hot' in r && r.hot ? 'accent' : 'ink'}>{r.label}</T>} detail={r.detail} right={<T v="head" num c={'hot' in r && r.hot ? 'accent' : 'ink'}>{fmtClock(r.at, input.zone)}</T>} last={i === all.length - 1} />
            ))}
        </Section>
      ) : (
        <View style={{ marginTop: 20 }}><Note tone="alert">{PROBLEMS[c.problem]}</Note></View>
      )}

      {c.ok && c.conflict ? (
        <Note tone="alert">
          <T v="strong">
            {input.lateEvent!.label || 'Your late arrival'} runs {c.conflict.intoWindDown} minutes into wind-down{c.conflict.intoSleep > 0 ? `, ${c.conflict.intoSleep} past lights out` : ''}.
          </T>
          <T v="small">Nothing has been moved. You can fit the plan around it, leave it as is, or cancel tonight’s plan.</T>
          {revisions(input).map((r) => {
            const n = computePlan(r.input);
            if (!n.ok) return null;
            return (
              <Button
                key={r.id}
                kind="outline"
                label={r.id === 'shorter-wind-down' ? `Shorten wind-down to ${fmtDuration(r.input.windDownMin)}` : `Lights out at ${fmtClock(n.lightsOutAt, input.zone)}, ${fmtDuration(r.input.inBedMin)} in bed`}
                onPress={() => edit(r.input)}
              />
            );
          })}
        </Note>
      ) : null}

      {c.ok && c.repeatedWake ? (
        <Note>
          <T v="small">Clocks go back that morning, so {fmtClock(c.repeatedWake.first, input.zone)} happens twice.</T>
          <Choices label="Which wake time" options={[{ value: 'first', label: 'The first' }, { value: 'later', label: 'The second' }]} value={input.useLaterWake ? 'later' : 'first'} onChange={(v) => edit({ useLaterWake: v === 'later' })} />
        </Note>
      ) : null}

      {locks.map((l) => (
        <View key={l.id} style={{ marginTop: 14 }}>
          <Note>
            <T v="small">
              Your {l.name} target of {fmtClock(l.target, l.zone)} is locked. Changes here only affect your own plan.
            </T>
            <Button kind="quiet" label="Open the score sheet" onPress={() => router.push(`/league/${l.id}`)} />
          </Note>
        </View>
      ))}

      <View style={{ marginTop: 18, gap: 10 }}>
        {!saved ? <Button label={evening === tonight ? 'Use this plan tonight' : `Save ${fmtWeekdayLong(evening)}’s plan`} disabled={!c.ok} onPress={commit} /> : null}
        <T v="small" c="muted" accessibilityLiveRegion="polite" role="status">
          {status || (saved ? 'Saved. Edits below are kept as you make them. No alarm is set.' : stored?.status === 'draft' ? 'Draft kept on this device. No alarm will be set.' : 'No alarm will be set.')}
        </T>
      </View>

      <Section style={{ marginTop: 10, gap: 4 }}>
        <T v="head" heading>What the morning needs</T>
        <Segments
          label="Start from"
          options={[{ value: 'wake', label: 'Wake time' }, { value: 'obligation', label: 'First obligation' }]}
          value={input.obligation ? 'obligation' : 'wake'}
          onChange={(v) => edit(v === 'wake' ? { wakeClock: wakeClockFor(input), obligation: null } : { obligation: input.obligation ?? { label: '', clock: '09:00', bufferMin: 45 } })}
        />
        {input.obligation ? (
          <>
            <View style={{ paddingVertical: 10, gap: 6 }}>
              <T v="strong">What is it?</T>
              <Input label="First obligation" value={input.obligation.label} onChange={(label) => edit({ obligation: { ...input.obligation!, label } })} placeholder="Lift, class, shift" maxLength={24} />
            </View>
            <Field label="Starts at">
              <TimeField label="Starts at" value={input.obligation.clock} onChange={(clock) => edit({ obligation: { ...input.obligation!, clock }, useLaterWake: false })} />
            </Field>
            <Field label="Time to get ready" detail="Up to walking in">
              <Stepper label="Time to get ready" value={input.obligation.bufferMin} step={5} min={5} max={240} onChange={(bufferMin) => edit({ obligation: { ...input.obligation!, bufferMin }, useLaterWake: false })} />
            </Field>
          </>
        ) : (
          <Field label="Wake up">
            <TimeField label="Wake up" value={input.wakeClock} onChange={(wakeClock) => edit({ wakeClock, useLaterWake: false })} />
          </Field>
        )}
      </Section>

      <Section style={{ gap: 4 }}>
        <T v="head" heading>What the night needs</T>
        <Field label="Time in bed">
          <Stepper label="Time in bed" value={input.inBedMin} step={15} min={180} max={720} onChange={(inBedMin) => edit({ inBedMin })} />
        </Field>
        <Field label="Wind-down">
          <Stepper label="Wind-down" value={input.windDownMin} step={5} min={5} max={120} onChange={(windDownMin) => edit({ windDownMin })} />
        </Field>
        {input.lateEvent ? (
          <View style={{ paddingVertical: 10, gap: 6 }}>
            <T v="strong">Something that runs late</T>
            <Input label="Late event" value={input.lateEvent.label} onChange={(label) => edit({ lateEvent: { ...input.lateEvent!, label } })} placeholder="Bus back, closing shift" maxLength={24} />
            <Field label="Done by" last>
              <TimeField label="Late event done by" value={input.lateEvent.clock} onChange={(clock) => edit({ lateEvent: { ...input.lateEvent!, clock } })} />
            </Field>
            <Button kind="danger" label="Remove it" onPress={() => edit({ lateEvent: null })} />
          </View>
        ) : (
          <Button kind="quiet" icon="plus" label="Add something that runs late" onPress={() => edit({ lateEvent: { label: '', clock: '23:00' } })} />
        )}
        <ZonePicker value={input.zone} onChange={(zone) => edit({ zone, useLaterWake: false })} />
      </Section>

      {stored && stored.status !== 'cancelled' ? (
        <Button
          kind="danger"
          label={saved ? 'Cancel this plan' : 'Discard this draft'}
          onPress={() => {
            void update((d) => cancelPlan(d, evening, now));
            setInput(defaultInput({ ...data, plans: {} }, evening));
            setStatus('Plan cancelled. Your record of the night can still be logged.');
          }}
        />
      ) : null}
    </View>
  );
}
