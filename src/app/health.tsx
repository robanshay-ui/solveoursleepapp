import { useState } from 'react';

import { DEMO_ZONE } from '@/domain/demo.ts';
import { demoHealthSamples, healthSources, importNights, importStatus, LOOKBACK_DAYS, type HealthNight, type HealthSample } from '@/domain/health.ts';
import { overnight } from '@/domain/stats.ts';
import { DAY, fmtClock, fmtDate, fmtDuration, resolveEvening } from '@/domain/time.ts';
import { healthAvailable, readSleep } from '@/features/health';
import { plural } from '@/features/words.ts';
import { update, useClock, useData, useStore } from '@/store/store';
import { Button, Choices, Note, Section, SwitchRow } from '@/ui/kit';
import { SubScreen, useGoBack } from '@/ui/screen';
import { T } from '@/ui/text';

function demoAt(evening: string, clock: string): number {
  const r = resolveEvening(evening, clock, DEMO_ZONE);
  if (r.kind !== 'ok') throw new Error(`Demo time ${evening} ${clock}`);
  return r.at;
}

export default function Health() {
  const data = useData();
  const { kind } = useStore();
  const { now, zone } = useClock();
  const back = useGoBack('/profile');
  const demo = kind === 'demo';
  const [samples, setSamples] = useState<HealthSample[] | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<string | null>(null);
  /** Only the switches the person has moved. */
  const [moved, setMoved] = useState<Record<string, boolean>>({});

  if (!demo && !healthAvailable())
    return (
      <SubScreen title="Apple Health">
        <T>Apple Health is only on iPhone, so there’s nothing to read here. Open Daybreak on your iPhone to bring nights in.</T>
        <T c="muted">You can keep logging by hand. To see how importing works, switch to the demo.</T>
      </SubScreen>
    );

  const read = async () => {
    setReading(true);
    setError(null);
    try {
      setSamples(demo ? demoHealthSamples(demoAt, DEMO_ZONE) : await readSleep(now - LOOKBACK_DAYS * DAY, now));
      setMoved({});
    } catch {
      setError('Apple Health couldn’t be read. Nothing was changed. Try again.');
    }
    setReading(false);
  };

  if (!samples)
    return (
      <SubScreen
        title="Apple Health"
        footer={
          <>
            {error ? <T v="small" c="accent" role="alert">{error}</T> : null}
            <Button label={reading ? 'Reading…' : demo ? 'Try it with sample data' : 'Read my sleep'} disabled={reading} onPress={read} />
          </>
        }>
        <T>Bring in nights your watch or another sleep app has already recorded. You choose what gets added.</T>
        {demo ? <Note>You’re in the demo, so this uses made-up nights. Your real Apple Health data isn’t touched.</Note> : null}
        <Section first>
          <T v="strong">Only sleep is read</T>
          <T c="muted">The last {LOOKBACK_DAYS} days of sleep records, and nothing else. Daybreak never writes to Apple Health.</T>
          <T v="strong">It stays on this device</T>
          <T c="muted">Nothing is uploaded, and nobody in a league can see it.</T>
          <T v="strong">These are estimates</T>
          <T c="muted">Trackers guess sleep from movement and heart rate. You can correct any night.</T>
        </Section>
      </SubScreen>
    );

  const sources = healthSources(samples, zone, now);
  const source = sources.find((s) => s.id === (sourceId ?? data.settings.health?.sourceId)) ?? sources[0];
  if (!source)
    return (
      <SubScreen title="Apple Health" footer={<Button label="Check again" disabled={reading} onPress={read} />}>
        <T v="head" heading>No sleep came back</T>
        <T>There may be no sleep recorded in the last {LOOKBACK_DAYS} days, or Daybreak may not have access. Your iPhone doesn’t tell us which.</T>
        <T c="muted">To check access, open Settings, then Health, then Data Access & Devices, then Daybreak.</T>
        {error ? <T v="small" c="accent" role="alert">{error}</T> : null}
      </SubScreen>
    );

  const rows = source.nights.map((night) => {
    const status = importStatus(data, night);
    return { night, status, on: moved[night.eveningId] ?? status !== 'conflict' };
  });
  const open = rows.filter((r) => r.status !== 'same' && r.status !== 'conflict');
  const conflicts = rows.filter((r) => r.status === 'conflict');
  const same = rows.length - open.length - conflicts.length;
  const picked = [...open, ...conflicts].filter((r) => r.on).map((r) => r.night);

  const submit = async () => {
    if (await update((d) => importNights(d, picked, source, now))) back();
    else setError('This could not be saved on the device. Try again.');
  };
  const toggle = (id: string) => (on: boolean) => setMoved((m) => ({ ...m, [id]: on }));
  const span = (n: HealthNight) => `${fmtDuration(n.sleepMinutes)}, ${fmtClock(n.asleepAt, n.zone)} to ${fmtClock(n.wokeAt, n.zone)}`;
  const mine = (n: HealthNight) => {
    const m = overnight(data, n.eveningId)?.sleepMinutes;
    return m == null ? 'times only' : fmtDuration(m);
  };

  return (
    <SubScreen
      title="Apple Health"
      footer={
        <>
          {error ? <T v="small" c="accent" role="alert">{error}</T> : null}
          {open.length + conflicts.length > 0 ? <Button label={picked.length ? `Add ${plural(picked.length, 'night')}` : 'Pick a night to add'} disabled={!picked.length} onPress={submit} /> : <Button label="Done" onPress={back} />}
        </>
      }>
      {sources.length > 1 ? (
        <Section first>
          <T v="head" heading>Which one should we use?</T>
          <T v="small" c="muted">One at a time, so the same night never counts twice.</T>
          <Choices label="Sleep source" options={sources.map((s) => ({ value: s.id, label: s.name }))} value={source.id} onChange={(id) => { setSourceId(id); setMoved({}); }} />
        </Section>
      ) : (
        <T c="muted">From {source.name}.</T>
      )}

      {source.inBedOnly ? (
        <Note>{`${source.name} only records time in bed. That isn’t the same as sleep, so there’s nothing to add.`}</Note>
      ) : rows.length === 0 ? (
        <Note>{`${source.name} has no full nights in the last ${LOOKBACK_DAYS} days.`}</Note>
      ) : null}

      {open.length ? (
        <Section style={{ gap: 0 }}>
          <T v="head" heading style={{ marginBottom: 6 }}>Ready to add</T>
          {open.map(({ night, status, on }) => (
            <SwitchRow
              key={night.eveningId}
              label={`${fmtDate(night.eveningId)} night`}
              detail={`${span(night)}${status === 'changed' ? `. Replaces the imported ${mine(night)}` : status === 'fill' ? '. Fills in the sleep on your log' : ''}`}
              value={on}
              onChange={toggle(night.eveningId)}
            />
          ))}
        </Section>
      ) : null}

      {conflicts.length ? (
        <Section style={{ gap: 0 }}>
          <T v="head" heading>You already logged these</T>
          <T v="small" c="muted" style={{ marginBottom: 6 }}>Yours stay unless you switch one on. Your feeling, labels and bedtime are kept either way.</T>
          {conflicts.map(({ night, on }) => (
            <SwitchRow key={night.eveningId} label={`${fmtDate(night.eveningId)} night`} detail={`Yours ${mine(night)}. ${source.name} ${span(night)}`} value={on} onChange={toggle(night.eveningId)} />
          ))}
        </Section>
      ) : null}

      {same || source.shorter ? (
        <T v="small" c="muted" style={{ paddingTop: 12 }}>
          {[same ? `${plural(same, 'night')} already up to date.` : '', source.shorter ? `${plural(source.shorter, 'nap or daytime sleep', 'naps or daytime sleeps')} left out.` : ''].filter(Boolean).join(' ')}
        </T>
      ) : null}
      <Note>League scores use the time you say you tried to sleep. That is never filled in from here.</Note>
    </SubScreen>
  );
}
