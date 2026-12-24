import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { addTag, answerExperiment, checkLog, estimate, saveLog, type LogError, type LogInput } from '@/domain/actions.ts';
import { experimentFor } from '@/domain/experiment.ts';
import { savedPlan } from '@/domain/plan.ts';
import { overnight, typicalBedtime } from '@/domain/stats.ts';
import type { Energy, TimeReport } from '@/domain/types.ts';
import { addDays, clockAt, fmtDuration, fmtWeekdayLong, fmtDate, isDate, minutesToClock } from '@/domain/time.ts';
import { ClockInput, instantOf, type ClockValue } from '@/features/clock-value.tsx';
import { ENERGY } from '@/features/words.ts';
import { update, useClock, useData } from '@/store/store';
import { Button, Choices, Field, Input, Note, Section, Segments, Stepper, Toggles } from '@/ui/kit';
import { SubScreen, useGoBack } from '@/ui/screen';
import { T } from '@/ui/text';

type Kind = 'exact' | 'approx' | 'unknown';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'exact', label: 'Exact' },
  { value: 'approx', label: 'About' },
  { value: 'unknown', label: 'Don’t know' },
];
const ERRORS: Record<LogError | 'clock', string> = {
  empty: 'Add at least one thing before saving.',
  'wake-before-sleep': 'Waking up has to come after falling asleep. Check am and pm.',
  'awake-too-long': 'Awake time is longer than the whole night.',
  'too-long': 'That adds up to more than 18 hours. Check am and pm.',
  'attempt-after-wake': 'Trying to sleep has to come before waking up.',
  future: 'One of these times hasn’t happened yet.',
  clock: 'One of these times didn’t exist that night because clocks changed.',
};

export default function Log() {
  const params = useLocalSearchParams<{ evening?: string }>();
  const { today } = useClock();
  const latest = addDays(today, -1);
  const evening = params.evening && isDate(params.evening) && params.evening <= latest ? params.evening : latest;
  return <LogForm key={evening} evening={evening} />;
}

function LogForm({ evening }: { evening: string }) {
  const data = useData();
  const { now, zone: homeZone } = useClock();
  const back = useGoBack();
  const old = overnight(data, evening);
  const plan = savedPlan(data, evening);
  const zone = old?.zone ?? plan?.input.zone ?? homeZone;
  const exp = experimentFor(data, evening);

  const [start] = useState(() => {
    const usual = typicalBedtime(data, evening);
    const bed = plan ? clockAt(plan.lightsOutAt, zone) : usual !== null ? minutesToClock(Math.round(usual / 5) * 5) : '23:00';
    const at = (t: number | null | undefined, fallback: string): ClockValue => ({ clock: t == null ? fallback : clockAt(t, zone), later: false });
    const rep = (r: TimeReport | null | undefined) => (r && r.kind !== 'unknown' ? r.at : null);
    return {
      attempt: at(rep(old?.attempt), bed),
      away: at(rep(old?.putAway), plan ? clockAt(plan.windDownAt, zone) : bed),
      asleep: at(old?.asleepAt, bed),
      woke: at(old?.wokeAt, plan ? clockAt(plan.wakeAt, zone) : data.settings.defaultWake),
    };
  });
  const [attemptKind, setAttemptKind] = useState<Kind | null>(old?.attempt?.kind ?? null);
  const [attempt, setAttempt] = useState(start.attempt);
  const [awayKind, setAwayKind] = useState<Kind | null>(old?.putAway?.kind ?? null);
  const [away, setAway] = useState(start.away);
  const [mode, setMode] = useState<'times' | 'total' | 'skip'>(
    old ? (old.asleepAt !== null || old.wokeAt !== null ? 'times' : old.sleepMinutes !== null ? 'total' : 'skip') : 'times',
  );
  const [asleep, setAsleep] = useState(start.asleep);
  const [woke, setWoke] = useState(start.woke);
  const [sleepTouched, setSleepTouched] = useState(old?.asleepAt != null);
  const [awake, setAwake] = useState<number | null>(old?.awakeMinutes ?? null);
  const [total, setTotal] = useState(old?.sleepMinutes ?? 450);
  const [energy, setEnergy] = useState<Energy | null>(old?.energy ?? null);
  const [tags, setTags] = useState<string[]>(data.tagLinks[evening] ?? (exp && !old && data.tagDefs[exp.tagId] ? [exp.tagId] : []));
  const [did, setDid] = useState(exp?.nights.find((n) => n.eveningId === evening)?.did ?? null);
  const [newTag, setNewTag] = useState('');
  const [error, setError] = useState<string | null>(null);

  const report = (kind: Kind | null, v: ClockValue): TimeReport | null | 'bad' => {
    if (kind === null) return null;
    if (kind === 'unknown') return { kind };
    const at = instantOf(evening, v, zone, 'evening');
    return at === null ? 'bad' : { kind, at };
  };
  const asleepAt = mode === 'times' && sleepTouched ? instantOf(evening, asleep, zone, 'evening') : null;
  const wokeAt = mode === 'times' && sleepTouched ? instantOf(evening, woke, zone, 'morning') : null;
  const sum = mode === 'total' ? total : estimate({ asleepAt, wokeAt, awakeMinutes: awake, sleepMinutes: null });

  const submit = async () => {
    const a = report(attemptKind, attempt);
    const b = report(awayKind, away);
    if (a === 'bad' || b === 'bad' || (mode === 'times' && sleepTouched && (asleepAt === null || wokeAt === null))) return setError(ERRORS.clock);
    const input: LogInput = {
      eveningId: evening, zone, asleepAt, wokeAt, awakeMinutes: mode === 'times' && sleepTouched ? awake : null,
      sleepMinutes: mode === 'total' ? total : null, putAway: b, attempt: a, energy, tags,
    };
    const problem = checkLog(input, now);
    if (problem) return setError(ERRORS[problem]);
    const saved = await update((d) => {
      const next = saveLog(d, input, now);
      return exp ? answerExperiment(next, exp.id, evening, did) : next;
    });
    if (saved) back();
    else setError('This could not be saved on the device. Nothing was lost from this form. Try again.');
  };

  return (
    <SubScreen
      title={`${fmtWeekdayLong(evening)} night`}
      footer={
        <>
          {error ? <T v="small" c="accent" accessibilityLiveRegion="assertive" role="alert">{error}</T> : null}
          <Button label={old ? 'Save changes' : 'Save this morning'} onPress={submit} />
        </>
      }>
      <T c="muted">
        The night into {fmtDate(addDays(evening, 1))}. Everything here is optional.
      </T>

      <Section first>
        <T v="head" heading>When did you try to sleep?</T>
        <T v="small" c="muted">The moment you gave it a go. Falling asleep comes later and is asked separately.</T>
        <Choices label="Tried to sleep" options={KINDS} value={attemptKind} onChange={setAttemptKind} stretch />
        {attemptKind && attemptKind !== 'unknown' ? <ClockInput label="Tried to sleep" eveningId={evening} zone={zone} value={attempt} onChange={setAttempt} side="evening" /> : null}
      </Section>

      <Section>
        <T v="head" heading>When did you put things away?</T>
        <T v="small" c="muted">Phone, laptop, game, whatever kept you up.</T>
        <Choices label="Put things away" options={KINDS} value={awayKind} onChange={setAwayKind} stretch />
        {awayKind && awayKind !== 'unknown' ? <ClockInput label="Put things away" eveningId={evening} zone={zone} value={away} onChange={setAway} side="evening" /> : null}
      </Section>

      <Section>
        <T v="head" heading>About how long did you sleep?</T>
        <Segments label="How to enter sleep" options={[{ value: 'times', label: 'From times' }, { value: 'total', label: 'Just a total' }, { value: 'skip', label: 'Skip' }]} value={mode} onChange={setMode} />
        {mode === 'times' ? (
          sleepTouched ? (
            <View>
              <Part label="Fell asleep around">
                <ClockInput label="Fell asleep" eveningId={evening} zone={zone} value={asleep} onChange={setAsleep} side="evening" />
              </Part>
              <Part label="Woke up">
                <ClockInput label="Woke up" eveningId={evening} zone={zone} value={woke} onChange={setWoke} side="morning" />
              </Part>
              <Field label="Awake in between" last>
                <Stepper label="Awake time" value={awake ?? -5} step={5} min={-5} max={240} onChange={(v) => setAwake(v < 0 ? null : v)} format={(v) => (v < 0 ? 'Not sure' : `${v} min`)} say={(v) => (v < 0 ? 'not sure' : `${v} minutes`)} />
              </Field>
            </View>
          ) : (
            <Button kind="outline" label="Add the times" onPress={() => setSleepTouched(true)} />
          )
        ) : mode === 'total' ? (
          <Field label="Estimated sleep" last>
            <Stepper label="Estimated sleep" value={total} step={15} min={15} max={960} onChange={setTotal} />
          </Field>
        ) : null}
        {mode !== 'skip' && sum !== null && sum > 0 ? (
          <T v="strong" num accessibilityLiveRegion="polite">
            {fmtDuration(sum)} estimated sleep{awake === null && mode === 'times' ? ', awake time not counted' : ''}
          </T>
        ) : null}
      </Section>

      <Section>
        <T v="head" heading>How do you feel?</T>
        <Choices label="Morning energy" options={ENERGY} value={energy} onChange={setEnergy} stretch />
      </Section>

      {exp ? (
        <Section>
          <T v="head" heading>Your experiment</T>
          <T>{exp.change}. Did it happen?</T>
          <Choices label="Did the change happen" options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} value={did} onChange={setDid} stretch />
        </Section>
      ) : null}

      <Section>
        <T v="head" heading>What kind of night was it?</T>
        <T v="small" c="muted">Labels are how nights get compared later. Pick any that fit.</T>
        <Toggles label="Night labels" options={Object.values(data.tagDefs).map((t) => ({ value: t.id, label: t.label }))} values={tags} onToggle={(id) => setTags((x) => (x.includes(id) ? x.filter((t) => t !== id) : [...x, id]))} />
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Input label="New label" value={newTag} onChange={setNewTag} placeholder="Add your own" maxLength={24} />
          </View>
          <Button
            kind="quiet"
            label="Add"
            disabled={!newTag.trim()}
            onPress={() => {
              const { data: next, id } = addTag(data, newTag);
              if (!id) return setError('Use at least one letter or number in a label.');
              void update((d) => ({ ...d, tagDefs: { ...d.tagDefs, [id]: next.tagDefs[id]! } }));
              setTags((x) => (x.includes(id) ? x : [...x, id]));
              setNewTag('');
            }}
            style={{ alignSelf: 'center', paddingHorizontal: 8 }}
          />
        </View>
      </Section>
      <Note>Saved only on this device. Nobody in a league can see any of it.</Note>
    </SubScreen>
  );
}

function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ paddingVertical: 8 }}>
      <T v="label" c="muted">{label}</T>
      {children}
    </View>
  );
}
